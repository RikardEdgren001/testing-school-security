import { buildLessons } from './lessons.js';
import { applyStatic, currentLanguage, initI18n, languageChoices, lessonNotices, setLanguage, t, tr } from './i18n.js';

const MANUAL_KEY = 'sot-manual';
const WRITEUP_KEY = 'sot-writeup';
const COLLAPSED_KEY = 'sot-collapsed';
const WIDTH_KEY = 'sot-width';
const NAV_KEY = 'sot-nav';

function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function loadManual() {
  try {
    const parsed = JSON.parse(localStorage.getItem(MANUAL_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

await initI18n();
let lessons = buildLessons(t);
let manual = loadManual();
let checks = {};
let appOrigin = '';
let currentId = 'start';

const FINDING_MIN = 80;

function writeupLength() {
  return (localStorage.getItem(WRITEUP_KEY) || '').trim().length;
}

function findingStatus() {
  const length = writeupLength();
  if (length >= FINDING_MIN) return tr('ui.writeupSaved');
  return tr('ui.writeupNeed', { count: length, need: FINDING_MIN });
}

function partComplete(part) {
  if (part.source === 'manual') return Boolean(manual[part.id]);
  if (part.source === 'text') return writeupLength() >= FINDING_MIN;
  return Boolean(checks[part.id]?.ok);
}

function safePath(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return '/';
  return value;
}

function renderNav() {
  const nav = document.getElementById('nav');
  const scroll = nav.scrollTop;
  const course = lessons.filter((lesson) => lesson.parts.length);
  const done = course.filter((lesson) => lesson.parts.every(partComplete)).length;
  document.getElementById('progress').textContent = `${done} / ${course.length}`;
  let html = '';
  let picker = '';
  let group = '';
  let number = 0;
  for (const lesson of lessons) {
    if (lesson.group !== group) {
      if (group) picker += '</optgroup>';
      group = lesson.group;
      html += `<div class="nav-group">${esc(group)}</div>`;
      picker += `<optgroup label="${esc(group)}">`;
    }
    const numbered = lesson.parts.length ? `${number += 1}. ` : '';
    const complete = lesson.parts.length > 0 && lesson.parts.every(partComplete);
    const dotClass = lesson.parts.length === 0 ? 'dot empty' : complete ? 'dot on' : 'dot';
    const active = lesson.id === currentId ? ' active' : '';
    const current = lesson.id === currentId ? ' aria-current="page"' : '';
    const mark = complete ? '✓ ' : '';
    html += `<button type="button" class="lesson-link${active}" data-lesson="${esc(lesson.id)}"${current}>
      <span class="${dotClass}" aria-hidden="true"></span>
      <span>${numbered}${esc(lesson.title)}</span>
    </button>`;
    picker += `<option value="${esc(lesson.id)}">${mark}${numbered}${esc(lesson.title)}</option>`;
  }
  if (group) picker += '</optgroup>';
  nav.innerHTML = html;
  nav.scrollTop = scroll;
  const select = document.getElementById('lesson-picker');
  if (select && select.innerHTML !== picker) select.innerHTML = picker;
  if (select) select.value = currentId;
}

function applyOrigin() {
  const frame = document.getElementById('app');
  const link = document.getElementById('app-link');
  if (link) {
    link.textContent = appOrigin || tr('ui.starting');
    if (appOrigin) link.href = `${appOrigin}/`;
  }
  if (appOrigin && frame.dataset.ready !== '1') {
    frame.src = `${appOrigin}/`;
    frame.dataset.ready = '1';
  }
  const form = document.getElementById('csrf-form');
  if (form && appOrigin) form.action = `${appOrigin}/profile`;
}

function applyEvidence() {
  const lesson = lessons.find((item) => item.id === currentId);
  document.querySelectorAll('#lesson [data-part]').forEach((el) => {
    const part = lesson?.parts.find((item) => item.id === el.dataset.part);
    if (!part) return;
    const ok = partComplete(part);
    el.classList.toggle('ok', ok);
    el.querySelector('.dot')?.classList.toggle('on', ok);
    const detail = el.querySelector('.detail');
    if (!detail) return;
    if (part.source === 'server') detail.textContent = checkDetail(checks[part.id]);
    if (part.source === 'text') detail.textContent = findingStatus();
  });
  const writeupStatus = document.getElementById('writeup-status');
  if (writeupStatus) writeupStatus.textContent = findingStatus();
  renderNav();
  if (currentId === 'next') mountDiploma(document.getElementById('lesson'));
}

function fieldNotesComplete() {
  const ids = Object.keys(checks);
  return ids.length > 0 && ids.every((id) => checks[id]?.ok);
}

function courseReady() {
  const course = lessons.filter((lesson) => lesson.parts.length);
  return course.length > 0 && fieldNotesComplete() && course.every((lesson) => lesson.parts.every(partComplete));
}

function diplomaError(code) {
  if (code === 'missing') return tr('ui.diploma.nameMissing');
  if (code === 'long') return tr('ui.diploma.nameLong');
  if (code === 'name') return tr('ui.diploma.nameInvalid');
  if (code === 'incomplete') return tr('ui.diploma.waiting');
  return tr('ui.diploma.failed');
}

function mountDiploma(article) {
  if (!article) return;
  const ready = courseReady();
  const existing = article.querySelector('#diploma');
  if (existing?.dataset.ready === (ready ? '1' : '0')) return;
  existing?.remove();

  const section = document.createElement('section');
  section.id = 'diploma';
  section.className = 'diploma';
  section.dataset.ready = ready ? '1' : '0';
  const heading = document.createElement('h2');
  heading.id = 'diploma-heading';
  heading.textContent = tr('ui.diploma.heading');
  section.setAttribute('aria-labelledby', 'diploma-heading');
  const lead = document.createElement('p');
  lead.textContent = tr(ready ? 'ui.diploma.ready' : 'ui.diploma.waiting');
  section.append(heading, lead);

  if (ready) {
    const form = document.createElement('form');
    form.id = 'diploma-form';
    const label = document.createElement('label');
    label.htmlFor = 'diploma-name';
    label.textContent = tr('ui.diploma.name');
    const row = document.createElement('div');
    row.className = 'diploma-row';
    const input = document.createElement('input');
    input.id = 'diploma-name';
    input.name = 'name';
    input.maxLength = 48;
    input.required = true;
    input.autocomplete = 'name';
    input.spellcheck = false;
    const button = document.createElement('button');
    button.type = 'submit';
    button.textContent = tr('ui.diploma.button');
    row.append(input, button);
    const status = document.createElement('p');
    status.className = 'diploma-status';
    status.setAttribute('role', 'status');
    form.append(label, row, status);
    section.append(form);
  }

  article.append(section);
}

function checkDetail(check) {
  if (!check) return tr('ui.notRecorded');
  return check.key ? tr(check.key, check.params) : check.detail;
}

function noticeHtml(lesson) {
  const notices = lessonNotices(lesson.id);
  if (!notices.length) return '';
  return `<div class="alert alert-secondary small py-2 translation-notice">${notices.map((text) => `<div>${esc(text)}</div>`).join('')}</div>`;
}

function partsHtml(lesson) {
  const index = lessons.findIndex((item) => item.id === lesson.id);
  const next = lessons[index + 1];
  const nextButton = next
    ? `<button type="button" class="btn btn-primary btn-sm mt-3" data-goto="${esc(next.id)}">${esc(tr('ui.next', { title: next.title }))}</button>`
    : '';
  if (!lesson.parts.length) {
    return nextButton ? `<div class="mt-4">${nextButton}</div>` : '';
  }
  const hasServer = lesson.parts.some((part) => part.source === 'server');
  const blocks = lesson.parts.map((part) => {
    if (part.source === 'manual') {
      return `<div class="part" data-part="${esc(part.id)}">
        <label class="d-flex gap-2 align-items-start mb-0">
          <input class="form-check-input mt-1" type="checkbox" data-manual="${esc(part.id)}">
          <span><span class="d-block">${esc(part.label)}</span><span class="detail small text-secondary"></span></span>
        </label>
      </div>`;
    }
    return `<div class="part" data-part="${esc(part.id)}">
      <div class="d-flex gap-2 align-items-start">
        <span class="dot mt-1" aria-hidden="true"></span>
        <div><div>${esc(part.label)}</div><p class="detail small text-secondary mb-0"></p></div>
      </div>
    </div>`;
  }).join('');
  const checkButton = hasServer
    ? `<button type="button" class="btn btn-outline-primary btn-sm mt-2" data-check>${esc(tr('ui.checkButton'))}</button>`
    : '';
  return `<section class="mt-4 pt-3 border-top" aria-live="polite">
    <h2 class="h6">${esc(tr('ui.confirmHeading'))}</h2>
    <p class="small text-secondary">${esc(tr('ui.confirmNote'))}</p>
    ${blocks}
    ${checkButton}
    <div>${nextButton}</div>
  </section>`;
}

function show(id) {
  const lesson = lessons.find((item) => item.id === id) || lessons[0];
  currentId = lesson.id;
  if (location.hash !== `#${lesson.id}`) history.replaceState(null, '', `#${lesson.id}`);
  document.title = tr('ui.pageTitle', { lesson: lesson.title });
  const article = document.getElementById('lesson');
  article.innerHTML = noticeHtml(lesson) + lesson.html + partsHtml(lesson);
  const box = document.getElementById('writeup');
  if (box) box.value = localStorage.getItem(WRITEUP_KEY) || '';
  article.querySelectorAll('[data-manual]').forEach((input) => {
    input.checked = Boolean(manual[input.dataset.manual]);
  });
  applyOrigin();
  applyEvidence();
  if (lesson.id === 'next') refreshChecks().catch(() => {});
  const heading = article.querySelector('h1');
  if (heading) {
    heading.tabIndex = -1;
    heading.focus();
  }
  document.getElementById('lesson-scroll').scrollTop = 0;
}

async function refreshChecks() {
  const res = await fetch('/api/checks');
  if (!res.ok) throw new Error(tr('ui.logError'));
  checks = await res.json();
  applyEvidence();
}

function setCollapsed(collapsed) {
  document.getElementById('layout').classList.toggle('collapsed', collapsed);
  localStorage.setItem(COLLAPSED_KEY, collapsed ? '1' : '0');
  document.getElementById('toggle').setAttribute('aria-expanded', String(!collapsed));
}

document.getElementById('school-wrap').addEventListener('click', async (event) => {
  const open = event.target.closest('[data-open]');
  if (open) {
    if (!appOrigin) return;
    const path = safePath(open.getAttribute('data-open'));
    if (open.hasAttribute('data-blank')) window.open(appOrigin + path, '_blank', 'noopener');
    else document.getElementById('app').src = appOrigin + path;
    return;
  }
  const goto = event.target.closest('[data-goto]');
  if (goto) {
    show(goto.getAttribute('data-goto'));
    return;
  }
  const lessonButton = event.target.closest('[data-lesson]');
  if (lessonButton) {
    show(lessonButton.getAttribute('data-lesson'));
    return;
  }
  const check = event.target.closest('[data-check]');
  if (!check) return;
  check.disabled = true;
  const label = check.textContent;
  check.textContent = tr('ui.checking');
  try {
    await refreshChecks();
  } catch (err) {
    const lesson = document.getElementById('lesson');
    const note = document.createElement('p');
    note.className = 'small text-danger mt-2';
    note.textContent = err.message;
    lesson.appendChild(note);
  } finally {
    check.disabled = false;
    check.textContent = label;
  }
});

document.getElementById('school-wrap').addEventListener('change', (event) => {
  const input = event.target.closest('[data-manual]');
  if (!input) return;
  manual[input.dataset.manual] = input.checked;
  localStorage.setItem(MANUAL_KEY, JSON.stringify(manual));
  applyEvidence();
});

document.getElementById('school-wrap').addEventListener('submit', async (event) => {
  if (event.target?.id !== 'diploma-form') return;
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector('button[type="submit"]');
  const status = form.querySelector('.diploma-status');
  const name = new FormData(form).get('name');
  button.disabled = true;
  const label = button.textContent;
  button.textContent = tr('ui.diploma.working');
  status.textContent = '';
  status.classList.remove('is-error');
  try {
    const res = await fetch('/api/diploma', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/pdf' },
      body: JSON.stringify({
        name,
        lang: currentLanguage(),
        manual: Object.fromEntries(lessons.flatMap((lesson) => lesson.parts)
          .filter((part) => part.source === 'manual')
          .map((part) => [part.id, manual[part.id] === true])),
        writeupLength: writeupLength()
      })
    });
    if (!res.ok) {
      let code = 'failed';
      try {
        code = (await res.json()).error || code;
      } catch {
        // The status line below covers a response that is not JSON.
      }
      status.textContent = diplomaError(code);
      status.classList.add('is-error');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'field-notes-diploma.pdf';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    if (status.isConnected) status.textContent = tr('ui.diploma.saved');
  } catch {
    if (status.isConnected) {
      status.textContent = tr('ui.diploma.failed');
      status.classList.add('is-error');
    }
  } finally {
    if (button.isConnected) {
      button.disabled = false;
      button.textContent = label;
    }
  }
});

document.getElementById('school-wrap').addEventListener('input', (event) => {
  if (event.target.id !== 'writeup') return;
  localStorage.setItem(WRITEUP_KEY, event.target.value);
  applyEvidence();
});

document.getElementById('toggle').addEventListener('click', () => setCollapsed(true));
document.getElementById('show-school').addEventListener('click', () => setCollapsed(false));

document.getElementById('reset').addEventListener('click', async () => {
  if (!window.confirm(tr('ui.confirmReset'))) return;
  const res = await fetch('/api/reset', { method: 'POST' });
  if (!res.ok) return;
  const frame = document.getElementById('app');
  frame.src = `${appOrigin}/`;
  await refreshChecks();
});

document.getElementById('lesson-picker').addEventListener('change', (event) => {
  show(event.target.value);
});

document.getElementById('clear-marks').addEventListener('click', () => {
  const ok = window.confirm(tr('ui.confirmClear'));
  if (!ok) return;
  manual = {};
  localStorage.removeItem(MANUAL_KEY);
  localStorage.removeItem(WRITEUP_KEY);
  show(currentId);
});

if (localStorage.getItem(COLLAPSED_KEY) === '1') setCollapsed(true);

function setNavOpen(open) {
  document.getElementById('nav').hidden = !open;
  const button = document.getElementById('toggle-nav');
  button.setAttribute('aria-expanded', String(open));
  button.textContent = tr(open ? 'ui.hideList' : 'ui.allLessons');
  localStorage.setItem(NAV_KEY, open ? '1' : '0');
}

document.getElementById('toggle-nav').addEventListener('click', (event) => {
  event.preventDefault();
  setNavOpen(document.getElementById('nav').hidden);
});
setNavOpen(localStorage.getItem(NAV_KEY) === '1');

function setWidth(px) {
  const max = Math.max(340, window.innerWidth - 320);
  const width = Math.round(Math.min(Math.max(px, 340), max));
  document.getElementById('layout').style.setProperty('--school-width', `${width}px`);
  return width;
}

const savedWidth = Number(localStorage.getItem(WIDTH_KEY));
if (savedWidth) setWidth(savedWidth);

const resizer = document.getElementById('resizer');
resizer.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  const layout = document.getElementById('layout');
  layout.classList.add('resizing');
  resizer.setPointerCapture(event.pointerId);
  const move = (e) => setWidth(e.clientX);
  const up = (e) => {
    localStorage.setItem(WIDTH_KEY, String(setWidth(e.clientX)));
    layout.classList.remove('resizing');
    resizer.removeEventListener('pointermove', move);
    resizer.removeEventListener('pointerup', up);
  };
  resizer.addEventListener('pointermove', move);
  resizer.addEventListener('pointerup', up);
});
resizer.addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  const current = document.getElementById('school-column').getBoundingClientRect().width;
  localStorage.setItem(WIDTH_KEY, String(setWidth(current + (event.key === 'ArrowRight' ? 40 : -40))));
});

function renderLanguagePicker() {
  const picker = document.getElementById('lang-picker');
  const choices = languageChoices();
  picker.hidden = choices.length < 2;
  picker.innerHTML = choices.map((choice) => {
    const name = choice.draft ? tr('ui.languageDraft', { name: choice.name }) : choice.name;
    return `<option value="${esc(choice.code)}" lang="${esc(choice.code)}">${esc(name)}</option>`;
  }).join('');
  picker.value = currentLanguage();
}

document.getElementById('lang-picker').addEventListener('change', async (event) => {
  await setLanguage(event.target.value, { remember: true });
  lessons = buildLessons(t);
  applyStatic();
  renderLanguagePicker();
  setNavOpen(!document.getElementById('nav').hidden);
  show(currentId);
});

applyStatic();
renderLanguagePicker();
show((location.hash || '#start').slice(1));
window.addEventListener('hashchange', () => {
  const id = location.hash.slice(1);
  if (id && id !== currentId) show(id);
});

const config = await fetch('/api/config');
if (config.ok) {
  const body = await config.json();
  appOrigin = body.appOrigin || '';
  applyOrigin();
}
try {
  await refreshChecks();
} catch {
  // The lesson panel still works if the log cannot be read yet.
}
