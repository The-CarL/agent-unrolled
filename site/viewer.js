// All content comes from recorded offline runs, including the Python source.
const $ = id => document.getElementById(id);
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const explain = {
  default: "Both June 7 slots are too early. The first eligible time is 13:30 on June 8.",
  earlier: "A new 13:30 opening on June 7 should win. Replay still books June 8.",
  removed: "June 8 still has 15:00, but the scripted booking requests the removed 13:30 slot.",
  none: "Neither day qualifies. The empty calendar looks right, but replay attempted an invalid booking.",
  failure: "The June 8 lookup timed out. Replay got the right row without seeing evidence that it was free.",
  budget: "Two reads used both actions. A live model could still reply, but the script demands a third action."
};
const cases = REPLAY.cases;
let run = cases[0], index = 0, timer;
const events = () => run.events.slice(0, index + 1);
const historyItems = () => events().flatMap(event => event.items);
const shortTime = id => id ? 'Jun ' + Number(id.slice(8, 10)) + ' · ' + id.slice(11, 16) : 'None';
const count = (amount, label) => amount + ' ' + label + (amount === 1 ? '' : 's');
const resultOf = event => JSON.parse(event.items.at(-1).output);
const argsOf = event => JSON.parse(event.items[0].arguments);

function labelFor(event, i) {
  if (event.kind === 'user') return i === 0 ? 'Goal' : 'Dates';
  if (event.kind === 'reply') return i === 1 ? 'Clarify' : 'Reply';
  if (event.kind === 'stop') return 'Stop';
  if (event.name === 'book_meeting') return 'Book';
  return 'Jun ' + Number(argsOf(event).day.slice(-2));
}

function describe(event) {
  const first = index === 0;
  if (event.kind === 'user') return first
    ? ['User input', 'Start with the goal', 'Jo and the duration are known. The host withholds calendar tools until the user supplies a time window.', event.text]
    : ['User input', 'Add the time constraint', 'The second turn keeps the first exchange. Python now offers the lookup and booking tools.', event.text];
  if (event.kind === 'reply' && index === 1)
    return ['Model reply', 'Ask for the missing dates', 'A text reply ends this turn. Control returns to the user, and the conversation stays in history.', event.text];
  if (event.kind === 'tool') {
    const result = resultOf(event), args = argsOf(event);
    const day = 'June ' + Number(args.day.slice(-2));
    if (event.name === 'available_slots') {
      const eligible = result.times?.filter(t => t >= '13:00');
      const detail = result.error ? 'The lookup fails. An error is an observation, but it does not establish that the slot is available.'
        : !result.times.length ? 'The calendar returned no openings. Was there a qualifying time on the other day?'
        : !eligible.length ? 'Both openings are before the 13:00 cutoff. The request is still open, so the model can check another day.'
        : 'Eligible from 13:00: ' + eligible.join(', ') + '. Compare this with the other day before accepting a booking.';
      return ['Tool read', 'Check ' + day, detail, 'available_slots("' + args.day + '") → ' + (result.error || JSON.stringify(result.times))];
    }
    return ['Tool write', result.error ? 'The calendar rejects the slot' : 'Write the meeting to SQLite',
      result.error || 'The calendar has changed. The tool returns a receipt before the assistant can confirm the meeting.',
      'book_meeting("' + args.day + '", "' + args.time + '") → ' + (result.meeting_id || 'rejected')];
  }
  return [event.kind === 'stop' ? 'Budget limit' : 'Model reply',
    run.passed ? 'Booking confirmed' : 'Check the outcome',
    event.text, (run.passed ? 'PASS · ' : 'FAIL · ') + explain[run.id]];
}

function renderCalendar(event) {
  $('days').replaceChildren();
  $('cutoff').hidden = index < 2;
  const focus = event.kind === 'tool' ? argsOf(event) : {};
  for (const [date, title] of [['2027-06-07', 'Mon, June 7'], ['2027-06-08', 'Tue, June 8']]) {
    const col = el('div');
    col.append(el('div', title, 'date'));
    const rows = event.slots.filter(row => row[0] === date);
    if (!rows.length) col.append(el('div', 'No openings', 'slot empty'));
    for (const [day, time, id] of rows) {
      const early = index >= 2 && time < '13:00';
      const slot = el('div', time, 'slot' + (id ? ' booked' : early ? ' early' : ''));
      if (focus.day === day && (!focus.time || focus.time === time)) slot.classList.add('focus');
      slot.append(el('small', id ? 'Booked' : early ? 'Too early' : 'Free'));
      col.append(slot);
    }
    $('days').append(col);
  }
}

function renderContext(event) {
  const history = historyItems();
  const active = ['user', 'tool'].includes(event.kind);
  $('summary').textContent = count(history.length, 'item') + ' · ' +
    (active ? count(event.remaining, 'action') + ' left' : event.kind === 'stop' ? 'Replay stopped' : 'Turn ended');
  $('items').replaceChildren();
  for (const item of history) {
    const message = el('div', undefined, 'message' + (event.items.includes(item) ? ' new' : ''));
    const isCall = item.type === 'function_call';
    if (item.call_id) {
      message.append(el('b', (isCall ? 'Call' : 'Result') + ' · ' + item.call_id));
      message.append(el('code', isCall ? item.name + '(' + item.arguments + ')' : item.output));
    } else {
      message.append(el('b', item.role === 'user' ? 'User' : 'Assistant'));
      message.append(item.role === 'user' ? item.content : item.content[0].text);
    }
    $('items').append(message);
  }
  $('items').scrollTop = $('items').scrollHeight;
}

// Locate excerpts by their actual statements, so source line numbers can move.
function renderSource(pre, full = false) {
  const event = run.events[index];
  const anchor = event.kind === 'user' ? 'messages.append({"role": "user"'
    : event.kind === 'reply' ? 'return {"kind": "reply"'
    : event.kind === 'stop' ? 'response = client.responses.create('
    : resultOf(event).error?.includes('TimeoutError') ? 'except Exception as error'
    : 'result = function(**args)';
  const source = REPLAY.source;
  const active = source.findIndex(line => line.includes(anchor));
  const start = full ? 0 : Math.max(0, Math.min(source.length - 10, active - 5));
  const slice = full ? source : source.slice(start, start + 10);
  const indent = Math.min(...slice.filter(s => s.trim()).map(s => s.search(/\S/)));
  pre.replaceChildren();
  slice.forEach((s, i) => {
    const row = el('span', undefined, 'line' + (i + start === active ? ' active' : ''));
    row.append(el('i', String(i + start + 1)));
    for (const token of s.slice(indent).split(/("[^"]*"|\b(?:def|for|in|if|else|try|except|raise|return|None|True|False|not|as|and|or)\b)/g)) {
      if (token) row.append(el('span', token, token.startsWith('"') ? 'literal' : /^\w+$/.test(token) ? 'key' : ''));
    }
    pre.append(row);
  });
  pre.scrollLeft = 0;
}

function render() {
  const event = run.events[index], last = index === run.events.length - 1;
  $('counter').textContent = (index + 1) + ' / ' + run.events.length;
  $('prev').disabled = $('restart').disabled = index === 0;
  $('next').disabled = last;
  if (last) pause();
  [...$('timeline').children].forEach((button, i) => {
    button.classList.toggle('past', i < index);
    if (i === index) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
  const [kind, title, explanation, observation] = describe(event);
  $('title').textContent = title;
  $('kind').textContent = kind;
  $('description').textContent = explanation;
  $('observed').className = last ? (run.passed ? 'good' : 'issue') : '';
  $('observed').replaceChildren(el(event.kind === 'tool' ? 'code' : 'span', observation));
  renderCalendar(event);
  renderContext(event);
  renderSource($('code'));
}

function selectRun(item, step = 0) {
  pause();
  run = item;
  $('scenario').value = run.id;
  $('timeline').replaceChildren();
  run.events.forEach((event, i) => {
    const button = el('button');
    button.append(el('span', i + 1), labelFor(event, i));
    button.onclick = () => go(i);
    $('timeline').append(button);
  });
  go(step);
}

function pause() {
  clearInterval(timer);
  timer = null;
  $('play').textContent = '▶ Play';
}

function go(step) {
  pause();
  index = Math.max(0, Math.min(step, run.events.length - 1));
  render();
}

function play() {
  if (timer) return pause();
  if (index === run.events.length - 1) go(0);
  $('play').textContent = 'Ⅱ Pause';
  timer = setInterval(() => { index += 1; render(); }, 3200);
}

function detail(title, ...nodes) {
  pause();
  $('detailTitle').textContent = title;
  $('content').replaceChildren(...nodes);
  $('detail').showModal();
  $('content').scrollTop = 0;
}
$('close').onclick = () => $('detail').close();
$('full').onclick = () => {
  const pre = el('pre', undefined, 'dark');
  renderSource(pre, true);
  detail('agent_unrolled/loop.py', pre);
  $('content').scrollTop = Math.max(0, pre.querySelector('.active').offsetTop - 215);
};
$('json').onclick = () => {
  const event = run.events[index];
  const pending = event.kind === 'user' || event.kind === 'tool';
  const data = pending ? {
    instructions: REPLAY.instructions,
    input: historyItems(),
    tools: event.remaining ? REPLAY.tools : []
  } : historyItems();
  detail(pending ? 'Next request · context fields' : 'Saved conversation · no next request',
    el('pre', JSON.stringify(data, null, 2)));
};
$('about').onclick = () => detail('How to read this trace',
  el('p', 'Play or step through the same two messages. The first turn has no tools. The second offers a shared calendar and a limited number of actions.'),
  el('p', 'Model decisions are scripted. The Python runner executed each lookup and booking against a fresh SQLite database. This page replays those records offline; it makes no API calls.'),
  el('p', 'The calendar shows the underlying data, including slots the model has not seen yet. The context shows what actually entered the conversation. Orange outlines mark the day or slot addressed by a tool.'),
  el('p', 'Compare runs to see why a plausible reply, a correct database row and a justified action are different tests. Use the arrow keys to step, Home or End to jump and Space to play or pause.'));
$('compare').onclick = () => {
  const table = el('table'), head = el('tr');
  for (const title of ['Scenario', 'Expected (UTC)', 'Stored (UTC)', 'Grade']) head.append(el('th', title));
  table.append(head);
  for (const item of cases) {
    const row = el('tr'), cell = el('td'), link = el('button', item.title + ' ↗', 'link');
    link.onclick = () => {
      $('detail').close();
      selectRun(item, item.events.length - 1);
    };
    cell.append(link);
    row.append(cell, el('td', shortTime(item.expected)),
      el('td', item.actual.map(shortTime).join(', ') || 'None'),
      el('td', item.passed ? 'Pass' : 'Fail', item.passed ? 'ok' : 'bad'));
    table.append(row);
  }
  detail('Compare all six runs',
    el('p', 'Select a scenario to inspect the outcome. The same script runs each time. The grade checks the stored meeting, attempted writes and lookup evidence, not the wording of the reply.'), table);
};

for (const item of cases) $('scenario').add(new Option(item.title, item.id));
$('scenario').onchange = e => selectRun(cases.find(item => item.id === e.target.value), index);
$('restart').onclick = () => go(0);
$('prev').onclick = () => go(index - 1);
$('next').onclick = () => go(index + 1);
$('play').onclick = play;
document.addEventListener('keydown', e => {
  if ($('detail').open || e.target.matches('select,pre') || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowRight') go(index + 1);
  else if (e.key === 'ArrowLeft') go(index - 1);
  else if (e.key === 'Home') go(0);
  else if (e.key === 'End') go(run.events.length - 1);
  else if (e.key === ' ' && !e.target.matches('button,a')) play();
  else return;
  e.preventDefault();
});
selectRun(run);
