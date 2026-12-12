// These teaching models run locally. Each control changes the data or decision on screen.
const ink = '#36392e';
const orange = '#ab4829';
const olive = '#546348';
const graph = { left: 40, top: 12, width: 390, height: 168 };
let exhibitId = 0;

function chartX(value) {
  return graph.left + value * graph.width;
}

function chartY(value) {
  return graph.top + (1 - value) * graph.height;
}

function chartFrame({ marks, xTicks, yTicks, xLabel, yLabel, description }) {
  const left = graph.left;
  const right = chartX(1);
  const bottom = chartY(0);
  const gridX = xTicks
    .map(
      ([x, label]) =>
        `<path d="M${chartX(x)} ${graph.top}V${bottom}"/>
     <text x="${chartX(x)}" y="${bottom + 15}" text-anchor="middle">${label}</text>`,
    )
    .join('');
  const gridY = yTicks
    .map(
      ([y, label]) =>
        `<path d="M${left} ${chartY(y)}H${right}"/>
     <text x="${left - 6}" y="${chartY(y) + 3}" text-anchor="end">${label}</text>`,
    )
    .join('');
  return `<svg class="ex-chart" viewBox="0 0 450 221" role="img" aria-label="${description}">
    <rect x="${left}" y="${graph.top}" width="${graph.width}" height="${graph.height}" fill="#f6f2e8"/>
    <g class="ex-gridlines">${gridX}${gridY}</g>${marks}
    <g class="ex-axis-labels">
      <text x="${(left + right) / 2}" y="214" text-anchor="middle">${xLabel}</text>
      <text transform="translate(10 ${(bottom + graph.top) / 2}) rotate(-90)" text-anchor="middle">${yLabel}</text>
    </g>
  </svg>`;
}

function point(x, y, group) {
  const px = chartX(x);
  const py = chartY(y);
  return group
    ? `<rect x="${px - 3.7}" y="${py - 3.7}" width="7.4" height="7.4" rx=".6" fill="${orange}" stroke="#fffbf1" stroke-width="1.2"/>`
    : `<circle cx="${px}" cy="${py}" r="4.3" fill="${olive}" stroke="#fffbf1" stroke-width="1.2"/>`;
}

function legend(items) {
  return `<div class="ex-legend">${items
    .map(
      ([shape, label]) =>
        `<span><i aria-hidden="true" class="ex-key ex-key-${shape}"></i>${label}</span>`,
    )
    .join('')}</div>`;
}

function panel(container, title, intro, controls, visual) {
  const section = document.createElement('section');
  section.className = 'exhibit';
  section.dataset.exhibit = 'interactive';
  const headingId = 'exhibit-title-' + ++exhibitId;
  section.setAttribute('aria-labelledby', headingId);
  section.innerHTML = `<div class="ex-heading"><h3 id="${headingId}">${title}</h3><p>${intro}</p></div>
    <div class="ex-layout"><div class="ex-controls">${controls}</div><div class="ex-graphic">${visual}</div></div>`;
  container.replaceChildren(section);
  return section;
}

function clock(hour) {
  const mins = Math.round(hour * 60);
  return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
}

function threshold(container) {
  const samples = [
    [8.5, 30],
    [9, 45],
    [9.5, 25],
    [10, 60],
    [10.5, 45],
    [11, 20],
    [11.5, 35],
    [12, 50],
    [12.5, 30],
    [13, 40],
    [13.5, 20],
    [14, 55],
    [14.5, 35],
    [15, 45],
    [15.5, 25],
    [16, 60],
    [16.5, 40],
    [17, 30],
  ].map(([hour, duration]) => ({ hour, duration, accepted: hour >= 13 }));
  const accuracy = (cutoff) => samples.filter((slot) => slot.hour >= cutoff === slot.accepted).length;
  const candidates = Array.from({ length: 17 }, (_, i) => 9 + i * 0.5);
  const panelEl = panel(
    container,
    'Fit a decision boundary',
    'The marks show past meeting proposals. Move the cutoff to see which starts the classifier accepts.',
    `<label class="ex-label">Start-time cutoff <output data-cutoff></output>
       <input type="range" data-range min="9" max="17" step=".5" value="12"></label>
     <button class="ex-button ex-button-quiet" data-fit>Fit to examples</button>
     <label class="ex-label">New proposal<select data-probe><option value="12.5">12:30 UTC · 40 min</option><option value="13.5">13:30 UTC · 40 min</option><option value="15">15:00 UTC · 40 min</option></select></label>
     <div class="ex-readout" aria-live="polite"><span data-prediction></span><small data-accuracy></small></div>`,
    `<div data-plot></div>${legend([
      ['square', 'Accepted'],
      ['dot', 'Declined'],
      ['diamond', 'New proposal'],
    ])}`,
  );
  const query = (selector) => panelEl.querySelector(selector);
  const range = query('[data-range]');
  const probe = query('[data-probe]');
  const render = () => {
    const cutoff = Number(range.value);
    const hour = Number(probe.value);
    const hourX = (val) => (val - 8) / 10;
    const durationY = (mins) => (mins - 10) / 55;
    const boundary = chartX(hourX(cutoff));
    const px = chartX(hourX(hour));
    const py = chartY(durationY(40));
    const prediction = hour >= cutoff ? 'Accept' : 'Decline';
    query('[data-cutoff]').textContent = clock(cutoff);
    range.setAttribute('aria-valuetext', clock(cutoff) + ' UTC');
    query('[data-prediction]').textContent = prediction + ' ' + clock(hour);
    query('[data-accuracy]').textContent =
      accuracy(cutoff) + ' of ' + samples.length + ' past proposals classified correctly';
    const marks = `<rect x="${boundary}" y="${chartY(1)}" width="${chartX(1) - boundary}" height="${graph.height}" fill="#ce7751" opacity=".12"/>
      <path d="M${boundary} ${chartY(1)}V${chartY(0)}" stroke="${orange}" stroke-width="2" stroke-dasharray="5 3"/>
      ${samples.map((slot) => point(hourX(slot.hour), durationY(slot.duration), slot.accepted)).join('')}
      <path d="M${px} ${py - 7}l7 7-7 7-7-7z" fill="#fbf8ef" stroke="${ink}" stroke-width="2"/>`;
    query('[data-plot]').innerHTML = chartFrame({
      marks,
      xTicks: [8, 10, 12, 14, 16, 18].map((x) => [hourX(x), clock(x)]),
      yTicks: [15, 30, 45, 60].map((y) => [durationY(y), y]),
      xLabel: 'Proposed start (UTC)',
      yLabel: 'Duration (min)',
      description: `Labeled meeting proposals and a vertical boundary at ${clock(cutoff)} UTC. ${prediction} the proposal at ${clock(hour)}.`,
    });
  };
  range.addEventListener('input', render);
  probe.addEventListener('change', render);
  query('[data-fit]').addEventListener('click', () => {
    range.value = candidates.reduce(
      (best, cutoff) => (accuracy(cutoff) > accuracy(best) ? cutoff : best),
      candidates[0],
    );
    render();
  });
  render();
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

function learn(container) {
  const epochs = [0, 20, 60, 120, 300];
  const snapshots = [];
  let weights = [0.16, 0.51, 0.16, -0.27, 0.84, -0.45, -0.63, 0.22, 0.1];
  for (let i = 0; i <= epochs.at(-1); i++) {
    if (epochs.includes(i)) snapshots.push(weights);
    weights = gradientStep(weights);
  }
  const panelEl = panel(
    container,
    'Watch a hidden layer learn',
    'A scheduling conflict means exactly one attendee is free. These 16 examples use synthetic availability scores near “busy” and “free.”',
    `<label class="ex-label">Training steps <output data-count></output><input data-train type="range" min="0" max="4" step="1" value="0"></label>
     <label class="ex-label">Coordinates<select data-view><option value="inputs">Original inputs</option><option value="hidden">Learned hidden features</option></select></label>
     <div class="ex-readout" aria-live="polite"><span data-metric></span><small data-caption></small></div>`,
    `<div data-plot></div>${legend([
      ['square', 'Conflict'],
      ['dot', 'Same availability'],
      ['area', 'Predicted conflict'],
    ])}`,
  );
  const query = (s) => panelEl.querySelector(s);
  const range = query('[data-train]');
  const view = query('[data-view]');
  function render() {
    const selected = Number(range.value);
    const w = snapshots[selected];
    const hidden = view.value === 'hidden';
    const results = trainingData.map((d) => ({ ...d, ...forward(w, d.x, d.y) }));
    const correct = results.filter((d) => Number(d.probability >= 0.5) === d.target).length;
    let shade = '';
    const cols = 48,
      rows = 24;
    for (let col = 0; col < cols; col++)
      for (let row = 0; row < rows; row++) {
        const x = (col + 0.5) / cols,
          y = (row + 0.5) / rows;
        const conflict = hidden
          ? w[6] * (2 * x - 1) + w[7] * (2 * y - 1) + w[8] >= 0
          : forward(w, x, y).probability >= 0.5;
        if (conflict)
          shade += `M${chartX(col / cols).toFixed(2)} ${chartY((row + 1) / rows).toFixed(2)}h${(graph.width / cols).toFixed(2)}v${graph.height / rows}h-${(graph.width / cols).toFixed(2)}z`;
      }
    const marks =
      `<path d="${shade}" fill="#c58660" opacity=".26"/>` +
      results
        .map((d) => point(hidden ? (d.a + 1) / 2 : d.x, hidden ? (d.b + 1) / 2 : d.y, d.target))
        .join('');
    const ticks = hidden
      ? [
          [0, '−1'],
          [0.5, '0'],
          [1, '1'],
        ]
      : [
          [0, '0'],
          [0.5, '0.5'],
          [1, '1'],
        ];
    query('[data-plot]').innerHTML = chartFrame({
      marks,
      xTicks: ticks,
      yTicks: ticks,
      xLabel: hidden ? 'Hidden unit 1' : 'Host availability score',
      yLabel: hidden ? 'Hidden unit 2' : 'Jo’s availability score',
      description: `Two-unit neural network after ${epochs[selected]} training steps in ${view.options[view.selectedIndex].text.toLowerCase()}. It classifies ${correct} of 16 examples correctly.`,
    });
    query('[data-count]').textContent = epochs[selected];
    range.setAttribute('aria-valuetext', epochs[selected] + ' training steps');
    query('[data-metric]').textContent = correct + ' / 16 correct';
    query('[data-caption]').textContent = hidden
      ? 'Each point now shows two learned activations. The output separates these coordinates with a straight line.'
      : 'The shaded region is the network’s prediction. Training adjusts two hidden units and the output weights.';
  }
  range.addEventListener('input', render);
  view.addEventListener('change', render);
  render();
}

const phrases = [
  'central bank raised rates',
  'central bank raised its target',
  'central bank raised the rate',
  'central bank held rates',
  'central bank held steady',
  'central bank cut rates',
  'river bank flooded overnight',
  'river bank flooded again',
  'river bank flooded on Tuesday',
  'river bank flooded upstream',
  'river bank eroded slowly',
  'river bank eroded after rain',
].map((s) => s.split(' '));

function language(container) {
  const panelEl = panel(
    container,
    'Change the context, change the prediction',
    'This small language model counts words that follow a context in 12 example phrases. The bars show its next-word probabilities.',
    `<label class="ex-label">Prompt<select data-prompt><option value="river">river bank</option><option value="central">central bank</option></select></label>
     <label class="ex-label">Context window<select data-window><option value="1">Last word</option><option value="2">Last two words</option></select></label>
     <div class="ex-readout" aria-live="polite"><span data-likely></span><small data-matches></small></div>`,
    `<div class="ex-tokenline" aria-label="Context used for prediction"></div><div class="ex-bars"></div>
     <details class="ex-corpus"><summary>View training phrases</summary><ul>${phrases.map((s) => `<li>${s.join(' ')}</li>`).join('')}</ul></details>`,
  );
  const query = (s) => panelEl.querySelector(s);
  function render() {
    const words = [query('[data-prompt]').value, 'bank'];
    const width = Number(query('[data-window]').value);
    const context = words.slice(-width);
    const counts = new Map();
    for (const phrase of phrases) {
      for (let i = width; i < phrase.length; i++) {
        if (context.every((w, j) => w === phrase[i - width + j]))
          counts.set(phrase[i], (counts.get(phrase[i]) || 0) + 1);
      }
    }
    const ranked = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const total = ranked.reduce((n, [, count]) => n + count, 0);
    query('.ex-tokenline').innerHTML =
      words
        .map(
          (word, i) =>
            `<span class="${i < words.length - width ? 'ex-token-inactive' : 'ex-token-active'}">${word}</span>`,
        )
        .join('') + '<b aria-hidden="true">→</b><span class="ex-token-next">?</span>';
    query('.ex-bars').innerHTML = ranked
      .map(
        ([word, count]) =>
          `<div class="ex-bar"><strong>${word}</strong><span><i style="width:${(100 * count) / total}%"></i></span><output>${Math.round((100 * count) / total)}%</output></div>`,
      )
      .join('');
    query('[data-likely]').textContent = 'Most likely: ' + ranked[0][0];
    query('[data-matches]').textContent =
      total + ' occurrences of “' + context.join(' ') + '” contribute to this distribution.';
  }
  query('[data-prompt]').addEventListener('change', render);
  query('[data-window]').addEventListener('change', render);
  render();
}

const available = {
  'June 7': ['09:00', '12:00'],
  'June 8': ['13:30', '15:00'],
};

function agent(container) {
  const panelEl = panel(
    container,
    'Step through one agent turn',
    'Book 30 minutes with Jo. Set the earliest start and tool budget, then advance a local replay of the model and host.',
    `<label class="ex-label">Earliest start (UTC)<select data-cutoff><option value="12:00">12:00</option><option value="13:00" selected>13:00</option><option value="16:00">16:00</option></select></label>
     <label class="ex-label">Tool-call budget<select data-budget><option value="2">2 calls</option><option value="4" selected>4 calls</option></select></label>
     <div class="ex-actions"><button data-next class="ex-button">Next decision <span aria-hidden="true">→</span></button><button data-reset class="ex-button ex-button-quiet">Reset</button></div>
     <div class="ex-readout" aria-live="polite"><span data-status></span><small data-balance></small></div>`,
    `<div class="ex-calendar" aria-label="Shared calendar"></div><ol class="ex-trace" aria-label="Conversation and tool trace"></ol>`,
  );
  const query = (s) => panelEl.querySelector(s);
  let trace, observed, booking, used, phase;
  function reset() {
    trace = [['User', 'Book a 30-minute meeting with Jo.']];
    observed = [];
    booking = null;
    used = 0;
    phase = 'clarify';
    render();
  }
  function render() {
    query('.ex-calendar').innerHTML = Object.keys(available)
      .map((day) => {
        const read = observed.includes(day);
        return `<div class="ex-day"><strong>${day}</strong><div>${
          read
            ? available[day]
                .map(
                  (slot) =>
                    `<span class="ex-slot ${booking && booking.day === day && booking.slot === slot ? 'is-booked' : ''}">${slot}${booking && booking.day === day && booking.slot === slot ? ' ✓' : ''}</span>`,
                )
                .join('')
            : '<span class="ex-unread">Awaiting lookup</span>'
        }</div></div>`;
      })
      .join('');
    query('.ex-trace').innerHTML = trace
      .map(([actor, s]) => `<li><span>${actor}</span><div>${s}</div></li>`)
      .join('');
    query('[data-balance]').textContent =
      used + ' of ' + query('[data-budget]').value + ' tool calls used';
    const latest = trace.at(-1);
    query('[data-status]').textContent =
      phase === 'done'
        ? booking
          ? 'Meeting booked'
          : 'No booking'
        : phase === 'clarify'
          ? 'Awaiting first decision'
          : latest[0] === 'Tool'
            ? 'Observation received'
            : 'Ready for next decision';
    query('[data-next]').disabled = phase === 'done';
    if (phase === 'done' && document.activeElement === query('[data-next]'))
      query('[data-reset]').focus();
  }
  function next() {
    const cutoff = query('[data-cutoff]').value;
    const budget = Number(query('[data-budget]').value);
    const candidate = observed
      .flatMap((day) => available[day].map((slot) => ({ day, slot })))
      .find((entry) => entry.slot >= cutoff);
    if (phase === 'clarify') {
      trace.push(
        ['Model', 'Which days and times work for you?'],
        ['User', `June 7 or 8, at or after ${cutoff} UTC. Pick the earliest shared opening.`],
      );
      phase = 'act';
    } else if (phase === 'act') {
      if (booking) {
        trace.push(['Model', `Booked 30 minutes with Jo on ${booking.day} at ${booking.slot} UTC.`]);
        phase = 'done';
      } else if (observed.length === 2 && !candidate) {
        trace.push([
          'Model',
          `Neither day has a shared opening at or after ${cutoff}. Can you offer another date?`,
        ]);
        phase = 'done';
      } else if (used >= budget) {
        const message = candidate
          ? `I found ${candidate.day} at ${candidate.slot} UTC but the tool budget expired before I could book it.`
          : 'The tool budget expired before I could verify a qualifying slot.';
        trace.push(['Model', message]);
        phase = 'done';
      } else if (candidate) {
        booking = candidate;
        used++;
        trace.push(
          ['Model', `book_meeting("${candidate.day}", "${candidate.slot}")`],
          ['Tool', `Stored booking for ${candidate.day} at ${candidate.slot} UTC.`],
        );
      } else {
        const day = Object.keys(available)[observed.length];
        observed.push(day);
        used++;
        trace.push(
          ['Model', `available_slots("${day}")`],
          ['Tool', available[day].join(' and ') + ' UTC.'],
        );
      }
    }
    render();
  }
  query('[data-next]').addEventListener('click', next);
  query('[data-reset]').addEventListener('click', reset);
  query('[data-cutoff]').addEventListener('change', reset);
  query('[data-budget]').addEventListener('change', reset);
  reset();
}

function peers(container) {
  const panelEl = panel(
    container,
    'Coordinate three availability checks',
    'Find a June 8 opening for the organizer, Jo, and the room. Compare a central coordinator with workers that exchange results only with their neighbors.',
    `<label class="ex-label">Coordination<select data-topology><option value="hub">Central coordinator</option><option value="local">Neighbor exchange</option></select></label>
     <label class="ex-label">Room calendar<select data-scenario><option value="normal">On time</option><option value="missing">Worker times out</option><option value="clash">No common opening</option></select></label>
     <div class="ex-actions"><button data-run class="ex-button"></button><button data-reset class="ex-button ex-button-quiet">Reset</button></div>
     <div class="ex-readout" aria-live="polite"><span data-status></span><small data-detail></small></div>`,
    `<div class="ex-peer-list"></div><div class="ex-synthesis"><span aria-hidden="true">↳</span><div><strong></strong><p></p></div></div>`,
  );
  const query = (s) => panelEl.querySelector(s);
  const names = ['Organizer', 'Jo', 'Meeting room'];
  const calendars = [
    ['13:30', '15:00'],
    ['13:30', '15:00', '16:00'],
    ['15:00', '16:00'],
  ];
  let phase, states, round;
  const isLocal = () => query('[data-topology]').value === 'local';
  const intersection = (lists) =>
    lists[0].filter((time) => lists.slice(1).every((list) => list.includes(time)));

  function reset() {
    phase = 'ready';
    states = [];
    round = 0;
    render();
  }
  function readCalendars() {
    const scenario = query('[data-scenario]').value;
    states = calendars.map((slots, i) => {
      if (i === 2 && scenario === 'missing') return null;
      return { slots: i === 2 && scenario === 'clash' ? ['16:00'] : slots, heard: new Set([i]) };
    });
    phase = 'collected';
  }
  function exchange() {
    // A simultaneous round reads only the previous round's messages.
    const previous = states;
    states = previous.map((state, i) => {
      if (!state) return null;
      const neighbors = previous
        .slice(Math.max(0, i - 1), Math.min(i + 2, previous.length))
        .filter(Boolean);
      return {
        slots: intersection(neighbors.map((n) => n.slots)),
        heard: new Set(neighbors.flatMap((n) => [...n.heard])),
      };
    });
    round++;
    if (states.every((state) => state && state.heard.size === names.length)) phase = 'done';
    else if (
      states.includes(null) &&
      states.every((s, i) => !s || s.heard.size === previous[i].heard.size)
    )
      phase = 'retry';
  }
  function render() {
    const local = isLocal();
    const peerList = query('.ex-peer-list');
    peerList.classList.toggle('ex-neighbors', local);
    peerList.innerHTML = names
      .map((name, i) => {
        const state = states[i];
        let details = '<span class="ex-worker-idle">Ready</span>';
        if (phase !== 'ready') {
          details =
            state === null
              ? '<span class="ex-worker-missing">Timed out</span>'
              : state.slots.length
                ? state.slots.map((t) => `<span class="ex-slot">${t}</span>`).join('')
                : '<span class="ex-unread">No shared slot</span>';
        }
        const seen = local && state ? `<small>Seen ${state.heard.size}/3 calendars</small>` : '';
        return `<div class="ex-worker"><strong>${name}</strong><div>${details}</div>${seen}</div>`;
      })
      .join('');
    let label = local ? 'Read local calendars →' : 'Dispatch workers →';
    let status = local ? 'Three local calendars' : 'Ready to dispatch';
    let hint = local
      ? 'Each worker initially knows its own openings.'
      : 'Three independent calendar checks.';
    let summary = local
      ? 'Organizer ↔ Jo ↔ Room. Each worker sends its current matches to its neighbors.'
      : 'Waiting for worker results.';
    if (phase === 'collected' && local) {
      label = 'Exchange round ' + (round + 1) + ' →';
      status = round ? 'Round ' + round + ' complete' : 'Local results ready';
      hint = 'Only neighbor messages travel in each round.';
      summary = round
        ? 'Each card shows its current local matches and how many calendars it has heard from.'
        : 'The three workers have read their own calendars.';
    } else if (phase === 'collected') {
      label = 'Combine results →';
      status = states.filter(Boolean).length + ' / 3 returned';
      hint = 'Compare the returned openings.';
      summary = 'Worker results are ready to combine.';
    } else if (phase === 'retry') {
      label = 'Retry room check →';
      status = 'Missing room result';
      hint = 'Retry the failed worker to fill the gap.';
      summary = local
        ? 'Room has sent no messages. The other workers know only two calendars.'
        : 'Cannot verify a shared opening while the room result is missing.';
    } else if (phase === 'done') {
      const common = local ? states[0].slots : intersection(states.map((s) => s.slots));
      label = 'Run again';
      status = common.length ? common.join(', ') + ' UTC' : 'No shared time';
      hint = local
        ? 'All three workers received all three calendars through neighbor messages.'
        : 'All three calendars have been compared.';
      summary = common.length ? 'Propose ' + common.join(', ') + ' UTC.' : 'Ask for another day.';
    }
    query('[data-run]').textContent = label;
    query('[data-status]').textContent = status;
    query('[data-detail]').textContent = hint;
    query('.ex-synthesis strong').textContent = local ? 'Peer agreement' : 'Coordinator';
    query('.ex-synthesis p').textContent = summary;
    query('.ex-synthesis').classList.toggle('is-complete', phase === 'done');
  }
  function advance() {
    if (phase === 'done') return reset();
    if (phase === 'ready') readCalendars();
    else if (phase === 'retry') {
      states[2] = { slots: calendars[2], heard: new Set([2]) };
      phase = 'collected';
    } else if (isLocal()) exchange();
    else phase = states.includes(null) ? 'retry' : 'done';
    render();
  }
  query('[data-run]').addEventListener('click', advance);
  query('[data-reset]').addEventListener('click', reset);
  query('[data-scenario]').addEventListener('change', reset);
  query('[data-topology]').addEventListener('change', reset);
  reset();
}

const chapters = [threshold, learn, language, agent, peers];

export function mountExhibit(container, index) {
  if (!(container instanceof Element)) throw new TypeError('mountExhibit needs a container element.');
  const mount = chapters[index];
  if (!mount) throw new RangeError('Exhibit index must be between 0 and 4.');
  mount(container);
}
