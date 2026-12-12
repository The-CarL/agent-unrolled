// Vector diagrams for the earlier milestones. Positions are shared by the
// expanded drawing and the time axis, down to the points in the scatter plot.
import { meetings } from "./classical.js";

function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function blueprint(p) {
  const grid = { color: p.muted, width: 0.85, alpha: 0.21, flow: false };
  for (let i = 0; i <= 12; i++) p.line([90 + i * 60, 65], [90 + i * 60, 478], grid);
  for (let i = 0; i <= 8; i++) p.line([90, 76 + i * 50], [810, 76 + i * 50], grid);
  p.path(
    [
      [90, 52],
      [90, 476],
      [841, 476],
    ],
    { ...grid, width: 1.5, alpha: 0.55 },
  );
  for (let i = 0; i <= 60; i++) {
    const x = 90 + i * 12;
    p.line([x, 476], [x, i % 5 === 0 ? 486 : 481], { ...grid, alpha: 0.61 });
  }
}

function regression(p) {
  blueprint(p);
  // Centering the candidate lines on the observed mean lets readers see
  // how a change in slope redistributes the vertical errors.
  const mean = (field) => meetings.reduce((s, m) => s + m[field], 0) / meetings.length;
  const mx = mean("x"),
    my = mean("y");
  const sum = (fn) => meetings.reduce((s, m) => s + fn(m), 0);
  const slope = sum((m) => (m.x - mx) * (m.y - my)) / sum((m) => (m.x - mx) ** 2);
  const X = (x) => 90 + x * 56,
    Y = (y) => 476 - y * 3.18;
  const at = (x, b = slope) => [X(x), Y(my + b * (x - mx))];
  for (let j = -30; j <= 30; j++) {
    const b = slope + j * 0.125;
    p.line(at(0.1, b), at(13.2, b), { width: 0.8, alpha: 0.21 - 0.005 * Math.abs(j), flow: false });
  }
  for (const { x, y } of meetings) {
    const [u, v] = at(x);
    const h = Y(y) - v;
    p.box([u + Math.abs(h) / 2, v + h / 2], Math.abs(h), Math.abs(h), {
      fill: p.b,
      fillAlpha: 0.062,
      color: p.b,
      width: 1,
      alpha: 0.32,
      flow: false,
    });
    p.line([u, Y(y)], [u, v], { color: p.b, dash: [4, 5], width: 2, alpha: 0.86 });
  }
  p.line(at(0), at(13.35), { width: 4.5, alpha: 1, glow: 16 });
  for (const { x, y } of meetings) p.dot([X(x), Y(y)], 7.6);
  for (const x of [2, 4, 6, 8, 10, 12])
    p.text([X(x), 501], String(x), { size: 18, color: p.muted, mono: true });
  for (const y of [30, 60, 90, 120])
    p.text([72, Y(y)], String(y), { size: 18, color: p.muted, mono: true, align: "right" });
  p.text([90, 25], "Minutes", { size: 23, align: "left", color: p.muted });
  p.text([805, 532], "Guests", { size: 23, align: "right", color: p.muted });
  const point = at(7);
  p.ring(point, 15, { width: 2, alpha: 1, flow: false });
  p.dot(point, 6, p.ink);
  p.path(
    [
      [475, 209],
      [520, 62],
      [555, 62],
    ],
    { color: p.ink, alpha: 0.75, width: 1.25, flow: false },
  );
  p.text([565, 62], "79 min predicted", { size: 25, align: "left" });
  p.text([263, 211], "Error", { size: 22, color: p.b });
  p.path(
    [
      [263, 230],
      [263, 250],
      [207, 307],
    ],
    { color: p.b, width: 1.25, flow: false },
  );
}

function ngrams(p) {
  const choices = [
    ["lunch", 4],
    ["dinner", 3],
    ["time", 2],
    ["travel", 1],
  ];
  let n = 0;
  for (const [i, [word, count]] of choices.entries()) {
    const y = 88 + 129 * i;
    for (let j = 0; j < count; j++) {
      const offset = (n++ - 4.5) * 11;
      p.curve([215, 280 + offset], [435, 280 + offset], [457, y], [680, y + (j - (count - 1) / 2) * 13], {
        color: i === 0 ? p.a : p.b,
        alpha: 0.87,
        width: 4.2,
        glow: 5,
      });
    }
    p.dot([690, y], 9, i === 0 ? p.a : p.b);
    p.text([722, y - 9], word, { size: 30, align: "left" });
    p.text([722, y + 21], count * 10 + "%", {
      size: 20,
      align: "left",
      color: i === 0 ? p.a : p.b,
      mono: true,
    });
  }
  p.ring([147, 280], 88, { color: p.a, flow: false, alpha: 0.4 });
  p.ring([147, 280], 76, { color: p.a, fill: "#15191b", glow: 12, alpha: 0.9, flow: false });
  p.text([147, 279], "book", { size: 39 });
}

function perceptron(p) {
  const start = [132, 277],
    center = [460, 277],
    end = [759, 277];
  [1, 0, 1].forEach((x, i) => {
    const point = [start[0], 99 + i * 178];
    const y = point[1];
    p.line(point, center, { color: i === 1 ? p.b : p.a, width: [5, 2.3, 4][i], alpha: 0.8 });
    p.ring(point, 37, { fill: "#10171e", flow: false });
    p.text(point, String(x), { size: 30, mono: true });
    p.text([270, y + (1 - i) * 74 - 26], ["× 0.8", "× −0.3", "× 0.4"][i], {
      mono: true,
      color: i === 1 ? p.b : p.a,
    });
  });
  p.line(center, end, { width: 4, alpha: 0.9, glow: 8 });
  for (let r = 94; r <= 134; r += 8) p.ring(center, r, { alpha: (145 - r) / 90, width: 1, flow: false });
  p.ring(center, 82, { width: 2, fill: "#1a1a1c", flow: false, glow: 12 });
  p.text([460, 269], "1.2", { size: 43, weight: 600 });
  p.text([460, 305], "SUM", { size: 17, color: p.a, mono: true });
  p.text([628, 236], "≥ 1", { size: 25, color: p.a, mono: true });
  p.ring(end, 48, { color: p.b, fill: "#10171e", width: 2, glow: 14, flow: false });
  p.text(end, "1", { size: 35, color: p.b });
  p.text([757, 371], "Accept", { size: 25 });
}

function clusters(p) {
  const rand = random(44);
  const clouds = [
    [238, 212],
    [482, 376],
    [668, 156],
  ];
  const colors = [p.a, p.b, "#c2a2ff"];
  // Recompute the means so every cross lands exactly at its cluster center.
  for (const [i, [x, y]] of clouds.entries()) {
    const color = colors[i];
    const points = Array.from({ length: 54 }, () => {
      const a = rand() * Math.PI * 2,
        d = rand() ** 0.6;
      return [x + 167 * d * Math.cos(a), y + 125 * d * Math.sin(a)];
    });
    const center = [0, 1].map((axis) => points.reduce((s, q) => s + q[axis], 0) / points.length);
    const [u, v] = center;
    for (let r = 1; r <= 5; r++)
      p.ring(center, 30 * r, { color, width: 1, flow: false, alpha: 0.25 - 0.025 * r, dash: [2, 5] });
    for (const [j, q] of points.entries()) {
      p.line(q, center, { color, width: 1, alpha: 0.28, flow: j % 5 === 0 });
      p.dot(q, 3 + rand() * 2.7, color);
    }
    p.ring(center, 21, { color, fill: "#0b1018", flow: false, alpha: 1 });
    p.line([u - 10, v], [u + 10, v], { color, width: 3, alpha: 1, flow: false });
    p.line([u, v - 10], [u, v + 10], { color, width: 3, alpha: 1, flow: false });
  }
  p.text([83, 57], "Group A", { color: p.a, align: "left", size: 24 });
  p.text([500, 529], "Group B", { color: p.b, size: 24 });
  p.text([813, 305], "Group C", { color: colors[2], size: 24 });
}

function tree(p) {
  const root = [450, 84],
    next = [
      [250, 246],
      [650, 246],
    ];
  function branch([a, b], [x, y], highlight, label) {
    const c = highlight ? p.a : p.muted;
    p.curve([a, b + 30], [a, b + 120], [x, y - 120], [x, y - 35], {
      color: c,
      width: highlight ? 4 : 2,
      alpha: highlight ? 1 : 0.5,
      glow: highlight ? 7 : 0,
      arrow: true,
    });
    p.text([(a + x) / 2, (b + y) / 2], label, { color: c, mono: true, size: 20 });
  }
  next.forEach((q, i) => {
    branch(root, q, i === 0, i ? "No" : "Yes");
    [-1, 1].forEach((d, k) => {
      const x = q[0] + d * 99;
      const reached = i === 0 && k === 0;
      const color = reached ? p.a : p.muted;
      branch(q, [x, 455], reached, k ? "No" : "Yes");
      p.node([x, 455], 27, color);
      p.text([x, 518], ["Accept", "Decline", "Review", "Decline"][i * 2 + k], { color, size: 25 });
    });
  });
  [root, ...next].forEach((q, i) => {
    p.box(q, 234, 71, { color: i === 2 ? p.muted : p.a, fill: "#12181d", flow: false });
    p.text(q, ["Free slot?", "Within hours?", "Urgent?"][i], { size: 26 });
  });
}

function backprop(p) {
  const layers = [3, 6, 5, 2].map((count, i) =>
    Array.from({ length: count }, (_, j) => [106 + i * 226, 283 + (j - (count - 1) / 2) * 69]),
  );
  layers.slice(1).forEach((layer, i) => {
    for (const a of layers[i])
      for (const b of layer) {
        p.line(a, b, { width: 1.35, alpha: 0.34 });
      }
  });
  const chosen = layers.map((layer, i) => layer[[1, 2, 1, 0][i]]);
  p.path(chosen, { width: 3.6, alpha: 1, glow: 10 });
  for (const layer of layers) for (const point of layer) p.node(point, 19);
  p.curve([791, 204], [788, -14], [97, -3], [101, 169], {
    color: p.b,
    width: 2.2,
    alpha: 0.9,
    arrow: true,
    dash: [6, 7],
  });
  p.text([450, 41], "Gradient", { color: p.b, size: 25 });
  p.text([105, 427], "Input", { size: 24 });
  p.text([450, 516], "Hidden layers", { size: 24 });
  p.text([787, 404], "Prediction", { size: 24 });
}

function boids(p) {
  const rand = random(98);
  const birds = [];
  for (let i = 0; i < 146; i++) {
    const t = rand(),
      x = 100 + t * 704;
    const offset = (rand() + rand() + rand() - 1.5) * 150;
    const y = 273 - 120 * Math.cos((t + 0.12) * Math.PI * 1.57) + offset;
    const a = Math.atan(0.84 * Math.sin((t + 0.12) * Math.PI * 1.57)) + (rand() - 0.5) * 0.74;
    birds.push([x, y, a, rand()]);
  }
  const focal = birds.reduce((a, b) =>
    Math.abs(a[0] - 415) + Math.abs(a[1] - 294) < Math.abs(b[0] - 415) + Math.abs(b[1] - 294) ? a : b,
  );
  p.ring(focal, 102, { dash: [5, 6], color: p.b, flow: false, fill: p.b, fillAlpha: 0.06 });
  for (const bird of birds) {
    const [x, y, a, s] = bird;
    const near = Math.hypot(x - focal[0], y - focal[1]) < 102;
    const color = near ? p.b : p.a;
    if (near) p.line(bird, focal, { color, width: 1, alpha: 0.33 });
    const q = (u, v) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)];
    if (s > 0.67) p.curve(q(-56, 7), q(-44, 2), q(-24, 4), q(-4, 0), { color, alpha: 0.42, width: 1 });
    const r = 6 + s * 6;
    p.path([q(r, 0), q(-r, -r * 0.48), q(-r * 0.5, 0), q(-r, r * 0.48), q(r, 0)], {
      color,
      alpha: 0.6,
      fill: color,
      fillAlpha: 0.48 + s * 0.5,
      flow: false,
      width: 0.7,
    });
  }
  p.path(
    [
      [focal[0] + 32, focal[1] - 94],
      [563, 85],
      [601, 85],
    ],
    { color: p.b, flow: false },
  );
  p.text([612, 85], "Neighbors", { size: 26, color: p.b, align: "left" });
}

function elman(p) {
  const cells = [134, 450, 766];
  cells.forEach((x, i) => {
    const c = [x, 261];
    if (i < 2) p.line([x + 73, 261], [x + 242, 261], { arrow: true, width: 3, glow: 10 });
    p.curve([x - 32, 198], [x - 132, 8], [x + 132, 8], [x + 32, 198], {
      color: p.b,
      width: 2,
      arrow: true,
      alpha: 0.5,
    });
    p.line([x, 431], [x, 335], { arrow: true, width: 2.6 });
    p.ring(c, 69, { color: p.a, alpha: 0.96, fill: "#0e191f", flow: false, glow: 6 });
    for (let j = 0; j < 7; j++) {
      const h = 18 + Math.abs(Math.sin(j * 2 + i * 1.5)) * 40;
      p.line([x - 36 + j * 12, 261 - h / 2], [x - 36 + j * 12, 261 + h / 2], {
        width: 7,
        alpha: 0.83,
        flow: false,
      });
    }
    p.text([x, 466], ["cancel", "my", "lunch"][i], { size: 31 });
  });
  p.text([292, 226], "State", { color: p.a, size: 23 });
  p.text([608, 226], "State", { color: p.a, size: 23 });
}

function svm(p) {
  blueprint(p);
  const rand = random(36);
  const y = (x) => 1050 / 2 - 0.54 * x;
  const support = [
    [211, -1],
    [504, -1],
    [339, 1],
    [663, 1],
  ];
  for (const k of [-1, 1]) {
    const color = k === 1 ? p.b : p.a;
    const A = k === 1 ? 202 : 113,
      B = k === 1 ? 794 : 738;
    p.path(
      [
        [A, y(A)],
        [B, y(B)],
        [B, y(B) + k * 60],
        [A, y(A) + k * 60],
      ],
      { width: 0, fill: color, fillAlpha: 0.09, flow: false },
    );
    p.line([A, y(A) + k * 60], [B, y(B) + k * 60], { color, dash: [6, 6], flow: false });
    for (let j = 0; j < 40; j++) {
      const x = rand() * 660 + 125,
        b = y(x) + k * (74 + rand() * 238);
      if (b < 78 || b > 459) continue;
      if (k === 1) p.dot([x, b], 6, color);
      else p.box([x, b], 12, 12, { color, fill: color, flow: false });
    }
  }
  p.line([100, y(100)], [810, y(810)], { color: p.ink, width: 3.1, glow: 13 });
  for (const [x, k] of support) {
    const c = [x, y(x) + 60 * k],
      color = k === 1 ? p.b : p.a;
    p.ring(c, 17, { color, width: 2, alpha: 1, flow: false });
    if (k === 1) p.dot(c, 7, color);
    else p.box(c, 12, 12, { color, fill: color, flow: false });
  }
  p.text([133, 39], "Class A", { color: p.a, size: 25 });
  p.text([760, 516], "Class B", { color: p.b, size: 25 });
  p.text([653, 391], "Margin", { size: 24 });
  p.line([613, 363], [585, 248], { color: p.ink, width: 1, arrow: true, flow: false });
}

function lstm(p) {
  const add = [421, 147],
    input = [421, 327],
    output = [686, 327];
  p.box([455, 263], 620, 360, { dash: [4, 9], width: 1, alpha: 0.38, flow: false });
  p.line([54, 147], [846, 147], { width: 5, glow: 12, arrow: true });
  p.text([441, 45], "Cell memory", { color: p.a, size: 26 });
  p.curve([421, 478], [421, 418], [421, 414], input, { color: p.b, width: 3 });
  p.line(input, add, { color: p.b, width: 3, arrow: true });
  p.curve([546, 147], [546, 188], [546, 327], output, { width: 3 });
  p.line(output, [845, 327], { width: 3, arrow: true });
  for (const [i, q] of [input, output].entries()) {
    const x = q[0] - 152;
    p.curve([160, 486], [x, 433], [x, 443], [x, 327], { width: 1.8, color: p.b });
    p.line([x, 327], q, { width: 2, color: p.b });
    p.node([x, 327], 22, p.b);
    p.text([x, 260], i ? "Read gate" : "Write gate", { color: p.b, size: 24 });
  }
  [add, input, output].forEach((q, i) => {
    p.ring(q, 33, { color: p.a, fill: "#0d1919", width: 2, flow: false });
    p.text(q, i ? "×" : "+", { size: 34 });
  });
  p.text([158, 514], "Input", { size: 25 });
  p.text([423, 514], "New value", { size: 25 });
  p.text([816, 379], "Output", { size: 25 });
}

export const foundations = {
  "least-squares": regression,
  ngrams,
  perceptron,
  "k-means": clusters,
  id3: tree,
  backprop,
  boids,
  elman,
  svm,
  lstm,
};
