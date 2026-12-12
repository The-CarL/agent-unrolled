import {fitTree, classifyTree} from "./classical.js";

// Two arms of one spiral. The training and test sets use independent noise.
function points(seed, count) {
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const noise = () => (random() + random() + random() - 1.5) * .21;
  return Array.from({length: count}, (_, i) => {
    const t = (Math.floor(i / 2) + random()) / (count / 2);
    const a = 5.35 * t - 2 + (i % 2) * Math.PI;
    const r = .15 + .86 * t;
    return {x: r * Math.cos(a) + noise(), y: r * Math.sin(a) + noise(), accepted: i % 2 === 0};
  });
}

const training = points(29, 120);
export const test = points(42, 100);

// Optimize the soft-margin dual in pairs, keeping sum(alpha_i * y_i) = 0.
// Only the similarity function changes between the two SVMs.
function fit(kernel, cost) {
  const n = training.length;
  const labels = training.map(p => p.accepted ? 1 : -1);
  const K = training.map(a => training.map(b => kernel(a, b)));
  const alpha = new Float64Array(n);
  const scores = new Float64Array(n);
  for (let pass = 0; pass < 600; pass++) {
    let change = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < i; j++) {
        const sign = labels[i] * labels[j];
        const slope = 1 - sign - labels[i] * (scores[i] - scores[j]);
        const min = Math.max(-alpha[i], sign > 0 ? alpha[j] - cost : -alpha[j]);
        const max = Math.min(cost - alpha[i], sign > 0 ? alpha[j] : cost - alpha[j]);
        const delta = Math.max(min, Math.min(max, slope / (K[i][i] + K[j][j] - 2 * K[i][j])));
        if (Math.abs(delta) < 1e-9) continue;
        alpha[i] += delta;
        alpha[j] -= sign * delta;
        change = Math.max(change, Math.abs(delta));
        for (let k = 0; k < n; k++) scores[k] += delta * labels[i] * (K[i][k] - K[j][k]);
      }
    }
    if (change < 1e-6) break;
  }
  const free = labels.flatMap((y, i) => alpha[i] > 1e-6 && alpha[i] < cost - 1e-6 ? [y - scores[i]] : []);
  const bias = free.reduce((a,b) => a+b, 0) / free.length;
  const support = training.flatMap((p, i) => alpha[i] > 1e-6 ? [{p, weight: labels[i] * alpha[i]}] : []);
  return point => {
    let sum = bias;
    for (const {p, weight} of support) sum += weight * kernel(p, point);
    return sum;
  };
}

export function compare() {
  const tree = fitTree(training, 5);
  return [
    {name: "Linear SVM", predict: fit((a,b) => a.x*b.x + a.y*b.y, 1),
      caption: "One straight cut. Both spirals cross it, so even the best margin leaves many dots on the wrong side."},
    {name: "Decision tree", predict: p => classifyTree(tree, p) ? 1 : -1,
      caption: "Five levels of horizontal and vertical cuts follow the arms in steps. Look for mistakes near the corners."},
    {name: "Kernel SVM", predict: fit((a,b) => Math.exp(-6 * ((a.x-b.x)**2 + (a.y-b.y)**2)), 4),
      caption: "Nearby examples exert more influence. The boundary bends around the two spirals and separates most dots."},
  ].map(m => ({...m, hits: test.filter(p => (m.predict(p) >= 0) === p.accepted).length}));
}

// Sample the signed score once per grid point. The white contour is score = 0.
// The ink on either side encodes the sign, never an estimated probability.
function landscape(model, aspect) {
  const w = 1100, h = Math.round(w / aspect);
  const scale = Math.min(w / 2.62, h / 2.23);
  const step = 5;
  const cols = Math.ceil(w/step) + 1;
  const rows = Math.ceil(h/step) + 1;
  const field = Float32Array.from({length: cols*rows}, (_, i) => model.predict({
    x: (i % cols * step - w/2) / scale, y: (h/2 - Math.floor(i/cols) * step) / scale,
  }));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(w, h);
  const pixels = image.data;
  const tree = model.name === "Decision tree";
  for (let y = 0; y < h; y++) {
    const ty = y % step / step;
    for (let x = 0; x < w; x++) {
      const tx = x % step / step;
      const i = Math.floor(x/step) + Math.floor(y/step) * cols;
      const a = field[i], b = field[i+1], c = field[i+cols], d = field[i+cols+1];
      const lo = a + (c-a)*ty, hi = b + (d-b)*ty;
      const value = lo + tx*(hi-lo);
      const slope = Math.hypot(hi-lo, c-a + tx*(a-b-c+d)) / step;
      const dist = Math.abs(value) / Math.max(slope, .001);
      const bands = Math.abs(value) * (model.name === "Linear SVM" ? 16 : 14);
      const ridge = Math.abs(bands - Math.round(bands));
      const edge = Math.min(1, Math.max(0, 2.05-dist)) * .86;
      const intensity = tree ? .35 : .14 + Math.min(.38, Math.abs(value)*.2)
        + .35 * Math.max(0, 1-ridge/(slope*16+.014));
      const fade = Math.max(0, Math.min(1, (1.24 - Math.hypot((x/w-.5)*2, (y/h-.5)*2)) * 2.7));
      const grain = ((Math.imul(2654435761, (x+731*y)^((y*17+x*7)<<13))>>>16)/65536 - .5);
      const amount = intensity + grain*.13;
      const j = (y*w + x)*4;
      pixels[j] = (value > 0 ? 22 : 228)*amount + edge*235;
      pixels[j+1] = (value > 0 ? 199 : 99)*amount + edge*237;
      pixels[j+2] = (value > 0 ? 179 : 57)*amount + edge*235;
      pixels[j+3] = fade*255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return {canvas, scale};
}

export function plotSpirals(root) {
  const models = compare();
  const canvas = root.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const description = root.querySelector(".caption");
  const probeValue = root.querySelector(".probe-value");
  let cursor;
  const choices = root.querySelector(".choices");
  let current, drawing;
  const controls = models.map((model, i) => {
    const b = document.createElement("button");
    b.innerHTML = '<span>' + model.name + '</span><i><b style="width:' + model.hits + '%"></b></i><strong>' + model.hits + '%</strong>';
    b.setAttribute("aria-label", model.name + ", " + model.hits + "% correct");
    b.onclick = () => select(i);
    choices.append(b);
    return b;
  });

  function render(probe) {
    const {canvas: background, scale} = drawing;
    const {width:w, height:h} = background;
    const radius = w / canvas.clientWidth;
    ctx.drawImage(background, 0, 0);
    function point(p, size, probe) {
      const x = w/2+p.x*scale, y = h/2-p.y*scale;
      const wrong = p.accepted !== (current.predict(p) >= 0);
      ctx.fillStyle = p.accepted ? "#70ffe7" : "#ff956a";
      ctx.strokeStyle = "#101319";
      ctx.lineWidth = 1.2*radius;
      ctx.beginPath();
      ctx.arc(x,y,size,0,2*Math.PI);
      ctx.fill();
      ctx.stroke();
      if (wrong || probe) {
        ctx.strokeStyle = "#fff9e9";
        ctx.beginPath();
        ctx.arc(x,y,size+2.7*radius,0,2*Math.PI);
        ctx.stroke();
      }
    }
    test.forEach(p => point(p, Math.max(6, 3.3*radius)));
    if (probe) {
      const {x,y} = probe;
      ctx.strokeStyle = "#fffb";
      ctx.lineWidth = .8*radius;
      ctx.setLineDash([3*radius, 4*radius]);
      ctx.beginPath();
      ctx.moveTo(0, y); ctx.lineTo(w,y);
      ctx.moveTo(x, 0); ctx.lineTo(x,h);
      ctx.stroke();
      ctx.setLineDash([]);
      const p = {x: (x-w/2)/scale, y: (h/2-y)/scale};
      const accepted = current.predict(p) >= 0;
      point({...p,accepted},5*radius,true);
      ctx.font = '500 '+(12*radius)+'px monospace';
      const label = accepted ? "Predicts mint" : "Predicts coral";
      probeValue.textContent = label + " at " + p.x.toFixed(2) + ", " + p.y.toFixed(2);
      const bw = ctx.measureText(label).width+18*radius;
      const left = Math.min(w-bw, x+10*radius), top = Math.max(0,y-42*radius);
      ctx.fillStyle = "#090e14";
      ctx.fillRect(left,top,bw,28*radius);
      ctx.fillStyle = accepted ? "#70ffe7" : "#ff956a";
      ctx.fillText(label,left+9*radius,top+18*radius);
    }
  }

  function select(index) {
    const aspect = canvas.clientWidth / Math.max(canvas.clientHeight, 1);
    if (!aspect) return;
    const change = current && current !== models[index];
    current = models[index];
    controls.forEach((el,i) => el.setAttribute("aria-pressed", String(index === i)));
    if (current.aspect !== aspect) {
      current.aspect = aspect;
      current.drawing = landscape(current, aspect);
    }
    drawing = current.drawing;
    canvas.width = drawing.canvas.width;
    canvas.height = drawing.canvas.height;
    cursor = null;
    description.textContent = current.caption;
    const errors = test.length - current.hits;
    root.querySelector(".errors").textContent = errors + " misses";
    canvas.setAttribute("aria-label", current.name + " decision regions. " + current.hits + " of 100 test points correct. " + current.caption);
    render();
    if (change && !document.documentElement.classList.contains("reduced")) {
      canvas.animate([{opacity: .5}, {opacity: 1}], {duration: 280, easing: "ease-out"});
    }
  }
  function moveTo(x,y) {
    cursor = { x: Math.max(0,Math.min(canvas.width,x)), y: Math.max(0,Math.min(canvas.height,y)) };
    render(cursor);
  }
  function reset() {
    cursor = null;
    probeValue.textContent = "";
    render();
  }
  function probe(event) {
    moveTo(event.offsetX * canvas.width / canvas.clientWidth, event.offsetY * canvas.height / canvas.clientHeight);
  }
  canvas.addEventListener("pointermove", e => {
    if (e.pointerType === "mouse") probe(e);
  });
  canvas.addEventListener("click", probe);
  canvas.addEventListener("pointerleave", e => {
    if (e.pointerType === "mouse") reset();
  });
  canvas.addEventListener("blur", reset);
  canvas.addEventListener("keydown", e => {
    if (e.key === "Escape") return reset();
    const delta = { ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0] }[e.key];
    if (!delta) return;
    e.preventDefault();
    const {x,y} = cursor ?? {x:canvas.width/2,y:canvas.height/2};
    moveTo(x + delta[0]*21, y + delta[1]*21);
  });
  new ResizeObserver(() => select(Math.max(0,models.indexOf(current)))).observe(canvas);
  select(2);
}
