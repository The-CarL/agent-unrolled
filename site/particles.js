import { count, stride, makeShape, actionPoint, actions, wordX } from "./shapes.js";

const vertex = `
  attribute vec4 a, b;
  attribute vec3 colorA, colorB;
  uniform vec2 origin, extent, pointer;
  uniform float tween, size, drift, time, touch, scene;
  varying vec3 color;
  void main(){
    vec4 p = mix(a, b, tween);
    float mid = 4. * tween * (1. - tween);
    float phase = p.x * 3.8 + p.y * 3. + time;
    float bend = sin(phase + p.z) * .052;
    vec2 xy = p.xy;
    xy += drift * vec2(bend + .08 * p.z * cos(time*.64), .06 * sin(p.x*3. - time*.8 + p.z));
    xy += mid * .23 * vec2(sin(3.*a.y + b.z), cos(3.*b.x + a.z));
    vec2 delta = xy - pointer;
    float d = length(delta);
    xy += touch * delta * .68 * exp(-d*d * 27.);
    xy += touch * pointer * .038 * p.z;
    gl_Position = vec4(origin + extent * xy, 0., 1.);
    gl_PointSize = max(1.3, p.w * size);
    color = mix(colorA, colorB, tween);
    color *= (1. + touch * exp(-d*d*16.)) * (.97 + .12*sin(phase + 7.*p.z));
    color *= (1. - mid * .55);
    // A pulse travels along the connection being described. Its direction
    // follows the layers, the action cycle, or the path to the shared repo.
    if (scene > 2.5) {
      float wave = p.x * 2. - time * 3.8;
      if (scene > 6.5) wave = atan(p.y - .12, p.x) - time * 2.;
      if (scene > 8.5 && scene < 9.5) wave = length(p.xy) * -6. - time * 3.8;
      float pulse = pow(.5 + .5 * cos(wave), 16.);
      color *= .85 + pulse * 2.9;
    }
  }`;
const fragment = `
  precision mediump float;
  varying vec3 color;
  void main(){
    vec2 xy = gl_PointCoord - .5;
    float r = dot(xy, xy);
    float radiance = exp(-12. * r);
    gl_FragColor = vec4(color * radiance, 1.);
  }`;

function webglRenderer(canvas, gl) {
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniforms = {};
  for (const key of ["origin","extent","pointer","tween","time","touch","size","drift","scene"]) {
    uniforms[key] = gl.getUniformLocation(program, key);
  }
  const layout = ["a","colorA","b","colorB"].map(name => gl.getAttribLocation(program, name));
  const slots = new Map();
  function bind(data, offset) {
    if (!slots.has(data)) {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      slots.set(data, buffer);
    } else {
      gl.bindBuffer(gl.ARRAY_BUFFER, slots.get(data));
    }
    gl.enableVertexAttribArray(layout[offset]);
    gl.vertexAttribPointer(layout[offset], 4, gl.FLOAT, false, stride * 4, 0);
    gl.enableVertexAttribArray(layout[offset + 1]);
    gl.vertexAttribPointer(layout[offset + 1], 3, gl.FLOAT, false, stride * 4, 16);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  return ({ first, second, t, cx, cy, scale, size, pointer, time, drift, scene }) => {
    for (const [data, buffer] of slots) {
      if (data !== first && data !== second) {
        gl.deleteBuffer(buffer);
        slots.delete(data);
      }
    }
    bind(first, 0);
    bind(second, 2);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uniforms.origin, 2 * cx / canvas.width - 1, 1 - 2 * cy / canvas.height);
    gl.uniform2f(uniforms.extent, 2 * scale / canvas.width, -2 * scale / canvas.height);
    gl.uniform2f(uniforms.pointer, pointer.x, pointer.y);
    gl.uniform1f(uniforms.touch, pointer.amount);
    gl.uniform1f(uniforms.tween, t);
    gl.uniform1f(uniforms.size, size);
    gl.uniform1f(uniforms.drift, drift);
    gl.uniform1f(uniforms.scene, scene);
    gl.uniform1f(uniforms.time, time);
    gl.drawArrays(gl.POINTS, 0, count);
  };
}

// Software rendering keeps the same shapes and transitions on devices without WebGL.
function canvasRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  let frame;
  return ({ first, second, t, cx, cy, scale, size, pointer, time, drift }) => {
    const { width, height } = canvas;
    if (!frame || frame.width !== width || frame.height !== height) frame = ctx.createImageData(width, height);
    const pixels = frame.data;
    pixels.fill(0);
    const mix = i => first[i] * (1 - t) + second[i] * t;
    for (let i = 0; i < first.length; i += stride) {
      let x = mix(i), y = mix(i + 1);
      const z = mix(i + 2);
      x += drift * .052 * Math.sin(3.8*x + 3*y + time + z);
      y += drift * .06 * Math.sin(x*3 - time*.8 + z);
      const dx = x - pointer.x, dy = y - pointer.y;
      const ripple = pointer.amount * .68 * Math.exp(-27 * (dx*dx + dy*dy));
      const px = Math.round(cx + scale * (x + ripple*dx));
      const py = Math.round(cy + scale * (y + ripple*dy));
      if (px < 0 || py < 0 || px >= width || py >= height) continue;
      const p = (py * width + px) * 4;
      const brightness = 180 * size * size;
      for (let c = 0; c < 3; c++) pixels[p+c] += brightness * mix(i+4+c);
      pixels[p+3] = 255;
    }
    ctx.putImageData(frame, 0, 0);
  };
}

export function createParticles(canvas, labels) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
  let draw = gl ? webglRenderer(canvas, gl) : canvasRenderer(canvas);
  const memory = new Map();
  function shape(index) {
    if (!memory.has(index)) memory.set(index, makeShape(index));
    return memory.get(index);
  }

  let progress = 0, reduced = false, paused = false;
  let lastDraw = 0, raf = 0;
  let cachedLabel = -1;
  const pointer = { x: 0, y: 0, amount: 0 };
  const target = { x: 0, y: 0, amount: 0 };
  let cx, cy, scale, ratio;
  function annotations(scene) {
    if (cachedLabel === scene) return;
    cachedLabel = scene;
    labels.replaceChildren();
    const mark = (text, x, y, type) => {
      const tag = document.createElement("span");
      tag.className = type;
      tag.textContent = text;
      tag.style.left = (cx + x * scale) / ratio + "px";
      tag.style.top = (cy + y * scale) / ratio + "px";
      labels.append(tag);
    };
    if (scene === 5 || scene === 6) {
      const words = scene === 5 ? ["making", "…", "more", "difficult"] : ["meeting", "with Jo", "June", "8"];
      words.forEach((word, i) => mark(word, wordX(i), 0, "token"));
    }
    if (scene === 7 || scene === 8) {
      actions.forEach((label, i) => mark(label, ...actionPoint(i), "token"));
      mark(scene === 7 ? "Find the shaker" : "Check the counter", 0, 0, "goal");
    }
    if (scene === 9) mark("Git", 0, 0, "token");
  }

  function render(now) {
    raf = 0;
    if (document.hidden || paused) return;
    const from = Math.floor(progress);
    const to = Math.ceil(progress);
    const t = progress - from;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width, h = rect.height;
    const mobile = w <= 720 && h > w;
    ratio = Math.min(window.devicePixelRatio, gl ? 2 : 1, 2200 / w);
    const width = Math.round(w * ratio), height = Math.round(h * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      cachedLabel = -1;
    }
    const hero = Math.max(0, 1-progress);
    cx = width * (mobile ? .5 - hero * .03 : .744);
    cy = height * (mobile ? (h < 710 ? .255 : .268) : .478);
    scale = mobile ? Math.min(width * .368, height * (h < 710 ? .141 : .161)) : Math.min(width * .197, height * .314);
    const board = Math.max(0, Math.min(1, progress, 3 - progress));
    scale *= 1 - hero * (mobile ? .05 : .038) - board * .16;
    const size = Math.max(.53, scale / 285);
    for (const key of Object.keys(pointer)) pointer[key] += (target[key] - pointer[key]) * .12;
    for (const n of memory.keys()) if (Math.abs(progress - n) > 1.5) memory.delete(n);
    const first = shape(from), second = shape(to);
    draw({ first, second, t, cx, cy, scale, size, pointer, scene: reduced ? 0 : progress,
      time: reduced ? 0 : now * .00043,
      drift: reduced ? 0 : hero + .13 * Math.max(0, progress - 8) });
    annotations(Math.round(progress));
    labels.style.opacity = String(Math.max(0, 1 - Math.sin(Math.PI * t) * 2.2));
    lastDraw = now;
    if (!reduced) schedule();
  }
  function schedule() {
    if (!raf && !paused && !document.hidden) raf = requestAnimationFrame(tick);
  }
  function tick(now) {
    if (!reduced && now - lastDraw < (gl ? 26 : 48)) {
      raf = requestAnimationFrame(tick);
      return;
    }
    render(now);
  }
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); });
  canvas.addEventListener("webglcontextrestored", () => {
    draw = webglRenderer(canvas, gl);
    schedule();
  });
  window.addEventListener("pointermove", e => {
    if (!scale || reduced) return;
    target.x = (e.clientX * ratio - cx) / scale;
    target.y = (e.clientY * ratio - cy) / scale;
    target.amount = Math.hypot(target.x, target.y) < 1.5 ? 1 : 0;
  });
  document.addEventListener("pointerleave", () => { target.amount = 0; });
  document.addEventListener("visibilitychange", schedule);
  window.addEventListener("resize", schedule);
  return {
    show(position, still, covered) {
      progress = position;
      reduced = still;
      paused = covered;
      if (reduced) pointer.amount = target.amount = 0;
      schedule();
    }
  };
}
