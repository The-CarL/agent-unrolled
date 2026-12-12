const commands = ["Cancel lunch, book dinner", "Book lunch, cancel dinner"];
const recurrence = [
  { name: "Plain recurrence", label: "RNN", factor: 0.60, className: "seq-plain" },
  { name: "LSTM cell", label: "LSTM", factor: 0.98, className: "seq-lstm" },
];
const maxGap = 12;

const meeting = [
  { token: "Book", query: [1, 0], key: [1, 0], value: 1 },
  { token: "dinner", query: [0, 2], key: [1, 1], value: 2 },
  { token: "with", query: [0, 1], key: [0, 0], value: 0 },
  { token: "Jo", query: [0, 2], key: [0, 2], value: 3 },
  { token: "Friday", query: [2, 0], key: [2, 0], value: 4 },
];

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function figure(container, kind, label) {
  const root = element("div", `seq-figure seq-${kind}`);
  root.setAttribute("role", "group");
  root.setAttribute("aria-label", label);
  container.replaceChildren(root);
  return root;
}

function choices(labels, groupLabel, selected, update) {
  const group = element("div", "seq-choices");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", groupLabel);
  const buttons = labels.map((label, index) => {
    const button = element("button", "seq-choice", label);
    button.type = "button";
    button.setAttribute("aria-pressed", String(index === selected));
    button.addEventListener("click", () => {
      buttons.forEach((item, i) => item.setAttribute("aria-pressed", String(i === index)));
      update(index);
    });
    group.append(button);
    return button;
  });
  return group;
}

function words(command) {
  return command.toLowerCase().match(/[a-z]+/g);
}

function counts(tokens) {
  const tally = new Map();
  for (const token of tokens) tally.set(token, (tally.get(token) ?? 0) + 1);
  return tally;
}

export function language(container) {
  const root = figure(container, "language", "Compare word-count and bigram representations");
  const toolbar = element("div", "seq-toolbar");
  const outcome = element("span", "seq-outcome");
  const inputs = element("div", "seq-command-pair");
  const diagram = element("div", "seq-feature-diagram");
  const readout = element("div", "seq-collision-readout");
  const distance = element("strong", "seq-collision-distance");
  const shared = element("strong", "seq-collision-shared");
  const distanceLabel = element("span", "", "L1 count distance");
  const sharedLabel = element("span", "", "Shared features");
  const distanceMetric = element("div", "seq-collision-metric");
  const sharedMetric = element("div", "seq-collision-metric");
  distanceMetric.append(distance, distanceLabel);
  sharedMetric.append(shared, sharedLabel);
  readout.append(distanceMetric, sharedMetric);
  readout.setAttribute("aria-live", "polite");
  const description = element("p", "seq-note");

  for (const command of commands) {
    const sentence = element("p", "seq-command");
    for (const [index, word] of command.split(" ").entries()) {
      const token = element("span", index % 2 === 0 ? "seq-action-word" : "", word);
      if (index > 0) sentence.append(" ");
      sentence.append(token);
    }
    inputs.append(sentence);
  }

  function featureChip([token, count]) {
    const chip = element("span", "seq-chip", token);
    chip.append(element("b", "seq-count", count));
    return chip;
  }

  function render(bigrams) {
    const [first, second] = commands.map((command) => {
      const tokens = words(command);
      const features = bigrams ? tokens.slice(1).map((token, i) => `${tokens[i]} ${token}`) : tokens.sort();
      return counts(features);
    });
    const left = [...first];
    const right = [...second];
    diagram.replaceChildren(...left.map((entry, index) => {
      const row = element("div", "seq-feature-row");
      const bridge = element("span", "seq-feature-bridge");
      bridge.setAttribute("aria-hidden", "true");
      row.classList.toggle("seq-feature-match", entry[0] === right[index][0] && entry[1] === right[index][1]);
      row.append(featureChip(entry), bridge, featureChip(right[index]));
      return row;
    }));
    const union = new Set([...first.keys(), ...second.keys()]);
    const difference = [...union].reduce((sum, key) => sum + Math.abs((first.get(key) ?? 0) - (second.get(key) ?? 0)), 0);
    distance.textContent = difference;
    shared.textContent = [...first.keys()].filter((key) => second.has(key)).length;
    outcome.textContent = difference ? "≠  Distinct vectors" : "=  Collision";
    description.textContent = bigrams
      ? "The three adjacent pairs from one command are absent in the other."
      : "Each word appears once in each command. Both commands become the same count vector.";
  }

  toolbar.append(choices(["Word counts", "Bigrams"], "Representation", 0, render), outcome);
  root.append(toolbar, inputs, diagram, readout, description);
  render(0);
}

function plotCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  const pixelWidth = Math.round(rect.width * ratio);
  const pixelHeight = Math.round(rect.height * ratio);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  const context = canvas.getContext("2d");
  const style = getComputedStyle(canvas);
  context.setTransform(canvas.width / rect.width, 0, 0, canvas.height / rect.height, 0, 0);
  context.clearRect(0, 0, rect.width, rect.height);
  return {
    context, width: rect.width, height: rect.height,
    accent: style.getPropertyValue("--seq-accent").trim(),
    muted: style.getPropertyValue("--seq-muted").trim(),
    line: style.getPropertyValue("--seq-line").trim(),
    mono: style.getPropertyValue("--seq-mono").trim(),
  };
}

function drawMemory(canvas, cursor) {
  const plot = plotCanvas(canvas);
  if (!plot) return;
  const { context, width, height, accent, muted, line, mono } = plot;
  const left = 30;
  const top = 15;
  const right = width - 47;
  const bottom = height - 26;
  const x = (step) => left + (right - left) * step / maxGap;
  const y = (strength) => bottom - (bottom - top) * strength;
  const completed = Math.floor(cursor);

  context.save();
  context.lineWidth = 1;
  context.strokeStyle = line;
  context.fillStyle = muted;
  context.font = `11px ${mono}`;
  context.textAlign = "right";
  context.textBaseline = "middle";
  for (const tick of [0, 0.25, 0.5, 0.75, 1]) {
    context.beginPath();
    context.moveTo(left, y(tick));
    context.lineTo(right, y(tick));
    context.stroke();
    if (tick % 0.5 === 0) context.fillText(tick.toFixed(1), left - 7, y(tick));
  }
  context.textAlign = "center";
  for (let step = 0; step <= maxGap; step += 1) {
    context.beginPath();
    context.moveTo(x(step), bottom);
    context.lineTo(x(step), bottom + 5);
    context.stroke();
    if (step % 3 === 0) context.fillText(step, x(step), height - 9);
  }

  context.strokeStyle = accent;
  context.globalAlpha = 0.54;
  context.setLineDash([3, 4]);
  context.beginPath();
  context.moveTo(x(cursor), top - 4);
  context.lineTo(x(cursor), bottom);
  context.stroke();
  context.setLineDash([]);

  recurrence.forEach(({ factor, label }, index) => {
    const isLstm = index === 1;
    const color = isLstm ? accent : muted;
    const start = factor ** completed;
    const end = factor ** (completed + 1);
    const strength = start + (cursor - completed) * (end - start);
    const trace = (last, lastHeight) => {
      context.beginPath();
      context.moveTo(x(0), y(1));
      for (let step = 1; step <= Math.floor(last); step += 1) context.lineTo(x(step), y(factor ** step));
      context.lineTo(x(last), y(lastHeight));
    };

    if (isLstm && cursor > 0) {
      const fill = context.createLinearGradient(0, top, 0, bottom);
      fill.addColorStop(0, accent);
      fill.addColorStop(1, "transparent");
      trace(cursor, strength);
      context.lineTo(x(cursor), bottom);
      context.lineTo(left, bottom);
      context.closePath();
      context.fillStyle = fill;
      context.globalAlpha = 0.18;
      context.fill();
    }

    context.strokeStyle = color;
    context.lineWidth = 1.2;
    context.globalAlpha = 0.37;
    trace(maxGap, factor ** maxGap);
    context.stroke();

    context.globalAlpha = 1;
    context.lineWidth = 2.8;
    context.lineJoin = "round";
    trace(cursor, strength);
    context.stroke();
    context.fillStyle = color;
    for (let step = 0; step <= maxGap; step += 1) {
      context.globalAlpha = step <= completed ? 0.9 : 0.25;
      context.beginPath();
      context.arc(x(step), y(factor ** step), step <= completed ? 2.15 : 1.55, 0, 2 * Math.PI);
      context.fill();
    }

    context.globalAlpha = 0.16;
    context.beginPath();
    context.arc(x(cursor), y(strength), 9, 0, 2 * Math.PI);
    context.fill();
    context.globalAlpha = 1;
    context.beginPath();
    context.arc(x(cursor), y(strength), 4.15, 0, 2 * Math.PI);
    context.fill();
    context.textAlign = "left";
    context.font = `600 11px ${mono}`;
    context.fillText(label, right + 8, y(factor ** maxGap));
  });
  context.restore();
}

export function memory(container) {
  const root = figure(container, "memory", "Compare how two recurrent states retain a word signal");
  const controls = element("div", "seq-memory-controls");
  const gapLabel = element("label", "seq-gap-label");
  const gapText = element("span", "seq-gap-text");
  const slider = element("input", "seq-gap-slider");
  slider.type = "range";
  slider.min = "0";
  slider.max = String(maxGap);
  slider.step = "1";
  slider.value = "6";
  slider.setAttribute("aria-label", "Neutral words between cancel and lunch");
  gapLabel.append(gapText, slider);
  controls.append(element("span", "seq-token seq-source-token", "cancel"), gapLabel, element("span", "seq-token", "lunch"));

  const canvas = element("canvas", "seq-memory-chart");
  canvas.setAttribute("aria-hidden", "true");
  const chartToolbar = element("div", "seq-toolbar seq-memory-toolbar");
  const chartLabel = element("span", "seq-chart-label", "Signal retained");
  const replay = element("button", "seq-play", "Replay");
  replay.type = "button";
  replay.setAttribute("aria-label", "Replay signal retention");
  chartToolbar.append(chartLabel, replay);
  const readout = element("div", "seq-memory-readout");
  readout.setAttribute("aria-live", "polite");
  const states = recurrence.map(({ name, factor, className }) => {
    const entry = element("div", `seq-state ${className}`);
    const key = element("span", "seq-state-key", name);
    const rule = element("span", "seq-state-rule", `× ${factor.toFixed(2)} per word`);
    const value = element("strong", "seq-state-value");
    entry.append(key, rule, value);
    readout.append(entry);
    return value;
  });

  const note = element("p", "seq-note", "Toy states with fixed multipliers. Both start at 1 on “cancel”. Each dot is one neutral word, and the marker shows what reaches “lunch”.");
  root.append(controls, chartToolbar, canvas, readout, note);

  let cursor = 6;
  let reported = -1;
  let frame = null;

  function show(position) {
    cursor = position;
    const step = Math.floor(position);
    if (step !== reported) {
      const gap = Number(slider.value);
      states.forEach((state, i) => { state.textContent = (recurrence[i].factor ** step).toFixed(4); });
      chartLabel.textContent = step === gap ? "Signal at lunch" : `Signal after ${step} of ${gap} words`;
      reported = step;
    }
    drawMemory(canvas, position);
  }

  function stop() {
    if (frame !== null) window.cancelAnimationFrame(frame);
    frame = null;
    replay.classList.remove("seq-playing");
    readout.setAttribute("aria-live", "polite");
  }

  function render() {
    stop();
    const gap = Number(slider.value);
    const text = `${gap} neutral ${gap === 1 ? "word" : "words"}`;
    gapText.textContent = text;
    slider.setAttribute("aria-valuetext", text);
    reported = -1;
    show(gap);
  }

  slider.addEventListener("input", render);
  function playSequence() {
    stop();
    const gap = Number(slider.value);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("reduced");
    if (gap === 0 || reduced) {
      show(gap);
      return;
    }
    const duration = 430 + 112 * gap;
    let started;
    readout.setAttribute("aria-live", "off");
    replay.classList.add("seq-playing");
    show(0);
    function tick(time) {
      started ??= time;
      const progress = Math.min((time - started) / duration, 1);
      if (progress === 1) stop();
      show(gap * progress);
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    }
    frame = window.requestAnimationFrame(tick);
  }
  replay.addEventListener("click", playSequence);
  const reveal = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    reveal.disconnect();
    if (!root.contains(document.activeElement)) playSequence();
  }, {threshold: .45});
  reveal.observe(canvas);
  const resize = new ResizeObserver(() => drawMemory(canvas, cursor));
  resize.observe(canvas);
  render();
  return () => {
    stop();
    reveal.disconnect();
    resize.disconnect();
  };
}

function vector(values) {
  return `[${values.join(", ")}]`;
}

function attentionWeights(queryIndex, causal) {
  const { query } = meeting[queryIndex];
  const scores = meeting.map(({ key }) => query[0] * key[0] + query[1] * key[1]);
  const logits = scores.map((score, index) => causal && index > queryIndex ? -Infinity : score / Math.SQRT2);
  const largest = Math.max(...logits);
  const exponents = logits.map((score) => Math.exp(score - largest));
  const denominator = exponents.reduce((total, value) => total + value, 0);
  return { scores, weights: exponents.map((value) => value / denominator) };
}

function drawAttention(canvas, selected, weights) {
  const plot = plotCanvas(canvas);
  if (!plot) return;
  const { context, width, height, accent, muted, line, mono } = plot;
  const column = width / (meeting.length + 1);
  const x = (index) => column * (index + 1.5);
  const origin = x(selected);
  const top = 15;
  const bottom = height - 13;

  context.save();
  context.strokeStyle = line;
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(column, top);
  context.lineTo(width, top);
  context.moveTo(column, bottom);
  context.lineTo(width, bottom);
  context.stroke();
  context.fillStyle = muted;
  context.font = `500 11px ${mono}`;
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.fillText("Query", 3, top);
  context.fillText("Keys", 3, bottom);

  const targets = weights.map((weight, index) => ({ weight, index })).sort((left, right) => left.weight - right.weight);
  for (const { weight, index } of targets) {
    if (weight === 0) continue;
    const end = x(index);
    context.strokeStyle = accent;
    context.globalAlpha = 0.29 + 0.7 * weight;
    context.lineWidth = 0.65 + 10 * weight;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(origin, top);
    context.bezierCurveTo(origin, top + height * 0.49, end, bottom - height * 0.49, end, bottom);
    context.stroke();
  }

  weights.forEach((weight, index) => {
    const end = x(index);
    context.globalAlpha = weight > 0 ? 0.5 + 0.5 * weight : 0.55;
    context.fillStyle = weight > 0 ? accent : muted;
    context.beginPath();
    context.arc(end, bottom, 2.3 + 4 * weight, 0, 2 * Math.PI);
    context.fill();
  });

  context.fillStyle = accent;
  context.globalAlpha = 0.18;
  context.beginPath();
  context.arc(origin, top, 11, 0, 2 * Math.PI);
  context.fill();
  context.globalAlpha = 1;
  context.beginPath();
  context.arc(origin, top, 4.7, 0, 2 * Math.PI);
  context.fill();
  context.restore();
}

export function attention(container) {
  const root = figure(container, "attention", "Calculate self-attention for a meeting request");
  const prompt = element("div", "seq-attention-prompt");
  const toolbar = element("div", "seq-toolbar seq-attention-toolbar");
  const queryLabel = element("span", "seq-query-vector");
  const mask = element("button", "seq-mask", "Causal mask");
  mask.type = "button";
  mask.setAttribute("aria-pressed", "false");
  const switchIcon = element("span", "seq-mask-switch");
  switchIcon.setAttribute("aria-hidden", "true");
  mask.append(switchIcon);
  const canvas = element("canvas", "seq-attention-graph");
  canvas.setAttribute("aria-hidden", "true");
  const table = element("table", "seq-attention-table");
  table.setAttribute("aria-label", "Key vectors, query-key scores, attention weights and scalar values");
  const header = table.createTHead().insertRow();
  const headings = ["Token", ...meeting.map(({ token }) => token)].map((label) => {
    const heading = element("th", "", label);
    heading.scope = "col";
    header.append(heading);
    return heading;
  });

  const body = table.createTBody();
  const [keys, dots, percentages, values] = ["Key", "q·k", "Weight", "Value"].map((label) => {
    const row = body.insertRow();
    const heading = element("th", "seq-key-name", label);
    heading.scope = "row";
    row.append(heading);
    return meeting.map(() => row.insertCell());
  });
  meeting.forEach(({ key, value }, index) => {
    keys[index].textContent = vector(key);
    percentages[index].className = "seq-attention-weight";
    values[index].textContent = value;
  });

  const calculation = element("div", "seq-attention-calculation");
  const terms = element("span", "seq-weighted-terms");
  const sum = element("strong", "seq-attention-sum");
  calculation.append(element("span", "seq-calculation-label", "Weighted sum"), terms, sum);
  const note = element("p", "seq-note");
  note.setAttribute("aria-live", "polite");

  let selected = 1;
  let causal = false;
  let weights;
  function render() {
    const { token, query } = meeting[selected];
    const result = attentionWeights(selected, causal);
    weights = result.weights;
    queryLabel.textContent = `q = ${vector(query)}`;
    percentages.forEach((cell, i) => {
      const masked = causal && i > selected;
      headings[i + 1].classList.toggle("seq-query-key", i === selected);
      cell.classList.toggle("seq-masked-key", masked);
      cell.style.setProperty("--seq-weight-level", `${60 * weights[i]}%`);
      cell.textContent = `${(100 * weights[i]).toFixed(1)}%`;
      dots[i].textContent = result.scores[i];
    });
    const contributions = weights.flatMap((weight, i) => weight > 0 ? [`${weight.toFixed(3)} × ${meeting[i].value}`] : []);
    terms.replaceChildren(...contributions.map((term, i) => element("span", "", i === 0 ? term : `+ ${term}`)));
    const value = weights.reduce((total, weight, i) => total + weight * meeting[i].value, 0);
    sum.textContent = `≈ ${value.toFixed(4)}`;
    note.textContent = causal && selected < meeting.length - 1
      ? `The mask sets scores after “${token}” to −∞ before softmax. Those weights are zero.`
      : "Toy vectors and scalar values. Softmax of q·k / √2 gives weights that sum to 1.";
    drawAttention(canvas, selected, weights);
  }

  prompt.append(element("span", "seq-prompt-label", "Query token"), choices(meeting.map(({ token }) => token), "Query token", selected, (index) => {
    selected = index;
    render();
  }));
  mask.addEventListener("click", () => {
    causal = !causal;
    mask.setAttribute("aria-pressed", String(causal));
    render();
  });
  toolbar.append(queryLabel, mask);
  root.append(prompt, toolbar, canvas, table, calculation, note);
  const resize = new ResizeObserver(() => drawAttention(canvas, selected, weights));
  resize.observe(canvas);
  render();
  return () => resize.disconnect();
}
