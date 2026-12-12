const offers = rows => rows.map(([name, x, y, accepted]) => ({ name, x, y, accepted }));

export const meetings = offers([
  ["Jo", 2, 30, true], ["Planning", 3, 45, true], ["Research", 4, 60, true],
  ["Onboarding", 5, 45, true], ["Sync", 6, 60, true], ["Review", 8, 75, true],
  ["Budget", 8, 90, false], ["Strategy", 10, 90, true], ["Workshop", 12, 120, false],
  ["Staff", 10, 120, false], ["Prep", 2, 60, false], ["Demo", 4, 90, false],
  ["Handoff", 6, 90, false], ["Retro", 12, 90, true],
]);

const heldOut = offers([
  ["Pilot", 3, 30, true], ["Design", 5, 70, true], ["Hiring", 7, 75, true],
  ["Expansion", 9, 85, true], ["Operations", 11, 100, false], ["Pairing", 2, 45, true],
  ["Staffing", 7, 95, false], ["Summit", 11, 115, false],
]);

const green = "#80e3bd";
const purple = "#bbaaff";
const gold = "#ffc66d";
const coral = "#ff8277";
const groupColors = [purple, green, gold, "#96b9ff"];
const bounds = { left: 1, right: 13, bottom: 15, top: 135 };
const xTicks = [2, 4, 6, 8, 10, 12];
const yTicks = [30, 60, 90, 120];
const sum = values => values.reduce((total, value) => total + value, 0);
const mean = values => sum(values) / values.length;
const cap = (value, low, high) => Math.max(low, Math.min(high, value));
const lerp = (from, to, progress) => from + (to - from) * progress;

function fitLine(rows) {
  const xMean = mean(rows.map(row => row.x));
  const yMean = mean(rows.map(row => row.y));
  const slope = sum(rows.map(({ x, y }) => (x - xMean) * (y - yMean)))
    / sum(rows.map(({ x }) => (x - xMean) ** 2));
  return x => yMean + slope * (x - xMean);
}

function impurity(rows) {
  const accepted = rows.filter(row => row.accepted).length;
  return 2 * accepted * (rows.length - accepted) / rows.length;
}

export function fitTree(rows, depth = 2) {
  const yes = rows.filter(row => row.accepted).length * 2 > rows.length;
  if (!depth) return { yes };
  let best;
  let cost = impurity(rows);
  for (const axis of ["x", "y"]) {
    const values = [...new Set(rows.map(row => row[axis]))].sort((a, b) => a - b);
    for (let i = 1; i < values.length; i++) {
      const cut = (values[i - 1] + values[i]) / 2;
      const left = rows.filter(row => row[axis] <= cut);
      const right = rows.filter(row => row[axis] > cut);
      const score = impurity(left) + impurity(right);
      if (score < cost - 1e-10) {
        cost = score;
        best = { axis, cut, left, right };
      }
    }
  }
  if (!best) return { yes };
  return {
    axis: best.axis, cut: best.cut,
    left: fitTree(best.left, depth - 1), right: fitTree(best.right, depth - 1),
  };
}

export function classifyTree(node, point) {
  while (node.axis) node = point[node.axis] <= node.cut ? node.left : node.right;
  return node.yes;
}

function fitSvm(rows, penalty) {
  const features = rows.map(row => ({ x: row.x / 4, y: row.y / 30 }));
  const labels = rows.map(row => row.accepted ? 1 : -1);
  const alpha = rows.map(() => 0);
  const weight = { x: 0, y: 0 };
  const dot = point => weight.x * point.x + weight.y * point.y;

  // Two-coordinate dual ascent preserves the zero sum of alpha × label.
  for (let sweep = 0; sweep < 1000; sweep++) {
    let largest = 0;
    for (let i = 0; i < rows.length - 1; i++) {
      for (let j = i + 1; j < rows.length; j++) {
        const sign = labels[i] * labels[j];
        const dx = features[i].x - features[j].x;
        const dy = features[i].y - features[j].y;
        const gain = (1 - labels[i] * dot(features[i])) - sign * (1 - labels[j] * dot(features[j]));
        const low = Math.max(-alpha[i], sign === 1 ? alpha[j] - penalty : -alpha[j]);
        const high = Math.min(penalty - alpha[i], sign === 1 ? alpha[j] : penalty - alpha[j]);
        const delta = cap(gain / (dx * dx + dy * dy), low, high);
        alpha[i] += delta;
        alpha[j] -= sign * delta;
        weight.x += labels[i] * delta * dx;
        weight.y += labels[i] * delta * dy;
        largest = Math.max(largest, Math.abs(delta));
      }
    }
    if (largest < 1e-9) break;
  }
  const free = alpha.flatMap((value, i) => value > 1e-6 && value < penalty - 1e-6 ? [i] : []);
  const bias = mean(free.map(i => labels[i] - dot(features[i])));
  return {
    score: point => bias + dot({ x: point.x / 4, y: point.y / 30 }),
    boundary: (x, score = 0) => (score - bias - weight.x * x / 4) / (weight.y / 30),
    support: new Set(alpha.flatMap((value, i) => value > 1e-6 ? [i] : [])),
  };
}

const predictMinutes = fitLine(meetings);
const meetingMean = mean(meetings.map(row => row.y));
const predictMean = () => meetingMean;
const tree = fitTree(meetings, 2);
const svm = fitSvm(meetings, 2);
const acceptSvm = point => svm.score(point) >= 0;
const majority = meetings.filter(row => row.accepted).length * 2 > meetings.length;

function el(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function button(text, action) {
  const element = el("button", "clx-button", text);
  element.type = "button";
  element.addEventListener("click", action);
  return element;
}

function animator(duration = 520) {
  let frame;
  return (update, immediate = false) => {
    cancelAnimationFrame(frame);
    if (immediate) return update(1);
    const start = performance.now();
    const paint = time => {
      const reduced = document.documentElement.classList.contains("reduced")
        || matchMedia("(prefers-reduced-motion: reduce)").matches;
      const progress = reduced ? 1 : cap((time - start) / duration, 0, 1);
      update(1 - (1 - progress) ** 3);
      if (progress < 1) frame = requestAnimationFrame(paint);
    };
    paint(start);
  };
}

function shell(container, kind) {
  const section = el("section", `clx clx-${kind}`);
  container.append(section);
  return section;
}

function liveText(className) {
  const output = el("output", className);
  output.setAttribute("aria-live", "polite");
  output.setAttribute("aria-atomic", "true");
  return output;
}

function legendItem(text, marker, color) {
  const item = el("span", "clx-key");
  const symbol = el("i", `clx-symbol clx-symbol-${marker}`);
  symbol.style.setProperty("--clx-color", color);
  symbol.setAttribute("aria-hidden", "true");
  item.append(symbol, text);
  return item;
}

function frame(width, height) {
  const left = 43, right = width - 12, top = 16, bottom = height - 43;
  return {
    left, right, top, bottom,
    x: value => left + (value - bounds.left) / (bounds.right - bounds.left) * (right - left),
    y: value => bottom - (value - bounds.bottom) / (bounds.top - bounds.bottom) * (bottom - top),
    unproject: (x, y) => ({
      x: bounds.left + cap((x - left) / (right - left), 0, 1) * (bounds.right - bounds.left),
      y: bounds.bottom + cap((bottom - y) / (bottom - top), 0, 1) * (bounds.top - bounds.bottom),
    }),
  };
}

function line(ctx, a, b, color, width = 1, dash = []) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(...b);
  ctx.stroke();
  ctx.setLineDash([]);
}

function mark(ctx, x, y, color, radius = 4, stroke = false) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  if (stroke) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else {
    ctx.fillStyle = color;
    ctx.fill();
  }
}

function annotate(ctx, plot, text, x, y, color) {
  ctx.save();
  ctx.font = "bold 10px monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const width = ctx.measureText(text).width;
  x = cap(x, plot.left + 4, plot.right - width - 5);
  y = cap(y, plot.top + 7, plot.bottom - 7);
  ctx.fillStyle = "#0a0b14ee";
  ctx.fillRect(x - 3, y - 6, width + 6, 12);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function axes(ctx, plot) {
  ctx.font = "11px monospace";
  ctx.fillStyle = "#adaec6";
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  for (const tick of yTicks) {
    const y = plot.y(tick);
    line(ctx, [plot.left, y], [plot.right, y], "#ffffff14");
    ctx.fillText(String(tick), plot.left - 7, y);
  }
  ctx.textAlign = "center";
  for (const tick of xTicks) {
    const x = plot.x(tick);
    line(ctx, [x, plot.top], [x, plot.bottom], "#ffffff10");
    ctx.fillText(String(tick), x, plot.bottom + 12);
  }
  line(ctx, [plot.left, plot.top], [plot.left, plot.bottom], "#ffffff38");
  line(ctx, [plot.left, plot.bottom], [plot.right, plot.bottom], "#ffffff38");
  ctx.fillText("Attendees", (plot.left + plot.right) / 2, plot.bottom + 30);
  ctx.textAlign = "left";
  ctx.fillText("Min", 8, plot.top - 3);
}

function makePlot(container, label, paint, interaction) {
  const canvas = el("canvas", "clx-canvas");
  canvas.setAttribute("aria-label", label);
  canvas.setAttribute("role", interaction ? "group" : "img");
  canvas.append(document.createTextNode(label));
  container.append(canvas);
  let plot;
  const draw = () => {
    const rect = canvas.getBoundingClientRect();
    const width = rect.width, height = rect.height;
    if (!width || !height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const pixelsX = Math.round(width * ratio), pixelsY = Math.round(height * ratio);
    if (canvas.width !== pixelsX) canvas.width = pixelsX;
    if (canvas.height !== pixelsY) canvas.height = pixelsY;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    plot = frame(width, height);
    axes(ctx, plot);
    ctx.save();
    ctx.beginPath();
    ctx.rect(plot.left, plot.top, plot.right - plot.left, plot.bottom - plot.top);
    ctx.clip();
    paint(ctx, plot);
    ctx.restore();
  };
  const observation = new ResizeObserver(draw);
  observation.observe(canvas);

  if (interaction) {
    canvas.tabIndex = 0;
    canvas.classList.add("clx-direct");
    const choose = event => {
      if (!plot) return;
      const rect = canvas.getBoundingClientRect();
      interaction.choose(plot.unproject(event.clientX - rect.left, event.clientY - rect.top));
    };
    canvas.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      choose(event);
    });
    canvas.addEventListener("pointermove", event => {
      if (canvas.hasPointerCapture(event.pointerId)) choose(event);
    });
    canvas.addEventListener("keydown", event => {
      if (interaction.move(event.key)) event.preventDefault();
    });
  }
  draw();
  return draw;
}

export function regression(container) {
  const section = shell(container, "regression");
  const readout = liveText("clx-reading");
  const bar = el("div", "clx-heading-row");
  const detail = el("span", "clx-small", `Jo · 30 min observed, ${predictMinutes(2).toFixed(1)} min fitted`);
  const foot = el("div", "clx-foot");
  const animate = animator();
  let fitted = true, mix = 0, touched = false;
  let attendees = 7;
  const toggle = button("Show flat mean", () => {
    fitted = !fitted;
    touched = true;
    toggle.textContent = fitted ? "Show flat mean" : "Show fitted line";
    animateTo(fitted ? 1 : 0);
    update(attendees);
  });
  bar.append(readout, toggle);
  section.append(bar);
  const estimate = x => lerp(meetingMean, predictMinutes(x), mix);

  const draw = makePlot(section, "Least-squares meeting duration plot. Use left and right arrow keys to select an attendee count.", (ctx, plot) => {
    const bottomLine = plot.y(meetingMean);
    line(ctx, [plot.left, bottomLine], [plot.right, bottomLine], "#adaec6a3", 1.45, [5, 4]);
    line(ctx, [plot.left, plot.y(estimate(bounds.left))],
      [plot.right, plot.y(estimate(bounds.right))], fitted ? purple : "#bbaaffb5", 2.3);
    for (const row of meetings) mark(ctx, plot.x(row.x), plot.y(row.y), "#adaec675", 3.4);
    for (const row of heldOut) {
      const x = plot.x(row.x), y = plot.y(row.y);
      line(ctx, [x, y], [x, plot.y(estimate(row.x))], "#ffc66dce", 1.75);
      mark(ctx, x, y, "#0a0b14", 4.6);
      mark(ctx, x, y, gold, 3.6, true);
    }
    const pilot = heldOut[0];
    annotate(ctx, plot, `Pilot: ${Math.abs(estimate(pilot.x) - pilot.y).toFixed(0)} min off`,
      plot.x(pilot.x) + 8, plot.y(pilot.y) - 7, gold);
    annotate(ctx, plot, "Training mean", plot.right - 91, bottomLine + 9, "#adaec6");
    if (mix > 0.6) {
      annotate(ctx, plot, "Fitted line", plot.right - 76, plot.y(estimate(12)) - 14, purple);
    }
    const jo = meetings[0];
    mark(ctx, plot.x(jo.x), plot.y(jo.y), green, 4.6);
    annotate(ctx, plot, "Jo", plot.x(jo.x) + 7, plot.y(jo.y) + 10, green);
    const x = plot.x(attendees), y = plot.y(estimate(attendees));
    line(ctx, [x, plot.bottom], [x, y], "#bbaaffb3", 1.2, [2, 4]);
    mark(ctx, x, y, "#0a0b14", 7);
    mark(ctx, x, y, purple, 5, true);
  }, {
    choose: point => update(Math.round(point.x)),
    move: key => {
      if (key === "ArrowLeft") update(attendees - 1);
      else if (key === "ArrowRight") update(attendees + 1);
      else return false;
      return true;
    },
  });

  function animateTo(target) {
    const start = mix;
    animate(progress => {
      mix = lerp(start, target, progress);
      draw();
    });
  }

  function update(count) {
    attendees = cap(count, 1, 13);
    const prediction = fitted ? predictMinutes(attendees) : meetingMean;
    const result = `${attendees} ${attendees === 1 ? "attendee" : "attendees"} → ${prediction.toFixed(1)} min estimated`;
    if (readout.textContent !== result) readout.textContent = result;
    draw();
  }
  const mae = predict => mean(heldOut.map(row => Math.abs(predict(row.x) - row.y)));
  const results = [["Training mean", mae(predictMean), "#adaec6"], ["Least squares", mae(predictMinutes), purple]];
  const ceiling = Math.max(...results.map(([, value]) => value));
  const comparison = el("div", "clx-eval");
  comparison.append(el("span", "clx-eval-title", `Mean absolute error · ${heldOut.length} held-out offers`));
  for (const [label, value, color] of results) {
    const row = el("div", "clx-error-row");
    const track = el("span", "clx-error-track");
    const fill = el("i");
    fill.style.cssText = `width:${value / ceiling * 100}%;background:${color}`;
    track.append(fill);
    row.append(el("span", "", label), track, el("strong", "", `${value.toFixed(1)} min`));
    comparison.append(row);
  }
  foot.append(legendItem("Held-out point and miss", "ring", gold), detail);
  section.append(foot, comparison, el("p", "clx-hint", "Move along the plot to estimate another duration."));
  const reveal = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    reveal.disconnect();
    if (!touched) animateTo(1);
  }, { threshold: 0.3 });
  reveal.observe(section);
  update(attendees);
}

function treeRegions(ctx, plot, node, area) {
  if (!node.axis) {
    ctx.fillStyle = node.yes ? "#80e3bd10" : "#f2a1ad0e";
    ctx.fillRect(plot.x(area.left), plot.y(area.top), plot.x(area.right) - plot.x(area.left), plot.y(area.bottom) - plot.y(area.top));
    return;
  }
  if (node.axis === "x") {
    treeRegions(ctx, plot, node.left, { ...area, right: node.cut });
    treeRegions(ctx, plot, node.right, { ...area, left: node.cut });
    line(ctx, [plot.x(node.cut), plot.y(area.bottom)], [plot.x(node.cut), plot.y(area.top)], purple, 1.4);
  } else {
    treeRegions(ctx, plot, node.left, { ...area, top: node.cut });
    treeRegions(ctx, plot, node.right, { ...area, bottom: node.cut });
    line(ctx, [plot.x(area.left), plot.y(node.cut)], [plot.x(area.right), plot.y(node.cut)], purple, 1.4);
  }
}

function svmRegions(ctx, plot) {
  const left = plot.y(svm.boundary(bounds.left));
  const right = plot.y(svm.boundary(bounds.right));
  ctx.fillStyle = "#f2a1ad0c";
  ctx.fillRect(plot.left, plot.top, plot.right - plot.left, plot.bottom - plot.top);
  ctx.fillStyle = "#80e3bd0e";
  ctx.beginPath();
  ctx.moveTo(plot.left, left);
  ctx.lineTo(plot.right, right);
  ctx.lineTo(plot.right, plot.bottom);
  ctx.lineTo(plot.left, plot.bottom);
  ctx.fill();
  for (const margin of [-1, 0, 1]) {
    line(ctx, [plot.left, plot.y(svm.boundary(bounds.left, margin))],
      [plot.right, plot.y(svm.boundary(bounds.right, margin))], purple,
      margin === 0 ? 1.9 : 1.1, margin === 0 ? [] : [4, 4]);
  }
}

function crosses(ctx, x, y, color) {
  line(ctx, [x - 3, y - 3], [x + 3, y + 3], color, 1.65);
  line(ctx, [x + 3, y - 3], [x - 3, y + 3], color, 1.65);
}

function heldOutMark(ctx, plot, row, correct) {
  const x = plot.x(row.x), y = plot.y(row.y);
  const color = correct ? green : coral;
  mark(ctx, x, y, "#0a0b14", 6.5);
  mark(ctx, x, y, color, 6, true);
  if (correct) {
    line(ctx, [x - 2.6, y + 0.4], [x - 0.4, y + 2.2], color, 1.5);
    line(ctx, [x - 0.4, y + 2.2], [x + 3.2, y - 2], color, 1.5);
  } else {
    crosses(ctx, x, y, color);
    annotate(ctx, plot, row.name, x + 11, y - 10, color);
  }
}

function accuracyComparison() {
  const evaluation = el("div", "clx-eval");
  const grid = el("div", "clx-accuracy");
  const models = [[majority ? "Always accept" : "Always decline", () => majority],
    ["Decision tree", point => classifyTree(tree, point)], ["Linear SVM", acceptSvm]];
  evaluation.append(el("span", "clx-eval-title", `Correct on ${heldOut.length} held-out offers`), grid);
  for (const [name, predict] of models) {
    const cell = el("div", "clx-accuracy-cell");
    const heading = el("div", "clx-accuracy-heading");
    const marks = el("div", "clx-accuracy-marks");
    const outcomes = heldOut.map(row => predict(row) === row.accepted);
    heading.append(el("span", "", name), el("strong", "", `${outcomes.filter(Boolean).length}/${heldOut.length}`));
    outcomes.forEach((right, i) => {
      const mark = el("span", right ? "clx-test-right" : "clx-test-wrong");
      mark.title = `${heldOut[i].name} · ${right ? "correct" : "missed"}`;
      marks.append(mark);
    });
    marks.setAttribute("aria-hidden", "true");
    cell.append(heading, marks);
    grid.append(cell);
  }
  return evaluation;
}

export function classifiers(container) {
  const section = shell(container, "classifiers");
  const count = liveText("clx-reading");
  const pair = el("div", "clx-pair");
  const compareText = el("span", "clx-small");
  const legend = el("div", "clx-foot");
  const plots = [];
  let offer = { x: 9, y: 85 };
  section.append(count, pair);

  const choose = point => {
    offer = { x: cap(Math.round(point.x), 1, 13), y: cap(Math.round(point.y / 5) * 5, 15, 135) };
    render();
  };
  const move = key => {
    const offsets = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] };
    if (!(key in offsets)) return false;
    const [dx, dy] = offsets[key];
    choose({ x: offer.x + dx, y: offer.y + dy });
    return true;
  };

  for (const [name, method] of [["Decision tree", "tree"], ["Linear SVM", "svm"]]) {
    const panel = el("div", "clx-subplot");
    const header = el("div", "clx-plot-label");
    const result = liveText("clx-vote");
    header.append(el("span", "", name), result);
    panel.append(header);
    pair.append(panel);
    const draw = makePlot(panel, `${name} meeting acceptance plot. Use arrow keys to move the new offer.`, (ctx, plot) => {
      if (method === "tree") treeRegions(ctx, plot, tree, bounds);
      else svmRegions(ctx, plot);
      meetings.forEach((row, i) => {
        const x = plot.x(row.x), y = plot.y(row.y);
        if (method === "svm" && svm.support.has(i)) mark(ctx, x, y, "#bbaaffaf", 6.5, true);
        if (row.accepted) mark(ctx, x, y, "#80e3bdb0", 2.7);
        else crosses(ctx, x, y, "#f2a1ada0");
      });
      const predict = method === "tree" ? point => classifyTree(tree, point) : acceptSvm;
      for (const row of heldOut) heldOutMark(ctx, plot, row, predict(row) === row.accepted);
      if (method === "tree") {
        annotate(ctx, plot, `${tree.cut} min split`, plot.left + 5, plot.y(tree.cut) - 7, purple);
      } else {
        annotate(ctx, plot, "Score = 0", plot.x(3), plot.y(svm.boundary(3)) - 7, purple);
      }
      const x = plot.x(offer.x), y = plot.y(offer.y);
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x, y - 11);
      ctx.lineTo(x + 11, y);
      ctx.lineTo(x, y + 11);
      ctx.lineTo(x - 11, y);
      ctx.closePath();
      ctx.stroke();
    }, { choose, move });
    plots.push({ draw, result });
  }

  function render() {
    const treeVote = classifyTree(tree, offer);
    const svmVote = acceptSvm(offer);
    const label = `New offer · ${offer.x} ${offer.x === 1 ? "attendee" : "attendees"} · ${offer.y} min`;
    if (count.textContent !== label) count.textContent = label;
    [treeVote, svmVote].forEach((accepted, i) => {
      const plot = plots[i];
      const result = accepted ? "Accept" : "Decline";
      if (plot.result.textContent !== result) plot.result.textContent = result;
      plot.result.dataset.vote = result;
      plot.draw();
    });
    compareText.textContent = treeVote === svmVote ? "Models agree" : "Models disagree";
  }
  legend.append(legendItem("Training yes", "dot", "#80e3bdb0"), legendItem("Training no", "cross", "#f2a1ada0"),
    legendItem("Test correct", "check", green), legendItem("Test wrong", "cross", coral),
    legendItem("New offer", "diamond", gold), legendItem("Support vector", "ring", purple),
    legendItem("Margin", "dash", purple));
  const tail = el("div", "clx-tail");
  tail.append(el("span", "clx-hint", "Move the same offer on either plot."), compareText);
  section.append(legend, accuracyComparison(), tail);
  render();
}

function nearest(point, centers, scaled) {
  const distances = centers.map(center => distance(point, center, scaled));
  return distances.indexOf(Math.min(...distances));
}

function distance(a, b, scaled) {
  return ((a.x - b.x) / (scaled ? 4 : 1)) ** 2 + ((a.y - b.y) / (scaled ? 30 : 1)) ** 2;
}

function seedCenters(k, scaled) {
  const centers = [meetings[0]];
  while (centers.length < k) {
    const distances = meetings.map(point => distance(point, centers[nearest(point, centers, scaled)], scaled));
    centers.push(meetings[distances.indexOf(Math.max(...distances))]);
  }
  return centers;
}

function assigned(centers, scaled) {
  return meetings.map(point => nearest(point, centers, scaled));
}

function recenter(centers, groups) {
  return centers.map((center, i) => {
    const members = meetings.filter((_, j) => groups[j] === i);
    return members.length ? { x: mean(members.map(row => row.x)), y: mean(members.map(row => row.y)) } : center;
  });
}

function inertia(centers, groups, scaled) {
  return sum(meetings.map((row, i) => distance(row, centers[groups[i]], scaled)));
}

export function clusters(container) {
  const section = shell(container, "clusters");
  const tools = el("div", "clx-tools");
  const sizes = el("div", "clx-size");
  const readout = liveText("clx-reading");
  const counts = el("div", "clx-foot");
  const units = el("span", "clx-small");
  const objective = el("div", "clx-eval clx-inertia");
  const inertiaText = liveText("clx-inertia-reading");
  const inertiaBars = el("div", "clx-inertia-bars");
  const animate = animator(400);
  let k = 3, scaled = false;
  let centers, shown, groups, trajectories, trace, phase, moves;

  function reset() {
    animate(() => {}, true);
    centers = seedCenters(k, scaled);
    shown = centers;
    groups = assigned(centers, scaled);
    trajectories = centers.map(center => [center]);
    trace = [inertia(centers, groups, scaled)];
    phase = "move";
    moves = 0;
  }

  reset();
  const sizeButtons = [2, 3, 4].map(value => button(String(value), () => {
    if (value === k) return;
    k = value;
    reset();
    render();
  }));
  sizeButtons.forEach((control, i) => control.setAttribute("aria-label", `${i + 2} clusters`));
  sizes.append(el("span", "clx-small", "Clusters"), ...sizeButtons);
  const scale = button("Scale features", () => {
    scaled = !scaled;
    reset();
    render();
  });
  const advance = button("Move centers", () => {
    if (phase === "done") reset();
    else if (phase === "move") {
      const from = shown;
      centers = recenter(centers, groups);
      centers.forEach((center, i) => trajectories[i].push(center));
      trace.push(inertia(centers, groups, scaled));
      moves++;
      phase = "assign";
      animate(progress => {
        shown = centers.map((center, i) => ({
          x: lerp(from[i].x, center.x, progress), y: lerp(from[i].y, center.y, progress),
        }));
        draw();
      });
    } else {
      animate(() => { shown = centers; }, true);
      const next = assigned(centers, scaled);
      phase = next.every((group, i) => group === groups[i]) ? "done" : "move";
      groups = next;
      if (phase === "move") trace.push(inertia(centers, groups, scaled));
    }
    render();
  });
  advance.classList.add("clx-next");
  tools.append(sizes, scale, advance);
  section.append(tools, readout);
  const draw = makePlot(section, "K-means groups of the 14 historical meetings. Crosses show group centers.", (ctx, plot) => {
    trajectories.forEach((points, i) => {
      const color = groupColors[i];
      for (let j = 1; j < points.length; j++) {
        const a = points[j - 1], b = points[j];
        const x = plot.x(a.x), y = plot.y(a.y);
        line(ctx, [x, y], [plot.x(b.x), plot.y(b.y)], `${color}ae`, 1.65, [3, 3]);
        mark(ctx, x, y, `${color}ae`, 4.4, true);
      }
    });
    meetings.forEach((row, i) => {
      const group = groups[i];
      const center = shown[group];
      line(ctx, [plot.x(row.x), plot.y(row.y)], [plot.x(center.x), plot.y(center.y)], `${groupColors[group]}56`, 1);
      mark(ctx, plot.x(row.x), plot.y(row.y), groupColors[group], 4);
    });
    shown.forEach((center, i) => {
      const x = plot.x(center.x), y = plot.y(center.y), color = groupColors[i];
      mark(ctx, x, y, "#0a0b14", 7.5);
      line(ctx, [x - 5, y], [x + 5, y], color, 2.15);
      line(ctx, [x, y - 5], [x, y + 5], color, 2.15);
      annotate(ctx, plot, `${i + 1}`, x + 9, y - 5, color);
    });
  });
  const metric = el("div", "clx-metric");
  metric.append(el("span", "clx-eval-title", "Inertia · squared distance to assigned centers"), inertiaText);
  inertiaBars.setAttribute("aria-hidden", "true");
  objective.append(metric, inertiaBars);
  section.append(counts, objective, units);

  function render() {
    sizeButtons.forEach((control, i) => control.setAttribute("aria-pressed", String(i + 2 === k)));
    scale.setAttribute("aria-pressed", String(scaled));
    units.textContent = scaled ? "Distance uses attendees ÷ 4 and minutes ÷ 30." : "Distance uses raw attendees and minutes.";
    advance.textContent = phase === "move" ? "Move centers" : phase === "assign" ? "Reassign meetings" : "Restart";
    readout.textContent = phase === "done" ? `Stable after ${moves} ${moves === 1 ? "move" : "moves"}`
      : phase === "assign" ? `Centers moved · round ${moves}`
      : moves ? `Meetings reassigned · round ${moves}` : "Meetings assigned to starting centers";
    counts.replaceChildren(...centers.map((_, i) => {
      const count = groups.filter(group => group === i).length;
      return legendItem(`Group ${i + 1} · ${count}`, "dot", groupColors[i]);
    }));
    const format = value => value.toLocaleString("en-US", { maximumFractionDigits: scaled ? 3 : 1 });
    inertiaText.textContent = trace.length === 1 ? format(trace[0]) : `${format(trace[0])} → ${format(trace.at(-1))}`;
    inertiaBars.replaceChildren(...trace.map(value => {
      const bar = el("i");
      bar.style.height = `${Math.max(3, 100 * value / trace[0])}%`;
      bar.title = format(value);
      return bar;
    }));
    draw();
  }
  render();
}
