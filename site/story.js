import { eras, milestones } from "./milestones.js";
import { Plot, projector } from "./plot.js";
import { foundations } from "./foundations.js";
import { deepArt } from "./deep-art.js";
import { agentArt } from "./agent-art.js";
import { openLab, closeLab } from "./lab.js";
import { createScore } from "./sound.js";

const $ = (selector) => document.querySelector(selector);
const root = document.documentElement;
const dir = $("#directory");
const strip = $("#strip");
const ribbon = $("#ribbon");
const tip = $("#tip");
const sound = createScore();
const last = milestones.length - 1;
const clamp = (x) => Math.min(last, Math.max(0, x));
const drawings = { ...foundations, ...deepArt, ...agentArt };
const plots = milestones.map((m) => {
  const p = new Plot(m.color, m.era < 2 || m.era > 3 ? "#89e9ce" : "#ffb373");
  drawings[m.id](p);
  return p;
});
const art = projector($("#architecture"), plots);
const preference = matchMedia("(prefers-reduced-motion: reduce)");
let reduced = preference.matches;
let current = -1;
let position = 0;
let stride = 1;
let playback;
let touch;
let animation;
let settle;
let intendedScroll = 0;
let target;
let origin;
history.scrollRestoration = "manual";

function node(tag, text, parent) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  parent.append(element);
  return element;
}

ribbon.style.setProperty("--n", milestones.length);
const index = eras.map(([name, tone], i) => {
  const group = node("section", "", $(".dir-body"));
  group.style.setProperty("--tone", tone);
  node("h3", name, group);
  const bar = node("span", name, $("#epochs"));
  bar.style.gridColumn = "span " + milestones.filter((m) => m.era === i).length;
  return group;
});

function hint(i) {
  const rect = stops[i].button.getBoundingClientRect();
  const box = $("#chronology").getBoundingClientRect();
  tip.textContent = milestones[i].year + " · " + milestones[i].title;
  tip.hidden = false;
  const left = rect.left - box.left + (rect.width - tip.offsetWidth) / 2;
  tip.style.left = Math.max(0, Math.min(box.width - tip.offsetWidth, left)) + "px";
  tip.style.top = rect.top - box.top - tip.offsetHeight - 5 + "px";
}

const stops = milestones.map((m, i) => {
  const button = node("button", "", $("#miniatures"));
  button.className = "stop";
  button.style.setProperty("--tone", m.color);
  button.setAttribute("aria-label", m.year + " · " + m.title);
  const miniature = node("canvas", "", button);
  miniature.setAttribute("aria-hidden", "true");
  miniature.width = 180;
  miniature.height = 112;
  const ctx = miniature.getContext("2d");
  ctx.scale(0.2, 0.2);
  plots[i].paint(ctx, true);
  node("span", m.year, button);
  button.onpointerenter = (event) => {
    if (event.pointerType === "mouse" && !touch) hint(i);
  };
  button.onpointerleave = button.onblur = () => {
    tip.hidden = true;
  };
  button.onfocus = () => {
    if (button.matches(":focus-visible")) hint(i);
  };
  button.onclick = () => go(i);
  const anchor = node("a", "", index[m.era]);
  anchor.href = "#" + m.id;
  node("span", m.year, anchor);
  anchor.append(m.title);
  anchor.onclick = (event) => {
    event.preventDefault();
    dir.close();
    go(i);
  };
  return { button, anchor };
});

function updateTitle(i) {
  current = i;
  const m = milestones[i];
  root.style.setProperty("--accent", m.color);
  sound.setScene(m.era);
  $("#era").textContent = eras[m.era][0];
  $("#count").textContent = String(i + 1).padStart(2, "0") + " / " + milestones.length;
  $("#year").textContent = m.year;
  $("#title").textContent = m.title;
  $("#change").textContent = m.change;
  $("#caption").textContent = m.caption;
  $("#citation span").textContent = m.credit;
  $("#citation").href = m.url;
  $("#architecture").setAttribute(
    "aria-label",
    m.title + ". " + plots[i].labels.map((l) => l.label).join(", "),
  );

  const next = milestones[(i + 1) % milestones.length];
  $("#previous").disabled = i === 0;
  $("#next-name").replaceChildren();
  node("small", next.year, $("#next-name"));
  $("#next-name").append(i === last ? "Start over" : next.title);
  $("#next").setAttribute("aria-label", i === last ? "Start over" : "Next · " + next.title);
  $("#scene").setAttribute("aria-label", i === last ? "Return to the beginning" : "Continue to " + next.title);
  for (const [k, { button, anchor }] of stops.entries()) {
    button.classList.toggle("past", k < i);
    for (const el of [button, anchor]) {
      if (i === k) el.setAttribute("aria-current", "step");
      else el.removeAttribute("aria-current");
    }
  }
  [...$("#epochs").children].forEach((e, k) => e.classList.toggle("current", k === m.era));
}

function paint(x, jump) {
  position = clamp(x);
  const i = jump ? (jump.t < 0.5 ? jump.from : jump.to) : Math.round(position);
  if (i !== current) updateTitle(i);
  const value = reduced ? i : position;
  const offset = jump ? jump.t - Math.round(jump.t) : value - i;
  const opacity = 1 - 0.7 * Math.abs(2 * offset) ** 4;
  $("#copy").style.opacity = opacity;
  $("#copy").style.transform = "translateY(" + -32 * offset + "px)";
  $("#drawing figcaption").style.opacity = opacity;
  ribbon.style.setProperty("--through", (100 * value) / last + "%");
  strip.scrollLeft = ((value + 0.5) * ribbon.offsetWidth) / milestones.length - strip.clientWidth / 2;
  art.show(value, jump);
}

function setScroll(x) {
  intendedScroll = Math.round(clamp(x) * stride);
  window.scrollTo(0, intendedScroll);
}
function resize() {
  const height = root.clientHeight;
  stride = Math.max(147, Math.min(250, Math.round(height * 0.25)));
  $("#distance").style.height = height + stride * last + "px";
  setScroll(position);
  paint(position);
}
function announce() {
  const m = milestones[current];
  $("#spoken").textContent = m.year + " · " + m.title + ". " + m.change;
  if (!$("dialog[open]")) history.replaceState(null, "", "#" + m.id);
}
function cancel() {
  clearTimeout(settle);
  cancelAnimationFrame(animation);
  animation = 0;
  target = undefined;
}

function stopPlayback() {
  clearInterval(playback);
  playback = null;
  $("#play").setAttribute("aria-pressed", "false");
  $("#play").setAttribute("aria-label", "Play timeline");
  $("#play").title = "Play timeline";
  $("#hint").textContent = "Scroll or select a year";
}

// Clicks, dragging and native scrolling share a single continuous position.
function go(destination, automatic = false, duration) {
  tip.hidden = true;
  if (!automatic) stopPlayback();
  const startIndex = current;
  cancel();
  origin = undefined;
  const from = position,
    to = clamp(destination);
  target = to;
  const gap = Math.abs(to - from);
  const ms = duration ?? Math.min(870, 525 + gap * 46);
  function end() {
    animation = 0;
    target = undefined;
    paint(to);
    setScroll(to);
    announce();
    if (to === last) stopPlayback();
  }
  if (reduced || gap < 0.005 || ms === 0) return end();
  const start = performance.now();
  function animate(time) {
    const u = Math.min(1, Math.max(0, (time - start) / ms));
    if (u === 1) return end();
    const t = u * u * (3 - 2 * u);
    const x = from + (to - from) * t;
    // Jump straight between distant diagrams. The marker still travels through
    // all the intervening dates without flashing every title on the way.
    paint(x, Math.abs(startIndex - to) > 1 ? { from: startIndex, to, t } : undefined);
    setScroll(x);
    animation = requestAnimationFrame(animate);
  }
  animation = requestAnimationFrame(animate);
}

function modalOpen() {
  return Boolean($("dialog[open]"));
}
function scrub(x) {
  if (origin === undefined) origin = Math.round(position);
  stopPlayback();
  cancel();
  tip.hidden = true;
  paint(x);
  settle = setTimeout(finishScroll, 215);
}
function finishScroll() {
  if (touch || modalOpen()) return;
  const moved = position - origin;
  const destination =
    Math.abs(moved) > 0.23 && Math.abs(moved) < 0.5 ? origin + Math.sign(moved) : Math.round(position);
  origin = undefined;
  go(destination, false, 250);
}
window.addEventListener(
  "scroll",
  () => {
    if (scrollY === intendedScroll || modalOpen()) return;
    intendedScroll = scrollY;
    scrub(scrollY / stride);
  },
  { passive: true },
);

function drag(surface, isStrip) {
  let dragged = false;
  surface.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    dragged = false;
    touch = { id: e.pointerId, x: e.clientX, y: e.clientY, start: position };
  });
  surface.addEventListener("pointermove", (e) => {
    if (!touch || touch.id !== e.pointerId) return;
    const dx = touch.x - e.clientX;
    if (!dragged && (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(touch.y - e.clientY))) return;
    dragged = true;
    surface.setPointerCapture(e.pointerId);
    const step = isStrip ? ribbon.offsetWidth / milestones.length : Math.min(310, innerWidth * 0.52);
    const fixedRail = isStrip && strip.clientWidth >= ribbon.offsetWidth;
    scrub(fixedRail ? (e.clientX - strip.getBoundingClientRect().left) / step - 0.5 : touch.start + dx / step);
    setScroll(position);
  });
  surface.addEventListener(
    "click",
    (e) => {
      if (dragged && e.detail) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      dragged = false;
    },
    true,
  );
}
drag(strip, true);
drag($("#scene"), false);
function release() {
  touch = null;
  if (origin !== undefined) finishScroll();
}
window.addEventListener("pointerup", release);
window.addEventListener("pointercancel", release);
window.addEventListener(
  "wheel",
  (event) => {
    if (modalOpen() || event.ctrlKey) return;
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
      event.preventDefault();
      scrub(position + event.deltaX / stride);
      setScroll(position);
    }
  },
  { passive: false },
);

function hold() {
  cancel();
  stopPlayback();
  origin = undefined;
  tip.hidden = true;
  if (Math.abs(current - position) > 0.0001) {
    paint(current);
    setScroll(current);
    announce();
  }
}
function showLab(id, view) {
  hold();
  const lab = openLab(id, view);
  if (!lab) return;
  setPaused();
  lab.onclose = () => {
    setPaused();
    announce();
  };
}
$(".brand").onclick = (e) => {
  e.preventDefault();
  go(0);
};
$("#explore").onclick = () => showLab(milestones[current].lab);
$("#play").onclick = () => {
  if (playback) return stopPlayback();
  $("#play").setAttribute("aria-pressed", "true");
  $("#play").setAttribute("aria-label", "Pause timeline");
  $("#play").title = "Pause timeline";
  $("#hint").textContent = "Playing timeline";
  playback = setInterval(() => go(current + 1, true), 6200);
  go((current + 1) % milestones.length, true);
};
$("#previous").onclick = () => go((target ?? current) - 1);
$("#next").onclick = $("#scene").onclick = () => go(((target ?? current) + 1) % milestones.length);
$("#sound").onclick = (e) => {
  const on = sound.toggle();
  e.currentTarget.setAttribute("aria-pressed", String(on));
  e.currentTarget.lastElementChild.textContent = on ? "Sound on" : "Sound off";
};

function setPaused() {
  art.pause(reduced || document.hidden || modalOpen());
}
function setReduced(on) {
  reduced = on;
  root.classList.toggle("reduced", on);
  $("#motion").setAttribute("aria-pressed", String(on));
  $("#motion").textContent = on ? "Motion reduced" : "Reduce motion";
  setPaused();
}
$("#motion").onclick = () => setReduced(!reduced);
preference.addEventListener("change", (e) => setReduced(e.matches));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopPlayback();
  setPaused();
});
function directory() {
  hold();
  dir.showModal();
  setPaused();
}
$("#directory-open").onclick = directory;
$("#directory-close").onclick = () => dir.close();
dir.onclose = () => {
  setPaused();
  if (location.hash === "#timeline") announce();
};
dir.onclick = (e) => {
  if (e.target !== dir) return;
  const r = dir.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dir.close();
};
window.addEventListener("keydown", (event) => {
  if (modalOpen() || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.key === " " && event.target.closest("button,a")) return;
  const at = target ?? current;
  const destinations = {
    ArrowRight: at + 1,
    ArrowDown: at + 1,
    ArrowLeft: at - 1,
    ArrowUp: at - 1,
    PageUp: at - 1,
    PageDown: at + 1,
    Home: 0,
    End: last,
    " ": at + 1,
  };
  if (!Object.hasOwn(destinations, event.key)) return;
  event.preventDefault();
  const dest = clamp(destinations[event.key]);
  if (strip.contains(document.activeElement)) stops[dest].button.focus({ preventScroll: true });
  go(dest);
});

const oldParts = ["prediction", "language", "memory", "generation", "action", "delegation"];
const oldIDs = ["least-squares", "ngrams", "elman", "gpt-3", "functions", "specialists"];
const second = {
  "statistical-learning": "id3",
  "neural-networks": "elman",
  "language-models": "chatgpt",
  "tool-using-agents": "react",
  "agent-teams": "shared-work",
};
const legacy = {
  classification: "id3",
  transformers: "transformer",
  coordination: "shared-work",
  "agent-teams": "specialists",
};
function route() {
  cancel();
  origin = undefined;
  stopPlayback();
  closeLab();
  const [key, view] = location.hash.slice(1).split("/");
  if (key === "timeline") return directory();
  if (dir.open) dir.close();
  const part = oldParts.indexOf(key.replace(/^part-/, ""));
  const id = view === "2" ? second[key] : part >= 0 ? oldIDs[part] : (legacy[key] ?? key);
  const i = milestones.findIndex((m) => m.id === id || m.lab === id);
  const dest = i < 0 ? 0 : i;
  paint(dest);
  setScroll(dest);
  if (["experiment", "explanation", "code", "history"].includes(view)) showLab(milestones[dest].lab, view);
}
window.addEventListener("hashchange", route);
window.addEventListener("resize", resize);
resize();
setReduced(reduced);
route();
