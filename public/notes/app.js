function enhanceFocus() {
  try {
    if (window.jQuery) window.jQuery('form[data-enhance] input').first().trigger('focus');
  } catch {
    // jQuery 1.8.3 can throw in a current browser. The rest of the page still runs.
  }
}

enhanceFocus();

document.addEventListener('click', (event) => {
  if (event.target?.id !== 'show-cookies') return;
  const dump = document.getElementById('cookie-dump');
  if (!dump) return;
  dump.classList.remove('d-none');
  dump.textContent = document.cookie || '(none)';
});

document.addEventListener('focusin', async (event) => {
  const filter = event.target;
  if (filter?.id !== 'filter') return;
  if (filter.dataset.loaded === '1') return;
  const list = document.getElementById('filter-results');
  if (!list) return;
  list.textContent = 'Loading…';
  try {
    const res = await fetch('/api/notes');
    if (filter.dataset.loaded === '1') return;
    if (!res.ok) {
      list.textContent = 'The list could not be loaded.';
      return;
    }
    const notes = await res.json();
    filter.dataset.loaded = '1';
    const me = Number(document.body.dataset.userId);
    list.replaceChildren();
    let any = false;
    for (const note of notes) {
      if (note.ownerId !== me) continue;
      any = true;
      const link = document.createElement('a');
      link.className = 'd-block';
      link.href = '/notes/' + note.id;
      link.textContent = note.title;
      list.appendChild(link);
    }
    if (!any) list.textContent = 'No titles.';
  } catch {
    if (filter.isConnected) list.textContent = 'The list could not be loaded.';
  }
});

const track = document.getElementById('band-track');
const seek = document.getElementById('track-seek');
const timeLabel = document.getElementById('track-time');
const TRACK_KEY = 'fn-band-track';

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '0:00';
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

function setPlaying(on) {
  document.body.classList.toggle('is-playing', on);
  for (const button of document.querySelectorAll('[data-play]')) {
    button.setAttribute('aria-pressed', on ? 'true' : 'false');
    const label = button.querySelector('.play-label');
    if (!label) continue;
    if (!label.dataset.play) label.dataset.play = label.textContent;
    label.textContent = on ? (label.dataset.pause || 'Pause') : label.dataset.play;
  }
}

function readTrack() {
  try {
    const raw = sessionStorage.getItem(TRACK_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveTrack(playing) {
  if (!track) return;
  try {
    sessionStorage.setItem(TRACK_KEY, JSON.stringify({
      t: track.currentTime || 0,
      playing: Boolean(playing)
    }));
  } catch {
    // Playback on this page still works if storage is blocked.
  }
}

// innerHTML does not run scripts. Search and the band page echo raw markup,
// including a script tag, so those tags are created again after the swap.
function reviveScripts(liveRoot, parsedRoot) {
  const parsedScripts = [...parsedRoot.querySelectorAll('script')];
  const liveScripts = [...liveRoot.querySelectorAll('script')];
  for (let i = 0; i < parsedScripts.length; i++) {
    const parsed = parsedScripts[i];
    const script = document.createElement('script');
    for (const attr of parsed.attributes) script.setAttribute(attr.name, attr.value);
    if (!parsed.hasAttribute('src')) script.textContent = parsed.textContent;
    const inert = liveScripts[i];
    if (inert) inert.replaceWith(script);
    else liveRoot.appendChild(script);
  }
}

function applyDocument(doc) {
  const playing = document.body.classList.contains('is-playing');
  document.body.className = doc.body.className;
  if (playing) document.body.classList.add('is-playing');
  const userId = doc.body.getAttribute('data-user-id');
  if (userId == null) document.body.removeAttribute('data-user-id');
  else document.body.setAttribute('data-user-id', userId);
  document.title = doc.title;

  const header = document.querySelector('header.mast');
  const newHeader = doc.querySelector('header.mast');
  if (header && newHeader) {
    header.innerHTML = newHeader.innerHTML;
    reviveScripts(header, newHeader);
  }

  const newFrame = doc.querySelector('.room-frame');
  const frame = document.querySelector('.room-frame');
  const main = document.getElementById('main');
  if (newFrame && main) {
    const created = frame || document.createElement('div');
    created.className = 'room-frame';
    created.innerHTML = newFrame.innerHTML;
    if (!frame) main.before(created);
  } else if (frame) {
    frame.remove();
  }

  const newMain = doc.querySelector('main#main');
  if (!main || !newMain) return false;
  main.innerHTML = newMain.innerHTML;
  reviveScripts(main, newMain);
  if (track) setPlaying(!track.paused && !track.ended);
  return true;
}

function isSoftUrl(url) {
  if (url.origin !== location.origin) return false;
  const path = url.pathname;
  if (path.startsWith('/api/') || path.startsWith('/media/') || path.startsWith('/vendor/') || path.startsWith('/app/')) return false;
  if (path === '/app.js' || path === '/notes.css') return false;
  return !/\.(?:mp3|css|js|mjs|svg|jpg|jpeg|png|gif|webp|ico)$/i.test(path);
}

function rememberScroll() {
  const state = history.state && typeof history.state === 'object' ? history.state : {};
  history.replaceState({ ...state, fieldNotes: 1, y: window.scrollY }, '');
}

function hardGo(url, form, method) {
  if (form && method === 'post') HTMLFormElement.prototype.submit.call(form);
  else location.assign(url);
}

let navSeq = 0;
let shownKey = `${location.pathname}${location.search}`;

async function visit(url, { method = 'get', body = null, push = false, scrollY = 0, form = null } = {}) {
  const seq = ++navSeq;
  if (push) rememberScroll();
  let res;
  try {
    res = await fetch(url, {
      method,
      body: method === 'post' ? body : undefined,
      headers: { Accept: 'text/html' },
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'follow'
    });
  } catch {
    if (seq !== navSeq) return;
    hardGo(url, form, method);
    return;
  }
  if (seq !== navSeq) return;
  const type = res.headers.get('content-type') || '';
  if (!type.includes('text/html')) {
    hardGo(url, form, method);
    return;
  }
  const html = await res.text();
  if (seq !== navSeq) return;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  if (!applyDocument(doc)) {
    hardGo(url, form, method);
    return;
  }
  const finalUrl = new URL(res.url, location.href);
  const next = `${finalUrl.pathname}${finalUrl.search}${finalUrl.hash}`;
  shownKey = `${finalUrl.pathname}${finalUrl.search}`;
  if (push) history.pushState({ fieldNotes: 1, y: 0 }, '', next);
  else if (`${location.pathname}${location.search}` !== shownKey) {
    history.replaceState(history.state, '', next);
  }
  window.scrollTo(0, push ? 0 : scrollY);
  enhanceFocus();
}

if (!history.state?.fieldNotes) {
  history.replaceState({ fieldNotes: 1, y: window.scrollY }, '');
}

// A real load destroys the audio element. Moving between pages swaps the shell
// around the deck so the demo song never stops.
document.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const anchor = event.target?.closest?.('a[href]');
  if (!anchor) return;
  if (anchor.target && anchor.target !== '_self') return;
  if (anchor.hasAttribute('download')) return;
  let url;
  try {
    url = new URL(anchor.href, location.href);
  } catch {
    return;
  }
  if (!isSoftUrl(url)) return;
  if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
  event.preventDefault();
  visit(url.href, { push: true });
});

document.addEventListener('submit', (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || event.defaultPrevented) return;
  if (form.target && form.target !== '_self') return;
  let action;
  try {
    action = new URL(form.action, location.href);
  } catch {
    return;
  }
  if (!isSoftUrl(action)) return;
  const post = form.method === 'post';
  if (!post) action.search = new URLSearchParams(new FormData(form)).toString();
  event.preventDefault();
  visit(action.href, {
    method: post ? 'post' : 'get',
    body: post ? new URLSearchParams(new FormData(form)) : null,
    push: true,
    form
  });
});

window.addEventListener('popstate', () => {
  const next = `${location.pathname}${location.search}`;
  if (next === shownKey) return;
  visit(location.href, { scrollY: Number(history.state?.y) || 0 });
});

if (track) {
  // Unloading pauses the element. Remember the listener's choice instead.
  let keepPlaying = false;
  const saved = readTrack();

  document.addEventListener('click', async (event) => {
    const button = event.target?.closest?.('[data-play]');
    if (!button) return;
    if (!track.paused) {
      keepPlaying = false;
      saveTrack(false);
      track.pause();
      return;
    }
    keepPlaying = true;
    try {
      await track.play();
    } catch {
      keepPlaying = false;
      if (timeLabel) timeLabel.textContent = 'Track unavailable';
    }
  });
  track.addEventListener('play', () => {
    keepPlaying = true;
    setPlaying(true);
  });
  track.addEventListener('pause', () => setPlaying(false));
  track.addEventListener('ended', () => {
    keepPlaying = false;
    saveTrack(false);
    setPlaying(false);
  });
  track.addEventListener('error', () => {
    if (timeLabel) timeLabel.textContent = 'Track unavailable';
  });
  track.addEventListener('timeupdate', () => {
    const duration = track.duration;
    if (seek && Number.isFinite(duration) && duration > 0 && document.activeElement !== seek) {
      seek.value = String((track.currentTime / duration) * 100);
    }
    if (timeLabel && Number.isFinite(duration)) {
      timeLabel.textContent = `${formatTime(track.currentTime)} / ${formatTime(duration)}`;
    }
  });
  seek?.addEventListener('input', () => {
    if (Number.isFinite(track.duration) && track.duration > 0) {
      track.currentTime = (Number(seek.value) / 100) * track.duration;
    }
  });

  window.addEventListener('pagehide', () => saveTrack(keepPlaying && !track.ended));
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && keepPlaying) track.play().catch(() => {});
  });

  if (saved?.playing) {
    keepPlaying = true;
    const startAt = Number(saved.t) || 0;
    if (startAt > 0.25) track.src = `/media/in_a_rocknroll_band.mp3#t=${startAt}`;
    track.preload = 'auto';
    track.addEventListener('loadedmetadata', () => {
      if (startAt > 0.25 && Math.abs(track.currentTime - startAt) > 1 && Number.isFinite(track.duration)) {
        track.currentTime = Math.min(startAt, Math.max(0, track.duration - 0.3));
      }
    }, { once: true });
    track.play().catch(() => {
      keepPlaying = false;
      setPlaying(false);
    });
  }
}
