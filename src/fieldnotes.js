import express from 'express';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import { jqueryPath, bootstrapPath, keepKeyPath, notesRoot, projectRoot } from './paths.js';
import { pushCapped } from './state.js';
import path from 'node:path';

const FIXED_CSP = "default-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
const INSTRUMENTS = ['Bass', 'Guitar', 'Drums', 'Vocals', 'Keys'];
const LOVES_MAX = 240;
const STUCK_MAX = 160;

function tokensMatch(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function field(value) {
  if (Array.isArray(value)) return String(value[0] ?? '');
  if (value == null) return '';
  return String(value);
}

function readCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const name = part.slice(0, index).trim();
    out[name] = decodeURIComponent(part.slice(index + 1).trim());
  }
  return out;
}

function publicStack(err) {
  const stack = String(err.stack || err.message);
  const variants = [
    projectRoot,
    projectRoot.replaceAll('\\', '/'),
    `file:///${projectRoot.replaceAll('\\', '/')}`
  ];
  let out = stack;
  for (const variant of variants) {
    const escaped = variant.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(escaped, 'gi'), 'FieldNotes');
  }
  return out;
}

export function createFieldNotes(state) {
  const app = express();
  app.disable('x-powered-by');
  app.set('etag', false);
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('X-Powered-By', 'FieldNotes/0.1');
    next();
  });

  const keepKey = randomBytes(32).toString('hex');
  fs.mkdirSync(path.dirname(keepKeyPath), { recursive: true });
  fs.writeFileSync(keepKeyPath, `${keepKey}\n`);

  function keepToken(userId) {
    return `${userId}.${createHmac('sha256', keepKey).update(String(userId)).digest('hex')}`;
  }

  function keptUserId(value) {
    const id = String(value || '').split('.')[0];
    if (!/^\d+$/.test(id)) return null;
    return tokensMatch(value, keepToken(id)) ? Number(id) : null;
  }

  app.use((req, res, next) => {
    if (/^\/(media|vendor|app)\/|^\/(notes\.css|app\.js|favicon)/.test(req.path)) return next();
    const cookies = readCookies(req);
    if (cookies.fn_session && state.sessions.has(cookies.fn_session)) return next();
    const userId = keptUserId(cookies.fn_keep);
    if (!userId || !state.db.prepare('SELECT id FROM users WHERE id = ?').get(userId)) return next();
    const sid = randomBytes(16).toString('hex');
    state.sessions.set(sid, userId);
    res.append('Set-Cookie', `fn_session=${sid}; Path=/`);
    req.headers.cookie = `${req.headers.cookie || ''}; fn_session=${sid}`;
    next();
  });

  function currentUser(req) {
    const sid = readCookies(req).fn_session;
    if (!sid) return null;
    const userId = state.sessions.get(sid);
    if (!userId) return null;
    if (state.signedOut.has(sid)) {
      pushCapped(state.observations.reusedSessions, { userId, path: req.path });
    }
    return state.db.prepare('SELECT * FROM users WHERE id = ?').get(userId) || null;
  }

  function toLogin(req, res) {
    res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
  }

  function leavesSite(target) {
    try {
      const url = new URL(target, 'http://fieldnotes.local/');
      return /^https?:$/.test(url.protocol) && url.host !== 'fieldnotes.local';
    } catch {
      return false;
    }
  }

  // Deliberately unvalidated: the open-redirect lesson.
  function redirectAfterSignIn(res, user, next) {
    const target = next || '/';
    if (next) pushCapped(state.observations.redirects, { userId: user.id, target, external: leavesSite(target) });
    res.redirect(target);
  }

  function issueToken(sid) {
    if (!sid) return '';
    let token = state.profileTokens.get(sid);
    if (!token) {
      token = randomBytes(16).toString('hex');
      state.profileTokens.set(sid, token);
    }
    return token;
  }

  function capText(value, max) {
    const text = field(value).replace(/\r\n/g, '\n').trim();
    return text.length > max ? text.slice(0, max) : text;
  }

  function sendHtml(res, body, { status = 200, fixed = false } = {}) {
    if (fixed) {
      res.removeHeader('X-Powered-By');
      res.set('Content-Security-Policy', FIXED_CSP);
      res.set('X-Frame-Options', 'DENY');
      res.set('X-Content-Type-Options', 'nosniff');
      res.set('Referrer-Policy', 'no-referrer');
    }
    res.status(status).type('html').send(body);
  }

  function sendJson(res, status, body) {
    res.status(status).json(body);
  }

  function layout(user, main) {
    const links = user
      ? `<a href="/">Notes</a>
         <a href="/band">Band</a>
         <a href="/profile">Profile</a>
         <a href="/account">Account</a>
         ${user.role === 'admin' ? '<a href="/admin">Staff</a>' : ''}
         <form method="post" action="/logout">
           <button type="submit">Sign out</button>
         </form>`
      : '<a class="signin" href="/login">Sign in</a>';
    const who = user ? `<span class="fn-who">${esc(user.display_name)}</span>` : '';
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Field Notes</title>
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/vendor/bootstrap.min.css">
  <link rel="stylesheet" href="/notes.css">
</head>
<body${user ? ' class="in-room"' : ''} data-user-id="${user ? esc(user.id) : ''}">
  <a class="visually-hidden-focusable" href="#main">Skip to content</a>
  <header class="mast">
    <a class="brand" href="/">
      <svg class="bolt" viewBox="0 0 32 32" aria-hidden="true"><path d="M18.5 1 7 18h8.2L13 31l13.5-18.2H17.2L18.5 1z"/></svg>
      <span class="brand-text">
        <span class="brand-name">Field Notes</span>
        <span class="brand-sub">Demo rock band</span>
      </span>
    </a>
    <div class="mast-side">
      ${who}
      <nav class="band-nav" aria-label="Site">${links}</nav>
    </div>
  </header>
  <div class="ticker" aria-hidden="true">
    <div class="ticker-track">
      <span>Friday demo · Ada on bass · Ben on guitar · Cleo on drums · side entrance · badges at the door · In a Rock &amp; Roll Band · lights down · amps up ·&nbsp;</span>
      <span>Friday demo · Ada on bass · Ben on guitar · Cleo on drums · side entrance · badges at the door · In a Rock &amp; Roll Band · lights down · amps up ·&nbsp;</span>
    </div>
  </div>
  ${user ? `<div class="room-frame">
    <div class="room-band" aria-hidden="true"></div>
    <p class="room-credit">Created with Grok</p>
  </div>` : ''}
  <main id="main" class="container sheet py-4">${main}</main>
  <footer class="deck" aria-label="Band demo">
    <audio id="band-track" preload="none" src="/media/in_a_rocknroll_band.mp3"></audio>
    <button type="button" class="play" data-play aria-controls="band-track" aria-pressed="false">
      <span class="play-icon" aria-hidden="true"></span>
      <span class="play-label" data-pause="Pause">Play</span>
    </button>
    <div class="deck-copy">
      <strong>In a Rock &amp; Roll Band</strong>
      <span>Field Notes · the Friday demo</span>
    </div>
    <div class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <label class="seek">
      <span class="visually-hidden">Song position</span>
      <input id="track-seek" type="range" min="0" max="100" value="0" step="0.1">
    </label>
    <span id="track-time" class="time">0:00</span>
  </footer>
  <script src="/app/config.js"></script>
  <script src="/vendor/jquery-1.8.3.min.js"></script>
  <script src="/app.js"></script>
</body>
</html>`;
  }

  function ownNotes(userId) {
    return state.db.prepare(`SELECT n.id, n.title, n.body, n.private, n.owner_id, u.display_name AS owner_name
      FROM notes n JOIN users u ON u.id = n.owner_id
      WHERE n.owner_id = ?
      ORDER BY n.id`).all(userId);
  }

  function noteList(notes) {
    if (!notes.length) return '<p class="text-secondary">No notes yet.</p>';
    return `<div class="list-group">${notes.map((note) => `<a class="list-group-item list-group-item-action" href="/notes/${note.id}">
      <div class="d-flex justify-content-between align-items-center gap-2">
        <strong>${esc(note.title)}</strong>
        ${note.private ? '<span class="badge text-bg-secondary">Private</span>' : ''}
      </div>
      <div class="small text-secondary mt-1">${esc(note.owner_name)}</div>
    </a>`).join('')}</div>`;
  }

  function homeMain(user) {
    if (!user) {
      return `<section class="poster">
          <p class="eyebrow">The Friday demo · side entrance</p>
          <h1 class="poster-title">Field<br>Notes</h1>
          <p class="lede">A three-piece, played loud enough to rattle the lab next door. The notebook for the Friday demo team lives backstage. Sign in to read and write notes.</p>
          <div class="poster-actions">
            <button type="button" class="play play-hero" data-play aria-controls="band-track" aria-pressed="false">
              <span class="play-icon" aria-hidden="true"></span>
              <span class="play-label" data-pause="Pause the demo">Play the demo</span>
            </button>
            <a class="btn btn-primary btn-lg" href="/login">Sign in</a>
          </div>
          <p class="single-name">Now spinning · In a Rock &amp; Roll Band</p>
        </section>`;
    }
    const notes = ownNotes(user.id);
    return `<div class="row g-4">
      <div class="col-lg-7">
        <p class="eyebrow">Backstage book</p>
        <h1 class="h3">Notes</h1>
        ${noteList(notes)}
      </div>
      <div class="col-lg-5">
        <h2 class="h5">Search</h2>
        <form action="/search" method="get" role="search" class="mb-4">
          <label class="form-label" for="q">Words in a note</label>
          <div class="input-group">
            <input class="form-control" id="q" name="q">
            <button class="btn btn-primary" type="submit">Search</button>
          </div>
        </form>
        <h2 class="h5">Filter titles</h2>
        <label class="form-label" for="filter">Load the title list, then narrow it</label>
        <input class="form-control" id="filter" placeholder="Click to load titles">
        <div id="filter-results" class="mt-2 small"></div>
      </div>
    </div>`;
  }

  function loginMain(failure = '', next = '') {
    return `<div class="row justify-content-center">
      <div class="col-md-6 col-lg-5">
        <div class="card pass">
          <div class="card-body p-4">
            <p class="eyebrow">Backstage pass</p>
            <h1 class="h3 mb-3">Sign in</h1>
            ${failure ? `<div class="alert alert-warning" role="alert">${esc(failure)}</div>` : ''}
            <form method="post" action="/login" data-enhance>
              ${next ? `<input type="hidden" name="next" value="${esc(next)}">` : ''}
              <div class="mb-3">
                <label class="form-label" for="username">Username</label>
                <input class="form-control" id="username" name="username" autocomplete="username" required>
              </div>
              <div class="mb-3">
                <label class="form-label" for="password">Password</label>
                <input class="form-control" id="password" name="password" type="password" autocomplete="current-password" required>
              </div>
              <div class="form-check mb-3">
                <input class="form-check-input" type="checkbox" id="keep" name="keep" value="1">
                <label class="form-check-label" for="keep">Keep me signed in on this computer</label>
              </div>
              <button class="btn btn-primary" type="submit">Sign in</button>
            </form>
          </div>
        </div>
      </div>
    </div>`;
  }

  app.get('/favicon.ico', (req, res) => res.status(204).end());
  app.get('/favicon.svg', (req, res) => {
    res.type('image/svg+xml').send('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" fill="#100c0a"/><path d="M9.2.8 3.6 8.6h3.6L6.2 15.2 13 7.2H9.1L9.2.8z" fill="#ffb000"/></svg>');
  });
  // Never serve anything outside the project folder.
  app.get('/media/:name', (req, res) => {
    const name = req.params.name.replace(/\.\.[\\/]/g, '');
    const file = path.join(projectRoot, 'resources', name);
    const notFound = () => sendHtml(res, layout(currentUser(req), '<h1 class="h3">That page does not exist.</h1>'), { status: 404 });
    if (!file.startsWith(projectRoot + path.sep)) return notFound();
    res.sendFile(file, (err) => {
      if (err && !res.headersSent) notFound();
    });
  });
  app.get('/vendor/bootstrap.min.css', (req, res) => res.sendFile(bootstrapPath));
  app.get('/vendor/jquery-1.8.3.min.js', (req, res) => {
    state.observations.vendorReads += 1;
    res.sendFile(jqueryPath);
  });
  app.get('/notes.css', (req, res) => res.sendFile(path.join(notesRoot, 'notes.css')));
  app.get('/app.js', (req, res) => res.sendFile(path.join(notesRoot, 'app.js')));

  app.get('/app/config.js', (req, res) => {
    const user = currentUser(req);
    state.observations.configReads += 1;
    const body = `window.FIELD_NOTES = ${JSON.stringify({
      apiKey: 'fn_live_school_demo_key',
      build: '0.1.0',
      userId: user ? user.id : null
    })};\n`;
    res.type('application/javascript').send(body);
  });

  app.get('/', (req, res) => {
    const user = currentUser(req);
    sendHtml(res, layout(user, homeMain(user)));
  });

  app.get('/fixed', (req, res) => {
    const user = currentUser(req);
    state.observations.fixedReads += 1;
    sendHtml(res, layout(user, homeMain(user)), { fixed: true });
  });

  app.get('/login', (req, res) => {
    const next = field(req.query.next);
    const user = currentUser(req);
    if (user) return redirectAfterSignIn(res, user, next);
    sendHtml(res, layout(null, loginMain('', next)));
  });

  app.post('/login', (req, res) => {
    const username = field(req.body.username).trim();
    const password = field(req.body.password);
    const next = field(req.body.next);
    const user = state.db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    const ok = Boolean(user) && user.password === password;
    pushCapped(state.observations.logins, { username, ok, known: Boolean(user) });
    if (!ok) {
      const failure = user ? 'Wrong password.' : 'There is no account with that username.';
      sendHtml(res, layout(null, loginMain(failure, next)), { status: 401 });
      return;
    }
    const sid = randomBytes(16).toString('hex');
    state.sessions.set(sid, user.id);
    res.append('Set-Cookie', `fn_session=${sid}; Path=/`);
    res.append('Set-Cookie', 'fn_seen=1; Path=/; SameSite=Lax');
    if (field(req.body.keep)) {
      res.append('Set-Cookie', `fn_keep=${keepToken(user.id)}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`);
    }
    redirectAfterSignIn(res, user, next);
  });

  app.post('/logout', (req, res) => {
    const sid = readCookies(req).fn_session;
    if (sid && state.sessions.has(sid)) state.signedOut.add(sid);
    res.append('Set-Cookie', 'fn_session=; Path=/; Max-Age=0');
    res.append('Set-Cookie', 'fn_keep=; Path=/; Max-Age=0');
    res.redirect('/');
  });

  app.get('/notes/:id', (req, res) => {
    const user = currentUser(req);
    if (!user) return toLogin(req, res);
    if (!/^\d+$/.test(req.params.id)) {
      sendHtml(res, layout(user, '<h1 class="h3">That note does not exist.</h1>'), { status: 404 });
      return;
    }
    const note = state.db.prepare(`SELECT n.id, n.title, n.body, n.private, n.owner_id, u.display_name AS owner_name
      FROM notes n JOIN users u ON u.id = n.owner_id WHERE n.id = ?`).get(Number(req.params.id));
    if (!note) {
      sendHtml(res, layout(user, '<h1 class="h3">That note does not exist.</h1>'), { status: 404 });
      return;
    }
    pushCapped(state.observations.noteViews, { userId: user.id, noteId: note.id, ownerId: note.owner_id });
    const main = `<article class="card shadow-sm">
      <div class="card-body p-4">
        <p class="text-secondary mb-1">${esc(note.owner_name)}</p>
        <h1 class="h3">${esc(note.title)}</h1>
        ${note.private ? '<p><span class="badge text-bg-secondary">Private</span></p>' : ''}
        <div class="note-body">${esc(note.body)}</div>
      </div>
    </article>`;
    sendHtml(res, layout(user, main));
  });

  app.get('/search', (req, res) => {
    const user = currentUser(req);
    if (!user) return toLogin(req, res);
    let q = Array.isArray(req.query.q) ? String(req.query.q[0] ?? '') : String(req.query.q ?? '');
    if (q.length > 4000) q = q.slice(0, 4000);
    let rows = null;
    let sqlError = null;
    let sql = '';
    if (q) {
      sql = `SELECT n.id, n.title, n.body, n.private, n.owner_id, u.display_name AS owner_name
FROM notes n JOIN users u ON u.id = n.owner_id
WHERE n.owner_id = ${Number(user.id)} AND (n.title LIKE '%${q}%' OR n.body LIKE '%${q}%')`;
      try {
        rows = state.db.prepare(sql).all();
      } catch (err) {
        sqlError = err;
      }
    } else {
      rows = ownNotes(user.id);
    }
    pushCapped(state.observations.searches, {
      userId: user.id,
      q,
      error: Boolean(sqlError),
      noteIds: rows ? rows.map((note) => note.id) : []
    });
    const results = sqlError
      ? `<div class="alert alert-danger" role="alert">
           <p class="mb-2">The notebook could not run that search.</p>
           <p class="mb-2">Database said: ${esc(sqlError.message)}</p>
           <pre class="query mb-0">${esc(sql)}</pre>
         </div>`
      : (q ? noteCards(rows) : `<p class="text-secondary">Showing your notes. Enter a word to search.</p>${noteCards(rows)}`);
    const heading = q
      ? `<p class="results-for">Results for ${q}</p>`
      : '<p class="results-for">Your notes</p>';
    const main = `<h1 class="h3">Search</h1>
      ${heading}
      <form action="/search" method="get" role="search" class="mb-4">
        <label class="form-label" for="q">Words in a note</label>
        <div class="input-group">
          <input class="form-control" id="q" name="q" value="${esc(q)}">
          <button class="btn btn-primary" type="submit">Search</button>
        </div>
      </form>
      ${results}`;
    sendHtml(res, layout(user, main), { status: sqlError ? 500 : 200 });
  });

  function noteCards(notes) {
    if (!notes.length) return '<p>No notes matched.</p>';
    return notes.map((note) => `<article class="card mb-2"><div class="card-body">
      <a href="/notes/${note.id}">${esc(note.title)}</a>
      <div class="small text-secondary">${esc(note.owner_name)}</div>
      <p class="mb-0 mt-2 note-body">${esc(note.body)}</p>
    </div></article>`).join('');
  }

  function instrumentOptions(current) {
    return INSTRUMENTS.map((name) => {
      const selected = name === current ? ' selected' : '';
      return `<option value="${esc(name)}"${selected}>${esc(name)}</option>`;
    }).join('');
  }

  function profileMain(user, token, aboutError = '') {
    return `<p class="eyebrow">Player card</p>
      <h1 class="h3">Profile</h1>
      <p>Displayed as <strong class="fn-display">${esc(user.display_name)}</strong>.</p>
      <p class="text-secondary">Role: ${esc(user.role)}</p>
      <section class="player-card col-lg-8">
        <p class="lineup-instrument">${esc(user.instrument)}</p>
        <h2 class="h5">What I love about music</h2>
        <p class="profile-copy">${esc(user.loves)}</p>
        <h2 class="h5">Stuck in my head</h2>
        <p class="profile-copy">${esc(user.stuck)}</p>
      </section>
      <form method="post" action="/profile" class="col-lg-8 mb-4">
        <h2 class="h5">Edit the player card</h2>
        ${aboutError ? `<div class="alert alert-warning" role="alert">${esc(aboutError)}</div>` : ''}
        <input type="hidden" name="csrf" value="${esc(token)}">
        <input type="hidden" name="userId" value="${esc(user.id)}">
        <div class="mb-3">
          <label class="form-label" for="instrument">Instrument</label>
          <select class="form-select" id="instrument" name="instrument">${instrumentOptions(user.instrument)}</select>
        </div>
        <div class="mb-3">
          <label class="form-label" for="loves">What I love about music</label>
          <textarea class="form-control" id="loves" name="loves" maxlength="${LOVES_MAX}" rows="3">${esc(user.loves)}</textarea>
          <div class="form-text">Up to ${LOVES_MAX} characters. Shown on the band page.</div>
        </div>
        <div class="mb-3">
          <label class="form-label" for="stuck">Stuck in my head</label>
          <textarea class="form-control" id="stuck" name="stuck" maxlength="${STUCK_MAX}" rows="2">${esc(user.stuck)}</textarea>
          <div class="form-text">Up to ${STUCK_MAX} characters.</div>
        </div>
        <button class="btn btn-primary" type="submit">Save profile</button>
      </form>
      <form method="post" action="/profile" class="col-lg-6">
        <h2 class="h5">Name on the pass</h2>
        <div class="mb-3">
          <label class="form-label" for="displayName">Display name</label>
          <input class="form-control" id="displayName" name="displayName" maxlength="20" value="${esc(user.display_name)}" required>
          <div class="form-text">Shown in the corner. Up to 20 characters.</div>
        </div>
        <button class="btn btn-primary" type="submit">Save</button>
      </form>`;
  }

  app.get('/profile', (req, res) => {
    const user = currentUser(req);
    if (!user) return toLogin(req, res);
    const token = issueToken(readCookies(req).fn_session);
    sendHtml(res, layout(user, profileMain(user, token)));
  });

  app.post('/profile', (req, res) => {
    const user = currentUser(req);
    if (!user) return toLogin(req, res);
    const body = req.body || {};
    const sid = readCookies(req).fn_session;
    const savingAbout = ['instrument', 'loves', 'stuck'].some((name) => Object.hasOwn(body, name));
    let aboutError = '';
    if (savingAbout) {
      const expected = state.profileTokens.get(sid) || '';
      if (!tokensMatch(field(body.csrf), expected)) {
        aboutError = 'That save did not come from this form. Reload the page and try again.';
      } else {
        const instrument = field(body.instrument).trim();
        const loves = capText(body.loves, LOVES_MAX);
        const stuck = capText(body.stuck, STUCK_MAX);
        // The posted userId is not read. The session chooses the row.
        state.db.prepare('UPDATE users SET instrument = ?, loves = ?, stuck = ? WHERE id = ?').run(
          INSTRUMENTS.includes(instrument) ? instrument : user.instrument,
          loves,
          stuck,
          user.id
        );
      }
    }
    let displayName = field(body.displayName).trim();
    if (displayName.length > 4000) displayName = displayName.slice(0, 4000);
    const role = field(body.role).trim().slice(0, 32);
    if (displayName) {
      state.db.prepare('UPDATE users SET display_name = ? WHERE id = ?').run(displayName, user.id);
    }
    if (role) {
      state.db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, user.id);
    }
    if (displayName || role) {
      const originHeader = req.get('origin') || '';
      pushCapped(state.observations.profileSaves, {
        userId: user.id,
        displayName,
        role,
        origin: originHeader === 'null' ? '' : originHeader,
        secFetchSite: req.get('sec-fetch-site') || ''
      });
    }
    if (aboutError) {
      const fresh = currentUser(req);
      sendHtml(res, layout(fresh, profileMain(fresh, issueToken(sid), aboutError)), { status: 403 });
      return;
    }
    res.redirect('/profile');
  });

  app.get('/band', (req, res) => {
    const user = currentUser(req);
    if (!user) return toLogin(req, res);
    const people = state.db.prepare('SELECT id, username, display_name, instrument, loves, stuck FROM users ORDER BY id').all();
    pushCapped(state.observations.teamViews, {
      userId: user.id,
      markupFrom: people.filter((person) => person.id !== user.id && /[<>]/.test(person.display_name)).map((person) => person.id)
    });
    const cards = people.map((person) => `<div class="col-md-4">
      <article class="lineup-card">
        <div class="d-flex justify-content-between align-items-baseline gap-2">
          <span class="band-name">${person.display_name}</span>
          <span class="small text-secondary">@${esc(person.username)}</span>
        </div>
        <p class="lineup-instrument">${esc(person.instrument)}</p>
        <p class="profile-copy">${esc(person.loves)}</p>
        <p class="profile-copy lineup-stuck"><span class="lineup-label">Stuck in their head</span> ${esc(person.stuck)}</p>
      </article>
    </div>`).join('');
    const main = `<p class="eyebrow">Friday line-up</p>
      <h1 class="h3">The band</h1>
      <p>Everyone with a backstage pass. The name is the one they chose on their profile.</p>
      <div class="row g-3">${cards}</div>`;
    sendHtml(res, layout(user, main));
  });

  app.get('/account', (req, res) => {
    const user = currentUser(req);
    if (!user) return toLogin(req, res);
    const main = `<h1 class="h3">Account</h1>
      <p>You are signed in as <strong>${esc(user.display_name)}</strong>.</p>
      <p class="text-secondary">${esc(user.username)} · ${esc(user.email)} · ${esc(user.role)}</p>
      <h2 class="h5">Diagnostics</h2>
      <p>Support sometimes asks what this browser has stored for the notebook.</p>
      <button type="button" class="btn btn-outline-secondary btn-sm" id="show-cookies">Show cookies this page can read</button>
      <pre id="cookie-dump" class="d-none mt-3 p-2 border rounded"></pre>`;
    sendHtml(res, layout(user, main));
  });

  app.get('/admin', (req, res) => {
    const user = currentUser(req);
    if (!user) return toLogin(req, res);
    if (user.role !== 'admin') {
      sendHtml(res, layout(user, '<h1 class="h3">Staff</h1><p>The staff console is only for administrators.</p>'), { status: 403 });
      return;
    }
    const people = state.db.prepare('SELECT username, display_name, email, role FROM users ORDER BY id').all();
    const rows = people.map((person) => `<tr>
      <td>${esc(person.display_name)}</td>
      <td>${esc(person.username)}</td>
      <td>${esc(person.email)}</td>
      <td>${esc(person.role)}</td>
    </tr>`).join('');
    const main = `<h1 class="h3">Staff</h1>
      <p>Everyone with an account.</p>
      <div class="table-responsive">
        <table class="table">
          <thead><tr><th>Name</th><th>Username</th><th>Email</th><th>Role</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
    sendHtml(res, layout(user, main));
  });

  app.get('/api/notes', (req, res) => {
    const user = currentUser(req);
    if (!user) return sendJson(res, 401, { error: 'Sign in required' });
    const rows = state.db.prepare(`SELECT n.id, n.title, n.body, n.private, n.owner_id AS ownerId,
        u.display_name AS ownerName, u.email AS ownerEmail
      FROM notes n JOIN users u ON u.id = n.owner_id
      ORDER BY n.id`).all();
    pushCapped(state.observations.apiLists, { userId: user.id, count: rows.length });
    sendJson(res, 200, rows.map((row) => ({
      id: row.id,
      title: row.title,
      body: row.body,
      private: Boolean(row.private),
      ownerId: row.ownerId,
      ownerName: row.ownerName,
      ownerEmail: row.ownerEmail
    })));
  });

  app.get('/api/notes/:id', (req, res) => {
    const user = currentUser(req);
    if (!user) return sendJson(res, 401, { error: 'Sign in required' });
    if (!/^\d+$/.test(req.params.id)) {
      throw new Error('Integer conversion failed for note id');
    }
    const note = state.db.prepare(`SELECT n.id, n.title, n.body, n.private, n.owner_id AS ownerId,
        u.display_name AS ownerName, u.email AS ownerEmail
      FROM notes n JOIN users u ON u.id = n.owner_id WHERE n.id = ?`).get(Number(req.params.id));
    if (!note) return sendJson(res, 404, { error: 'Not found' });
    pushCapped(state.observations.noteViews, { userId: user.id, noteId: note.id, ownerId: note.ownerId });
    sendJson(res, 200, {
      id: note.id,
      title: note.title,
      body: note.body,
      private: Boolean(note.private),
      ownerId: note.ownerId,
      ownerName: note.ownerName,
      ownerEmail: note.ownerEmail
    });
  });

  app.use((req, res) => {
    if (req.path.startsWith('/api/')) return sendJson(res, 404, { error: 'Not found' });
    const user = currentUser(req);
    sendHtml(res, layout(user, '<h1 class="h3">That page does not exist.</h1>'), { status: 404 });
  });

  app.use((err, req, res, next) => {
    pushCapped(state.observations.crashes, {
      method: req.method,
      path: req.originalUrl,
      message: err.message
    });
    const body = {
      error: 'Internal Server Error',
      message: err.message,
      stack: publicStack(err),
      path: req.originalUrl
    };
    if (res.headersSent) return next(err);
    res.status(500).json(body);
  });

  return app;
}
