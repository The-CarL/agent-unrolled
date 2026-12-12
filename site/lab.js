import { nextPlace } from "./next-place.js";
import { benchmarks, paperChart } from "./benchmarks.js";
import { parts } from "./scenes.js";
import { notes } from "./chapters.js";
import { implementation } from "./notes.js";
import { plotSpirals } from "./spirals.js";
import { regression, classifiers, clusters } from "./classical.js";
import { language, memory, attention } from "./sequence.js";
import { learn, agent, peers } from "./exhibits.js";
import { generation, chat } from "./generation.js";
import { delegation } from "./delegation.js";

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function toolExchange(container) {
  const days = [
    { day: "2027-06-07", times: ["09:00", "12:00"] },
    { day: "2027-06-08", times: ["13:30", "15:00"] },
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
  slider.step = 0.5;
  slider.value = 13;
  const label = node("label", "filter");
  const cutoff = node("span");
  label.append(cutoff, slider);
  const conclusion = node("output", "result");
  container.append(selector, graph, label, conclusion, trace);
  const buttons = days.map((d, i) => {
    const button = node("button", "", "June " + (7 + i));
    button.onclick = () => display(i);
    selector.append(button);
    return button;
  });
  const asTime = (h) => String(Math.floor(h)).padStart(2, "0") + (h % 1 ? ":30" : ":00");
  let current = 0;
  function display(i) {
    current = i;
    const { day, times } = days[i];
    const id = "call_" + (7 + i);
    const start = asTime(Number(slider.value));
    const valid = times.filter((t) => t >= start);
    cutoff.textContent = "Earliest start · " + start + " UTC";
    buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
    const marks = times.map((t) => {
      const [h, m] = t.split(":").map(Number);
      const pos = ((h + m / 60 - 8) / 9) * 100;
      return `<span class="time-mark ${t >= start ? "eligible" : ""}" style="left:${pos}%">${t} ${t >= start ? "✓" : "×"}</span>`;
    });
    graph.innerHTML = `<div class="trip"><span>Model</span><i>available_slots</i><span>Calendar</span></div>
      <div class="return-path">← &nbsp; ${id} returned two openings</div>
      <div class="hour-scale" style="--start:${((Number(slider.value) - 8) / 9) * 100}%">
        ${marks.join("")}
        ${[8, 11, 14, 17].map((h) => `<small style="left:${((h - 8) / 9) * 100}%">${asTime(h)}</small>`).join("")}
      </div>`;
    conclusion.textContent =
      valid.length + " of 2 eligible · " + (valid.length ? "Earliest " + valid[0] + " UTC" : "Try another day");
    calls.replaceChildren(
      node("h3", "", "Model → application"),
      node(
        "pre",
        "",
        JSON.stringify(
          {
            type: "function_call",
            name: "available_slots",
            call_id: id,
            arguments: JSON.stringify({ day }),
          },
          null,
          2,
        ),
      ),
      node("h3", "", "Application → model"),
      node(
        "pre",
        "",
        JSON.stringify(
          { type: "function_call_output", call_id: id, output: JSON.stringify({ day, times }) },
          null,
          2,
        ),
      ),
    );
  }
  slider.oninput = () => display(current);
  display(0);
}

const figures = {
  spirals: spiralExperiment,
  "statistical-learning": regression,
  classification: classifiers,
  clustering: clusters,
  "natural-language": language,
  "neural-networks": learn,
  "recurrent-networks": memory,
  transformers: attention,
  "language-models": generation,
  "next-place": nextPlace,
  chat,
  tools: toolExchange,
  "tool-using-agents": agent,
  "agent-teams": delegation,
  coordination: peers,
};

function spiralExperiment(figure) {
  figure.classList.add("lab-spirals");
  figure.innerHTML = `
    <div class="lab-comparison">
      <p>Three models trained on the same 120 points. Which one separates the two spirals on 100 new points?</p>
      <div class="measure"><span>Classifier</span><span>Test accuracy</span></div>
      <div class="choices" role="group" aria-label="Compare three classifiers"></div>
    </div>
    <div class="landscape">
      <canvas role="group" tabindex="0" aria-label="Spiral classification" aria-describedby="lab-probe-keys"></canvas>
      <span id="lab-probe-keys" class="offscreen">Use the arrow keys to move around the plot.</span>
      <output class="offscreen probe-value" aria-live="polite"></output>
      <div class="legend"><span>True class</span><span>Prediction</span><span class="errors"></span></div>
      <p class="caption" aria-live="polite"></p>
    </div>`;
  plotSpirals(figure);
}

const spiralLab = {
  id: "spirals",
  color: "#90edda",
  topic: "Spiral classification",
  title: "Can one line separate two spirals?",
  lead: "The dots show the true colors. The background shows what the model predicts at each position. A white ring marks a mistake.",
  paragraphs: [
    "A linear support vector machine learns a single straight cut. Both arms cross that line, so some dots have to fall on the wrong side.",
    "A decision tree asks one question at a time about the horizontal or vertical coordinate. Each question cuts a rectangle into two pieces. Five levels of questions produce a staircase.",
    "A kernel SVM uses a similarity score that falls as the distance between two points grows. Combining many local influences gives the boundary its curve.",
  ],
  history: [
    "1995",
    "Cortes and Vapnik described support-vector networks that can tolerate training errors. These spirals are a separate synthetic experiment.",
    "https://doi.org/10.1007/BF00994018",
  ],
  notes: {
    technical:
      "The spiral experiment uses a radial basis function to measure similarity. Two identical points score 1. Move them a unit apart and the score falls to about 0.0025.",
    code: `from math import dist, exp

def similarity(a, b):
    return exp(-6 * dist(a, b) ** 2)

print(similarity((0, 0), (0, 0)))  # 1.0
print(similarity((0, 0), (1, 0)))  # 0.00248…`,
    artifacts: [{ label: "Fit all three classifiers in JavaScript", path: "site/spirals.js" }],
    sources: notes.classification.sources,
  },
};

const lessons = new Map([[spiralLab.id, spiralLab]]);
for (const part of parts) {
  for (const item of part.sections) {
    lessons.set(item.id, { ...item, color: part.color, notes: notes[item.id] });
  }
}

function explanation(lesson) {
  const { id, history, title, lead, paragraphs, takeaway } = lesson;
  const article = node("div", "lab-article");
  const copy = node("div", "lab-copy");
  copy.append(node("h3", "", title), node("p", "", lead));
  for (const text of paragraphs) {
    const paragraph = node("p");
    paragraph.innerHTML = text;
    copy.append(paragraph);
  }
  const context = node("div", "lab-context");
  const origin = node("div", "lab-origin");
  const source = node("a", "", history[0]);
  source.href = history[2];
  source.target = "_blank";
  source.rel = "noopener";
  source.setAttribute("aria-label", "Source for " + lesson.topic + " · " + history[0]);
  source.append(node("span", "external-arrow"));
  origin.append(source, node("p", "", history[1]));
  context.append(origin);
  if (benchmarks[id]) context.append(paperChart(benchmarks[id]));
  if (takeaway) context.append(node("p", "lab-takeaway", takeaway));
  article.append(copy, context);
  return article;
}

const views = {
  experiment: "Experiment",
  explanation: "How it works",
  code: "Code & sources",
};
const cachedFigures = new Map();
let dialog;
let current;

function selectView(view) {
  const active = Object.hasOwn(views, view) ? view : "experiment";
  for (const key of Object.keys(views)) {
    const tab = dialog.querySelector("#lab-tab-" + key);
    const selected = active === key;
    tab.tabIndex = selected ? 0 : -1;
    tab.setAttribute("aria-selected", String(selected));
    dialog.querySelector("#lab-view-" + key).hidden = !selected;
  }
  const panel = dialog.querySelector("#lab-view-" + active);
  if (!panel.firstChild) {
    if (active === "experiment") {
      // Canvas dimensions are only available once the dialog and panel are visible.
      let figure = cachedFigures.get(current.id);
      if (!figure) {
        figure = node("figure", "lab-figure");
        figure.setAttribute("aria-label", current.topic);
        panel.append(figure);
        figures[current.id](figure);
        cachedFigures.set(current.id, figure);
      } else {
        panel.append(figure);
      }
    } else if (active === "explanation") {
      panel.append(explanation(current));
    } else {
      panel.append(node("h3", "offscreen", "Code and sources"), implementation(current.notes, current.topic));
    }
  }
  panel.scrollTop = 0;
  dialog.querySelector("#lab-tab-" + active).focus({ preventScroll: true });
}

function makeDialog() {
  const modal = node("dialog");
  modal.id = "lab";
  modal.setAttribute("aria-labelledby", "lab-title");
  modal.innerHTML = `
    <div class="lab-head">
      <h2 id="lab-title"></h2>
      <button class="lab-close" aria-label="Close experiment">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
          <path d="M5 5L19 19M19 5L5 19" fill="none" stroke="currentColor" stroke-width="1.5"/>
        </svg>
      </button>
      <div class="lab-tabs" role="tablist" aria-label="Experiment details"></div>
    </div>`;
  const list = modal.querySelector(".lab-tabs");
  for (const [name, text] of Object.entries(views)) {
    const panel = node("div", "lab-panel");
    panel.id = "lab-view-" + name;
    panel.hidden = true;
    panel.tabIndex = 0;
    panel.setAttribute("role", "tabpanel");
    const tab = node("button", "", text);
    tab.id = "lab-tab-" + name;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    panel.setAttribute("aria-labelledby", tab.id);
    tab.onclick = () => selectView(name);
    list.append(tab);
    modal.append(panel);
  }
  list.onkeydown = (event) => {
    const keys = Object.keys(views);
    const i = [...list.children].indexOf(event.target);
    const to = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: keys.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    selectView(keys[(to + keys.length) % keys.length]);
  };
  modal.querySelector(".lab-close").onclick = closeLab;
  modal.onclick = (event) => {
    if (event.target !== modal) return;
    const box = modal.getBoundingClientRect();
    if (
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom
    )
      closeLab();
  };
  document.body.append(modal);
  return modal;
}

export function openLab(id, view = "experiment") {
  const lesson = lessons.get(id);
  if (!lesson) return;
  dialog ??= makeDialog();
  if (lesson !== current) {
    current = lesson;
    dialog.dataset.lab = id;
    dialog.style.setProperty("--accent", lesson.color);
    dialog.querySelector("#lab-title").textContent = lesson.topic;
    for (const panel of dialog.querySelectorAll(".lab-panel")) panel.replaceChildren();
  }
  if (!dialog.open) dialog.showModal();
  selectView(view === "history" ? "explanation" : view);
  return dialog;
}

export function closeLab() {
  if (dialog?.open) dialog.close();
}
