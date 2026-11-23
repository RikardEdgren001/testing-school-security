#!/usr/bin/env node
// Translation tooling for the school. See LOCALIZATION.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildLessons } from '../public/school/lessons.js';
import { checks, ui } from '../public/school/strings.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const I18N_DIR = join(root, 'public', 'school', 'i18n');
const MANIFEST = join(I18N_DIR, 'manifest.json');
const EN = join(I18N_DIR, 'en.json');
const CODE = /^[a-z]{2,3}(-[A-Z]{2})?$/;
const SHARED = new Set(['ui', 'checks', 'group', 'action', 'lesson']);

// ---------- files ----------

function readJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, 'utf8'));
}

function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

export function readManifest() {
  return readJson(MANIFEST, { source: { language: 'en', name: 'English', version: '0.1.0' }, languages: [] });
}

const langFile = (code) => join(I18N_DIR, `${code}.json`);
const stateFile = (code) => join(I18N_DIR, `${code}.state.json`);

export function readLanguage(code) {
  return { text: readJson(langFile(code), {}), state: readJson(stateFile(code), {}) };
}

function writeLanguage(code, source, { text, state }) {
  const order = (obj) => {
    const sorted = {};
    for (const key of source.keys()) if (key in obj) sorted[key] = obj[key];
    for (const key of Object.keys(obj)) if (!(key in sorted)) sorted[key] = obj[key];
    return sorted;
  };
  writeJson(langFile(code), order(text));
  writeJson(stateFile(code), order(state));
}

// ---------- source ----------

export function collectSource() {
  const entries = new Map();
  const conflicts = [];
  const record = (key, en) => {
    if (entries.has(key) && entries.get(key) !== en) conflicts.push(key);
    else entries.set(key, en);
    return en;
  };
  buildLessons(record);
  for (const [key, en] of Object.entries(ui)) record(key, en);
  for (const [key, en] of Object.entries(checks)) record(key, en);
  return { entries, conflicts };
}

export const groupOf = (key) => key.split('.')[0];

// ---------- status ----------

export function languageStatus(source, { text, state }, published = false) {
  const rows = new Map();
  const items = { missing: [], outdated: [], draft: [], obsolete: [] };
  for (const [key, en] of source) {
    const group = groupOf(key);
    if (!rows.has(group)) rows.set(group, { total: 0, done: 0, missing: 0, outdated: 0, draft: 0 });
    const row = rows.get(group);
    row.total += 1;
    const value = text[key];
    if (typeof value !== 'string' || !value) {
      row.missing += 1;
      items.missing.push(key);
      continue;
    }
    const record = state[key];
    if (!record || record.src !== en) {
      row.outdated += 1;
      items.outdated.push(key);
    } else if (!record.reviewed) {
      row.draft += 1;
      items.draft.push(key);
    } else {
      row.done += 1;
    }
  }
  for (const key of Object.keys(text)) if (!source.has(key)) items.obsolete.push(key);
  return { rows, items, published };
}

// ---------- validation ----------

const TAG = /<\/?([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
const PLACEHOLDER = /\{(\w+)\}/g;

function tags(html) {
  return [...html.matchAll(TAG)].map((m) => `${m[0].startsWith('</') ? '/' : ''}${m[1].toLowerCase()}${m[2].replace(/\s+/g, ' ').trimEnd()}`).sort();
}

function placeholders(text) {
  return [...text.matchAll(PLACEHOLDER)].map((m) => m[1]).sort();
}

function codeSpans(html) {
  return [...html.matchAll(/<code>([\s\S]*?)<\/code>/g)].map((m) => m[1]).sort();
}

const same = (a, b) => a.length === b.length && a.every((value, i) => value === b[i]);

// Translations are inserted with innerHTML, so they may only use the exact tags and attributes the English uses.
export function validateEntry(key, en, value) {
  const errors = [];
  const warnings = [];
  if (typeof value !== 'string') return { errors: [`${key}: value must be a string`], warnings };
  if (!value) return { errors, warnings };
  for (const m of value.matchAll(TAG)) {
    const attrs = m[2];
    if (/^script$/i.test(m[1]) || /\bon\w+\s*=/i.test(attrs) || /javascript:/i.test(attrs) || /\bstyle\s*=/i.test(attrs)) {
      errors.push(`${key}: unsafe markup ${m[0]}`);
    }
  }
  if (!same(tags(en), tags(value))) {
    errors.push(`${key}: HTML tags or attributes differ from English. English: ${tags(en).join(' ') || '(none)'}. Translation: ${tags(value).join(' ') || '(none)'}`);
  }
  if (!same(placeholders(en), placeholders(value))) {
    errors.push(`${key}: placeholders differ from English: ${placeholders(en).join(', ') || '(none)'} vs ${placeholders(value).join(', ') || '(none)'}`);
  }
  if (!same(codeSpans(en), codeSpans(value))) warnings.push(`${key}: text inside <code> differs from English`);
  if (/\.diagram\.label\d+$/.test(key) && value.length > Math.ceil(en.length * 1.3) + 2) {
    warnings.push(`${key}: diagram label is much longer than English (${value.length} vs ${en.length} characters) and may not fit its box`);
  }
  return { errors, warnings };
}

export function validateLanguage(source, { text, state }) {
  const errors = [];
  const warnings = [];
  for (const [key, value] of Object.entries(text)) {
    if (!source.has(key)) {
      warnings.push(`${key}: obsolete (not in English any more)`);
      continue;
    }
    const result = validateEntry(key, source.get(key), value);
    errors.push(...result.errors);
    warnings.push(...result.warnings);
  }
  for (const [key, record] of Object.entries(state)) {
    if (!record || typeof record.src !== 'string' || typeof record.reviewed !== 'boolean') errors.push(`${key}: malformed state entry`);
  }
  return { errors, warnings };
}

// ---------- versions ----------

function bump(version, kind) {
  const [major, minor, patch] = version.split('.').map(Number);
  if (kind === 'major') return `${major + 1}.0.0`;
  if (kind === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

export function classifyChange(before, after) {
  const beforeGroups = new Set([...before.keys()].map(groupOf));
  const afterGroups = new Set([...after.keys()].map(groupOf));
  const change = { newLessons: [], removedLessons: [], added: [], removed: [], changed: [] };
  for (const group of afterGroups) if (!beforeGroups.has(group) && !SHARED.has(group)) change.newLessons.push(group);
  for (const group of beforeGroups) if (!afterGroups.has(group) && !SHARED.has(group)) change.removedLessons.push(group);
  for (const [key, en] of after) {
    if (!before.has(key)) change.added.push(key);
    else if (before.get(key) !== en) change.changed.push(key);
  }
  for (const key of before.keys()) if (!after.has(key)) change.removed.push(key);
  change.kind = change.newLessons.length || change.removedLessons.length
    ? 'major'
    : change.added.length || change.removed.length
      ? 'minor'
      : change.changed.length ? 'patch' : null;
  return change;
}

// A language is complete for a curriculum version only when every entry is present, current, and accepted.
export function translatedVersionFor(current, sourceVersion, items) {
  if (items.missing.length || items.outdated.length || items.draft.length) return current;
  return sourceVersion;
}

function refreshTranslatedVersion(manifest, code, source) {
  const item = manifest.languages.find((entry) => entry.code === code);
  if (!item) return;
  const { items } = languageStatus(source, readLanguage(code));
  item.translatedVersion = translatedVersionFor(item.translatedVersion, manifest.source.version, items);
}

// ---------- word diff ----------

function wordDiff(a, b) {
  const x = a.split(/(\s+)/);
  const y = b.split(/(\s+)/);
  const dp = Array.from({ length: x.length + 1 }, () => new Uint16Array(y.length + 1));
  for (let i = x.length - 1; i >= 0; i -= 1) {
    for (let j = y.length - 1; j >= 0; j -= 1) {
      dp[i][j] = x[i] === y[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  let out = '';
  let i = 0;
  let j = 0;
  while (i < x.length && j < y.length) {
    if (x[i] === y[j]) { out += x[i]; i += 1; j += 1; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out += `[-${x[i]}-]`; i += 1; }
    else { out += `{+${y[j]}+}`; j += 1; }
  }
  while (i < x.length) out += `[-${x[i++]}-]`;
  while (j < y.length) out += `{+${y[j++]}+}`;
  return out.replace(/-\]\[-/g, '').replace(/\+\}\{\+/g, '');
}

// ---------- commands ----------

function fail(message) {
  console.error(message);
  process.exit(1);
}

function requireLanguage(manifest, code) {
  if (!code) fail('Give a language code, for example: sv');
  if (!manifest.languages.some((item) => item.code === code)) fail(`Unknown language "${code}". Add it first: npm run i18n -- add ${code} "<native name>"`);
}

function flagValues(args, flag) {
  const values = [];
  args.forEach((arg, i) => { if (arg === flag && args[i + 1]) values.push(args[i + 1]); });
  return values;
}

export function selectKeys(source, args) {
  if (args.includes('--all')) return [...source.keys()];
  const picked = new Set();
  const through = flagValues(args, '--through-key');
  if (through.length > 1) fail('Give one key after --through-key');
  for (const end of through) {
    if (!source.has(end)) fail(`Unknown key ${end}`);
    for (const key of source.keys()) {
      picked.add(key);
      if (key === end) break;
    }
  }
  for (const key of flagValues(args, '--key')) picked.add(key);
  for (const lesson of flagValues(args, '--lesson')) {
    for (const key of source.keys()) if (groupOf(key) === lesson) picked.add(key);
  }
  return [...source.keys()].filter((key) => picked.has(key));
}

function cmdExtract(args) {
  const { entries, conflicts } = collectSource();
  if (conflicts.length) fail(`The same key is used with different English text:\n  ${[...new Set(conflicts)].join('\n  ')}`);
  const before = new Map(Object.entries(readJson(EN, {})));
  const change = classifyChange(before, entries);
  writeJson(EN, Object.fromEntries(entries));
  const manifest = readManifest();
  if (!change.kind) {
    console.log(`en.json is up to date (${entries.size} keys, version ${manifest.source.version}).`);
    if (!existsSync(MANIFEST)) writeJson(MANIFEST, manifest);
    return;
  }
  console.log(`English changed (${entries.size} keys):`);
  if (change.newLessons.length) console.log(`  new lessons:     ${change.newLessons.join(', ')}`);
  if (change.removedLessons.length) console.log(`  removed lessons: ${change.removedLessons.join(', ')}`);
  console.log(`  added keys:      ${change.added.length}`);
  console.log(`  removed keys:    ${change.removed.length}`);
  console.log(`  changed text:    ${change.changed.length}`);
  const suggested = bump(manifest.source.version, change.kind);
  if (!before.size) {
    writeJson(MANIFEST, manifest);
    console.log(`First extraction. Source version is ${manifest.source.version}.`);
  } else if (args.includes('--bump')) {
    manifest.source.version = suggested;
    writeJson(MANIFEST, manifest);
    console.log(`Source version bumped (${change.kind}) to ${suggested}.`);
  } else {
    console.log(`Suggested ${change.kind} bump: ${manifest.source.version} -> ${suggested}. Run "npm run i18n -- extract --bump" to apply it, or set the version in manifest.json yourself.`);
  }
}

function cmdAdd([code, ...nameParts]) {
  if (!code || !CODE.test(code)) fail('Usage: npm run i18n -- add <code> "<native name>"   (code like sv, de, pt-BR)');
  if (code === 'en') fail('English is the source language.');
  const name = nameParts.join(' ').trim();
  if (!name) fail('Give the language name in that language, for example: npm run i18n -- add sv "Svenska"');
  const manifest = readManifest();
  if (manifest.languages.some((item) => item.code === code)) fail(`${code} already exists.`);
  manifest.languages.push({ code, name, status: 'draft', translatedVersion: null });
  manifest.languages.sort((a, b) => a.code.localeCompare(b.code));
  writeJson(MANIFEST, manifest);
  if (!existsSync(langFile(code))) writeJson(langFile(code), {});
  if (!existsSync(stateFile(code))) writeJson(stateFile(code), {});
  console.log(`Added ${name} (${code}) as a draft. Next: npm run i18n -- todo ${code}`);
}

function printStatus(code, manifest, source, args) {
  const item = manifest.languages.find((entry) => entry.code === code);
  const lang = readLanguage(code);
  const { rows, items } = languageStatus(source, lang);
  console.log(`\n${item.name} (${code}) — ${item.status}, translated for ${item.translatedVersion || 'no version yet'}, English is ${manifest.source.version}`);
  const header = ['part', 'keys', 'done', 'missing', 'outdated', 'draft'];
  const table = [...rows].map(([group, row]) => [group, row.total, row.done, row.missing, row.outdated, row.draft]);
  const widths = header.map((h, i) => Math.max(h.length, ...table.map((r) => String(r[i]).length)));
  const line = (cells) => cells.map((c, i) => (i ? String(c).padStart(widths[i]) : String(c).padEnd(widths[i]))).join('  ');
  console.log(line(header));
  for (const row of table) if (args.includes('--all-rows') || row[3] || row[4] || row[5]) console.log(line(row));
  const total = table.reduce((sum, r) => r.map((v, i) => (i ? sum[i] + v : 'total')), ['total', 0, 0, 0, 0, 0]);
  console.log(line(total));
  if (items.obsolete.length) console.log(`obsolete keys (run "npm run i18n -- prune ${code}"): ${items.obsolete.length}`);
  if (args.includes('--diff')) {
    for (const key of items.outdated) {
      const before = lang.state[key]?.src;
      console.log(`\n${key}`);
      if (before === undefined) console.log('  (no record of the English this was translated from)');
      else console.log(`  ${wordDiff(before, source.get(key))}`);
    }
  }
  return items;
}

function cmdStatus(args) {
  const manifest = readManifest();
  const { entries } = collectSource();
  const code = args.find((arg) => !arg.startsWith('--'));
  if (code) requireLanguage(manifest, code);
  const codes = code ? [code] : manifest.languages.map((item) => item.code);
  if (!codes.length) console.log('No translations yet. Add one with: npm run i18n -- add <code> "<native name>"');
  let open = 0;
  for (const c of codes) {
    const items = printStatus(c, manifest, entries, args);
    open += items.missing.length + items.outdated.length + items.obsolete.length;
  }
  if (args.includes('--strict') && open) process.exit(1);
}

function lineOfKey(fileText, key) {
  const prefix = `  ${JSON.stringify(key)}:`;
  const index = fileText.split('\n').findIndex((line) => line.startsWith(prefix));
  return index === -1 ? null : index + 1;
}

// A guide for editing <code>.json by hand. Drafts are included: `todo` only lists missing and outdated keys.
export function formatReview({ code, name, version, file, source, text, state, fileText }) {
  const { items } = languageStatus(source, { text, state });
  const kindOf = new Map([
    ...items.missing.map((key) => [key, 'missing']),
    ...items.draft.map((key) => [key, 'new']),
    ...items.outdated.map((key) => [key, 'changed'])
  ]);
  const wanted = [...source.keys()].filter((key) => kindOf.has(key));
  const lines = [
    `Review guide for ${name} (${code})`,
    `English curriculum ${version}`,
    `Edit ${file}. This file is a guide, not the translation.`,
    `Line numbers match ${file} as it is now. Run the command again after you add or remove entries.`,
    '',
    `${wanted.length} items. new = in the file, not accepted yet (status calls this draft). changed = the English was updated after the translation (status calls this outdated). missing = no line in the file yet.`,
    ''
  ];
  if (items.obsolete.length) {
    lines.push(`${items.obsolete.length} obsolete keys are still in the file. Remove them with: npm run i18n -- prune ${code}`, '');
  }
  if (!wanted.length) {
    lines.push('Nothing to review.');
    return `${lines.join('\n')}\n`;
  }
  let group = '';
  for (const key of wanted) {
    const nextGroup = groupOf(key);
    if (nextGroup !== group) {
      group = nextGroup;
      const title = source.get(`${group}.title`);
      lines.push(title ? `${title} (${group})` : group, '');
    }
    const lineNo = lineOfKey(fileText, key);
    const kind = kindOf.get(key);
    const en = source.get(key);
    const previous = state[key]?.src;
    lines.push(key, lineNo ? `${file}:${lineNo}` : `not in ${file} yet`, kind, '');
    if (kind === 'changed' && typeof previous === 'string' && previous !== en) {
      lines.push('English was', previous, '', 'English', en, '', 'What changed', wordDiff(previous, en), '');
    } else {
      lines.push('English', en, '');
    }
    const current = text[key];
    lines.push(name, typeof current === 'string' && current ? current : '(none)', '');
  }
  return `${lines.join('\n')}\n`;
}

function cmdReview(args) {
  const manifest = readManifest();
  const code = args[0];
  requireLanguage(manifest, code);
  const { entries } = collectSource();
  const lang = readLanguage(code);
  const file = relative(root, langFile(code)).replaceAll('\\', '/');
  const item = manifest.languages.find((entry) => entry.code === code);
  const report = formatReview({
    code,
    name: item.name,
    version: manifest.source.version,
    file,
    source: entries,
    text: lang.text,
    state: lang.state,
    fileText: existsSync(langFile(code)) ? readFileSync(langFile(code), 'utf8') : ''
  });
  const { items } = languageStatus(entries, lang);
  const out = flagValues(args, '--out')[0] || join(root, 'i18n-work', `${code}.review.txt`);
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(out, report);
  console.log(`${items.missing.length + items.draft.length + items.outdated.length} items written to ${relative(root, resolve(out)).replaceAll('\\', '/')}`);
}

function cmdTodo(args) {
  const manifest = readManifest();
  const code = args[0];
  requireLanguage(manifest, code);
  const { entries } = collectSource();
  const lang = readLanguage(code);
  const { items } = languageStatus(entries, lang);
  const lessons = flagValues(args, '--lesson');
  const wanted = [...items.missing, ...items.outdated].filter((key) => !lessons.length || lessons.includes(groupOf(key)));
  const todo = {
    language: code,
    sourceVersion: manifest.source.version,
    instructions: 'Fill in "translation" for each item. Keep HTML tags, attributes, {placeholders} and <code> content exactly. See LOCALIZATION.md.',
    items: {}
  };
  for (const key of [...entries.keys()].filter((k) => wanted.includes(k))) {
    const item = { en: entries.get(key) };
    if (lang.state[key]?.src !== undefined && lang.text[key]) {
      item.previousEn = lang.state[key].src;
      item.current = lang.text[key];
    }
    item.translation = lang.text[key] || '';
    todo.items[key] = item;
  }
  const out = flagValues(args, '--out')[0] || join(I18N_DIR, `${code}.todo.json`);
  writeJson(out, todo);
  console.log(`${Object.keys(todo.items).length} items written to ${out}`);
}

function cmdMerge(args) {
  const manifest = readManifest();
  const [code, file] = args;
  requireLanguage(manifest, code);
  if (!file || !existsSync(file)) fail('Usage: npm run i18n -- merge <code> <file> [--reviewed]');
  const { entries } = collectSource();
  const lang = readLanguage(code);
  const input = readJson(file, {});
  const reviewed = args.includes('--reviewed');
  const items = input.items || input;
  let merged = 0;
  let rejected = 0;
  for (const [key, raw] of Object.entries(items)) {
    const value = typeof raw === 'string' ? raw : raw?.translation;
    if (typeof value !== 'string' || !value.trim()) continue;
    if (!entries.has(key)) {
      console.warn(`skip ${key}: not in English any more`);
      continue;
    }
    const { errors } = validateEntry(key, entries.get(key), value);
    if (errors.length) {
      rejected += 1;
      for (const error of errors) console.error(`reject ${error}`);
      continue;
    }
    // If English changed after the todo file was made, keep the older base so the key stays outdated.
    const base = typeof raw === 'object' && typeof raw.en === 'string' ? raw.en : entries.get(key);
    if (base !== entries.get(key)) console.warn(`note ${key}: English changed after the todo file was written; it stays outdated`);
    lang.text[key] = value;
    lang.state[key] = { src: base, reviewed };
    merged += 1;
  }
  writeLanguage(code, entries, lang);
  refreshTranslatedVersion(manifest, code, entries);
  writeJson(MANIFEST, manifest);
  console.log(`Merged ${merged} entries as ${reviewed ? 'reviewed' : 'draft'}${rejected ? `, rejected ${rejected}` : ''}.`);
  if (rejected) process.exit(1);
}

function cmdAccept(args) {
  const manifest = readManifest();
  const code = args[0];
  requireLanguage(manifest, code);
  const { entries } = collectSource();
  const keys = selectKeys(entries, args.slice(1));
  if (!keys.length) {
    fail('Usage: npm run i18n -- accept <code> (--key <key> ... | --lesson <id> ... | --through-key <key> | --all) [--reviewed]');
  }
  const lang = readLanguage(code);
  const reviewed = args.includes('--reviewed');
  let count = 0;
  for (const key of keys) {
    if (!entries.has(key)) fail(`Unknown key ${key}`);
    if (!lang.text[key]) continue;
    const { errors } = validateEntry(key, entries.get(key), lang.text[key]);
    if (errors.length) fail(errors.join('\n'));
    lang.state[key] = { src: entries.get(key), reviewed: reviewed || Boolean(lang.state[key]?.reviewed) };
    count += 1;
  }
  writeLanguage(code, entries, lang);
  refreshTranslatedVersion(manifest, code, entries);
  writeJson(MANIFEST, manifest);
  console.log(`Accepted ${count} entries${reviewed ? ' as reviewed' : ''}.`);
}

function cmdPrune(args) {
  const manifest = readManifest();
  const code = args[0];
  requireLanguage(manifest, code);
  const { entries } = collectSource();
  const lang = readLanguage(code);
  const obsolete = Object.keys(lang.text).filter((key) => !entries.has(key));
  for (const key of obsolete) {
    delete lang.text[key];
    delete lang.state[key];
  }
  for (const key of Object.keys(lang.state)) if (!entries.has(key)) delete lang.state[key];
  writeLanguage(code, entries, lang);
  console.log(`Removed ${obsolete.length} obsolete entries.`);
}

function cmdPublish(args, publish) {
  const manifest = readManifest();
  const code = args[0];
  requireLanguage(manifest, code);
  const item = manifest.languages.find((entry) => entry.code === code);
  if (publish) {
    const { entries } = collectSource();
    const { items } = languageStatus(entries, readLanguage(code));
    const open = items.missing.length + items.outdated.length + items.draft.length;
    if (open && !args.includes('--force')) {
      fail(`${code} has ${items.missing.length} missing, ${items.outdated.length} outdated and ${items.draft.length} unreviewed entries. A native speaker must review everything before publishing (or use --force).`);
    }
  }
  item.status = publish ? 'published' : 'draft';
  writeJson(MANIFEST, manifest);
  console.log(`${item.name} (${code}) is now ${item.status}.`);
}

function cmdCheck() {
  const manifest = readManifest();
  const { entries, conflicts } = collectSource();
  const errors = [];
  const warnings = [];
  if (conflicts.length) errors.push(...[...new Set(conflicts)].map((key) => `${key}: used with different English text`));
  const en = readJson(EN, {});
  if (JSON.stringify(en) !== JSON.stringify(Object.fromEntries(entries))) errors.push('en.json is out of date. Run: npm run i18n -- extract');
  for (const item of manifest.languages) {
    if (!CODE.test(item.code)) errors.push(`manifest: invalid language code ${item.code}`);
    let lang;
    try {
      lang = readLanguage(item.code);
    } catch (err) {
      errors.push(`${item.code}: ${err.message}`);
      continue;
    }
    const result = validateLanguage(entries, lang);
    errors.push(...result.errors.map((e) => `${item.code} ${e}`));
    warnings.push(...result.warnings.map((w) => `${item.code} ${w}`));
  }
  for (const warning of warnings) console.warn(`warning: ${warning}`);
  for (const error of errors) console.error(`error: ${error}`);
  console.log(errors.length ? `${errors.length} errors.` : `OK (${entries.size} keys, ${manifest.languages.length} languages).`);
  if (errors.length) process.exit(1);
}

const HELP = `Usage: npm run i18n -- <command>

  extract [--bump]                     Rebuild en.json from the English source and suggest a version bump
  add <code> "<native name>"           Add a language as a draft
  status [<code>] [--diff] [--strict] [--all-rows]
                                       What is missing, outdated (English changed) or unreviewed
  review <code> [--out <file>]        Write i18n-work/<code>.review.txt: line, English, current translation
  todo <code> [--lesson <id>] [--out <file>]
                                       Write the entries that need work to <code>.todo.json
  merge <code> <file> [--reviewed]     Merge a filled-in todo file (drafts unless --reviewed)
  accept <code> (--key <k> | --lesson <id> | --through-key <k> | --all) [--reviewed]
                                       Mark entries as up to date with the current English
  prune <code>                         Remove entries whose English key no longer exists
  publish <code> [--force]             Show the language in the picker (requires full native review)
  unpublish <code>                     Hide the language from the picker again
  check                                Validate all languages (also run by npm test)
`;

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, ...args] = process.argv.slice(2);
  const commands = {
    extract: () => cmdExtract(args),
    add: () => cmdAdd(args),
    status: () => cmdStatus(args),
    review: () => cmdReview(args),
    todo: () => cmdTodo(args),
    merge: () => cmdMerge(args),
    accept: () => cmdAccept(args),
    prune: () => cmdPrune(args),
    publish: () => cmdPublish(args, true),
    unpublish: () => cmdPublish(args, false),
    check: () => cmdCheck()
  };
  if (!commands[command]) {
    console.log(HELP);
    process.exit(command ? 1 : 0);
  }
  commands[command]();
}
