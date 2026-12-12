let exhibitId = 0;

function panel(container, title, controls, visual) {
  const section = document.createElement('section');
  section.className = 'exhibit';
  section.dataset.exhibit = 'interactive';
  const headingId = 'exhibit-title-' + ++exhibitId;
  section.setAttribute('aria-labelledby', headingId);
  section.innerHTML = `<div class="ex-heading"><h3 id="${headingId}">${title}</h3></div>
    <div class="ex-layout"><div class="ex-controls">${controls}</div><div class="ex-graphic">${visual}</div></div>`;
  container.replaceChildren(section);
  return section;
}

const trainingData = [
  [0.1, 0.12],
  [0.14, 0.21],
  [0.26, 0.12],
  [0.2, 0.27],
  [0.72, 0.8],
  [0.78, 0.94],
  [0.89, 0.75],
  [0.94, 0.91],
  [0.12, 0.76],
  [0.16, 0.94],
  [0.27, 0.81],
  [0.23, 0.7],
  [0.74, 0.2],
  [0.9, 0.22],
  [0.81, 0.09],
  [0.7, 0.28],
].map(([x, y], i) => ({ x, y, target: Number(i >= 8) }));

function forward(weights, x, y) {
  const [ax, ay, ab, bx, by, bb, wa, wb, bias] = weights;
  const a = Math.tanh(ax * (2 * x - 1) + ay * (2 * y - 1) + ab);
  const b = Math.tanh(bx * (2 * x - 1) + by * (2 * y - 1) + bb);
  const probability = 1 / (1 + Math.exp(-(wa * a + wb * b + bias)));
  return { a, b, probability };
}

function gradientStep(weights) {
  const gradients = Array(9).fill(0);
  for (const { x, y, target } of trainingData) {
    const { a, b, probability } = forward(weights, x, y);
    const error = probability - target;
    const da = error * weights[6] * (1 - a * a);
    const db = error * weights[7] * (1 - b * b);
    [
      da * (2 * x - 1),
      da * (2 * y - 1),
      da,
      db * (2 * x - 1),
      db * (2 * y - 1),
      db,
      error * a,
      error * b,
      error,
    ].forEach((g, i) => {
      gradients[i] += g;
    });
  }
  return weights.map((w, i) => w - (0.35 * gradients[i]) / trainingData.length);
}

function plotField(canvas, w, hidden, predictions) {
  const width = canvas.clientWidth,
    height = canvas.clientHeight;
  if (!width || !height) return;
  const dpr = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const left = 27,
    top = 9,
    right = width - 11,
    bottom = height - 34;
  const px = (x) => left + (right - left) * x;
  const py = (y) => bottom - (bottom - top) * y;
  const probability = (x, y) =>
    hidden
      ? 1 / (1 + Math.exp(-(w[6] * (2 * x - 1) + w[7] * (2 * y - 1) + w[8])))
      : forward(w, x, y).probability;

  // Sample the fitted model. Draw the 0.5 contour where adjacent samples cross it.
  const cols = 50,
    rows = 32;
  const endA = [27, 87, 86],
    endB = [105, 69, 149];
  const samples = Array.from({ length: rows + 1 }, (_, j) =>
    Array.from({ length: cols + 1 }, (_, i) => probability(i / cols, j / rows)),
  );
  const contour = new Path2D();
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const corners = [
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
        [i, j + 1],
      ];
      const ps = corners.map(([x, y]) => samples[y][x]);
      const avg = ps.reduce((s, p) => s + p, 0) / 4;
      const end = avg >= 0.5 ? endB : endA,
        strength = 0.2 + 1.6 * Math.abs(avg - 0.5);
      ctx.fillStyle = 'rgb(' + end.map((v) => Math.round(21 + (v - 21) * strength)).join(',') + ')';
      ctx.fillRect(
        px(i / cols),
        py((j + 1) / rows),
        (right - left) / cols + 1,
        (bottom - top) / rows + 1,
      );
      const hits = [];
      corners.forEach(([x, y], k) => {
        const next = (k + 1) % 4,
          [nx, ny] = corners[next];
        if (ps[k] >= 0.5 === ps[next] >= 0.5) return;
        const t = (0.5 - ps[k]) / (ps[next] - ps[k]);
        hits.push([px((x + (nx - x) * t) / cols), py((y + (ny - y) * t) / rows)]);
      });
      for (let k = 1; k < hits.length; k += 2) {
        contour.moveTo(...hits[k - 1]);
        contour.lineTo(...hits[k]);
      }
    }
  }
  ctx.strokeStyle = '#ffffff27';
  ctx.lineWidth = 1;
  for (const t of [0, 0.5, 1]) {
    ctx.beginPath();
    ctx.moveTo(px(t), top);
    ctx.lineTo(px(t), bottom);
    ctx.moveTo(left, py(t));
    ctx.lineTo(right, py(t));
    ctx.stroke();
  }
  ctx.strokeStyle = '#f2d6ff';
  ctx.lineWidth = 2;
  ctx.stroke(contour);
  for (const d of predictions) {
    const x = px(hidden ? (d.a + 1) / 2 : d.x),
      y = py(hidden ? (d.b + 1) / 2 : d.y);
    ctx.beginPath();
    if (d.target) ctx.rect(x - 4, y - 4, 8, 8);
    else ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = d.target ? '#e7beff' : '#81e8c9';
    ctx.strokeStyle = '#0b0a13';
    ctx.lineWidth = 1.4;
    ctx.fill();
    ctx.stroke();
  }
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#cecde1';
  for (const t of [0, 0.5, 1]) {
    const value = String(hidden ? 2 * t - 1 : t);
    ctx.textAlign = 'center';
    ctx.fillText(value, px(t), bottom + 13);
    ctx.textAlign = 'right';
    ctx.fillText(value, left - 5, py(t) + 4);
  }
  ctx.textAlign = 'center';
  ctx.fillText(hidden ? 'Hidden unit 1' : 'Host availability', (left + right) / 2, height - 3);
}

function lossPlot(canvas, losses, epoch, maxEpoch) {
  const width = canvas.clientWidth,
    height = canvas.clientHeight;
  if (!width || !height) return;
  const dpr = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const x = (t) => 27 + ((width - 36) * t) / maxEpoch;
  const y = (l) => height - 25 - ((height - 34) * l) / 0.8;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#c5c4d9';
  for (const tick of [0, 0.4, 0.8]) {
    ctx.strokeStyle = '#ffffff23';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x(0), y(tick));
    ctx.lineTo(x(maxEpoch), y(tick));
    ctx.stroke();
    ctx.textAlign = 'right';
    ctx.fillText(tick.toFixed(1), x(0) - 5, y(tick) + 3);
  }
  for (const t of [0, 150, 300]) {
    ctx.textAlign = t === maxEpoch ? 'right' : 'center';
    ctx.fillText(String(t), x(t), height - 8);
  }
  const line = new Path2D();
  losses
    .slice(0, epoch + 1)
    .forEach((loss, i) => (i ? line.lineTo(x(i), y(loss)) : line.moveTo(x(i), y(loss))));
  const area = new Path2D(line);
  area.lineTo(x(epoch), y(0));
  area.lineTo(x(0), y(0));
  area.closePath();
  const tint = ctx.createLinearGradient(0, 0, 0, y(0));
  tint.addColorStop(0, '#a5e4ed58');
  tint.addColorStop(1, '#a5e4ed04');
  ctx.fillStyle = tint;
  ctx.fill(area);
  ctx.strokeStyle = '#9fe4e0';
  ctx.lineWidth = 2.6;
  ctx.stroke(line);
  ctx.beginPath();
  ctx.fillStyle = '#d9fff2';
  ctx.arc(x(epoch), y(losses[epoch]), 4, 0, 2 * Math.PI);
  ctx.fill();
}

export function learn(container) {
  const maxEpoch = 300;
  const snapshots = [[0.16, 0.51, 0.16, -0.27, 0.84, -0.45, -0.63, 0.22, 0.1]],
    losses = [];
  const panelEl = panel(
    container,
    'Train a two-unit hidden layer',
    `<label class="ex-label">Epoch <output data-count></output><input data-train type="range" min="0" max="300" value="60"></label>
     <label class="ex-label">Coordinates<select data-view><option value="inputs">Original inputs</option><option value="hidden">Hidden features</option></select></label>
     <button class="ex-button" data-play>Train →</button>`,
    `<div class="ex-nn">
      <div class="ex-field"><div class="ex-plot-heading"><b>Decision boundary</b><span data-metric></span></div>
      <canvas data-field role="img"></canvas>
      <div class="ex-keyline"><span><i class="ex-square"></i>Mismatch</span><span><i class="ex-dot"></i>Match</span></div></div>
      <div class="ex-cost"><div class="ex-plot-heading"><b>Training loss</b><span data-loss></span></div>
      <canvas data-cost role="img"></canvas><div class="ex-keyline">Mean cross-entropy by epoch</div></div></div>
      <small class="ex-note" data-caption></small>`,
  );
  const q = (s) => panelEl.querySelector(s);
  const range = q('[data-train]'),
    view = q('[data-view]'),
    play = q('[data-play]');
  let timer = 0;
  function render() {
    const epoch = Number(range.value),
      hidden = view.value === 'hidden';
    while (snapshots.length <= epoch) snapshots.push(gradientStep(snapshots.at(-1)));
    while (losses.length <= epoch) {
      const w = snapshots[losses.length];
      const total = trainingData.reduce((s, d) => {
        const p = forward(w, d.x, d.y).probability;
        return s - Math.log(d.target ? p : 1 - p);
      }, 0);
      losses.push(total / trainingData.length);
    }
    const w = snapshots[epoch],
      results = trainingData.map((d) => ({ ...d, ...forward(w, d.x, d.y) }));
    const correct = results.filter((d) => Number(d.probability >= 0.5) === d.target).length;
    q('[data-count]').textContent = epoch + ' / ' + maxEpoch;
    q('[data-metric]').textContent = correct + ' / 16 correct';
    q('[data-loss]').textContent = losses[epoch].toFixed(3);
    q('[data-caption]').textContent = hidden
      ? 'The axes show the two learned activations. The output layer separates them with a straight line.'
      : 'Horizontal: host availability. Vertical: Jo’s availability. The contour marks a 50% mismatch prediction.';
    const field = q('[data-field]'),
      cost = q('[data-cost]');
    field.setAttribute(
      'aria-label',
      `Training epoch ${epoch}. ${correct} of 16 classifications correct. ${q('[data-caption]').textContent}`,
    );
    cost.setAttribute(
      'aria-label',
      `Mean training loss from ${losses[0].toFixed(3)} at epoch 0 to ${losses[epoch].toFixed(3)} at epoch ${epoch}.`,
    );
    play.textContent = timer ? 'Pause' : epoch === maxEpoch ? 'Retrain ↻' : 'Train →';
    plotField(field, w, hidden, results);
    lossPlot(cost, losses, epoch, maxEpoch);
  }
  function stop() {
    clearInterval(timer);
    timer = 0;
  }
  play.onclick = () => {
    if (timer) {
      stop();
      render();
      return;
    }
    if (Number(range.value) === maxEpoch) range.value = 0;
    timer = setInterval(() => {
      range.value = Math.min(maxEpoch, Number(range.value) + 5);
      if (Number(range.value) === maxEpoch || document.hidden || !panelEl.isConnected) stop();
      render();
    }, 75);
    render();
  };
  range.oninput = () => {
    stop();
    render();
  };
  view.onchange = render;
  new ResizeObserver(render).observe(q('.ex-nn'));
  render();
}

const available = { 'June 7': ['09:00', '12:00'], 'June 8': ['13:30', '15:00'] };

const icons = {
  user: '<circle cy="-4" r="3.6"/><path d="M-7 7q0-6 7-6t7 6"/>',
  model:
    '<path d="M-7 4l6-10 7 6-6 7z"/><circle cx="-7" cy="4" r="1.6"/><circle cx="-1" cy="-6" r="1.6"/><circle cx="6" r="1.6"/>',
  host: '<path d="M-4-6l-5 6 5 6m8-12 5 6-5 6m-2-14-4 16"/>',
  calendar:
    '<rect x="-7.5" y="-6" width="15" height="13" rx="2"/><path d="M-7-2H7m-11-7v5m8-5v5m-8 5h3m2 0h3"/>',
  hub: '<path d="M0-5v9m0-3-7 5m7-5 7 5"/><circle cy="-6" r="3"/><circle cx="-7" cy="6" r="2"/><circle cx="7" cy="6" r="2"/>',
  room: '<path d="M-7 7h14M-6 7V-6l11-2v15M1 0h1"/>',
};

function drawNetwork(nodes, links, transmissions, description, height, animate, prefix) {
  const colors = { send: 'var(--ex-accent)', reply: '#79dec3' };
  const active = new Set(transmissions.flatMap((e) => [e.from, e.to]));
  function edge(from, to) {
    const a = nodes[from],
      b = nodes[to],
      dx = b.x - a.x,
      dy = b.y - a.y,
      length = Math.hypot(dx, dy);
    const u = dx / length,
      v = dy / length,
      bend = 11,
      pad = 18;
    return `M${a.x + pad * u} ${a.y + pad * v}Q${(a.x + b.x) / 2 - bend * v} ${(a.y + b.y) / 2 + bend * u} ${b.x - pad * u} ${b.y - pad * v}`;
  }
  const tracks = links
    .flatMap(([a, b]) => [edge(a, b), edge(b, a)])
    .map((d) => `<path d="${d}" class="ex-cable"/>`)
    .join('');
  const arrows = Object.entries(colors)
    .map(
      ([type, color]) =>
        `<marker id="${prefix}-${type}" viewBox="0 0 7 7" refX="6" refY="3.5" markerWidth="4" markerHeight="4" orient="auto">
       <path d="M0 0L7 3.5 0 7Z" fill="${color}"/></marker>`,
    )
    .join('');
  const signals = transmissions
    .map(({ from, to, type, delay = 0 }) => {
      const d = edge(from, to),
        color = colors[type];
      return `<path d="${d}" class="ex-current" marker-end="url(#${prefix}-${type})" style="stroke:${color}"/>
      ${animate ? `<path d="${d}" class="ex-packet" pathLength="1" style="stroke:${color};animation-delay:${delay}ms"/>` : ''}`;
    })
    .join('');
  const vertices = nodes
    .map(
      ({ x, y, label, icon, warning, above }, i) => `
    <g class="ex-vertex ${active.has(i) ? 'is-active' : ''} ${warning ? 'is-missing' : ''}" transform="translate(${x} ${y})">
      <circle class="ex-aura" r="21"/><circle class="ex-node" r="15"/>
      <g class="ex-icon">${icons[icon]}</g>
      <text y="${above ? -26 : 33}" text-anchor="middle">${label}</text>
    </g>`,
    )
    .join('');
  return `<svg class="ex-network" viewBox="0 0 360 ${height}" role="img" aria-label="${description}"><defs>${arrows}</defs>${tracks}${signals}${vertices}</svg>`;
}

function stat(label, value) {
  return `<div><dt>${label}</dt><dd>${value}</dd></div>`;
}

export function agent(container) {
  const el = panel(
    container,
    'Follow one calendar request',
    `<label class="ex-label">Earliest start (UTC)<select data-cutoff><option>12:00</option><option selected>13:00</option><option>16:00</option></select></label>
     <label class="ex-label">Call budget<select data-budget><option value="2">2 calls</option><option value="4" selected>4 calls</option></select></label>
     <div class="ex-actions"><button data-next class="ex-button">Next decision →</button><button data-reset class="ex-button ex-button-quiet">Reset</button></div>`,
    `<div class="ex-live-head"><b data-status></b><span data-balance></span></div>
     <div data-net></div><div class="ex-keyline"><span><i class="ex-send"></i>Request</span><span><i class="ex-reply"></i>Response</span></div>
     <dl class="ex-stats"></dl><div class="ex-calendar"></div><p class="ex-observation" aria-live="polite"></p>
     <details class="ex-history"><summary>Full trace</summary><ol class="ex-trace"></ol></details>`,
  );
  const q = (s) => el.querySelector(s);
  const nodes = ['You', 'Model', 'Host', 'Calendar'].map((label, i) => ({
    x: 32 + i * 98.5,
    y: 32,
    label,
    icon: ['user', 'model', 'host', 'calendar'][i],
  }));
  const edges = [
    [0, 1],
    [1, 2],
    [2, 3],
  ];
  let trace, observed, booking, calls, decisions, phase, traffic;
  const send = (from, to, delay = 0) => ({ from, to, type: 'send', delay });
  const reply = (from, to, delay = 0) => ({ from, to, type: 'reply', delay });
  function reset() {
    trace = [['User', 'Book a 30-minute meeting with Jo.']];
    observed = [];
    booking = null;
    calls = 0;
    decisions = 0;
    phase = 'clarify';
    traffic = [send(0, 1)];
    render(false);
  }
  function render(animate = true) {
    q('[data-net]').innerHTML = drawNetwork(
      nodes,
      edges,
      traffic,
      'User, model, host and calendar. ' + trace.at(-1)[1],
      71,
      animate,
      el.getAttribute('aria-labelledby'),
    );
    q('.ex-calendar').innerHTML = Object.entries(available)
      .map(([day, slots]) => {
        const read = observed.includes(day);
        return `<div class="ex-day"><strong>${day}</strong><div>${
          read
            ? slots
                .map((slot) => {
                  const booked = booking?.day === day && booking.slot === slot;
                  return `<span class="ex-slot ${booked ? 'is-booked' : ''}">${slot}${booked ? ' ✓' : ''}</span>`;
                })
                .join('')
            : '<span class="ex-unread">Unread</span>'
        }</div></div>`;
      })
      .join('');
    q('.ex-stats').innerHTML =
      stat('Model decisions', decisions) +
      stat('Calendar calls', calls) +
      stat('Bookings', Number(Boolean(booking)));
    q('.ex-trace').innerHTML = trace
      .map(([actor, text]) => `<li><span>${actor}</span><div>${text}</div></li>`)
      .join('');
    q('.ex-observation').textContent = trace.at(-1)[1];
    q('[data-balance]').textContent = calls + ' of ' + q('[data-budget]').value + ' calls used';
    q('[data-status]').textContent =
      phase === 'done'
        ? booking
          ? 'Meeting booked'
          : 'No booking'
        : phase === 'clarify'
          ? 'User request'
          : trace.at(-1)[0] === 'Tool'
            ? 'Observation received'
            : 'Dates supplied';
    q('[data-next]').disabled = phase === 'done';
    if (phase === 'done' && document.activeElement === q('[data-next]')) q('[data-reset]').focus();
  }
  function next() {
    const cutoff = q('[data-cutoff]').value,
      budget = Number(q('[data-budget]').value);
    const candidate = observed
      .flatMap((day) => available[day].map((slot) => ({ day, slot })))
      .find((s) => s.slot >= cutoff);
    decisions++;
    if (phase === 'clarify') {
      trace.push(
        ['Model', 'Which days and times work for you?'],
        ['User', `June 7 or 8, at or after ${cutoff} UTC. Pick the earliest shared opening.`],
      );
      traffic = [reply(1, 0), send(0, 1, 300)];
      phase = 'act';
    } else if (booking || (observed.length === 2 && !candidate) || calls >= budget) {
      const text = booking
        ? `Booked 30 minutes with Jo on ${booking.day} at ${booking.slot} UTC.`
        : observed.length === 2 && !candidate
          ? `Neither day has a shared opening at or after ${cutoff}. Can you offer another date?`
          : candidate
            ? `I found ${candidate.day} at ${candidate.slot} UTC but the tool budget expired before I could book it.`
            : 'The tool budget expired before I could verify a qualifying slot.';
      trace.push(['Model', text]);
      traffic = [reply(1, 0)];
      phase = 'done';
    } else {
      calls++;
      traffic = [send(1, 2), send(2, 3, 220), reply(3, 2, 440), reply(2, 1, 660)];
      if (candidate) {
        booking = candidate;
        trace.push(
          ['Model', `book_meeting("${candidate.day}", "${candidate.slot}")`],
          ['Tool', `Stored booking for ${candidate.day} at ${candidate.slot} UTC.`],
        );
      } else {
        const day = Object.keys(available)[observed.length];
        observed.push(day);
        trace.push(
          ['Model', `available_slots("${day}")`],
          ['Tool', day + ' returned ' + available[day].join(' and ') + ' UTC.'],
        );
      }
    }
    render();
  }
  q('[data-next]').onclick = next;
  q('[data-reset]').onclick = reset;
  q('[data-cutoff]').onchange = reset;
  q('[data-budget]').onchange = reset;
  reset();
}

export function peers(container) {
  const el = panel(
    container,
    'Exchange calendar observations',
    `<label class="ex-label">Coordination<select data-topology><option value="hub">Central coordinator</option><option value="local">Neighbor exchange</option></select></label>
     <label class="ex-label">Room calendar<select data-scenario><option value="normal">On time</option><option value="missing">Worker times out</option><option value="clash">No common opening</option></select></label>
     <div class="ex-actions"><button data-run class="ex-button"></button><button data-reset class="ex-button ex-button-quiet">Reset</button></div>`,
    `<div class="ex-live-head"><b data-status></b><span>June 8 · UTC</span></div>
     <div data-net></div><div class="ex-peer-list"></div><dl class="ex-stats"></dl>
     <div class="ex-synthesis" aria-live="polite"><p></p></div>`,
  );
  const q = (s) => el.querySelector(s),
    local = () => q('[data-topology]').value === 'local';
  const names = ['Organizer', 'Jo', 'Room'];
  const calendars = [
    ['13:30', '15:00'],
    ['13:30', '15:00', '16:00'],
    ['15:00', '16:00'],
  ];
  const intersection = (lists) => lists[0].filter((t) => lists.slice(1).every((s) => s.includes(t)));
  let states, phase, rounds, reads, messages, traffic;
  function reset() {
    states = [];
    phase = 'ready';
    rounds = 0;
    reads = 0;
    messages = 0;
    traffic = [];
    render(false);
  }
  function transmit(from, to, type, delay = 0) {
    traffic.push({ from, to, type, delay });
    messages++;
  }
  function readCalendars() {
    const scenario = q('[data-scenario]').value;
    states = calendars.map((slots, i) => {
      reads++;
      if (!local()) transmit(3, i, 'send');
      if (i === 2 && scenario === 'missing') return null;
      if (!local()) transmit(i, 3, 'reply', 360);
      return { slots: i === 2 && scenario === 'clash' ? ['16:00'] : slots, heard: new Set([i]) };
    });
    if (!local()) rounds++;
    phase = 'collected';
  }
  function exchange() {
    const previous = states;
    // All peers send their previous snapshot before any peer updates its matches.
    states = previous.map((state, i) => {
      if (!state) return null;
      const sources = [state];
      for (const j of [i - 1, i + 1]) {
        if (previous[j]) {
          sources.push(previous[j]);
          transmit(j, i, 'reply');
        }
      }
      return {
        slots: intersection(sources.map((s) => s.slots)),
        heard: new Set(sources.flatMap((s) => [...s.heard])),
      };
    });
    rounds++;
    if (states.every((s) => s && s.heard.size === 3)) phase = 'done';
    else if (
      states.includes(null) &&
      states.every((s, i) => !s || s.heard.size === previous[i].heard.size)
    )
      phase = 'retry';
  }
  function advance() {
    if (phase === 'done') return reset();
    traffic = [];
    if (phase === 'ready') readCalendars();
    else if (phase === 'retry') {
      reads++;
      if (!local()) {
        transmit(3, 2, 'send');
        transmit(2, 3, 'reply', 360);
        rounds++;
      }
      states[2] = { slots: calendars[2], heard: new Set([2]) };
      phase = 'collected';
    } else if (local()) exchange();
    else phase = states.includes(null) ? 'retry' : 'done';
    render();
  }
  function render(animate = true) {
    const peer = local();
    const nodes = names.map((label, i) => ({
      x: [47, 180, 313][i],
      y: peer ? 35 : 96,
      label,
      icon: i === 2 ? 'room' : 'user',
      warning: states[i] === null,
    }));
    if (!peer) nodes.push({ x: 180, y: 34, label: 'Coordinator', icon: 'hub', above: true });
    const links = peer
      ? [
          [0, 1],
          [1, 2],
        ]
      : [
          [3, 0],
          [3, 1],
          [3, 2],
        ];
    const common =
      phase === 'done' ? (peer ? states[0].slots : intersection(states.map((s) => s.slots))) : [];
    let label = peer ? 'Read calendars →' : 'Dispatch workers →',
      status = 'Ready',
      note = peer
        ? 'Only neighbors exchange messages. Each worker starts with its own calendar.'
        : 'The coordinator requests availability from all three workers.';
    if (phase === 'collected') {
      label = peer ? 'Exchange round ' + (rounds + 1) + ' →' : 'Combine results →';
      status = peer
        ? rounds
          ? 'Round ' + rounds + ' complete'
          : 'Local results ready'
        : states.filter(Boolean).length + ' / 3 returned';
      note = peer
        ? 'Each worker intersects the latest slots it received from its neighbors.'
        : 'The coordinator can compare the returned openings.';
    } else if (phase === 'retry') {
      label = 'Retry room check →';
      status = 'Missing room result';
      note = 'Room timed out. Its availability is still unknown.';
    } else if (phase === 'done') {
      label = 'Run again';
      status = common.length ? common.join(', ') + ' UTC' : 'No shared time';
      note = common.length
        ? 'All three calendars agree on ' + common.join(', ') + ' UTC.'
        : 'The intersection is empty. Ask for another day.';
    }
    q('[data-status]').textContent = status;
    q('[data-net]').innerHTML = drawNetwork(
      nodes,
      links,
      traffic,
      (peer ? 'Peer chain. ' : 'Central coordinator. ') + note,
      peer ? 75 : 134,
      animate,
      el.getAttribute('aria-labelledby'),
    );
    q('.ex-peer-list').innerHTML = names
      .map((name, i) => {
        const s = states[i];
        const slots =
          phase === 'ready'
            ? 'Awaiting read'
            : s === null
              ? 'Timed out'
              : s.slots.join(' · ') || 'No matches';
        return `<div class="ex-worker ${s === null ? 'is-missing' : ''}"><strong>${name}</strong><span>${slots}</span>${peer && s ? `<small>Seen ${s.heard.size}/3 calendars</small>` : ''}</div>`;
      })
      .join('');
    q('.ex-stats').innerHTML =
      stat('Calendar reads', reads) +
      stat('Messages', messages) +
      stat(peer ? 'Exchange rounds' : 'Request rounds', rounds);
    q('.ex-synthesis p').textContent = note;
    q('[data-run]').textContent = label;
  }
  q('[data-topology]').onchange = reset;
  q('[data-scenario]').onchange = reset;
  q('[data-run]').onclick = advance;
  q('[data-reset]').onclick = reset;
  reset();
}
