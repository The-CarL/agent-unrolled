// Compare two policies on the same local calendar as examples/delegation.py.
const rooms = {
  shared: { label: '15:00 only', times: ['15:00'] },
  clear: { label: 'Both free', times: ['13:30', '15:00'] },
  full: { label: 'Full', times: [] },
  timeout: { label: 'Timeout', times: [] },
};

const people = [
  ['June 7', ['09:00', '12:00']],
  ['June 8', ['13:30', '15:00']],
];

function run(room, delegated) {
  const steps = [];
  const checker = delegated ? 'specialist' : 'scheduler';
  const add = (from, to, label, type) => steps.push({ from, to, label, type });
  for (const [day, times] of people) {
    add('scheduler', 'people', day + ' · ' + times.join(' / ') + ' UTC', 'read');
    const candidates = times.filter(time => time >= '13:00');
    if (!candidates.length) continue;
    if (delegated) add('scheduler', checker, 'find_room · ' + candidates.join(' / '), 'delegate');
    for (const time of candidates) {
      add(checker, 'room', 'check_room · ' + time + ' UTC', 'read');
      if (room === 'timeout') {
        add('room', checker, 'Timed out · availability unknown', 'error');
        if (delegated) add(checker, 'scheduler', 'Earliest start unverified', 'return');
        return { steps, outcome: 'Timeout · no booking' };
      }
      const free = rooms[room].times.includes(time);
      add('room', checker, time + (free ? ' · free' : ' · occupied'), 'return');
      if (free) {
        if (delegated) add(checker, 'scheduler', 'Earliest room · ' + time + ' UTC', 'return');
        add('scheduler', 'booking', 'book_meeting · ' + day + ', ' + time + ' UTC', 'write');
        return { steps, outcome: 'Booked ' + time + ' UTC' };
      }
    }
    if (delegated) add(checker, 'scheduler', 'No eligible room', 'return');
  }
  return { steps, outcome: 'No shared time' };
}

const actors = {
  people: ['People calendar', 'Shared slots'],
  scheduler: ['Scheduler', 'Can book'],
  specialist: ['Room agent', 'Read only'],
  room: ['Room service', 'Availability'],
  booking: ['Booking', 'Shared calendar'],
};
const callTypes = ['read', 'delegate', 'write'];
const svgNS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs = {}, text) {
  const element = document.createElementNS(svgNS, tag);
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
  if (text !== undefined) element.textContent = text;
  return element;
}
function html(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}
function button(label, className) {
  const element = html('button', className, label);
  element.type = 'button';
  return element;
}

function drawActor(id, point, small, active, hidden) {
  const [x, y] = point;
  const agent = id === 'scheduler' || id === 'specialist';
  const radius = agent ? (small ? 16 : 24) : (small ? 12 : 16);
  const g = svg('g', {
    class: 'dg-actor dg-' + id + (active ? ' is-active' : '') + (hidden ? ' is-hidden' : ''),
    transform: 'translate(' + x + ' ' + y + ')',
  });
  if (agent) {
    g.append(
      svg('circle', { class: 'dg-aura', r: radius * 1.75 }),
      svg('circle', { class: 'dg-orbit', r: radius + 5 }),
      svg('circle', { class: 'dg-core', r: radius }),
    );
    const inner = svg('g', { transform: 'scale(' + radius / 22 + ')' });
    // An internal cycle marks the nodes that can make another decision.
    inner.append(svg('path', { class: 'dg-agent-cycle', d: 'M-9 4A10 10 0 1 1 8 6 M8 1V7H2' }));
    inner.append(svg('circle', { class: 'dg-kernel', r: 2.7 }));
    g.append(inner);
  } else {
    g.append(svg('rect', { class: 'dg-tool', x: -radius, y: -radius, width: 2*radius, height: 2*radius, rx: 5 }));
    const icon = {
      people: 'M-7 -4H7V6H-7Z M-7 -1H7 M-3 -6V-3 M3 -6V-3 M-3 2H-1 M1 2H3',
      room: 'M-6 6V-6H5V6 M1 0H2 M-8 6H8',
      booking: 'M-7 -4H7V6H-7Z M-7 -1H7 M-3 -6V-3 M3 -6V-3 M-3 2L-1 4L3 1',
    };
    g.append(svg('path', { class: 'dg-glyph', d: icon[id] }));
  }
  g.append(svg('text', { class: 'dg-node-label', y: radius + (small ? 15 : 19) }, actors[id][0]));
  g.append(svg('text', { class: 'dg-node-info', y: radius + (small ? 28 : 35) }, actors[id][1]));
  return g;
}

function drawNetwork(chart, width, step, delegated, id) {
  const w = Math.max(260, width), small = w < 490;
  const h = small ? 242 : 256;
  chart.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
  chart.classList.toggle('is-small', small);
  const p = {
    people: [small ? Math.max(48, w * .14) : w * .14, small ? 41 : 49],
    booking: [small ? Math.max(48, w * .14) : w * .14, small ? 168 : 174],
    scheduler: [w * .33, small ? 105 : 109],
    specialist: [w * .65, small ? 105 : 109],
    room: [small ? Math.min(w - 44, w * .87) : w * .87, small ? 41 : 61],
  };
  const defs = svg('defs');
  const pattern = svg('pattern', { id: id+'-dots', patternUnits: 'userSpaceOnUse', width: 17, height: 17 });
  pattern.append(svg('circle', { cx: 1.5, cy: 1.5, r: .65, class: 'dg-grid-dot' }));
  defs.append(pattern);
  const back = svg('rect', { width: w, height: h, fill: 'url(#'+id+'-dots)' });
  chart.replaceChildren(defs, back);

  const edge = (from, to, direction, arc) => {
    const [x1,y1] = p[from], [x2,y2] = p[to];
    const active = step.from === from && step.to === to;
    // Offset the two directions into separate lanes and stop at each node's rim.
    const c1 = [x1 + .32*(x2-x1), y1 + arc];
    const c2 = [x2 - .32*(x2-x1), y2 + arc];
    function clipped(x, y, target, role) {
      const dx = target[0]-x, dy = target[1]-y;
      const radius = ['scheduler','specialist'].includes(role) ? (small ? 23 : 32) : (small ? 14 : 19);
      const scale = radius / Math.hypot(dx,dy);
      return [x+dx*scale,y+dy*scale];
    }
    const a = clipped(x1,y1,c1,from), b = clipped(x2,y2,c2,to);
    const d = 'M'+a+' C'+c1+' '+c2+' '+b;
    const g = svg('g', { class: 'dg-connection dg-'+direction+(active ? ' is-live' : '') });
    g.append(svg('path', { d, class:'dg-cable' }));
    const dx = b[0]-c2[0], dy = b[1]-c2[1];
    const angle = Math.atan2(dy,dx)*180/Math.PI;
    g.append(svg('path', { d: 'M-6 -3L0 0L-6 3', class:'dg-tip', transform:'translate('+b+') rotate('+angle+')' }));
    if (active) {
      g.append(svg('path', { d, class: 'dg-packet', pathLength: 100 }));
    }
    chart.append(g);
  };
  edge('scheduler','people','read',-37);
  edge('scheduler','booking','write',36);
  if (delegated) {
    edge('scheduler','specialist','delegate',-42);
    edge('specialist','scheduler','return',48);
    edge('specialist','room','read',-42);
    edge('room','specialist',step.type==='error' ? 'error' : 'return',15);
  } else {
    edge('scheduler','room','read',-65);
    edge('room','scheduler',step.type==='error' ? 'error' : 'return',50);
  }
  for (const key of Object.keys(actors)) {
    chart.append(drawActor(key,p[key],small,key===step.from || key===step.to,key==='specialist' && !delegated));
  }
}

let instance = 0;
export function delegation(container) {
  const id = 'dg-' + ++instance;
  const figure = html('div', 'delegation');
  const settings = html('div', 'dg-settings');
  const group = html('div', 'dg-room-choices');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Room availability on June 8');
  settings.append(html('span','dg-label','June 8 room'),group);
  const chart = svg('svg', { class:'dg-network', role:'img' });
  const playback = html('div','dg-playback');
  const play = button('', 'dg-play');
  const scrub = html('input','dg-scrub');
  scrub.type='range'; scrub.min=1; scrub.step=1;
  scrub.setAttribute('aria-label','Trace step');
  const count = html('output','dg-progress');
  const update = html('div','dg-event');
  const origin = html('span','dg-route-label');
  const action = html('strong','dg-action');
  update.append(origin,action);
  playback.append(play,scrub,count);
  const comparison = html('div','dg-comparison');
  const head = html('div','dg-summary-head');
  const result = html('strong','dg-result');
  result.setAttribute('role','status');
  head.append(html('span','dg-label','Tool calls per complete run'),result);
  const rows = html('div','dg-rows');
  const legend = html('div','dg-legend');
  for(const [type,label] of [['read','Calendar read'],['delegate','Delegate'],['write','Book']]) {
    legend.append(html('span','dg-legend-'+type,label));
  }
  comparison.append(head,rows,legend);
  figure.append(settings,chart,update,playback,comparison);
  container.replaceChildren(figure);

  let scenario = 'shared', strategy = 'delegated', current = 2, timer;
  let results = {};
  function steps() { return results[strategy].steps; }
  function stop() {
    clearInterval(timer);
    timer = undefined;
    play.classList.remove('is-playing');
    play.setAttribute('aria-label','Play trace');
    play.title='Play trace';
  }
  function render() {
    const step = steps()[current];
    const route = actors[step.from][0] + ' → ' + actors[step.to][0];
    origin.textContent = route;
    action.textContent = step.label;
    chart.setAttribute('aria-label', route + '. ' + step.label);
    drawNetwork(chart,figure.clientWidth,step,strategy==='delegated',id);
    scrub.max = steps().length; scrub.value=current+1;
    scrub.setAttribute('aria-valuetext', 'Step '+(current+1)+' of '+steps().length+'. '+route+'. '+step.label);
    scrub.style.setProperty('--progress', (100*current/(steps().length-1))+'%');
    count.textContent = (current+1)+' / '+steps().length;
  }
  function compare() {
    results = {direct:run(scenario,false),delegated:run(scenario,true)};
    const outcome = results[strategy].outcome;
    if (results.direct.outcome !== results.delegated.outcome) result.textContent = outcome;
    else if (outcome.startsWith('Booked')) result.textContent = outcome.replace('Booked', 'Both booked');
    else result.textContent = outcome === 'No shared time' ? 'Both found no shared time' : 'Both stopped on timeout';
    result.dataset.written = String(results[strategy].steps.some(step=>step.type==='write'));
    for (const row of rows.children) {
      const key = row.value;
      row.setAttribute('aria-pressed',String(key===strategy));
      const calls = results[key].steps.filter(step=>callTypes.includes(step.type));
      const bar = row.querySelector('.dg-bar');
      bar.replaceChildren(...calls.map(step => {
        const unit = html('i','dg-unit dg-unit-'+step.type);
        unit.title = actors[step.from][0] + ' → ' + actors[step.to][0] + ' · ' + step.label;
        return unit;
      }));
      row.querySelector('.dg-total').textContent = calls.length;
      row.setAttribute('aria-label', (key==='direct'?'Single agent':'Delegated')+', '+calls.length+' tool calls. View trace.');
    }
    render();
  }
  for(const [key,label] of [['direct','Single agent'],['delegated','Delegated']]) {
    const row = button('','dg-row');
    row.value=key;
    row.append(html('span','dg-strategy',label),html('span','dg-bar'),html('strong','dg-total'));
    row.addEventListener('click',()=>{
      stop(); strategy=key; current=2; compare();
    });
    rows.append(row);
  }
  for(const [key,room] of Object.entries(rooms)) {
    const option=button(room.label,'dg-room-choice');
    option.value=key;
    option.addEventListener('click',()=>{
      stop(); scenario=key; current=2;
      for(const item of group.children) item.setAttribute('aria-pressed',String(item.value===key));
      compare();
    });
    option.setAttribute('aria-pressed',String(key===scenario));
    group.append(option);
  }
  scrub.addEventListener('input',()=>{stop(); current=Number(scrub.value)-1; render();});
  play.addEventListener('click',()=>{
    if(timer) {stop();return;}
    if(current===steps().length-1){current=0;render();}
    play.classList.add('is-playing');
    play.setAttribute('aria-label','Pause trace');
    play.title='Pause trace';
    timer=setInterval(()=>{
      current++; render();
      if(current===steps().length-1) stop();
    },1050);
  });
  new ResizeObserver(render).observe(figure);
  new IntersectionObserver(entries=>{
    const visible=entries[0].isIntersecting;
    figure.classList.toggle('dg-in-view',visible);
    if(!visible) stop();
  }).observe(figure);
  stop();
  compare();
}
