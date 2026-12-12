import { chapters } from "./chapters.js";
import { mountExhibit } from "./exhibits.js";
import { mountLandscape } from "./landscape.js";

const repo = "https://github.com/The-CarL/agent-unrolled/blob/main/";
const stops = [
  { id: "statistical-learning", name: "Statistical learning", year: "1959" },
  { id: "neural-networks", name: "Neural networks", year: "2012" },
  { id: "language-models", name: "Language models", year: "2017" },
  { id: "tool-using-agents", name: "Tool-using agents", year: "2022" },
  { id: "agent-teams", name: "Agent teams", year: "2026" },
];
const views = [
  { id: "experiment", name: "Experiment" },
  { id: "history", name: "Breakthroughs" },
  { id: "code", name: "Under the hood" },
];

const byId = id => document.getElementById(id);
const eras = byId("eras");
const tabs = byId("views");
const panel = byId("chapter-panel");

function el(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function link(label, href, className) {
  const element = el("a", className, label);
  element.href = href;
  return element;
}

function chapterUrl(index, view = "experiment") {
  const suffix = view === "experiment" ? "" : "/" + view;
  return "#" + stops[index].id + suffix;
}

function buildNavigation() {
  stops.forEach((stop, index) => {
    const a = link("", chapterUrl(index), "era");
    a.append(
      el("span", "era-date", stop.year),
      el("span", "era-track"),
      el("span", "era-name", stop.name),
      el("span", "era-landmark", chapters[index].landmark)
    );
    eras.append(a);
  });
  views.forEach(({ id, name }) => {
    const button = el("button", "lens", name);
    button.id = "view-" + id;
    button.type = "button";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-controls", "chapter-panel");
    button.addEventListener("click", () => selectView(id));
    tabs.append(button);
  });
  tabs.addEventListener("keydown", event => {
    const positions = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
    if (!(event.key in positions)) return;
    event.preventDefault();
    const current = Array.from(tabs.children).indexOf(document.activeElement);
    const jump = positions[event.key];
    const index = Number.isFinite(jump)
      ? (current + jump + views.length) % views.length
      : jump < 0 ? 0 : views.length - 1;
    selectView(views[index].id);
    tabs.children[index].focus();
  });
}

function takeaway(heading, text) {
  const block = el("section", "takeaway");
  block.append(el("h3", "eyebrow", heading), el("p", "", text));
  return block;
}

// Keep an experiment in progress when a reader opens a source or inspects its code.
const experiments = new Map();
function experimentView(chapter, index) {
  const mount = experiments.get(index) ?? el("div", "experiment-mount");
  const takeaways = el("div", "takeaways");
  takeaways.append(takeaway("What became possible", chapter.change), takeaway("Where it breaks", chapter.limit));
  panel.append(mount, takeaways);
  if (!experiments.has(index)) {
    mountExhibit(mount, index);
    experiments.set(index, mount);
  }
}

function historyView(chapter) {
  panel.append(
    el("h3", "panel-heading", "The breakthroughs"),
    el("p", "panel-note", "The timeline marks one turning point per chapter. Its roots often reach back into earlier decades.")
  );
  const list = el("ol", "past-list");
  chapter.milestones.forEach(milestone => {
    const row = el("li");
    const description = el("div");
    description.append(el("h4", "past-title", milestone.title), el("p", "", milestone.body));
    const source = link("Read source", milestone.url, "text-link past-source external");
    source.setAttribute("aria-label", "Read source for " + milestone.title);
    row.append(el("span", "past-year", milestone.year), description, source);
    list.append(row);
  });
  panel.append(list);
}

function codeLinks(title, entries) {
  const block = el("section", "links-block");
  block.append(el("h4", "eyebrow", title));
  entries.forEach(entry => block.append(link(entry.label, entry.url ?? repo + entry.path, "text-link external")));
  return block;
}

function codeView(chapter) {
  panel.append(el("h3", "panel-heading", "Inside the implementation"), el("p", "panel-note", chapter.technical));
  const grid = el("div", "code-layout");
  const box = el("div", "codebox");
  const head = el("div", "codehead");
  head.append(el("span", "eyebrow", "Python excerpt"));
  const pre = el("pre");
  const code = el("code", "", chapter.code);
  pre.append(code);
  if (navigator.clipboard?.writeText) {
    const copy = el("button", "", "Copy code");
    copy.type = "button";
    copy.setAttribute("aria-live", "polite");
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(chapter.code);
        copy.textContent = "Copied";
      } catch {
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        copy.textContent = "Code selected";
      }
    });
    head.append(copy);
  }
  box.append(head, pre);
  const references = el("div");
  references.append(codeLinks("Code & notebooks", chapter.artifacts), codeLinks("Further reading", chapter.sources));
  grid.append(box, references);
  panel.append(grid);
}

function pagerLink(label, name, href, className) {
  const a = link("", href, className);
  a.append(el("span", "eyebrow", label), el("span", "pager-name", name));
  return a;
}

let chapterIndex = 0;
let selectedView;
function render(index, view) {
  const chapter = chapters[index];
  chapterIndex = index;
  selectedView = view;
  byId("chapter-count").textContent = "Chapter " + String(index + 1).padStart(2, "0") + " / 05";
  byId("chapter-period").textContent = chapter.years;
  byId("chapter-title").textContent = chapter.title;
  byId("chapter-summary").textContent = chapter.summary;
  [...eras.children].forEach((a, i) => {
    if (i === index) a.setAttribute("aria-current", "step");
    else a.removeAttribute("aria-current");
  });
  views.forEach(({ id }, i) => {
    const tab = tabs.children[i];
    tab.setAttribute("aria-selected", String(id === view));
    tab.tabIndex = id === view ? 0 : -1;
  });
  panel.setAttribute("aria-labelledby", "view-" + view);
  panel.replaceChildren();
  if (view === "history") historyView(chapter);
  else if (view === "code") codeView(chapter);
  else experimentView(chapter, index);
  byId("closing").hidden = !chapter.closing;
  byId("closing-text").textContent = chapter.closing ?? "";
  const previous = index ? pagerLink("← Previous chapter", stops[index - 1].name, chapterUrl(index - 1), "pager-prev")
                         : pagerLink("↑ Overview", "From prediction to agency", "#overview", "pager-prev");
  const next = index < stops.length - 1 ? pagerLink("Next chapter →", stops[index + 1].name, chapterUrl(index + 1), "pager-next")
                                        : pagerLink("Explore again ↑", "Back to the timeline", "#timeline", "pager-next");
  byId("pager").replaceChildren(previous, next);
}

function selectView(id) {
  if (id !== selectedView || location.hash !== chapterUrl(chapterIndex, id)) {
    history.pushState(null, "", chapterUrl(chapterIndex, id));
    render(chapterIndex, id);
    markNav(false);
  }
}

function markNav(isOverview) {
  const overview = byId("nav-overview");
  const timeline = byId("nav-timeline");
  (isOverview ? timeline : overview).removeAttribute("aria-current");
  (isOverview ? overview : timeline).setAttribute("aria-current", "location");
}

function route({ initial = false, focus = false } = {}) {
  const [slug, view] = location.hash.slice(1).split("/");
  const index = stops.findIndex(stop => stop.id === slug);
  if (index < 0) {
    if (!selectedView) render(0, "experiment");
    markNav(slug !== "timeline");
    if (slug === "overview" || slug === "timeline") {
      if (focus) {
        const focusTarget = slug === "overview" ? document.querySelector(".masthead .brand") : byId("timeline-title");
        focusTarget.focus({ preventScroll: true });
      }
      byId(slug).scrollIntoView();
    }
    return;
  }
  const lens = views.some(item => item.id === view) ? view : "experiment";
  if (chapterIndex !== index || selectedView !== lens) render(index, lens);
  markNav(false);
  const target = byId("chapter-title");
  if (focus) target.focus({ preventScroll: true });
  // Scroll after first layout on direct chapter links, including when a web font is still loading.
  if (initial) {
    const originalHash = location.hash;
    document.fonts.ready.then(() => { if (location.hash === originalHash) byId("chapter").scrollIntoView(); });
  } else {
    byId("chapter").scrollIntoView();
  }
}

function buildComparison() {
  const toggle = byId("compare-toggle");
  const from = byId("compare-from");
  const to = byId("compare-to");
  const option = i => new Option(stops[i].year + " · " + chapters[i].landmark, String(i));
  stops.slice(0, -1).forEach((_, i) => from.add(option(i)));
  from.value = "2";

  function describeMilestones() {
    const first = Number(from.value);
    const last = Number(to.value);
    const gap = Number(stops[last].year) - Number(stops[first].year);
    byId("elapsed").textContent = gap + (gap === 1 ? " year apart" : " years apart");
    for (const [i, side] of [[first, "from"], [last, "to"]]) {
      const landmark = chapters[i].milestones.find(m => m.year === stops[i].year);
      byId(side + "-note").textContent = landmark.body;
      byId(side + "-source").href = landmark.url;
      byId(side + "-source").setAttribute("aria-label", "Read source for " + landmark.title);
    }
  }
  function populateLater() {
    const first = Number(from.value);
    const preferred = to.value === "" ? stops.length - 1 : Number(to.value);
    to.replaceChildren(...stops.slice(first + 1).map((_, n) => option(first + 1 + n)));
    to.value = String(Math.max(preferred, first + 1));
    describeMilestones();
  }
  from.addEventListener("change", populateLater);
  to.addEventListener("change", describeMilestones);
  toggle.addEventListener("click", () => {
    const open = byId("comparison").hidden;
    byId("comparison").hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.lastElementChild.textContent = open ? "−" : "+";
  });
  populateLater();
}

buildNavigation();
buildComparison();
route({ initial: true });
document.addEventListener("click", event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  const a = event.target.closest("a");
  const href = a?.getAttribute("href");
  if (!href?.startsWith("#")) return;
  event.preventDefault();
  if (href !== location.hash) history.pushState(null, "", href);
  route({ focus: true });
});
window.addEventListener("hashchange", () => route());
mountLandscape(byId("landscape"));
