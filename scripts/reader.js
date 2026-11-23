#!/usr/bin/env node
// Reading copy of the school: one HTML file per language, no server and no Field Notes.
//   npm run reader
// Writes reading/security-school-<code>.html. Open that file in a browser.
// The introduction is ui.reader.* in public/school/strings.js, translated with the rest of the school.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildLessons } from '../public/school/lessons.js';
import { ui } from '../public/school/strings.js';
import { readLanguage, readManifest } from './i18n.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CODE = /^[a-z]{2,3}(-[A-Z]{2})?$/;

const READER_PARAGRAPHS = ['ui.reader.p1', 'ui.reader.p2', 'ui.reader.p3', 'ui.reader.p4'];

const CSS = `
:root { color-scheme: light; }
* { box-sizing: border-box; }
body {
  margin: 0;
  background: #e7ebf0;
  color: #243028;
  font: 1.05rem/1.55 "Segoe UI", system-ui, sans-serif;
}
.skip {
  position: absolute;
  left: -999px;
  top: 0;
}
.skip:focus {
  left: .5rem;
  top: .5rem;
  background: #fff;
  padding: .4rem .6rem;
  z-index: 1;
}
:focus-visible { outline: 2px solid #1f4b6e; outline-offset: 2px; }
.page { max-width: 44rem; margin: 0 auto; padding: 2rem 1.25rem 4rem; }
.kicker {
  margin: 0;
  font-size: .78rem;
  letter-spacing: .08em;
  text-transform: uppercase;
  color: #1f4b6e;
  font-weight: 700;
}
.mast h1 { font-size: 2rem; line-height: 1.2; margin: .2rem 0 .75rem; }
nav h2 { font-size: 1.15rem; margin: 1.5rem 0 .25rem; }
nav h3 {
  font-size: .78rem;
  letter-spacing: .04em;
  text-transform: uppercase;
  color: #66707a;
  margin: 1rem 0 .25rem;
}
nav ul { margin: 0; padding-left: 1.2rem; }
nav li { margin: .15rem 0; }
a { color: #1f4b6e; }
article { scroll-margin-top: 1rem; margin-top: 2.5rem; padding-top: 2rem; border-top: 1px solid #d5dbe3; }
.lesson h1 { font-size: 1.55rem; line-height: 1.25; margin: 0 0 .75rem; }
.lesson h2 { font-size: 1.15rem; line-height: 1.3; margin-top: 1.5rem; }
.lesson p, .lesson li { line-height: 1.55; }
.lesson a { overflow-wrap: anywhere; }
.small { font-size: .875rem; }
.text-secondary { color: #5c6770; }
.fw-semibold { font-weight: 600; }
.mb-0 { margin-bottom: 0; }
.mb-2 { margin-bottom: .5rem; }
.alert { padding: .75rem 1rem; border-radius: .4rem; margin: 1rem 0; }
.question { border-left: 4px solid #1f4b6e; background: #f4f7fa; }
.try-yourself {
  background: #eef6f0;
  border: 1px solid #c5dcc9;
  border-radius: .5rem;
  padding: .75rem 1rem 1rem;
  margin: 1.25rem 0;
}
.try-yourself > :first-child { margin-top: 0; }
.try-yourself > :last-child { margin-bottom: 0; }
.try-yourself h2 { margin-top: 0; font-size: 1.05rem; }
.alert-warning { background: #fff6e0; border: 1px solid #ead7a2; }
.alert-light { background: #fff; border: 1px solid #d5dbe3; }
.notice, .draft { background: #fff6e0; border: 1px solid #ead7a2; font-size: .875rem; }
.notice p, .draft p { margin: .35rem 0; }
.notice p:first-child, .draft p:first-child { margin-top: 0; }
.notice p:last-child, .draft p:last-child { margin-bottom: 0; }
.answer {
  border: 1px solid #d5dbe3;
  border-radius: .4rem;
  background: #fff;
  padding: .4rem .75rem;
  margin: -.25rem 0 1rem;
}
.answer summary { color: #1f4b6e; font-weight: 600; cursor: pointer; }
.answer[open] summary { margin-bottom: .4rem; }
.answer div > :last-child { margin-bottom: 0; }
.diagram { margin: 1rem 0; }
.diagram svg {
  width: 100%;
  height: auto;
  background: #f7f4ee;
  border: 1px solid #e4dfd4;
  border-radius: .5rem;
}
.diagram .t { font-size: 17px; font-weight: 600; }
.diagram .m { font-size: 15px; font-family: ui-monospace, Consolas, monospace; }
.diagram figcaption { color: #3c4742; font-size: .9rem; margin-top: .4rem; }
.lesson pre {
  background: #f6f4f0;
  border-radius: .5rem;
  padding: .75rem 1rem;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
code { font-family: ui-monospace, Consolas, monospace; font-size: .92em; }
.lesson :not(pre) > code { background: #f6f4f0; padding: .05em .3em; border-radius: .25rem; }
kbd {
  font-family: ui-monospace, Consolas, monospace;
  font-size: .85em;
  border: 1px solid #d5dbe3;
  border-bottom-width: 2px;
  border-radius: .25rem;
  padding: .05em .35em;
  background: #fff;
}
.table-responsive { overflow-x: auto; }
.lesson table { width: 100%; border-collapse: collapse; font-size: .92rem; }
.lesson th, .lesson td { border-bottom: 1px solid #e1e5ea; padding: .4rem .5rem; text-align: left; vertical-align: top; }
.lesson th { font-size: .75rem; letter-spacing: .03em; text-transform: uppercase; color: #66707a; }
.list-group { border: 1px solid #d5dbe3; border-radius: .5rem; overflow: hidden; }
.list-group-item { padding: .75rem 1rem; background: #fff; }
.list-group-item + .list-group-item { border-top: 1px solid #d5dbe3; }
@page { margin: 16mm 14mm; }
@media print {
  body { background: #fff; }
  .page { max-width: none; padding: 0; }
  .skip { display: none !important; }
  article { border-top: 0; margin-top: 0; padding-top: 0; break-before: page; }
  pre, figure, .alert, .list-group-item, .answer { break-inside: avoid; }
  h1, h2, h3 { break-after: avoid; }
  .lesson a[href^="http"]::after { content: " (" attr(href) ")"; font-size: .85em; word-break: break-all; }
}
`.trim();

const PRINT_JS = `
(function () {
  function setOpen(open) {
    document.querySelectorAll('details.answer').forEach((el) => {
      if (open) {
        el.dataset.wasOpen = el.open ? '1' : '0';
        el.open = true;
      } else if (el.dataset.wasOpen === '0') {
        el.open = false;
      }
    });
  }
  window.addEventListener('beforeprint', () => setOpen(true));
  window.addEventListener('afterprint', () => setOpen(false));
})();
`.trim();

function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

// Lab widgets only. Lesson prose stays, including steps that mention a button.
function stripLab(html) {
  return html
    .replace(/<div class="d-flex flex-wrap gap-2 my-3">[\s\S]*?<\/div>/g, '')
    .replace(/<form id="csrf-form"[\s\S]*?<\/form>/g, '')
    .replace(/<label class="form-label" for="writeup">[\s\S]*?<\/label>\s*<textarea id="writeup"[\s\S]*?<\/textarea>\s*(?:<p id="writeup-status"[\s\S]*?<\/p>\s*)?<p class="form-text">[\s\S]*?<\/p>/g, '');
}

function translate(catalog, state, published) {
  const status = new Map();
  const t = (key, en) => {
    if (!catalog) return en;
    const text = catalog[key];
    if (typeof text !== 'string' || !text) {
      status.set(key, 'missing');
      return en;
    }
    const record = state?.[key];
    if (!record || record.src !== en) status.set(key, 'outdated');
    else if (!record.reviewed || !published) status.set(key, 'draft');
    else status.set(key, 'ok');
    return text;
  };
  return { t, status };
}

function phrase(catalog, key) {
  const text = catalog?.[key];
  if (typeof text === 'string' && text) return text;
  return ui[key] ?? key;
}

function contentsHtml(lessons) {
  let html = '';
  let group = '';
  let number = 0;
  for (const lesson of lessons) {
    if (lesson.group !== group) {
      if (group) html += '</ul>';
      group = lesson.group;
      html += `<h3>${esc(group)}</h3><ul>`;
    }
    const label = lesson.parts.length ? `${number += 1}. ${lesson.title}` : lesson.title;
    html += `<li><a href="#${esc(lesson.id)}">${esc(label)}</a></li>`;
  }
  if (group) html += '</ul>';
  return html;
}

function noticesHtml(status, lessonId, catalog, published) {
  const found = new Set();
  const prefix = `${lessonId}.`;
  const kinds = published ? ['missing', 'outdated', 'draft'] : ['missing', 'outdated'];
  for (const [key, value] of status) {
    if (key.startsWith(prefix) && kinds.includes(value)) found.add(value);
  }
  const lines = kinds.filter((kind) => found.has(kind)).map((kind) => phrase(catalog, `ui.banner.${kind}`));
  if (!lines.length) return '';
  return `<div class="alert notice">${lines.map((line) => `<p>${esc(line)}</p>`).join('')}</div>`;
}

function readerCopy(t) {
  const line = (key) => t(key, ui[key]);
  return {
    title: line('ui.reader.title'),
    contents: line('ui.reader.contents'),
    skip: line('ui.reader.skip'),
    paragraphs: READER_PARAGRAPHS.map(line)
  };
}

export function render({ lang, name, catalog, state, published }) {
  const { t, status } = translate(catalog, state, published);
  const copy = readerCopy(t);
  const lessons = buildLessons(t);
  const draft = lang !== 'en' && !published
    ? `<div class="alert draft"><p>${esc(phrase(catalog, 'ui.banner.draft'))}</p></div>`
    : '';
  const articles = lessons.map((lesson) => `<article id="${esc(lesson.id)}" class="lesson">
${noticesHtml(status, lesson.id, catalog, published)}${stripLab(lesson.html)}
</article>`).join('\n');
  const docTitle = lang === 'en' ? 'School of Testing' : `School of Testing · ${name}`;
  return `<!DOCTYPE html>
<html lang="${esc(lang)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>${esc(docTitle)}</title>
  <style>
${CSS}
  </style>
</head>
<body>
  <!-- Generated by npm run reader from public/school/lessons.js. Edit the lessons, then regenerate. -->
  <a class="skip" href="#lessons">${esc(copy.skip)}</a>
  <div class="page">
    <header class="mast">
      <p class="kicker">School of Testing</p>
      <h1>${esc(copy.title)}</h1>
      ${copy.paragraphs.map((paragraph) => `<p>${esc(paragraph)}</p>`).join('\n      ')}
      ${draft}
      <nav aria-label="${esc(copy.contents)}">
        <h2>${esc(copy.contents)}</h2>
        ${contentsHtml(lessons)}
      </nav>
    </header>
    <main id="lessons">
${articles}
    </main>
  </div>
  <script>
${PRINT_JS}
  </script>
</body>
</html>
`;
}

export function readerLanguages() {
  return ['en', ...readManifest().languages.map((item) => item.code)];
}

export function readerHtml(code) {
  if (code !== 'en' && !CODE.test(code || '')) throw new Error(`Unknown language: ${code}`);
  const manifest = readManifest();
  if (code === 'en') {
    return render({
      lang: 'en',
      name: manifest.source?.name || 'English',
      catalog: null,
      state: {},
      published: true
    });
  }
  const item = manifest.languages.find((entry) => entry.code === code);
  if (!item) throw new Error(`Unknown language: ${code}`);
  const { text, state } = readLanguage(code);
  return render({
    lang: code,
    name: item.name,
    catalog: text,
    state,
    published: item.status === 'published'
  });
}

export function writeReaders(outDir = join(root, 'reading')) {
  mkdirSync(outDir, { recursive: true });
  return readerLanguages().map((code) => {
    const file = join(outDir, `security-school-${code}.html`);
    writeFileSync(file, readerHtml(code));
    return file;
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const file of writeReaders()) console.log(relative(root, file).replaceAll('\\', '/'));
}
