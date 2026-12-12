// Each scene places the same set of particles in a different configuration.
// A point contains a position, its depth, its diameter and a linear RGB color.
export const count = 90000;
export const stride = 7;
const tau = 2 * Math.PI;
const { cos, sin, exp, sqrt, abs } = Math;
const violet = [.51, .38, 1];
const ice = [.32, .68, 1];
const rose = [1, .31, .56];
const apricot = [1, .5, .23];
const aqua = [.13, .91, .79];
const lilac = [.85, .71, 1];
const blend = (a, b, fraction) => a.map((v, i) => v + fraction * (b[i] - v));
const smooth = x => .5 + .5 * sin(x);
const lerp = (a, b, t) => a + (b - a) * t;
const bell = (v, center, width) => exp(-(((v - center) / width) ** 2));

function randomSequence() {
  let seed = 7739;
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// A folded sheet winds around a hollow core. The independent strands at its
// edges are deliberately sparse so their paths remain visible as it twists.
function overture({ u, v, noise, random, put }) {
  // A trefoil is traced twice around the center, at changing depths.
  const a = tau * u;
  const t = v * 2 - 1;
  const strand = random() < .12;
  const scatter = strand ? .075 : .002 + .008 * abs(t) ** 6;
  const turn = a * 3 + 1.25 * t;
  const width = .31 * t;
  const ring = .69 + .346 * cos(3*a + .4) + width * cos(turn);
  const depth = .56 * sin(3*a + .4) + width * sin(turn);
  const angle = 2*a + .55 + t * .18;
  const x = ring * cos(angle) + scatter * noise();
  const y = ring * sin(angle) + scatter * noise();
  const X = 1.04 * x + .22 * depth;
  const Y = .88 * y - .23 * depth;
  const z = depth;
  const light = .9 + .56 * z;
  const ridges = .52 + .39 * smooth(11 * t + 2 * a) + .45 * smooth(43 * t);
  const shine = 1 + 1.9 * bell(t, .59 * sin(a * 2 + 1), .11) + 2 * bell(t, -.72, .045);
  const warm = smooth(a * 2 - .95 + t * 1.35);
  const base = blend([.13,.35,1], [.61,.36,1], smooth(a * 3 + t));
  const tint = blend(blend(base, rose, warm ** 2), [1,.72,.42], warm ** 7);
  const intensity = (strand ? .46 : .78) * light * ridges * shine;
  put(X, Y, z, tint, intensity, strand ? .8 + random() * 2.15 : 2.1);
}

const startingSquares = [[1,0],[3,0],[5,0],[7,0],[0,1],[2,1],[4,1],[6,1],[1,2],[3,2],[5,2],[7,2],
    [0,5],[2,5],[4,5],[6,5],[1,6],[3,6],[5,6],[7,6],[0,7],[2,7],[4,7],[6,7]];

function checkers({ u, v, noise, random, put, detail }) {
  const c = .866, s = .5;
  const project = (x, y, h, color, light, size) => {
    const z = x * s + y * c;
    const lens = 1 / (1 - .15 * z);
    put((x * c - y * s) * lens, (z * .63 - h) * lens - .13, z, color, light, size);
  };
  if (u < .53) {
    const x = random() * 8, y = random() * 8;
    const active = (Math.floor(x) + Math.floor(y)) % 2;
    const grid = x % 1 < .023 || y % 1 < .023;
    project(x * .237 - .948, y * .237 - .948, noise() * .002, active ? apricot : lilac,
      grid ? 1.2 : active ? .4 : .063, grid ? 2.15 : 1.67);
    return;
  }
  const piece = Math.floor(random() * startingSquares.length);
  let [col, row] = startingSquares[piece];
  if (detail && piece === 13) { col++; row--; }
  if (detail && piece === 10) { col--; row++; }
  const rim = random() < .58;
  const radius = rim ? .093 + .002 * noise() : .093 * sqrt(random());
  const a = tau * random();
  const height = rim ? random() * .057 : .057;
  const active = detail && (piece === 13 || piece === 10);
  const color = piece < 12 ? ice : apricot;
  project((col - 3.5) * .237 + radius * cos(a), (row - 3.5) * .237 + radius * sin(a),
    height, color, (active ? 1.25 : .65) * (rim ? 1 : .54), active ? 2.15 : 2.02);
}

function layers({ u, v, random, noise, put, detail }) {
  const layer = Math.floor(u * 5);
  const side = [1.2, 1.02, .85, .65, .44][layer];
  const step = layer - 2;
  const a = random() - .5;
  const b = random() - .5;
  const onWire = v > .74 && layer < 4;
  const amount = onWire ? random() : 0;
  const size = side - amount * .18;
  const along = step + amount;
  const col = onWire ? Math.round(a * 9) / 9 : a;
  const row = onWire ? Math.round(b * 9) / 9 : b;
  const x = along * .432 + col * .63 * size;
  const y = row * size - col * .38 * size + .113 * along;
  const border = abs(a) > .483 || abs(b) > .483;
  const pattern = cos((a - b) * (4 + layer) * Math.PI) * cos((a + b) * 8);
  const response = detail ? .25 + .75 * Math.max(0, pattern) : .5;
  const tint = blend(ice, [1,.31,.65], (along + 2) / 4);
  const activation = detail && layer >= 2 ? 2.6 : 1;
  const intensity = onWire ? .49 * activation : border ? 1.22 : response * .81 * activation;
  put(x + .003 * noise(), y + .003 * noise(), col * .9, tint, intensity, onWire ? 1.7 : 2.08);
}

export const actions = ['Decide', 'Act', 'Observe'];
export const wordX = i => (i - 1.5) * .592;
export const actionPoint = i => {
  const angle = i / 3 * tau - Math.PI / 2;
  return [cos(angle) * .858, sin(angle) * .8 + .12];
};

function attention({ u, v, random, noise, put, detail }) {
  const links = [[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
  const index = Math.floor(u * links.length);
  const [a, b] = links[index];
  const t = random();
  const weight = detail ? a === 0 && b >= 2 : a === 0 || (a === 2 && b === 3);
  const lift = (b - a) * .26 + .12;
  const direction = index === 1 || index === 4 ? -1 : 1;
  const spread = (.12 * v + .044 * noise()) * sin(Math.PI * t);
  const x = lerp(wordX(a), wordX(b), t) + .013 * noise();
  const y = -.18 - (lift * sin(Math.PI * t) + spread) * direction;
  put(x, y + .02 * noise() + .18, v - .5, blend(ice, aqua, t), weight ? .45 : .11, weight ? 1.7 : 1.28);
}

function loop({ u, v, random, noise, put, detail }) {
  const phase = u * tau - Math.PI / 2;
  const a = ((u * 3) % 1);
  const pulse = bell(a, .14, .11);
  const width = sin(a * Math.PI) * (.1 + .084 * sin(v * 13 + u * 17));
  const radius = .81 + (v - .5) * width * 2 + .012 * noise();
  const x = cos(phase) * radius * 1.07;
  const y = sin(phase) * radius + .12;
  const shade = [apricot, aqua, violet];
  const route = Math.floor(u * 3);
  const tint = blend(shade[route], shade[(route + 1) % 3], a);
  const light = detail && route === 2 ? .69 : .165;
  put(x, y, v - .5, tint, light * (1 + 1.05 * pulse), 1.3 + .48 * random());
}

function swarm({ u, v, random, put, noise, detail }) {
  const clusters = detail ? 12 : 16;
  const k = Math.floor(u * clusters);
  const a = k * tau / clusters - .38;
  const b = a + tau / clusters;
  const r = detail ? .86 : .72;
  const tint = blend([1,.34,.28], lilac, smooth(a));
  const spoke = random();
  if (spoke < .41) {
    const t = random();
    const turn = detail ? b : a;
    const end = detail ? r : 0;
    const bend = sin(t * Math.PI) * (.13 + v * .15);
    const x = lerp(cos(a) * r, cos(turn) * end, t) + sin(a) * bend;
    const y = lerp(sin(a) * r, sin(turn) * end, t) - cos(a) * bend;
    put(x + .018 * noise(), y + .018 * noise(), v, tint, .14, 1.7);
  } else {
    const center = !detail && spoke > .91;
    const size = center ? .215 : detail ? .15 : .122;
    const theta = v * tau;
    const d = random() * 2 - 1;
    const radius = size * sqrt(1 - d * d) * (1 + .041 * noise());
    const x = (center ? 0 : cos(a) * r) + radius * cos(theta);
    const y = (center ? 0 : sin(a) * r) + radius * sin(theta);
    put(x, y, d * .24, center ? apricot : tint, .31 * (1 - .55 * d), 1.68);
  }
}

const shapes = [overture, checkers, layers, attention, loop, swarm];

export function makeShape(frame) {
  const random = randomSequence();
  const data = new Float32Array(count * stride);
  const shape = shapes[Math.ceil(frame / 2)];
  let i = 0;
  const sample = {
    detail: frame > 0 && frame % 2 === 0, random,
    noise: () => random() + random() + random() - 1.5,
    put(x, y, z, tint, light, diameter) {
      const intensity = light * (.45 + random());
      data[i++] = x;
      data[i++] = y;
      data[i++] = z;
      data[i++] = diameter;
      data[i++] = tint[0] * intensity;
      data[i++] = tint[1] * intensity;
      data[i++] = tint[2] * intensity;
    }
  };
  // Leave a small cloud of diffuse particles around the edges of every form.
  for (let n = 0; n < count; n++) {
    sample.u = (n % 750) / 750 + random() * .00085;
    sample.v = Math.floor(n / 750) / 120;
    if (n % 11 === 0) {
      const angle = random() * tau;
      const radius = .3 + random() ** 2 * 1.7;
      sample.put(cos(angle) * radius, sin(angle) * radius, random() - .5, violet, .12 * random(), 1.8);
    } else {
      shape(sample);
    }
  }
  return data;
}
