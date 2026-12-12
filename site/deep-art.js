// All of these are architectural sketches. The vectors, attention and next-word
// strengths below illustrate the mechanism independently of the cited benchmarks.
const still = { flow: false };
const heading = { size: 26 };

function embeddings(p) {
  // A token is a lookup into the same learned matrix, even in a new sentence.
  const rows = [
    ["book", [0.91, 0.29, 0.53, 0.1, 0.65, 0.76], [696, 165]],
    ["reserve", [0.83, 0.18, 0.47, 0.14, 0.73, 0.81], [648, 204]],
    ["cancel", [0.15, 0.69, 0.2, 0.92, 0.17, 0.44], [760, 354]],
    ["drop", [0.24, 0.84, 0.17, 0.83, 0.25, 0.49], [708, 392]],
  ];
  p.text([314, 70], "Word vectors", heading);
  p.text([695, 70], "2D projection", heading);

  const grid = { ...still, color: p.muted, alpha: 0.25, width: 1 };
  for (let i = 0; i < 9; i++) {
    const x = 558 + i * 36,
      y = 117 + i * 42;
    p.line([558, y], [846, y], grid);
    p.line([x, 117], [x, 453], grid);
  }
  for (const [i, color] of [p.a, p.b].entries()) {
    const x = 672 + 62 * i,
      y = 185 + 188 * i;
    // Context neighborhoods, schematic. The larger circles mark named tokens.
    for (let n = 0; n < 24; n++) {
      const angle = 2.4 * n;
      const r = Math.sqrt(n + 0.1) * 15;
      p.dot([x + r * Math.cos(angle), y + 0.81 * r * Math.sin(angle)], 2.7, color, 0.37);
    }
    for (const r of [75, 87]) {
      p.ellipse([x, y], r, r * 0.88, { ...still, color, dash: [5, 6], alpha: 0.38 });
    }
  }
  rows.forEach(([word, vector, destination], index) => {
    const color = index < 2 ? p.a : p.b;
    const y = [146, 226, 340, 420][index];
    p.text([146, y], word, { size: 29, color, align: "right" });
    vector.forEach((value, j) => {
      p.box([202 + j * 45, y], 39, 55, {
        ...still,
        color,
        width: 1,
        alpha: 0.65,
        fill: color,
        fillAlpha: value,
      });
    });
    p.curve([457, y], [566, y], [540, destination[1]], destination, {
      color,
      width: 2.5,
      alpha: 0.88,
      glow: 5,
    });
    p.node(destination, 14, color);
  });
}

// Oblique feature planes. The feature stacks are sampled across channels.
function featurePlane(p, x, w, h, options) {
  const at = (u, v) => [x + (u - 0.5) * w, 280 + (v - 0.5) * h - (u - 0.5) * w * 0.56];
  p.path([at(0, 0), at(1, 0), at(1, 1), at(0, 1), at(0, 0)], {
    ...still,
    fill: "#0b1928",
    color: p.a,
    ...options,
  });
  return at;
}

function alexnet(p) {
  // Original cat silhouette traced on the input plane.
  const pic = featurePlane(p, 116, 128, 204, { color: p.b, alpha: 0.9 });
  for (let t = 1; t < 10; t++) {
    p.line(pic(0, t / 10), pic(1, t / 10), { ...still, color: p.b, alpha: 0.13 });
    p.line(pic(t / 10, 0), pic(t / 10, 1), { ...still, color: p.b, alpha: 0.13 });
  }
  const cat = [
    [0.1, 0.15],
    [0.32, 0.31],
    [0.68, 0.31],
    [0.9, 0.15],
    [0.9, 0.65],
    [0.76, 0.78],
    [0.53, 0.87],
    [0.47, 0.87],
    [0.24, 0.78],
    [0.1, 0.65],
    [0.1, 0.15],
  ];
  p.path(
    cat.map(([u, v]) => pic(u, v)),
    { color: p.b, alpha: 1, width: 2.7, fill: p.b, fillAlpha: 0.15 },
  );
  p.path([pic(0.45, 0.65), pic(0.5, 0.69), pic(0.55, 0.65)], { ...still, color: p.b });
  for (const u of [0.32, 0.68]) p.dot(pic(u, 0.52), 4, p.ink);

  // A translucent beam narrows as the spatial resolution decreases.
  p.path(
    [
      [181, 142],
      [720, 220],
      [720, 340],
      [181, 346],
    ],
    {
      ...still,
      color: p.a,
      fill: p.a,
      fillAlpha: 0.06,
      alpha: 0.4,
    },
  );
  const planes = [
    [264, 57, 322],
    [382, 50, 250],
    [485, 43, 200],
    [566, 39, 182],
    [643, 37, 156],
  ];
  planes.forEach(([x, w, h], layer) => {
    for (let i = 3; i > 0; i--) {
      featurePlane(p, x + 9 * i, w, h, { width: 1.4, alpha: 0.8 });
    }
    const at = featurePlane(p, x, w, h, { width: 2, alpha: 0.86 });
    // Use fragments of the input contour to hint at what the filters pick up.
    const feature = { color: p.b, width: 2.3, alpha: 0.92 };
    for (let i = 1; i < 9; i++) {
      p.line(at(0.12, i / 9), at(0.88, i / 9), { ...still, color: p.a, alpha: 0.23 });
    }
    if (layer < 2) {
      for (let i = 0; i < cat.length - 1; i++) {
        if (i % 2 === layer) p.line(at(...cat[i]), at(...cat[i + 1]), feature);
      }
    } else if (layer === 2) {
      for (const t of [0.22, 0.31, 0.4, 0.71, 0.8]) {
        p.path([at(0.14, t), at(0.5, t + 0.04), at(0.86, t)], feature);
      }
    } else {
      for (const u of [0.28, 0.72]) p.dot(at(u, 0.49), 3.5, p.b);
      p.path([at(0.32, 0.63), at(0.5, 0.68), at(0.68, 0.63)], feature);
      if (layer === 4)
        p.path(
          cat.map(([u, v]) => at(u, v)),
          { ...feature, width: 1.4 },
        );
    }
    if (layer < 4) {
      p.line([x + w / 2 + 27, 280], [planes[layer + 1][0] - planes[layer + 1][1] / 2, 280], {
        width: 3,
        color: p.a,
        glow: 5,
      });
    }
  });
  p.line([689, 280], [730, 280], { arrow: true });
  const columns = [
    [744, 7],
    [786, 5],
    [828, 3],
  ];
  for (let j = 0; j < columns.length; j++) {
    const [x, count] = columns[j];
    for (let i = 0; i < count; i++) {
      const from = [x, 280 + (i - (count - 1) / 2) * 23];
      if (j < columns.length - 1) {
        for (const offset of [-1, 0, 1]) {
          const row = i + offset - 1;
          if (row >= 0 && row < count - 2) {
            p.line(from, [x + 42, from[1] + offset * 23], { alpha: 0.5, flow: offset === 0 });
          }
        }
      }
      p.dot(from, 5, j === 2 && i === 1 ? p.b : p.a);
    }
  }
  p.text([116, 96], "Image", heading);
  p.text([458, 62], "5 convolutional layers", heading);
  p.text([784, 123], "3 dense", heading);
  for (const [x, y, name] of [
    [268, 494, "Edges"],
    [480, 433, "Textures"],
    [640, 413, "Parts"],
  ]) {
    p.text([x, y], name, { size: 25, color: p.a });
  }
  p.text([786, 412], "Cat", { size: 28, color: p.b });
}

const words = ["the", "red", "house"];
const xs = [170, 450, 730];

function alignment(p) {
  const targets = ["la", "maison", "rouge"];
  const strength = [
    [0.8, 0.09, 0.11],
    [0.12, 0.07, 0.81],
    [0.03, 0.91, 0.06],
  ];
  const colors = [p.ink, p.a, p.b];
  // Draw the strongest alignment as a bundle. Each output's weights sum to one.
  targets.forEach((_, j) => {
    const color = colors[j];
    xs.forEach((x, i) => {
      const w = strength[j][i];
      p.curve([x, 134], [x, 251], [xs[j], 310], [xs[j], 427], {
        color,
        width: 0.9 + 11 * w,
        alpha: 0.18 + w * 0.72,
        glow: 6 * w,
      });
      if (w > 0.5) {
        for (const k of [-3, -2, 2, 3]) {
          const offset = k * 12;
          p.curve([x, 134], [x + offset, 235], [xs[j] + offset, 324], [xs[j], 427], {
            color,
            width: 1.2,
            alpha: 0.4,
          });
        }
      }
    });
  });
  xs.forEach((x, i) => {
    if (i > 0) {
      for (const y of [134, 427]) {
        p.line([xs[i - 1] + 34, y], [x - 34, y], { color: p.muted, width: 1.8, arrow: true });
      }
    }
    p.node([x, 134], 26, colors[[0, 2, 1][i]]);
    p.node([x, 427], 26, colors[i]);
    p.text([x, 62], words[i], { size: 34 });
    p.text([x, 498], targets[i], { size: 34, color: colors[i] });
  });
}

function transformer(p) {
  // Expanded encoder block. Every output can read all the inputs; the same
  // position-wise feed-forward network is then applied at each token.
  const colors = [p.ink, p.b, p.a];
  xs.forEach((x, i) => {
    p.text([x, 55], words[i], { size: 31, color: colors[i] });
    for (const target of xs) {
      for (const [head, color] of [p.a, p.b].entries()) {
        const dx = head ? 24 : -24;
        p.curve([x, 111], [x + dx, 214], [target + dx, 199], [target, 304], {
          color,
          width: target === x ? 3 : 2.5,
          glow: 4,
          alpha: 0.83,
        });
        p.curve([x, 111], [x + dx * 2, 230], [target + dx * 2, 185], [target, 304], {
          color,
          width: 1,
          alpha: 0.35,
        });
      }
    }
    // Skip paths sag outward from the main route.
    p.curve([x, 111], [x + 133, 119], [x + 133, 292], [x, 304], {
      ...still,
      color: p.muted,
      dash: [6, 6],
      alpha: 0.52,
    });
    p.curve([x, 304], [x + 135, 327], [x + 135, 454], [x, 475], {
      ...still,
      color: p.muted,
      dash: [6, 6],
      alpha: 0.52,
    });
    for (let j = -3; j <= 3; j++) {
      const h = [x + 22 * j, 388];
      p.line([x, 304], h, { color: p.a, alpha: 0.58 });
      p.line(h, [x, 475], { color: p.a, alpha: 0.75 });
      p.dot(h, 4.7, p.a);
    }
  });
  xs.forEach((x, i) => {
    for (const y of [111, 304, 475]) p.node([x, y], y === 304 ? 20 : 16, colors[i]);
  });
  p.text([450, 520], "Self-attention  →  feed-forward", heading);
}

function gpt3(p) {
  // Each of the eight slices stands in for twelve decoder blocks (175B).
  const prompts = ["rouge → red", "bleu → blue", "vert →"];
  const guesses = ["green", "blue", "red"];
  for (let i = 0; i < 3; i++) {
    const y = 147 + 133 * i;
    p.text([213, y], prompts[i], { size: 28, align: "right", color: i === 2 ? p.ink : p.a });
    p.curve([230, y], [300, y], [306, 363], [450, 410], {
      width: 2.6,
      alpha: i === 2 ? 1 : 0.55,
      color: i === 2 ? p.b : p.a,
    });
  }
  for (let i = 0; i < 8; i++) {
    const y = 410 - 36 * i;
    const diamond = (w, h) => [
      [450 - w, y],
      [450, y - h],
      [450 + w, y],
      [450, y + h],
      [450 - w, y],
    ];
    p.path(diamond(131, 58), {
      ...still,
      color: p.a,
      width: 2,
      fill: "#1b1831",
      fillAlpha: 0.91,
      alpha: 0.96,
    });
    p.path(diamond(116, 51), { ...still, color: p.a, width: 1, alpha: 0.42 });
    for (const j of [-1, 1]) {
      p.line([450 + j * 130, y], [450, y + 58], { color: p.a, alpha: 0.72, width: 2 });
    }
    if (i === 7) {
      for (const d of [-1, 1]) {
        for (let j = 1; j <= 7; j++) {
          const t = j / 8;
          p.line([450 + d * 116 * (1 - t), y - 51 * t], [450 - d * 116 * t, y + 51 * (1 - t)], {
            color: p.a,
            alpha: 0.53,
            width: 1.2,
            flow: j % 2 === 0,
          });
        }
      }
      p.node([450, y], 16, p.b);
    }
  }
  p.text([450, 514], "96 decoder layers", { size: 27 });
  guesses.forEach((token, i) => {
    const y = 147 + i * 133;
    const color = i === 0 ? p.b : p.a;
    p.curve([581, 158], [664, 158], [611, y], [694, y], {
      color,
      width: [7, 2, 1][i],
      alpha: [1, 0.67, 0.37][i],
      glow: i === 0 ? 8 : 0,
    });
    p.dot([694, y], 6, color);
    p.text([718, y], token, { color, size: i === 0 ? 34 : 27, align: "left" });
  });
}

export const deepArt = { embeddings, alexnet, alignment, transformer, "gpt-3": gpt3 };
