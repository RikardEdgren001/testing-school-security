import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { buildLessons, lessons } from '../public/school/lessons.js';
import { readerHtml, render, writeReaders } from '../scripts/reader.js';

const html = readerHtml('en');

test('the English reading copy is one self-contained file of every lesson', () => {
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<style>/);
  assert.doesNotMatch(html, /<link/);
  assert.doesNotMatch(html, /<script[^>]+src=/);
  assert.match(html, /Reading copy/);
  assert.match(html, /Try yourself/);
  assert.match(html, /<b>hello<\/b>/);
  assert.match(html, /class="diagram"/);
  assert.match(html, /<details class="answer">/);
  assert.match(html, />1\. Start here<\/a>/);
  assert.match(html, />A short probe list<\/a>/);
  assert.doesNotMatch(html, />\d+\. A short probe list<\/a>/);
  for (const lesson of lessons) {
    assert.match(html, new RegExp(`id="${lesson.id}"`));
    assert.match(html, new RegExp(`href="#${lesson.id}"`));
  }
});

test('the reading copy leaves out the lab widgets', () => {
  for (const token of ['<button', '<form', '<textarea', '<input', 'data-open=', 'csrf-form', 'machine draft']) {
    assert.equal(html.includes(token), false, token);
  }
});

test('the Swedish reading copy is published and fully translated', () => {
  const sv = readerHtml('sv');
  assert.match(sv, /<html lang="sv">/);
  assert.match(sv, /School of Testing · Svenska/);
  assert.match(sv, />1\. Börja här<\/a>/);
  assert.match(sv, /Läsexemplar/);
  assert.match(sv, /Prova själv/);
  assert.doesNotMatch(sv, /Översättningen är ett maskinutkast/);
  assert.equal(sv.includes('<button'), false);
  assert.equal(sv.includes('data-open='), false);
});

test('writeReaders writes one file per language', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sot-reader-'));
  try {
    const written = writeReaders(dir);
    assert.deepEqual(written.map((file) => file.split(/[/\\]/).pop()), ['security-school-en.html', 'security-school-sv.html']);
    assert.equal(readFileSync(written[0], 'utf8'), html);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a published reading copy marks only the lesson that still has an unreviewed paragraph', () => {
  let en = '';
  buildLessons((key, english) => {
    if (key === 'start.intro.p1') en = english;
    return english;
  });
  const html = render({
    lang: 'sv',
    name: 'Svenska',
    catalog: {
      'start.intro.p1': 'Utkast',
      'ui.banner.draft': 'UNREVIEWED-PARAGRAPH',
      'ui.banner.missing': 'MISSING',
      'ui.banner.outdated': 'OUTDATED'
    },
    state: { 'start.intro.p1': { src: en, reviewed: false } },
    published: true
  });
  const start = html.slice(html.indexOf('id="start"'), html.indexOf('id="http"'));
  const http = html.slice(html.indexOf('id="http"'), html.indexOf('id="devtools"'));
  assert.match(start, /UNREVIEWED-PARAGRAPH/);
  assert.match(start, /Utkast/);
  assert.doesNotMatch(http, /UNREVIEWED-PARAGRAPH/);
  assert.doesNotMatch(html, /class="alert draft"/);
});

test('an unpublished reading copy keeps the draft notice once, at the top', () => {
  const html = render({
    lang: 'sv',
    name: 'Svenska',
    catalog: { 'ui.banner.draft': 'WHOLE-LANGUAGE' },
    state: {},
    published: false
  });
  assert.equal(html.match(/WHOLE-LANGUAGE/g).length, 1);
  assert.match(html, /class="alert draft"/);
});

test('an unknown language is refused', () => {
  assert.throws(() => readerHtml('nope'), /Unknown language/);
});
