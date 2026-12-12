const end = "⟨end⟩";
const training = [
  "Book 30 minutes with Jo", "Book 15 minutes with Sam", "Book 60 minutes with Jo",
  "Book 45 minutes with Lee", "Book 30 minutes for Sam", "Book 15 minutes tomorrow",
  "Move my meeting to Monday", "Move my meeting to Friday", "Move the meeting to Tuesday",
  "Find a slot on Monday", "Find a slot on Tuesday", "Find a room on Friday",
];
const test = [
  "Book 60 minutes with Sam", "Move the meeting to Friday",
  "Find a room on Tuesday", "Book 15 minutes with Lee",
];

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function widget(container, label) {
  const figure = element("div", "sequence-figure");
  figure.setAttribute("role", "group");
  figure.setAttribute("aria-label", label);
  container.replaceChildren(figure);
  return figure;
}

function button(className, text) {
  const node = element("button", className, text);
  node.type = "button";
  return node;
}

function switcher(parent, titles, select) {
  const buttons = titles.map((title, i) => {
    const option = button("sq-mode", title);
    option.addEventListener("click", () => activate(i));
    parent.append(option);
    return option;
  });
  function activate(index) {
    buttons.forEach((option, i) => option.setAttribute("aria-pressed", String(i === index)));
    select(index);
  }
  activate(0);
}

function tally(counts, token) {
  counts.set(token, (counts.get(token) || 0) + 1);
}

function pairs(sentence) {
  const words = [...sentence.split(" "), end];
  return words.slice(1).map((target, i) => ({ previous: words[i], target }));
}

const overall = new Map();
const next = new Map();
for (const sentence of training) {
  for (const { previous, target } of pairs(sentence)) {
    tally(overall, target);
    if (!next.has(previous)) next.set(previous, new Map());
    tally(next.get(previous), target);
  }
}

function total(counts) {
  return [...counts.values()].reduce((a, b) => a + b, 0);
}

// Both models receive the first word. Add one count per possible next token.
function probability(counts, word) {
  return ((counts.get(word) || 0) + 1) / (total(counts) + overall.size);
}

const trials = test.map(sentence => pairs(sentence).map(({ previous, target }) => ({
  previous, target, unigram: probability(overall, target), bigram: probability(next.get(previous), target),
})));
const observations = trials.flat();
const meanLoss = model => -observations.reduce((sum, trial) => sum + Math.log2(trial[model]), 0) / observations.length;
const percent = value => (value * 100).toFixed(1) + "%";
const graphMax = Math.ceil(Math.max(...observations.flatMap(o => [o.unigram, o.bigram])) * 10) / 10;

function comparison(pane) {
  pane.innerHTML = `
    <div class="sq-label">Mean loss on ${observations.length} held-out predictions <span>↓ lower is better</span></div>
    <div class="sq-scores"></div>
    <div class="sq-plot-head"><span class="sq-label">Chance of the actual next token</span><button type="button" class="sq-test-next"></button></div>
    <div class="sq-sentence"></div>
    <div class="sq-plot">
      <div class="sq-axis" aria-hidden="true"></div>
      <div class="sq-plot-body"><div class="sq-gridlines" aria-hidden="true"></div>
        <div class="sq-points" role="group" aria-label="Inspect the models' predictions for a token"></div>
      </div>
    </div>
    <p class="sq-pick" aria-live="polite"></p>
    <details class="sq-details"><summary>Training text and scoring</summary><div class="sq-corpus"></div></details>`;
  const scores = pane.querySelector(".sq-scores");
  for (const [key, label, scope] of [["unigram", "Unigram", "Corpus-wide token counts"], ["bigram", "Bigram", "Counts after the previous token"]]) {
    const cell = element("div", "sq-score sq-" + key);
    const reading = element("div", "sq-reading", meanLoss(key).toFixed(2));
    reading.append(element("span", "", " bits/token"));
    cell.append(element("span", "sq-model-name", label), reading, element("small", "", scope));
    scores.append(cell);
  }
  pane.querySelector(".sq-axis").replaceChildren(...[graphMax, graphMax / 2, 0].map(v =>
    element("span", "", Math.round(v * 100) + "%")));
  const corpus = pane.querySelector(".sq-corpus");
  corpus.append(element("p", "", `Fit on ${training.length} short sentences. Given the first word, score every remaining token, including the end marker, in ${test.length} different sentences (${observations.length} predictions). Mean loss is the average of −log₂ P(actual token). Both models add one count to each of the ${overall.size} possible targets.`));
  const samples = element("ul", "");
  training.forEach(text => samples.append(element("li", "", text)));
  corpus.append(samples);

  let sample = 0;
  let position = 2;
  const nextTest = pane.querySelector(".sq-test-next");
  const points = pane.querySelector(".sq-points");
  function select(i) {
    const trial = trials[sample][i];
    position = i;
    [...points.children].forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
    const words = test[sample].split(" ");
    const sentence = pane.querySelector(".sq-sentence");
    sentence.replaceChildren();
    for (const [j, word] of [...words, end].entries()) {
      if (j) sentence.append(" ");
      sentence.append(element("span", j === i + 1 ? "sq-current" : j > i + 1 ? "sq-future" : "", word));
    }
    const count = next.get(trial.previous).get(trial.target) || 0;
    pane.querySelector(".sq-pick").textContent =
      `After “${trial.previous}”, “${trial.target}” occurred ${count} of ${total(next.get(trial.previous))} times in training. With smoothing, unigram assigns it ${percent(trial.unigram)} and bigram ${percent(trial.bigram)}.`;
  }
  function draw() {
    nextTest.textContent = `Example ${sample + 1}/${test.length} →`;
    nextTest.setAttribute("aria-label", `Show next test sentence, currently ${sample + 1} of ${test.length}`);
    points.replaceChildren();
    trials[sample].forEach((trial, i) => {
      const point = button("sq-point");
      point.setAttribute("aria-label", `Inspect ${trial.target} after ${trial.previous}. Unigram ${percent(trial.unigram)}, bigram ${percent(trial.bigram)}.`);
      const pair = element("span", "sq-bars");
      for (const key of ["unigram", "bigram"]) {
        const bar = element("i", "sq-bar sq-" + key);
        bar.style.height = percent(trial[key] / graphMax);
        pair.append(bar);
      }
      point.append(pair, element("span", "sq-tick", trial.target));
      point.addEventListener("click", () => select(i));
      points.append(point);
    });
    select(position);
  }
  nextTest.addEventListener("click", () => { sample = (sample + 1) % test.length; draw(); });
  draw();
}

function decoder(pane) {
  pane.innerHTML = `
    <div class="sq-label">Bigram context <span class="sq-count"></span></div>
    <div class="sq-prefix"></div>
    <div class="sq-scale"><span>Observed continuation</span><span>Count</span><span>Probability</span></div>
    <div class="sq-candidates" role="group" aria-label="Choose a next token"></div>
    <div class="sq-actions"></div>
    <p class="sq-caption"></p>`;
  const prefix = pane.querySelector(".sq-prefix"), choices = pane.querySelector(".sq-candidates");
  const append = button("sq-append"), reset = button("sq-reset", "Reset");
  pane.querySelector(".sq-actions").append(append, reset);
  const status = element("span", "sq-sr");
  status.setAttribute("role", "status"); pane.append(status);
  let tokens = ["Book", "30", "minutes"], selected;
  function choose(word) {
    selected = word;
    [...choices.children].forEach(b => b.setAttribute("aria-pressed", String(b.dataset.word === word)));
    append.textContent = `Append ${word} →`;
  }
  function draw() {
    const last = tokens.at(-1);
    prefix.replaceChildren();
    tokens.forEach((word, i) => {
      if (i) prefix.append(" ");
      prefix.append(element("span", i === tokens.length - 1 ? "sq-current" : "", word));
    });
    reset.disabled = tokens.length === 3;
    append.disabled = last === end;
    pane.querySelector(".sq-count").textContent = last === end ? "Sequence complete" : `Step ${tokens.length - 2}`;
    if (last === end) {
      [...choices.children].forEach(b => { b.disabled = true; });
      append.textContent = "End token reached";
      reset.focus();
      return;
    }
    const counts = next.get(last);
    const rows = [...counts].sort((a, b) => b[1] - a[1]);
    choices.replaceChildren();
    for (const [word, count] of rows) {
      const row = button("sq-choice"), p = probability(counts, word);
      row.dataset.word = word;
      row.setAttribute("aria-label", `${word}, observed ${count} times, probability ${percent(p)}`);
      const meter = element("span", "sq-meter", percent(p));
      meter.style.setProperty("--sq-fill", percent(p));
      row.append(element("span", "sq-word", word), element("span", "", count), meter);
      row.addEventListener("click", () => choose(word));
      choices.append(row);
    }
    choose(rows[0][0]);
    pane.querySelector(".sq-caption").textContent = `Choose a continuation seen after “${last}”. Add-one smoothing also reserves probability for the other ${overall.size - counts.size} vocabulary tokens.`;
  }
  append.addEventListener("click", () => {
    tokens.push(selected); draw(); status.textContent = `Appended ${tokens.at(-1)}.`;
  });
  reset.addEventListener("click", () => {
    tokens = ["Book", "30", "minutes"]; draw(); append.focus(); status.textContent = "Sequence reset.";
  });
  draw();
}

export function generation(container) {
  const figure = widget(container, "Compare next-token language models and generate with the fitted bigram model");
  const controls = element("div", "sq-switch");
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "Language model experiment");
  const measure = element("div", "sq-pane"), generate = element("div", "sq-pane");
  figure.append(controls, measure, generate);
  comparison(measure); decoder(generate);
  switcher(controls, ["Test predictions", "Generate tokens"], index => {
    measure.hidden = index !== 0; generate.hidden = index !== 1;
  });
}

const conversation = [
  { role: "user", content: "Book a 30-minute meeting with Jo." },
  { role: "assistant", content: "Which days and times work for you?" },
  { role: "user", content: "June 7 or 8, 2027, at or after 13:00 UTC. Pick the earliest time we are both free." },
];
const fields = [
  ["Attendee", "Jo", "Jo"], ["Duration", "30 min", "30-minute"],
  ["Dates", "June 7 or 8", "June 7 or 8, 2027"], ["Earliest", "13:00 UTC", "13:00 UTC"],
];
const replies = [
  "Who are you meeting, and for how long?",
  "You need 30 minutes with Jo on June 7 or 8 from 13:00 UTC onward. I need calendar access to check those times and book a meeting.",
];

export function chat(container) {
  const figure = widget(container, "Inspect which messages and meeting details reach the second call");
  figure.innerHTML = `
    <div class="sq-switch" role="group" aria-label="Messages to send"></div>
    <div class="sq-label">Conversation before the second reply</div>
    <div class="sq-sources"></div>
    <div class="sq-wires" aria-hidden="true">
      <svg viewBox="0 0 300 39" preserveAspectRatio="none">
        <path d="M50 0 V8 Q50 16 59 16 H137 Q150 16 150 30 V39"/>
        <path d="M150 0 V39"/>
        <path d="M250 0 V8 Q250 16 241 16 H163 Q150 16 150 30 V39"/>
      </svg>
    </div>
    <div class="sq-hub"></div>
    <div class="sq-rule"><span class="sq-label">Meeting details in the input</span><span class="sq-count"></span></div>
    <div class="sq-facts"></div>
    <div class="sq-rule"><span class="sq-label">Illustrative reply</span></div>
    <p class="sq-reply" aria-live="polite"></p>
    <details class="sq-details"><summary>Inspect the exact input</summary><pre class="sq-json"></pre></details>`;
  const sources = figure.querySelector(".sq-sources");
  const titles = ["Book with Jo", "Ask for dates", "June 7 or 8"];
  for (const [i, message] of conversation.entries()) {
    const source = element("div", "sq-source");
    source.append(element("small", "", message.role), element("strong", "", titles[i]), element("span", "sq-source-state"));
    sources.append(source);
  }
  switcher(figure.querySelector(".sq-switch"), ["Latest message", "With history"], index => {
    const payload = index === 0 ? conversation.slice(-1) : conversation;
    const wires = figure.querySelectorAll("path");
    [...sources.children].forEach((source, i) => {
      const sent = payload.includes(conversation[i]);
      source.classList.toggle("sq-sent", sent);
      source.lastElementChild.textContent = sent ? "Sent" : "Omitted";
      wires[i].classList.toggle("sq-sent", sent);
    });
    figure.querySelector(".sq-hub").textContent = `${payload.length} message${payload.length === 1 ? "" : "s"} sent`;
    const facts = figure.querySelector(".sq-facts");
    facts.replaceChildren();
    let present = 0;
    for (const [label, value, phrase] of fields) {
      const found = payload.some(m => m.content.includes(phrase));
      if (found) present++;
      const field = element("div", found ? "sq-fact sq-known" : "sq-fact");
      field.append(element("small", "", label), element("strong", "", found ? value : "Missing"));
      facts.append(field);
    }
    figure.querySelector(".sq-count").textContent = `${present}/${fields.length} present`;
    figure.querySelector(".sq-reply").textContent = replies[index];
    figure.querySelector(".sq-json").textContent = JSON.stringify(payload, null, 2);
  });
}
