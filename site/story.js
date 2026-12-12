import { scenes } from "./scenes.js";
import { renderNotes } from "./notes.js";
import { createScore } from "./sound.js";
import { createParticles } from "./particles.js";

const find = selector => document.querySelector(selector);
const rail = find("#rail");
const directory = find("#directory");
const explore = find("#explore");
const lenses = [...document.querySelectorAll("[data-lens]")];
const systemMotion = matchMedia("(prefers-reduced-motion: reduce)");
const portrait = matchMedia("(max-width:720px) and (orientation:portrait)");
const page = document.documentElement;
const score = createScore();
const artwork = createParticles(find("#universe"), find("#annotations"));
const colors = ["#beafff", "#ffb286", "#c1a5ff", "#80e9dd", "#f7b987", "#ffadbc"];
const panels = [find("#intro")];
const stops = [{ name: "Introduction", id: "overview", year: "Intro" }, ...scenes];
const last = 2 * scenes.length;
let current = 0;
let unit = 0;
let reduced = systemMotion.matches;
let changingRoute = false;
let focusStep;

function make(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function setup() {
  stops.forEach((stop, index) => {
    const dot = make("a", "stop", stop.year);
    dot.setAttribute("aria-label", index ? stop.year + " · " + stop.name : stop.name);
    dot.href = "#" + stop.id;
    dot.title = stop.name;
    dot.style.left = 100 * index / scenes.length + "%";
    rail.append(dot);
    const item = make("a", "destination");
    item.href = dot.hash;
    item.append(make("small", "", stop.year), make("span", "", stop.name), make("span", "arrow"));
    find(".contents").append(item);
  });
  scenes.forEach(scene => {
    for (const [part, text] of scene.beats.entries()) {
      const panel = make("section", "beat");
      panel.inert = true;
      const headline = make("h2", "", text.title);
      headline.id = scene.id + "-title-" + part;
      panel.setAttribute("aria-labelledby", headline.id);
      const era = make("div", "eyeline", scene.year);
      era.append(make("span", "bar"), document.createTextNode(scene.name));
      const exploreLink = make("a", "read-more");
      exploreLink.href = "#" + scene.id + "/experiment";
      exploreLink.setAttribute("aria-haspopup", "dialog");
      const icon = make("span", "circle");
      icon.append(make("span", "plus"));
      exploreLink.append(icon, document.createTextNode("Explore the mechanics"));
      panel.append(era, headline, make("p", "", text.body), exploreLink);
      find("#story").append(panel);
      panels.push(panel);
    }
  });
  for (let i = 0; i <= last; i++) find(".scroll-region").append(make("div", "stop-area"));
}

function chapter(step) {
  return Math.ceil(step / 2);
}

function address(step) {
  return "#" + stops[chapter(step)].id + (step && step % 2 === 0 ? "/2" : "");
}

function markActive(node, isActive) {
  if (isActive) node.setAttribute("aria-current", "step");
  else node.removeAttribute("aria-current");
}

function setStep(step) {
  const index = chapter(step);
  const stop = stops[index];
  panels[current].classList.remove("active");
  panels[current].inert = true;
  current = step;
  panels[step].classList.add("active");
  panels[step].inert = false;
  page.style.setProperty("--accent", colors[index]);
  for (const [i, dot] of [...rail.children].entries()) {
    markActive(dot, i === index);
    dot.classList.toggle("visited", i < index);
    markActive(find(".contents").children[i], i === index);
  }
  find("#previous").disabled = step === 0;
  find("#next").classList.toggle("restart", step === last);
  find("#next").setAttribute("aria-label", step === last ? "Return to beginning" : "Next scene");
  document.title = (index ? stop.year + " · " + stop.name : "From prediction to agency") + " · Agent Unrolled";
  score.setScene(index);
  find("#narration").textContent = index
    ? stop.year + ". " + stop.name + ". " + panels[step].querySelector("h2").textContent + ". " + panels[step].querySelector("p").textContent
    : "From prediction to agency. " + find("#intro p").textContent;
}

function paint() {
  const position = Math.max(0, Math.min(last, scrollY / unit));
  const step = Math.round(position);
  if (current !== step) {
    setStep(step);
    if (!explore.open && !changingRoute) history.replaceState(null, "", address(step));
  }
  if (step === focusStep) {
    const title = panels[step].querySelector("h1, h2");
    title.tabIndex = -1;
    title.focus({preventScroll:true});
    focusStep = undefined;
  }
  const phase = position - step;
  const travel = Math.max(0, Math.min(1, (Math.abs(phase) - .14) / .36));
  const easing = travel * travel * (3 - 2 * travel);
  const offset = reduced ? 0 : -Math.sign(phase) * easing * 30;
  panels[step].style.transform = "translateY(calc(" + (portrait.matches ? "0%" : "-50%") + " + " + offset + "px))";
  panels[step].style.opacity = reduced ? 1 : 1 - easing * .87;
  const distance = position <= 1 ? position : 1 + (position - 1) / 2;
  rail.style.setProperty("--journey", Math.min(100, 100 * distance / scenes.length) + "%");
  artwork.show(reduced ? step : step + Math.sign(phase) * easing / 2, reduced, explore.open || directory.open);
}

function jump(step, animate = true) {
  const goal = Math.max(0, Math.min(last, step));
  window.scrollTo({top: unit * goal, behavior: animate && !reduced && Math.abs(goal-current) <= 2 ? "smooth" : "instant"});
  paint();
}

function resize() {
  unit = Math.round(innerHeight * .86);
  page.style.setProperty("--step", unit + "px");
  page.style.setProperty("--view", innerHeight + "px");
  jump(current, false);
}

function showNotes(index, lens) {
  const scene = scenes[index];
  find("#notes-heading").textContent = scene.name;
  for (const link of lenses) {
    link.href = "#" + scene.id + "/" + link.dataset.lens;
    markActive(link, link.dataset.lens === lens);
  }
  renderNotes(find("#reading"), index, lens);
  if (!explore.open) explore.showModal();
  explore.scrollTop = 0;
  paint();
}

function route(animate = false) {
  const [id, suffix] = location.hash.slice(1).split("/");
  if (id === "timeline") {
    if (explore.open) explore.close();
    if (!directory.open) directory.showModal();
    paint();
    return;
  }
  if (directory.open) directory.close();
  const index = Math.max(stops.findIndex(item => item.id === id), 0);
  const notes = index > 0 && lenses.some(a => a.dataset.lens === suffix);
  const step = index ? 2 * index - (suffix === "2" ? 0 : 1) : 0;
  changingRoute = true;
  if (notes) {
    jump(chapter(current) === index ? current : step, false);
    showNotes(index - 1, suffix);
  } else {
    if (explore.open) explore.close();
    if (animate) focusStep = step;
    jump(step, animate);
  }
  changingRoute = false;
}

function setMotion(on) {
  reduced = on;
  page.classList.toggle("reduced", on);
  const motion = find(".motion");
  motion.setAttribute("aria-pressed", String(on));
  motion.textContent = on ? "Motion reduced" : "Reduce motion";
  paint();
}

setup();
history.scrollRestoration = "manual";
setStep(0);
resize();
setMotion(reduced);
route();
window.addEventListener("scroll", paint, {passive:true});
window.addEventListener("resize", resize);
window.addEventListener("hashchange", () => route());
find("#previous").onclick = () => jump(current - 1);
find("#next").onclick = () => jump(current === last ? 0 : current + 1);
find(".motion").onclick = () => setMotion(!reduced);
systemMotion.addEventListener("change", event => setMotion(event.matches));
find(".index-control").onclick = () => {
  history.pushState({overlay:true}, "", "#timeline");
  route();
};
find(".sound").onclick = event => {
  const playing = score.toggle();
  event.currentTarget.setAttribute("aria-pressed", String(playing));
  find(".sound-text").textContent = playing ? "Sound on" : "Sound off";
};

for (const dialog of [directory, explore]) {
  function dismiss() {
    if (history.state?.overlay) history.back();
    else {
      history.replaceState(null, "", address(current));
      dialog.close();
    }
  }
  dialog.querySelector(".close").onclick = dismiss;
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    dismiss();
  });
  dialog.addEventListener("click", event => {
    const box = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom)) dismiss();
  });
  dialog.addEventListener("close", paint);
}

document.addEventListener("click", event => {
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const anchor = event.target.closest("a[href^='#']");
  if (!anchor) return;
  event.preventDefault();
  if (directory.open) history.replaceState(null, "", anchor.hash);
  else if (explore.open) history.replaceState(history.state, "", anchor.hash);
  else if (location.hash !== anchor.hash) {
    history.pushState(anchor.classList.contains("read-more") ? {overlay:true} : null, "", anchor.hash);
  }
  route(true);
});
document.addEventListener("keydown", event => {
  if (explore.open || directory.open || event.ctrlKey || event.altKey || event.metaKey) return;
  const navigation = {ArrowRight:current+1, ArrowDown:current+1, PageDown:current+1,
    ArrowLeft:current-1, ArrowUp:current-1, PageUp:current-1, Home:0, End:last};
  if (Object.hasOwn(navigation, event.key)) {
    event.preventDefault();
    jump(navigation[event.key]);
  }
});
