import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildLessons, lessons } from '../public/school/lessons.js';
import { checks, format, ui } from '../public/school/strings.js';
import { classifyChange, collectSource, formatReview, readLanguage, readManifest, selectKeys, translatedVersionFor, validateEntry, validateLanguage } from '../scripts/i18n.js';
import { evaluate } from '../src/checks.js';
import { createState } from '../src/state.js';

const { entries, conflicts } = collectSource();

test('every translation key has one English text, and en.json is current', () => {
  assert.deepEqual(conflicts, []);
  const en = JSON.parse(readFileSync(new URL('../public/school/i18n/en.json', import.meta.url), 'utf8'));
  assert.deepEqual(en, Object.fromEntries(entries), 'run: npm run i18n -- extract');
});

test('static interface keys in index.html exist', () => {
  const html = readFileSync(new URL('../public/school/index.html', import.meta.url), 'utf8');
  const keys = [...html.matchAll(/data-i18n(?:-aria-label|-title)?="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(keys.length > 5);
  for (const key of keys) assert.ok(key in ui, key);
});

test('every language file passes validation', () => {
  for (const item of readManifest().languages) {
    const { errors } = validateLanguage(entries, readLanguage(item.code));
    assert.deepEqual(errors, [], item.code);
  }
});

test('translations replace text but never lesson ids, part ids or links', () => {
  const marked = buildLessons((key, en) => `[${en}]`);
  assert.deepEqual(marked.map((l) => l.id), lessons.map((l) => l.id));
  assert.deepEqual(marked.map((l) => l.parts.map((p) => p.id)), lessons.map((l) => l.parts.map((p) => p.id)));
  const paths = (list) => list.map((l) => [...l.html.matchAll(/data-open="([^"]+)"/g)].map((m) => m[1]));
  assert.deepEqual(paths(marked), paths(lessons));
  assert.match(marked[0].title, /^\[.+\]$/);
  assert.deepEqual(buildLessons(), lessons);
});

test('validation rejects markup and placeholders that differ from English', () => {
  const en = 'Search for <code>test</code> as {user}.';
  assert.deepEqual(validateEntry('k', en, 'Sök efter <code>test</code> som {user}.').errors, []);
  assert.ok(validateEntry('k', en, 'Sök <img src=x onerror=alert(1)> <code>test</code> {user}').errors.length);
  assert.ok(validateEntry('k', en, 'Sök efter <code>test</code>.').errors.length);
  assert.ok(validateEntry('k', en, 'Sök efter <code class="x">test</code> som {user}.').errors.length);
  assert.ok(validateEntry('k', '<a href="https://example.com">x</a>', '<a href="javascript:alert(1)">x</a>').errors.length);
});

test('accept --through-key selects every key from the start of the catalogue through that key', () => {
  const keys = selectKeys(entries, ['--through-key', 'http.part.httpBasics']);
  assert.ok(keys.length > 1);
  assert.equal(keys[0], [...entries.keys()][0]);
  assert.equal(keys.at(-1), 'http.part.httpBasics');
  assert.ok(keys.includes('group.looking'));
  assert.ok(!keys.includes('devtools.title'));
});

test('the review report names the line, the English, and the current translation', () => {
  const file = 'public/school/i18n/sv.json';
  const fileText = [
    '{',
    '  "a.title": "Lektion A",',
    '  "a.p1": "gammal",',
    '  "a.p2": "ny"',
    '}'
  ].join('\n');
  const source = new Map([
    ['a.title', 'Lesson A'],
    ['a.p1', 'old english changed'],
    ['a.p2', 'new english'],
    ['a.p3', 'missing english']
  ]);
  const report = formatReview({
    code: 'sv',
    name: 'Svenska',
    version: '0.2.0',
    file,
    source,
    text: { 'a.title': 'Lektion A', 'a.p1': 'gammal', 'a.p2': 'ny' },
    state: {
      'a.title': { src: 'Lesson A', reviewed: true },
      'a.p1': { src: 'old english', reviewed: true },
      'a.p2': { src: 'new english', reviewed: false }
    },
    fileText
  });
  assert.match(report, /3 items\./);
  assert.match(report, /Lesson A \(a\)/);
  assert.match(report, new RegExp(`a\\.p1\\n${file}:3\\nchanged`));
  assert.match(report, /English was\nold english\n\nEnglish\nold english changed\n\nWhat changed\nold english\{\+ changed\+\}/);
  assert.match(report, new RegExp(`a\\.p2\\n${file}:4\\nnew`));
  assert.match(report, /Svenska\nny\n/);
  assert.match(report, new RegExp(`a\\.p3\\nnot in ${file} yet\\nmissing`));
  assert.match(report, /Svenska\n\(none\)/);
  assert.doesNotMatch(report, /a\.title\n/);
  const clear = formatReview({
    code: 'sv', name: 'Svenska', version: '0.2.0', file, source,
    text: { 'a.title': 'Lektion A', 'a.p1': 'x', 'a.p2': 'y', 'a.p3': 'z' },
    state: {
      'a.title': { src: 'Lesson A', reviewed: true },
      'a.p1': { src: 'old english changed', reviewed: true },
      'a.p2': { src: 'new english', reviewed: true },
      'a.p3': { src: 'missing english', reviewed: true }
    },
    fileText
  });
  assert.match(clear, /Nothing to review/);
});

test('translatedVersion stays put while any entry is missing, outdated, or unreviewed', () => {
  const open = { missing: [], outdated: [], draft: [] };
  assert.equal(translatedVersionFor('0.1.1', '0.2.0', open), '0.2.0');
  assert.equal(translatedVersionFor('0.1.1', '0.2.0', { ...open, draft: ['start.intro.p3'] }), '0.1.1');
  assert.equal(translatedVersionFor('0.1.1', '0.2.0', { ...open, missing: ['start.intro.p3'] }), '0.1.1');
  assert.equal(translatedVersionFor('0.1.1', '0.2.0', { ...open, outdated: ['start.intro.p3'] }), '0.1.1');
  assert.equal(translatedVersionFor(null, '0.2.0', { ...open, draft: ['start.intro.p3'] }), null);
});

test('English changes are classified as major, minor or patch', () => {
  const before = new Map([['xss.title', 'A'], ['xss.intro.p1', 'B'], ['ui.hide', 'Hide']]);
  assert.equal(classifyChange(before, new Map([...before, ['sqli.title', 'C']])).kind, 'major');
  assert.equal(classifyChange(before, new Map([...before, ['xss.intro.p2', 'C']])).kind, 'minor');
  assert.equal(classifyChange(before, new Map([...before, ['xss.intro.p1', 'B2']])).kind, 'patch');
  assert.equal(classifyChange(before, new Map(before)).kind, null);
});

test('check results carry a translatable key and keep the English detail', () => {
  const results = evaluate(createState());
  for (const [name, result] of Object.entries(results)) {
    assert.ok(result.key in checks, name);
    assert.equal(result.detail, format(checks[result.key], result.params), name);
  }
  assert.equal(format('{a} and {b}', { a: '<b>', b: ['x', 'y'] }), '<b> and x and y');
});
