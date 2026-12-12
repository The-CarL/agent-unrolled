import { chapters } from './chapters.js';
import { mountExhibit } from './exhibits.js';

const repository = 'https://github.com/The-CarL/agent-unrolled/blob/main/';
const experimentCaches = new WeakMap();

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function sourceLink(label, url) {
  const link = element('a', 'notes-link');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const arrow = element('span', 'notes-link-arrow');
  arrow.setAttribute('aria-hidden', 'true');
  link.append(element('span', '', label), arrow);
  return link;
}

function experiment(container, chapter, index) {
  let cache = experimentCaches.get(container);
  if (!cache) {
    cache = new Map();
    experimentCaches.set(container, cache);
  }
  if (cache.has(index)) return cache.get(index);

  const view = element('div', 'notes-surface notes-experiment');
  const mount = element('div', 'notes-exhibit');
  mountExhibit(mount, index);
  const takeaways = element('div', 'notes-takeaways');
  for (const [heading, body] of [
    ['What became possible', chapter.change],
    ['Where it breaks', chapter.limit],
  ]) {
    const section = element('section');
    section.append(element('h4', 'notes-label', heading), element('p', '', body));
    takeaways.append(section);
  }
  view.append(mount, takeaways);
  cache.set(index, view);
  return view;
}

function history(chapter) {
  const view = element('div', 'notes-surface notes-history');
  const intro = element('p', 'notes-intro', chapter.summary);
  const list = element('ol', 'notes-milestones');
  for (const milestone of chapter.milestones) {
    const row = element('li');
    const date = element('time', 'notes-year', milestone.year);
    date.dateTime = milestone.year;
    const entry = element('div', 'notes-entry');
    const heading = element('h3');
    heading.append(sourceLink(milestone.title, milestone.url));
    entry.append(heading, element('p', '', milestone.body));
    row.append(date, entry);
    list.append(row);
  }
  view.append(intro, list);
  return view;
}

const keywords = new Set('and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' '));
const constants = new Set(['True', 'False', 'None']);

// Tokenize only for presentation. Whitespace and punctuation remain in their original text nodes.
function python(source) {
  const code = element('code');
  const tokens = /#[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b/g;
  let offset = 0;
  for (const match of source.matchAll(tokens)) {
    const token = match[0];
    const end = match.index + token.length;
    let style;
    if (token.startsWith('#')) style = 'comment';
    else if (/^["']/.test(token)) style = 'string';
    else if (/^\d/.test(token) || constants.has(token) || /^[A-Z][A-Z_]+$/.test(token)) style = 'constant';
    else if (keywords.has(token)) style = 'keyword';
    else if (/^\s*\(/.test(source.slice(end))) style = 'function';
    code.append(source.slice(offset, match.index), style ? element('span', 'py-' + style, token) : token);
    offset = end;
  }
  code.append(source.slice(offset));
  return code;
}

function references(title, entries) {
  const section = element('section', 'notes-reference');
  section.append(element('h4', 'notes-label', title));
  const list = element('ul');
  for (const entry of entries) {
    const item = element('li');
    const link = sourceLink(entry.label, entry.url ?? repository + entry.path);
    if (entry.path) link.firstChild.append(element('small', 'notes-file', entry.path));
    item.append(link);
    list.append(item);
  }
  section.append(list);
  return section;
}

function implementation(chapter) {
  const view = element('div', 'notes-surface notes-implementation');
  const snippet = element('div', 'notes-snippet');
  const header = element('div', 'notes-code-head');
  const pre = element('pre');
  const code = python(chapter.code);
  pre.append(code);
  pre.tabIndex = 0;
  pre.setAttribute('role', 'region');
  pre.setAttribute('aria-label', 'Python excerpt');
  const copy = element('button', 'notes-copy', 'Copy code');
  copy.type = 'button';
  copy.setAttribute('aria-live', 'polite');
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(chapter.code);
      copy.textContent = 'Copied';
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(code);
      selection.removeAllRanges();
      selection.addRange(range);
      copy.textContent = 'Code selected';
    }
  });
  header.append(element('span', 'notes-label', 'Python'), copy);
  snippet.append(header, pre);

  const resources = element('div', 'notes-references');
  resources.append(references('Code & notebooks', chapter.artifacts), references('Further reading', chapter.sources));
  view.append(element('p', 'notes-intro', chapter.technical), snippet, resources);
  return view;
}

export function renderNotes(container, index, view) {
  const chapter = chapters[index];
  if (view === 'history') container.replaceChildren(history(chapter));
  else if (view === 'code') container.replaceChildren(implementation(chapter));
  else container.replaceChildren(experiment(container, chapter, index));
}
