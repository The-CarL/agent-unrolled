import { nextPlace } from "./next-place.js";
import { benchmarks, paperChart } from "./benchmarks.js";
import { parts } from "./scenes.js";
import { notes } from "./chapters.js";
import { implementation } from "./notes.js";
import { createScore } from "./sound.js";
import { plotSpirals } from "./spirals.js";
import { regression, classifiers, clusters } from "./classical.js";
import { language, memory, attention } from "./sequence.js";
import { learn, agent, peers } from "./exhibits.js";
import { generation, chat } from "./generation.js";
import { delegation } from "./delegation.js";

const find = selector => document.querySelector(selector);
const rail = find("#rail");
const directory = find("#directory");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const score = createScore();

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function link(target, label) {
  const anchor = node("a", "", label);
  anchor.href = "#" + target;
  return anchor;
}

function toolExchange(container) {
  const days = [
    {day:"2027-06-07", times:["09:00","12:00"]},
    {day:"2027-06-08", times:["13:30","15:00"]},
  ];
  const selector = node("div", "dates");
  const graph = node("div", "availability");
  const trace = node("details", "exchange");
  const calls = node("div");
  trace.append(node("summary", "", "Inspect call and response"), calls);
  const slider = node("input");
  slider.type = "range";
  slider.min = 8;
  slider.max = 17;
  slider.step = .5;
  slider.value = 13;
  const label = node("label", "filter");
  const cutoff = node("span");
  label.append(cutoff, slider);
  const conclusion = node("output", "result");
  container.append(selector,graph,label,conclusion,trace);
  const buttons = days.map((d, i) => {
    const button = node("button", "", "June " + (7 + i));
    button.onclick = () => display(i);
    selector.append(button);
    return button;
  });
  const asTime = h => String(Math.floor(h)).padStart(2, "0") + (h % 1 ? ":30" : ":00");
  let current = 0;
  function display(i) {
    current = i;
    const {day,times} = days[i];
    const id = "call_" + (7+i);
    const start = asTime(Number(slider.value));
    const valid = times.filter(t => t >= start);
    cutoff.textContent = "Earliest start · " + start + " UTC";
    buttons.forEach((b,j) => b.setAttribute("aria-pressed", String(i === j)));
    const marks = times.map(t => {
      const [h, m] = t.split(":").map(Number);
      const pos = (h + m/60 - 8) / 9 * 100;
      return `<span class="time-mark ${t >= start ? 'eligible' : ''}" style="left:${pos}%">${t} ${t >= start ? '✓' : '×'}</span>`;
    });
    graph.innerHTML = `<div class="trip"><span>Model</span><i>available_slots</i><span>Calendar</span></div>
      <div class="return-path">← &nbsp; ${id} returned two openings</div>
      <div class="hour-scale" style="--start:${(Number(slider.value)-8)/9*100}%">
        ${marks.join("")}
        ${[8,11,14,17].map(h=>`<small style="left:${(h-8)/9*100}%">${asTime(h)}</small>`).join("")}
      </div>`;
    conclusion.textContent = valid.length + " of 2 eligible · " + (valid.length ? "Earliest " + valid[0] + " UTC" : "Try another day");
    calls.replaceChildren(
      node("h4", "", "Model → application"),
      node("pre", "", JSON.stringify({type:"function_call", name:"available_slots", call_id:id, arguments:JSON.stringify({day})}, null, 2)),
      node("h4", "", "Application → model"),
      node("pre", "", JSON.stringify({type:"function_call_output", call_id:id, output:JSON.stringify({day,times})}, null, 2))
    );
  }
  slider.oninput = () => display(current);
  display(0);
}

const figures = {
  "statistical-learning": regression, classification: classifiers, clustering: clusters,
  "natural-language": language, "neural-networks": learn,
  "recurrent-networks": memory, transformers: attention,
  "language-models": generation, "next-place": nextPlace, chat, tools: toolExchange,
  "tool-using-agents": agent, "agent-teams": delegation, coordination: peers,
};

function lesson(section) {
  const {id, title, topic, lead, paragraphs, history} = section;
  const element = node("section", "lesson");
  element.id = id;
  const heading = node("h3", "", title);
  heading.id = id + "-heading";
  element.setAttribute("aria-labelledby", heading.id);
  const intro = node("div", "lesson-intro");
  intro.append(node("p", "eyeline", topic), heading, node("p", "lead", lead));
  const below = node("div", "result-text");
  if (section.takeaway) below.append(node("p","takeaway",section.takeaway));
  if (benchmarks[id]) below.append(paperChart(benchmarks[id]));
  const body = node("div", "explanation");
  for (const paragraph of paragraphs) {
    const p = node("p");
    p.innerHTML = paragraph;
    body.append(p);
  }
  const figure = node("figure", "interactive");
  figure.id = id + "/experiment";
  figure.setAttribute("aria-label", topic);
  const origin = node("div", "origin");
  origin.id = id + "/history";
  const source = node("a", "", history[0]);
  source.href = history[2];
  source.target = "_blank";
  source.rel = "noopener";
  source.setAttribute("aria-label", "Source for " + topic + " · " + history[0]);
  source.append(node("span", "external-arrow"));
  origin.append(source, node("p", "", history[1]));
  const code = node("details", "inspect");
  code.id = id + "/code";
  code.append(node("summary", "", "Python & sources"), implementation(notes[id], topic));
  const why = node("details", "inspect mechanics");
  why.id = id + "/explanation";
  why.append(node("summary", "", "How it works"),body,origin);
  const tabs = node("div", "appendix");
  tabs.append(why,code);
  const when = node("a", "date", history[0]);
  when.href = "#" + origin.id;
  when.setAttribute("aria-label", "History · " + topic + " · " + history[0]);
  intro.prepend(when);
  element.append(intro, figure, below, tabs);
  return element;
}

const chapters = parts.map(part => {
  const article = node("article", "chapter");
  article.id = "part-" + part.name.toLowerCase();
  article.style.setProperty("--accent", part.color);
  const nav = link(article.id, "");
  nav.append(node("small","",part.year),node("span","part-name",part.name));
  nav.setAttribute("aria-label", part.year + " · " + part.name);
  nav.style.setProperty("--accent", part.color);
  rail.append(nav);
  const heading = node("header", "part-heading");
  heading.append(node("h2", "", part.title), node("p", "", part.intro));
  article.append(heading);
  const group = node("section", "contents-group");
  group.append(link(article.id, part.name));
  for (const section of part.sections) {
    group.append(link(section.id, section.topic));
    article.append(lesson(section));
  }
  find(".contents").append(group);
  find("#story").append(article);
  return article;
});

// Animate each published comparison once when its numbers enter view.
const reveal = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    reveal.unobserve(entry.target);
    entry.target.classList.add("visible");
  }
});
document.querySelectorAll(".benchmark").forEach(chart => reveal.observe(chart));

for (const [id, mount] of Object.entries(figures)) {
  mount(document.getElementById(id + "/experiment"));
}

// Prior links to the second scene of a chapter still reach its continuation.
const oldLinks = {
  "statistical-learning/2": "classification",
  "neural-networks/2": "recurrent-networks",
  "language-models/2": "chat",
  "tool-using-agents/2": "tool-using-agents",
  "agent-teams/2": "coordination"
};
function followHash() {
  const hash = location.hash.slice(1);
  if (hash === "timeline") {
    directory.showModal();
    return;
  }
  if (directory.open) directory.close();
  const target = document.getElementById(oldLinks[hash] ?? hash);
  if (!target) return;
  const details = target.closest("details");
  if (details) details.open = true;
  target.scrollIntoView({block:"start"});
}
window.addEventListener("hashchange", followHash);
if (location.hash) document.fonts.ready.then(followHash);

find(".index-control").onclick = () => directory.showModal();
directory.querySelector(".close").onclick = () => directory.close();
directory.addEventListener("click", event => {
  if (event.target.closest("a")) directory.close();
  if (event.target === directory) {
    const box = directory.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) directory.close();
  }
});
directory.addEventListener("close", () => {
  if (location.hash === "#timeline") history.replaceState(null, "", "#overview");
});

let active = -1;
let queued = false;
function track() {
  queued = false;
  const index = Math.max(0, chapters.findLastIndex(chapter => chapter.getBoundingClientRect().top <= innerHeight * .28));
  if (index !== active) {
    active = index;
    score.setScene(index);
    for (const [i, anchor] of [...rail.children].entries()) {
      if (i === index) anchor.setAttribute("aria-current", "location");
      else anchor.removeAttribute("aria-current");
    }
    const anchor = rail.children[index];
    rail.scrollLeft = anchor.offsetLeft - (rail.clientWidth - anchor.offsetWidth) / 2;
  }
  const length = document.documentElement.scrollHeight - innerHeight;
  find(".progress").style.transform = "scaleX(" + Math.min(scrollY / length, 1) + ")";
}
function refresh() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(track);
}
addEventListener("scroll", refresh, {passive:true});
addEventListener("resize", refresh);
track();

find(".sound").onclick = event => {
  const playing = score.toggle();
  event.currentTarget.setAttribute("aria-pressed", String(playing));
  find(".sound-text").textContent = playing ? "Sound on" : "Sound off";
};

plotSpirals(find(".hero"));
let still = motion.matches;
function setMotion(reduced) {
  still = reduced;
  document.documentElement.classList.toggle("reduced", still);
  const button = find(".motion");
  button.setAttribute("aria-pressed", String(still));
  button.textContent = still ? "Motion reduced" : "Reduce motion";
}
find(".motion").onclick = () => setMotion(!still);
motion.addEventListener("change", event => setMotion(event.matches));
setMotion(still);
