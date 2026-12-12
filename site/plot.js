// All drawings share one coordinate system. Lines carry moving signals, and
// the same geometry supplies the small previews along the time axis.
const turn = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const clamp = (n) => Math.max(0, Math.min(1, n));
const ease = (n) => n * n * (3 - 2 * n);

function sample(points, t) {
  const i = t * (points.length - 1);
  const j = Math.min(Math.floor(i), points.length - 2);
  return blend(points[j], points[j + 1], i - j);
}

export class Plot {
  constructor(color, second) {
    this.a = color;
    this.b = second;
    this.ink = "#f4f4ef";
    this.muted = "#abb7c2";
    this.marks = [];
    this.labels = [];
    this.tracks = [];
  }
  path(points, opts = {}) {
    const { color = this.a, width = 1.6, alpha = 0.75, flow = true } = opts;
    const mark = { points, color, width, alpha, ...opts };
    this.marks.push(mark);
    if (flow) this.tracks.push(mark);
  }
  line(a, b, opts) {
    this.path([a, b], opts);
  }
  curve(a, b, c, d, opts) {
    this.path(
      Array.from({ length: 49 }, (_, i) => {
        const t = i / 48,
          u = 1 - t;
        return [0, 1].map((j) => u ** 3 * a[j] + 3 * u * u * t * b[j] + 3 * u * t * t * c[j] + t ** 3 * d[j]);
      }),
      opts,
    );
  }
  ellipse([x, y], w, h, opts) {
    const n = Math.min(150, Math.max(28, Math.round(Math.max(w, h) * 1.5)));
    this.path(
      Array.from({ length: n + 1 }, (_, i) => [
        x + w * Math.cos((turn * i) / n),
        y + h * Math.sin((turn * i) / n),
      ]),
      opts,
    );
  }
  ring(center, r, opts) {
    this.ellipse(center, r, r, opts);
  }
  box([x, y], w, h, opts) {
    const l = x - w / 2,
      r = x + w / 2,
      t = y - h / 2,
      b = y + h / 2;
    this.path(
      [
        [l, t],
        [r, t],
        [r, b],
        [l, b],
        [l, t],
      ],
      opts,
    );
  }
  dot(center, r = 5, color = this.a, alpha = 1) {
    this.marks.push({ center, r, color, alpha });
  }
  node(center, r = 22, color = this.a) {
    this.ring(center, r * 1.26, { color, alpha: 0.23, width: 1, flow: false });
    this.ring(center, r, { color, width: 2, fill: "#0e151d", glow: 8, flow: false });
    this.dot(center, r * 0.35, color);
  }
  text(center, label, opts = {}) {
    this.labels.push({ center, label, size: 22, color: this.ink, align: "center", weight: 500, ...opts });
  }

  paint(ctx, thumbnail = false) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const m of this.marks) {
      const { color, alpha } = m;
      if (m.center) {
        const [x, y] = m.center;
        const r = thumbnail ? Math.max(m.r, 18) : m.r;
        if (!thumbnail && r >= 3) {
          const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
          halo.addColorStop(0, color + "88");
          halo.addColorStop(0.33, color + "30");
          halo.addColorStop(1, color + "00");
          ctx.fillStyle = halo;
          ctx.globalAlpha = alpha;
          ctx.fillRect(x - 5 * r, y - 5 * r, 10 * r, 10 * r);
        }
        circle(ctx, x, y, r, color, alpha);
        if (r >= 4 && !thumbnail) circle(ctx, x, y, r * 0.52, "#fff9ec", alpha * 0.84);
        continue;
      }
      const { points, width, fill, fillAlpha = 1, glow, dash, arrow } = m;
      if (thumbnail && (alpha < 0.26 || width < 0.65)) continue;
      ctx.beginPath();
      for (const [x, y] of points) ctx.lineTo(x, y);
      if (fill) {
        ctx.globalAlpha = fillAlpha;
        ctx.fillStyle = fill;
        ctx.fill();
      }
      ctx.globalAlpha = alpha;
      ctx.lineWidth = thumbnail ? Math.max(13, width) : width;
      ctx.strokeStyle = color;
      if (dash && !thumbnail) ctx.setLineDash(dash);
      if (glow && !thumbnail) {
        ctx.shadowColor = color;
        ctx.shadowBlur = glow;
      }
      if (width > 0) ctx.stroke();
      if (glow) ctx.shadowBlur = 0;
      if (dash) ctx.setLineDash([]);
      if (arrow && !thumbnail) {
        const [x, y] = points.at(-1),
          [a, b] = points.at(-2);
        const angle = Math.atan2(y - b, x - a);
        const size = Math.max(10, width * 2.2);
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (const k of [-0.43, 0.43])
          ctx.lineTo(x - size * Math.cos(angle + k), y - size * Math.sin(angle + k));
        ctx.fillStyle = color;
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  lettering(ctx) {
    for (const {
      center: [x, y],
      size,
      color,
      align,
      weight,
      mono,
      label,
    } of this.labels) {
      ctx.font = weight + " " + size + "px " + (mono ? "monospace" : '"DM Sans",sans-serif');
      ctx.textAlign = align;
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#090d13dd";
      ctx.strokeText(label, x, y);
      ctx.fillStyle = color;
      ctx.fillText(label, x, y);
    }
  }

  // Distribute samples along the lengths of the actual paths, rather than
  // filling a silhouette unrelated to the algorithm.
  particles() {
    const paths = this.marks.filter((m) => m.points && m.alpha >= 0.2 && m.width > 0);
    let total = 0;
    const lengths = paths.map(({ points }) => {
      for (let i = 1; i < points.length; i++)
        total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
      return total;
    });
    let i = 0;
    this.dust = Array.from({ length: 1600 }, (_, j) => {
      const d = (total * (j + 0.5)) / 1600;
      while (d > lengths[i]) i++;
      const from = lengths[i - 1] || 0;
      const p = paths[i];
      return [...sample(p.points, (d - from) / (lengths[i] - from)), p.color];
    }).sort((a, b) => a[0] - b[0]);
  }
}

function circle(ctx, x, y, r, color, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, turn);
  ctx.fill();
}

function transfer(ctx, a, b, t) {
  const lift = Math.sin(t * Math.PI);
  const opacity = lift ** 1.5;
  if (!a.dust) a.particles();
  if (!b.dust) b.particles();
  for (let j = 0; j < a.dust.length; j++) {
    const [ax, ay, ac] = a.dust[j],
      [bx, by, bc] = b.dust[j];
    const dx = Math.sin(j * 47) * lift,
      dy = Math.sin(j * 0.14) * lift;
    const s = ease(clamp(t + dx * 0.13));
    const x = mix(ax, bx, s) + Math.cos(j * 0.047) * lift * 45;
    const y = mix(ay, by, s) + dy * 31;
    ctx.globalAlpha = opacity * (j % 3 === 0 ? 0.82 : 0.6);
    ctx.fillStyle = (j % 100) / 100 < t ? bc : ac;
    ctx.fillRect(x, y, 2.2, 2.2);
    if (j % 4 === 0) {
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1;
      ctx.globalAlpha = opacity * 0.33;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - (bx - ax) * 0.05, y - (by - ay) * 0.05);
      ctx.stroke();
    }
  }
}

function signal(ctx, plot, now, opacity) {
  plot.tracks.forEach(({ points, color, alpha, width }, i) => {
    const progress = (now / (2700 + 700 * Math.sin(i * 12)) + i * 0.618) % 1;
    const intensity = opacity * Math.min(1, alpha * 1.6) * Math.sin(progress * Math.PI) ** 0.4;
    const r = Math.min(4.2, 1.6 + width * 0.55);
    for (let j = 5; j >= 0; j--) {
      const [x, y] = sample(points, Math.max(0, progress - j * 0.006));
      if (j === 0) {
        circle(ctx, x, y, r * 2.7, color, intensity * 0.2);
        circle(ctx, x, y, r, "#fffdf2", intensity);
      } else circle(ctx, x, y, r * (1 - j * 0.14), color, intensity * 0.68);
    }
  });
}

// Cache the detailed linework. Only light pulses and the continuous transition
// between adjacent diagrams need new drawing commands during playback.
export function projector(canvas, plots) {
  const ctx = canvas.getContext("2d");
  const cache = new Map();
  let position = 0,
    jump;
  let frame,
    lastTime = 0,
    now = 0,
    paused = false;
  function picture(i) {
    if (cache.has(i)) return cache.get(i);
    const layer = document.createElement("canvas");
    layer.width = canvas.width;
    layer.height = canvas.height;
    const pen = layer.getContext("2d");
    pen.scale(layer.width / 900, layer.height / 560);
    plots[i].paint(pen);
    if (cache.size >= 4) cache.delete(cache.keys().next().value);
    cache.set(i, layer);
    return layer;
  }
  function draw() {
    const left = jump?.from ?? Math.min(plots.length - 2, Math.floor(position));
    const right = jump?.to ?? left + 1;
    const t = ease(clamp(((jump?.t ?? position - left) - 0.09) / 0.82));
    ctx.setTransform(canvas.width / 900, 0, 0, canvas.height / 560, 0, 0);
    ctx.clearRect(0, 0, 900, 560);
    for (const [i, opacity] of [
      [left, 1 - t],
      [right, t],
    ]) {
      if (opacity <= 0) continue;
      ctx.save();
      ctx.translate(450 + ((i === left ? 0 : 1) - t) * 100 * Math.sign(right - left), 280);
      ctx.scale(0.9 + 0.1 * opacity, 0.9 + 0.1 * opacity);
      ctx.translate(-450, -280);
      ctx.globalAlpha = opacity ** 1.35;
      ctx.drawImage(picture(i), 0, 0, 900, 560);
      signal(ctx, plots[i], now, opacity ** 2);
      if (opacity > 0.5) {
        ctx.globalAlpha = clamp((opacity - 0.5) * 3);
        plots[i].lettering(ctx);
      }
      ctx.restore();
    }
    if (t > 0 && t < 1) transfer(ctx, plots[left], plots[right], t);
    ctx.globalAlpha = 1;
  }
  function refresh(time) {
    if (time - lastTime >= 32) {
      now += Math.min(time - lastTime, 60);
      lastTime = time;
      draw();
    }
    if (!paused) frame = requestAnimationFrame(refresh);
  }
  function resize() {
    const width = Math.ceil(canvas.getBoundingClientRect().width * Math.min(2.5, devicePixelRatio));
    canvas.width = Math.max(600, width);
    canvas.height = Math.round((canvas.width * 560) / 900);
    cache.clear();
    draw();
  }
  new ResizeObserver(resize).observe(canvas);
  document.fonts.ready.then(resize);
  resize();
  return {
    show(value, transition) {
      position = value;
      jump = transition;
      draw();
    },
    pause(value) {
      paused = value;
      cancelAnimationFrame(frame);
      if (!paused) frame = requestAnimationFrame(refresh);
    },
  };
}
