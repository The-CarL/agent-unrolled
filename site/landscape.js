const DEFAULT_ROTATION = -0.61;
const DEFAULT_TILT = 0.51;
const CAMERA_DISTANCE = 6.4;
const MESH_STEPS = 44;
const PLOT_EDGE = 1.18;
const FLOOR = -0.09;

function mound(x, y, centerX, centerY, width, length) {
  return Math.exp(-(((x - centerX) / width) ** 2 + ((y - centerY) / length) ** 2));
}

function heightAt(x, y) {
  const ridgeX = 0.34 * y - 0.24 * Math.sin(2.8 * y) - 0.13;
  const ridge = 0.98 * mound(x, y, ridgeX, -0.27, 0.26, 0.76);
  const summit = 0.83 * mound(x, y, 0.42, -0.35, 0.30, 0.36);
  const shoulder = 0.40 * mound(x, y, 0.49, 0.19, 0.36, 0.28);
  const foothill = 0.34 * mound(x, y, -0.57, 0.35, 0.25, 0.34);
  const saddle = 0.16 * mound(x, y, -0.48, -0.38, 0.43, 0.49);
  const folds = 0.03 * (Math.sin(12 * x + 7 * y) + Math.cos(10 * y - 4 * x));
  const edge = (1 - Math.abs(x) ** 6) * (1 - Math.abs(y) ** 6);
  return 0.018 + edge * Math.max(0, ridge + summit + shoulder + foothill + saddle + folds);
}

function buildMesh() {
  const points = [];
  const faces = [];
  const spacing = 2 / MESH_STEPS;
  const rowLength = MESH_STEPS + 1;

  for (let row = 0; row <= MESH_STEPS; row += 1) {
    for (let column = 0; column <= MESH_STEPS; column += 1) {
      const x = -1 + column * spacing;
      const y = -1 + row * spacing;
      points.push([x, y, heightAt(x, y)]);
    }
  }

  for (let row = 0; row < MESH_STEPS; row += 1) {
    for (let column = 0; column < MESH_STEPS; column += 1) {
      const first = row * rowLength + column;
      const indices = [first, first + 1, first + rowLength + 1, first + rowLength];
      const height = points[first][2];
      const slopeX = (points[first + 1][2] - height) / spacing;
      const slopeY = (points[first + rowLength][2] - height) / spacing;
      const light = Math.max(0, (0.46 * slopeX + 0.42 * slopeY + 0.78) / Math.hypot(1, slopeX, slopeY));
      const shade = 0.09 + 0.38 * height + 0.45 * (1 - light);
      faces.push({
        indices,
        fill: `rgb(${Math.round(252 - 46 * shade)} ${Math.round(243 - 123 * shade)} ${Math.round(229 - 152 * shade)})`,
        line: `rgba(155, 62, 25, ${(0.27 + 0.29 * shade).toFixed(3)})`,
      });
    }
  }

  return { points, faces };
}

const mesh = buildMesh();
const plotCorners = [
  [-PLOT_EDGE, -PLOT_EDGE, FLOOR], [PLOT_EDGE, -PLOT_EDGE, FLOOR],
  [PLOT_EDGE, PLOT_EDGE, FLOOR], [-PLOT_EDGE, PLOT_EDGE, FLOOR],
];

function projection(rotation, tilt) {
  const cosRotation = Math.cos(rotation);
  const sinRotation = Math.sin(rotation);
  const cosTilt = Math.cos(tilt);
  const sinTilt = Math.sin(tilt);

  return ([x, y, z]) => {
    const distanceAlongPlot = x * sinRotation + y * cosRotation;
    const depth = distanceAlongPlot * cosTilt + z * sinTilt;
    const perspective = CAMERA_DISTANCE / (CAMERA_DISTANCE - depth);
    return {
      x: (x * cosRotation - y * sinRotation) * perspective,
      y: (distanceAlongPlot * sinTilt - z * cosTilt) * perspective,
      depth,
    };
  };
}

function strokeLine(context, from, to) {
  context.beginPath();
  context.moveTo(from.x, from.y);
  context.lineTo(to.x, to.y);
  context.stroke();
}

function render(context, width, height, rotation, tilt) {
  const project = projection(rotation, tilt);
  const positions = mesh.points.map(project);
  const corners = plotCorners.map(project);
  const bounds = positions.concat(corners);
  const minX = Math.min(...bounds.map(({ x }) => x));
  const maxX = Math.max(...bounds.map(({ x }) => x));
  const minY = Math.min(...bounds.map(({ y }) => y));
  const maxY = Math.max(...bounds.map(({ y }) => y));
  const margin = Math.min(24, width * 0.05, height * 0.095);
  const scale = Math.min((width - 2 * margin) / (maxX - minX), (height - 2 * margin) / (maxY - minY));
  const screen = (point) => ({
    x: width / 2 + scale * (point.x - (minX + maxX) / 2),
    y: height / 2 + scale * (point.y - (minY + maxY) / 2),
  });
  const place = (point) => screen(project(point));

  context.clearRect(0, 0, width, height);
  context.lineWidth = 0.65;
  context.strokeStyle = "rgba(137, 74, 43, 0.15)";
  for (let step = 0; step <= 12; step += 1) {
    const position = PLOT_EDGE * (step / 6 - 1);
    strokeLine(context, place([position, -PLOT_EDGE, FLOOR]), place([position, PLOT_EDGE, FLOOR]));
    strokeLine(context, place([-PLOT_EDGE, position, FLOOR]), place([PLOT_EDGE, position, FLOOR]));
  }

  // Draw the back faces first. Each filled cell hides mesh lines behind it.
  const projectedFaces = mesh.faces.map((face) => ({
    face,
    depth: face.indices.reduce((sum, index) => sum + positions[index].depth, 0),
  }));
  projectedFaces.sort((left, right) => left.depth - right.depth);
  const vertices = positions.map(screen);
  context.lineWidth = 0.58;
  context.lineJoin = "round";

  for (const { face } of projectedFaces) {
    const [a, b, c, d] = face.indices.map((index) => vertices[index]);
    context.beginPath();
    context.moveTo(a.x, a.y);
    context.lineTo(b.x, b.y);
    context.lineTo(c.x, c.y);
    context.lineTo(d.x, d.y);
    context.closePath();
    context.fillStyle = face.fill;
    context.fill();
    context.strokeStyle = face.line;
    context.stroke();
  }

  const nearest = corners.reduce((best, corner, index) => corner.depth > corners[best].depth ? index : best, 0);
  const [frontX, frontY] = plotCorners[nearest];
  const front = place([frontX, frontY, FLOOR]);

  context.strokeStyle = "rgba(137, 74, 43, 0.65)";
  context.lineWidth = 0.82;
  strokeLine(context, front, place([-frontX, frontY, FLOOR]));
  strokeLine(context, front, place([frontX, -frontY, FLOOR]));

  for (let step = 1; step <= 10; step += 1) {
    const ratio = 1 - 2 * step / 11;
    const tick = step % 5 === 0 ? 0.07 : 0.041;
    strokeLine(context, place([frontX * ratio, frontY, FLOOR]), place([frontX * ratio, frontY * (1 + tick), FLOOR]));
    strokeLine(context, place([frontX, frontY * ratio, FLOOR]), place([frontX * (1 + tick), frontY * ratio, FLOOR]));
  }

  context.fillStyle = "rgba(117, 63, 36, 0.82)";
  context.font = "italic 13px Georgia, serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  const xLabel = place([-frontX * 1.045, frontY * 1.075, FLOOR]);
  const yLabel = place([frontX * 1.075, -frontY * 1.045, FLOOR]);
  context.fillText("w₁", xLabel.x, xLabel.y);
  context.fillText("w₂", yLabel.x, yLabel.y);
}

export function mountLandscape(canvas) {
  const context = canvas.getContext("2d");
  if (!context) return () => {};

  const listeners = new AbortController();
  const { signal } = listeners;
  let rotation = DEFAULT_ROTATION;
  let tilt = DEFAULT_TILT;
  let frame = null;
  let drag = null;

  function draw() {
    frame = null;
    const { width, height } = canvas.getBoundingClientRect();
    if (width < 1 || height < 1) return;

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 3);
    const pixelWidth = Math.round(width * pixelRatio);
    const pixelHeight = Math.round(height * pixelRatio);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    context.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
    render(context, width, height, rotation, tilt);
  }

  function scheduleDraw() {
    if (frame === null) frame = window.requestAnimationFrame(draw);
  }

  if (!canvas.hasAttribute("tabindex")) canvas.tabIndex = 0;
  canvas.style.touchAction = "pan-y";

  canvas.addEventListener("pointerdown", (event) => {
    if (drag || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX };
    canvas.setPointerCapture(event.pointerId);
  }, { signal });

  canvas.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    const delta = event.clientX - drag.x;
    if (delta === 0) return;
    rotation += delta * 0.012;
    drag.x = event.clientX;
    scheduleDraw();
  }, { signal });

  function releaseDrag(event) {
    if (drag?.id === event.pointerId) drag = null;
  }

  canvas.addEventListener("pointerup", releaseDrag, { signal });
  canvas.addEventListener("pointercancel", releaseDrag, { signal });
  canvas.addEventListener("lostpointercapture", releaseDrag, { signal });
  canvas.addEventListener("keydown", (event) => {
    switch (event.key) {
      case "ArrowLeft": rotation -= 0.16; break;
      case "ArrowRight": rotation += 0.16; break;
      case "ArrowUp": tilt = Math.min(0.84, tilt + 0.055); break;
      case "ArrowDown": tilt = Math.max(0.29, tilt - 0.055); break;
      case "Home": rotation = DEFAULT_ROTATION; tilt = DEFAULT_TILT; break;
      default: return;
    }
    event.preventDefault();
    scheduleDraw();
  }, { signal });

  const resize = new ResizeObserver(scheduleDraw);
  resize.observe(canvas);
  window.addEventListener("resize", scheduleDraw, { signal });
  scheduleDraw();

  return () => {
    listeners.abort();
    resize.disconnect();
    if (frame !== null) window.cancelAnimationFrame(frame);
  };
}
