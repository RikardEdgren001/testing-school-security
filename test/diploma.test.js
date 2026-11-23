import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { inflateSync } from 'node:zlib';
import { PDFArray, PDFDocument, PDFName } from 'pdf-lib';
import { buildLessons } from '../public/school/lessons.js';
import { evaluate } from '../src/checks.js';
import { buildDiploma } from '../src/diploma.js';
import { createSchool } from '../src/school.js';
import { createState } from '../src/state.js';

const state = createState();
const origins = { app: 'http://fieldnotes.local', school: '' };
const school = createSchool({
  state,
  getAppOrigin: () => origins.app,
  getSchoolOrigin: () => origins.school
});

let server;
let base;

async function pdfPlainText(bytes) {
  const doc = await PDFDocument.load(bytes);
  const page = doc.getPages()[0];
  let entry = doc.context.lookup(page.node.get(PDFName.of('Contents')));
  const refs = entry instanceof PDFArray ? entry.asArray() : [entry];
  let decoded = '';
  for (const ref of refs) {
    const stream = doc.context.lookup(ref);
    if (!stream?.getContents) continue;
    const compressed = Buffer.from(stream.getContents());
    let source;
    try {
      source = inflateSync(compressed).toString('latin1');
    } catch {
      source = compressed.toString('latin1');
    }
    for (const match of source.matchAll(/<([0-9A-Fa-f\s]+)>/g)) {
      const hex = match[1].replace(/\s+/g, '');
      if (!hex || hex.length % 2) continue;
      decoded += Buffer.from(hex, 'hex').toString('latin1');
    }
  }
  return decoded;
}

function graphicsState(doc) {
  const page = doc.getPages()[0];
  const resources = doc.context.lookup(page.node.get(PDFName.of('Resources')));
  return String(resources.lookup(PDFName.of('ExtGState')));
}

function recordEverything() {
  const observed = state.observations;
  observed.noteViews.push({ userId: 1, ownerId: 2, noteId: 2 });
  observed.profileSaves.push({
    userId: 1,
    displayName: 'A'.repeat(21),
    role: 'admin',
    origin: 'http://evil.example',
    secFetchSite: 'cross-site'
  });
  observed.searches.push({ userId: 1, q: '<b>', error: false, noteIds: [] });
  observed.searches.push({ userId: 1, q: "'", error: true, noteIds: [] });
  observed.apiLists.push({ userId: 1, count: 3 });
  observed.logins.push({ username: 'ghost', ok: false, known: false });
  for (let i = 0; i < 5; i += 1) observed.logins.push({ username: 'ada', ok: false, known: true });
  observed.logins.push({ username: 'ada', ok: true, known: true });
  observed.teamViews.push({ userId: 3, markupFrom: [1] });
  observed.reusedSessions.push({ userId: 1, path: '/notes/1' });
  observed.redirects.push({ userId: 1, target: 'https://example.com/', external: true });
  observed.crashes.push({ method: 'GET', path: '/api/notes/nope', message: 'broken' });
}

test.before(async () => {
  server = await new Promise((resolve, reject) => {
    const listening = createServer(school);
    listening.once('error', reject);
    listening.listen(0, '127.0.0.1', () => resolve(listening));
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

test.beforeEach(() => {
  state.reset();
});

test.after(async () => {
  state.db.close();
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
});

test('the diploma names the graduate and keeps the rehearsal room behind the page', async () => {
  const issued = new Date(2026, 10, 19);
  const bytes = await buildDiploma({ name: '  Åsa  Öberg  ', lang: 'en', issued });
  const doc = await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(), 1);
  assert.equal(doc.getTitle(), 'Field Notes diploma');
  const raw = Buffer.from(bytes).toString('latin1');
  assert.match(raw, /DCTDecode/);
  assert.match(graphicsState(doc), /\/ca 0\.5/);
  const text = await pdfPlainText(bytes);
  assert.match(text, /FIELD NOTES/);
  assert.match(text, /SCHOOL OF SECURITY TESTING/);
  assert.match(text, /Åsa Öberg/);
  assert.match(text, /has completed the Field Notes school of security testing/);
  assert.match(text, /This is just the basics, but you are now ready to try your wings/);
  assert.match(text, /19 November 2026/);
  assert.match(text, /Created with Grok/);
});

test('a Swedish diploma uses the reviewed credit', async () => {
  const bytes = await buildDiploma({ name: 'Ada Lovelace', lang: 'sv' });
  assert.match(await pdfPlainText(bytes), /Skapad med Grok/);
});

test('a name the diploma cannot print is refused', async () => {
  await assert.rejects(buildDiploma({ name: '   ' }), (err) => err.code === 'missing');
  await assert.rejects(buildDiploma({ name: 'A'.repeat(49) }), (err) => err.code === 'long');
  await assert.rejects(buildDiploma({ name: 'Ada (Lovelace)' }), (err) => err.code === 'name');
  await assert.rejects(buildDiploma({ name: 'Ada 🎸' }), (err) => err.code === 'name');
  await assert.rejects(buildDiploma({ name: 'Łukasz' }), (err) => err.code === 'name');
  const bytes = await buildDiploma({ name: "Mary-Jane O'Neil" });
  assert.match(await pdfPlainText(bytes), /Mary-Jane O'Neil/);
});

function lessonClaim({ writeupLength = 80, skipManual = '' } = {}) {
  const manual = {};
  for (const lesson of buildLessons()) {
    for (const part of lesson.parts) {
      if (part.source === 'manual' && part.id !== skipManual) manual[part.id] = true;
    }
  }
  return { manual, writeupLength };
}

test('the school prints a diploma only after every numbered lesson is finished', async () => {
  const early = await fetch(`${base}/api/diploma`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Ada Lovelace', ...lessonClaim() })
  });
  assert.equal(early.status, 403);
  assert.equal((await early.json()).error, 'incomplete');

  recordEverything();
  const results = evaluate(state, { appOrigin: origins.app });
  assert.deepEqual(Object.values(results).map((item) => item.ok), Object.values(results).map(() => true));

  const boxes = await fetch(`${base}/api/diploma`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Ada Lovelace', ...lessonClaim({ skipManual: 'start' }) })
  });
  assert.equal(boxes.status, 403);

  const finding = await fetch(`${base}/api/diploma`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Ada Lovelace', ...lessonClaim({ writeupLength: 79 }) })
  });
  assert.equal(finding.status, 403);

  const bad = await fetch(`${base}/api/diploma`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: '<script>', ...lessonClaim() })
  });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error, 'name');

  state.observations.crashes.length = 0;
  const almost = await fetch(`${base}/api/diploma`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Ada Lovelace', ...lessonClaim() })
  });
  assert.equal(almost.status, 403);

  state.observations.crashes.push({ method: 'GET', path: '/api/notes/nope', message: 'broken' });
  const ready = await fetch(`${base}/api/diploma`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Ada Lovelace', lang: 'en', ...lessonClaim() })
  });
  assert.equal(ready.status, 200);
  assert.equal(ready.headers.get('content-type'), 'application/pdf');
  assert.match(ready.headers.get('content-disposition'), /field-notes-diploma\.pdf/);
  const bytes = Buffer.from(await ready.arrayBuffer());
  assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
  const text = await pdfPlainText(bytes);
  assert.match(text, /Ada Lovelace/);
  assert.match(text, /try your wings/);
});
