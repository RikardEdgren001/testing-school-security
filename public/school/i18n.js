import { ui, checks, format } from './strings.js';

const LANG_KEY = 'sot-lang';
const CODE = /^[a-z]{2,3}(-[A-Z]{2})?$/;
const english = { ...ui, ...checks };

let manifest = { source: { language: 'en', name: 'English', version: '0.0.0' }, languages: [] };
let lang = 'en';
let catalog = {};
let state = {};
const status = new Map();

function entry(code) {
  return manifest.languages.find((item) => item.code === code);
}

function pickFromBrowser() {
  const published = manifest.languages.filter((item) => item.status === 'published');
  for (const wanted of navigator.languages || [navigator.language]) {
    const primary = String(wanted || '').split('-')[0].toLowerCase();
    const match = published.find((item) => item.code === wanted || item.code.split('-')[0] === primary);
    if (match) return match.code;
  }
  return 'en';
}

async function loadJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

export async function initI18n() {
  try {
    manifest = await loadJson('/i18n/manifest.json');
  } catch {
    // Without a manifest the school runs in English only.
  }
  const requested = new URLSearchParams(location.search).get('lang') || localStorage.getItem(LANG_KEY) || pickFromBrowser();
  await setLanguage(requested);
}

export async function setLanguage(code, { remember = false } = {}) {
  const known = code !== 'en' && CODE.test(code || '') && entry(code);
  let nextCatalog = {};
  let nextState = {};
  if (known) {
    try {
      [nextCatalog, nextState] = await Promise.all([loadJson(`/i18n/${code}.json`), loadJson(`/i18n/${code}.state.json`)]);
    } catch {
      code = 'en';
    }
  }
  lang = known ? code : 'en';
  catalog = lang === 'en' ? {} : nextCatalog;
  state = lang === 'en' ? {} : nextState;
  status.clear();
  document.documentElement.lang = lang;
  if (remember) localStorage.setItem(LANG_KEY, lang);
}

export function currentLanguage() {
  return lang;
}

// English plus published languages, plus the current one even if it is still a draft.
export function languageChoices() {
  const choices = [{ code: 'en', name: manifest.source?.name || 'English', draft: false }];
  for (const item of manifest.languages) {
    if (item.status === 'published' || item.code === lang) {
      choices.push({ code: item.code, name: item.name, draft: item.status !== 'published' });
    }
  }
  return choices;
}

export function t(key, en) {
  if (lang === 'en') return en;
  const text = catalog[key];
  if (typeof text !== 'string' || !text) {
    status.set(key, 'missing');
    return en;
  }
  const record = state[key];
  if (!record || record.src !== en) status.set(key, 'outdated');
  else if (!record.reviewed || entry(lang)?.status !== 'published') status.set(key, 'draft');
  else status.set(key, 'ok');
  return text;
}

export function tr(key, params) {
  return format(t(key, english[key] ?? key), params, lang);
}

// What a learner should be told about the translation of one lesson.
export function lessonNotices(lessonId) {
  const found = new Set();
  const prefix = `${lessonId}.`;
  for (const [key, value] of status) {
    if (key.startsWith(prefix) && value !== 'ok') found.add(value);
  }
  return ['missing', 'outdated', 'draft'].filter((kind) => found.has(kind)).map((kind) => tr(`ui.banner.${kind}`));
}

export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = tr(el.dataset.i18n);
  });
  root.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
    el.setAttribute('aria-label', tr(el.dataset.i18nAriaLabel));
  });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    el.setAttribute('title', tr(el.dataset.i18nTitle));
  });
}
