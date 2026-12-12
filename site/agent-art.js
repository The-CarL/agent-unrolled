// The same wire sphere is a model wherever it appears. The surrounding
// connections show which parts of a task each model can see and act on.
const paper = "#080c11";
const quiet = { flow: false, width: 1, alpha: 0.3 };
const turn = Math.PI * 2;

function sphere(p, center, r, color = p.a, label) {
  const [x, y] = center;
  p.ring(center, r, { color, fill: paper, width: 1.8, alpha: 0.9, flow: false });
  // The tilted meridians meet at a pair of poles.
  for (let i = -4; i <= 4; i++) {
    const meridian = [];
    for (let j = 0; j <= 48; j++) {
      const a = (j * turn) / 48;
      const u = r * Math.cos(a),
        v = 0.215 * r * i * Math.sin(a);
      meridian.push([x + 0.88 * u - 0.475 * v, y + 0.475 * u + 0.88 * v]);
    }
    p.path(meridian, { ...quiet, alpha: 0.18, color });
  }
  p.ring(center, r * 1.12, { ...quiet, color, alpha: 0.55, dash: [2, 7] });
  if (label) {
    p.ring(center, r * 0.56, { color, fill: paper, alpha: 0.85, flow: false });
    p.text(center, label, { size: 26 });
  } else {
    p.node(center, r * 0.32, color);
  }
  p.dot([x - 0.88 * r, y - 0.475 * r], r * 0.065, color);
  p.dot([x + 0.88 * r, y + 0.475 * r], r * 0.065, color);
}

// Closely spaced contours emphasize the direction of the moving signal.
// Only the middle path transports data or has an arrowhead.
function stream(p, start, bend1, bend2, end, color, spread = 24) {
  for (const i of [-1, -0.75, -0.5, -0.25, 0.25, 0.5, 0.75, 1]) {
    p.curve(start, [bend1[0], bend1[1] + spread * i], [bend2[0], bend2[1] + spread * i], end, {
      ...quiet,
      color,
      alpha: 0.28 - 0.18 * Math.abs(i),
    });
  }
  p.curve(start, bend1, bend2, end, { color, width: 2.1, alpha: 0.95, arrow: true, glow: 6 });
}

function orbit(p, center, rx, ry, color) {
  const [x, y] = center;
  p.ellipse(center, rx, ry, { ...quiet, color, dash: [3, 7], alpha: 0.6 });
  for (const sign of [-1, 1]) {
    p.dot([x + sign * rx * 0.6, y - sign * ry * 0.8], 3.5, color);
  }
}

function calendar(p, [x, y], color) {
  p.box([x, y], 106, 94, { color, alpha: 0.98, flow: false, fill: paper, width: 2 });
  p.line([x - 53, y - 19], [x + 53, y - 19], { color, flow: false });
  for (const dx of [-31, 31]) {
    p.line([x + dx, y - 57], [x + dx, y - 36], { color, width: 5, flow: false });
  }
  for (let i = 0; i < 8; i++) {
    p.dot([x - 33 + (i % 4) * 22, y + 2 + Math.floor(i / 4) * 21], 4, color, i === 1 ? 1 : 0.35);
  }
}

export const agentArt = {
  react(p) {
    // The same model that starts an action receives its observation. A
    // response exits the loop instead of taking another turn through it.
    const model = [296, 280],
      world = [684, 280];
    stream(p, [300, 194], [325, 32], [624, 32], [680, 194], p.a, 47);
    stream(p, [680, 366], [633, 528], [331, 528], [300, 366], p.b, 47);
    p.curve([69, 206], [140, 206], [149, 259], [205, 259], { arrow: true });
    p.curve([205, 301], [149, 301], [140, 354], [69, 354], { color: p.b, arrow: true });
    p.dot([69, 206], 7);
    p.dot([69, 354], 7, p.b);
    sphere(p, model, 73);
    // A family of concentric orbits represents the external environment.
    for (let i = 0; i < 8; i++) {
      p.ellipse(world, 74 - 5 * i, 27 + 6 * i, { ...quiet, color: p.b, alpha: 0.45 });
    }
    p.node(world, 19, p.b);
    orbit(p, world, 85, 71, p.b);
    p.text([85, 165], "Goal", { size: 26 });
    p.text([85, 395], "Reply", { size: 26 });
    p.text([229, 163], "Model", { size: 26 });
    p.text([750, 163], "World", { size: 26 });
    p.text([484, 37], "Action", { size: 28, color: p.a });
    p.text([484, 523], "Observation", { size: 26, color: p.b });
  },

  chatgpt(p) {
    // Each message joins the next input. The model's answer appends to
    // history, where it can participate in the following turn.
    const model = [568, 280];
    const turns = ["Meet with Jo", "Which day?", "June 8"];
    const ys = [158, 280, 402];
    ys.forEach((y, i) => {
      const color = i === 1 ? p.b : p.a;
      if (i) p.line([198, y - 86], [198, y - 41], { color, arrow: true });
      p.box([198, y], 222, 71, { color, fill: paper, alpha: 0.82, width: 1.6, flow: false });
      p.dot([87, y], 5, color);
      p.text([198, y], turns[i], { size: 26, color: i === 1 ? p.b : p.ink });
      const target = 224 + i * 56;
      stream(p, [309, y], [402, y], [407, target], [i === 1 ? 453 : 469, target], color, 11);
    });
    orbit(p, model, 141, 145, p.a);
    sphere(p, model, 93);
    stream(p, [676, 280], [725, 266], [766, 266], [813, 280], p.b, 16);
    p.dot([825, 280], 7, p.b);
    p.path(
      [
        [825, 294],
        [825, 487],
        [198, 487],
        [198, 443],
      ],
      { color: p.b, width: 1.5, arrow: true, dash: [7, 7] },
    );
    p.text([198, 71], "History", { size: 27, color: p.a });
    p.text([568, 84], "Model", { size: 27 });
    p.text([798, 224], "Reply", { size: 26, color: p.b });
  },

  functions(p) {
    // Function requests and observations cross the application boundary.
    const model = [148, 280],
      host = [460, 280],
      tool = [771, 280];
    sphere(p, model, 77);
    for (let i = 0; i < 7; i++) {
      const r = 77 - i * 5;
      const vertices = Array.from({ length: 7 }, (_, j) => [
        host[0] + r * Math.cos((turn * j) / 6),
        host[1] + r * Math.sin((turn * j) / 6),
      ]);
      p.path(vertices, { ...quiet, color: p.ink, alpha: i === 0 ? 0.7 : 0.16 });
    }
    p.text(host, "{ }", { size: 33, mono: true, color: p.ink });
    calendar(p, tool, p.b);
    stream(p, [190, 204], [237, 74], [366, 74], [433, 203], p.a);
    stream(p, [491, 203], [548, 74], [678, 74], [741, 211], p.a);
    stream(p, [741, 345], [678, 486], [548, 486], [491, 357], p.b);
    stream(p, [433, 357], [366, 486], [237, 486], [190, 356], p.b);
    p.text([460, 58], 'available_slots("2027-06-07")', { size: 25, mono: true, color: p.a });
    p.text([148, 414], "Model", { size: 26 });
    p.text([460, 414], "Host", { size: 26 });
    p.text([771, 414], "Calendar", { size: 26 });
    p.text([310, 508], "2 openings", { size: 26, color: p.b });
    p.text([618, 508], "09:00 · 12:00", { size: 23, mono: true, color: p.b });
  },

  autogen(p) {
    const writer = [243, 280],
      executor = [657, 280];
    // Two agents with local state. Only code and results cross between them.
    for (const [center, color, side] of [
      [writer, p.a, 1],
      [executor, p.b, -1],
    ]) {
      const [x, y] = center;
      orbit(p, center, 152, 162, color);
      for (let i = 0; i < 6; i++) {
        p.ellipse(center, 102 + i * 7, 152 - i * 7, { ...quiet, alpha: 0.18, color });
      }
      sphere(p, center, 69, color);
      p.dot([x - 152 * side, y], 6, color);
    }
    stream(p, [294, 214], [387, 101], [504, 101], [606, 214], p.a, 32);
    stream(p, [606, 346], [504, 459], [387, 459], [294, 346], p.b, 32);
    p.text([243, 67], "Writer", { size: 28 });
    p.text([657, 67], "Executor", { size: 28 });
    p.text([450, 85], "Code", { size: 26, color: p.a });
    p.text([450, 478], "Run result", { size: 26, color: p.b });
  },

  specialists(p) {
    // The surrounding local orbits are calls the lead does not make itself.
    const lead = [450, 232];
    const workers = [
      [154, 317],
      [450, 440],
      [746, 317],
    ];
    const roles = ["Search", "Analyze", "Verify"];
    p.line([450, 69], [450, 136], { arrow: true });
    p.dot([450, 67], 6);
    p.text([450, 34], "Goal", { size: 25 });
    for (const side of [-1, 1]) {
      const x = (d) => 450 + side * d;
      stream(p, [x(80), 190], [x(183), 88], [x(290), 163], [x(296), 242], p.a);
      stream(p, [x(223), 318], [x(159), 318], [x(146), 269], [x(91), 252], p.b, 12);
    }
    p.curve([423, 317], [391, 352], [419, 366], [422, 373], { color: p.a, arrow: true, width: 2 });
    p.curve([478, 373], [481, 366], [509, 352], [477, 317], { color: p.b, arrow: true, width: 2 });
    sphere(p, lead, 77, p.a, "Lead");
    workers.forEach((center, i) => {
      const [x, y] = center;
      orbit(p, center, 87, 67, p.b);
      sphere(p, center, 44, p.b);
      p.ellipse(center, 78, 60, { color: p.b, alpha: 0.78, arrow: true });
      p.text([x, y + 91], roles[i], { size: 25 });
    });
  },

  "shared-work"(p) {
    // Each of the sixteen workers reads and publishes to the same repository.
    // The nested diamonds represent snapshots of one project, not a manager.
    const center = [450, 280];
    const workers = Array.from({ length: 16 }, (_, i) => {
      const angle = ((i + 0.5) * turn) / 16;
      return [Math.cos(angle), Math.sin(angle)];
    });
    p.ellipse(center, 350, 203, { ...quiet, color: p.a, dash: [3, 10] });
    for (const [ux, uy] of workers) {
      const from = [450 + 318 * ux, 280 + 174 * uy],
        to = [450 + 121 * ux, 280 + 76 * uy];
      const mid = [450 + 226 * ux, 280 + 126 * uy];
      p.curve(from, [mid[0] - 53 * uy, mid[1] + 41 * ux], mid, to, {
        color: p.a,
        width: 1.6,
        alpha: 0.82,
        arrow: true,
      });
      p.curve(to, [mid[0] + 53 * uy, mid[1] - 41 * ux], mid, from, { color: p.b, width: 1.2, alpha: 0.55 });
    }
    for (let i = 3; i >= 0; i--) {
      const y = 254 + i * 19;
      p.path(
        [
          [450, y - 48],
          [571, y],
          [450, y + 48],
          [329, y],
          [450, y - 48],
        ],
        {
          color: p.b,
          fill: paper,
          width: 2,
          alpha: 0.85,
          flow: false,
        },
      );
    }
    p.text([450, 254], "Git", { size: 26, color: p.b, mono: true });
    for (const [ux, uy] of workers) {
      const pt = [450 + 350 * ux, 280 + 203 * uy];
      p.ring(pt, 27, { ...quiet, alpha: 0.65, color: p.a, dash: [2, 5] });
      p.node(pt, 20, p.a);
    }
    p.text([450, 35], "16 agents", { size: 26 });
    p.text([450, 527], "Shared repository", { size: 26, color: p.b });
  },
};
