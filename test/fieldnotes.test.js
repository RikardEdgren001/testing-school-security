import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import test from 'node:test';
import { evaluate } from '../src/checks.js';
import { createFieldNotes } from '../src/fieldnotes.js';
import { createSchool } from '../src/school.js';
import { createState } from '../src/state.js';

const PRIVATE = /haven(?:'|&#39;)t told Ada/;

const state = createState();
const origins = { app: '', school: '' };
const notes = createFieldNotes(state);
const school = createSchool({
  state,
  getAppOrigin: () => origins.app,
  getSchoolOrigin: () => origins.school
});

let notesServer;
let schoolServer;
let base;
let schoolBase;

function listen(app) {
  const server = createServer(app);
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function cookieHeader(response) {
  return response.headers.getSetCookie().map((cookie) => cookie.split(';')[0]).join('; ');
}

async function login(username, password = username) {
  const res = await fetch(`${base}/login`, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ username, password })
  });
  assert.equal(res.status, 302);
  return cookieHeader(res);
}

async function postForm(path, fields, cookie, headers = {}) {
  return fetch(`${base}${path}`, {
    method: 'POST',
    redirect: 'manual',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      ...(cookie ? { cookie } : {}),
      ...headers
    },
    body: new URLSearchParams(fields)
  });
}

test.before(async () => {
  notesServer = await listen(notes);
  origins.app = `http://127.0.0.1:${notesServer.address().port}`;
  base = origins.app;
  schoolServer = await listen(school);
  origins.school = `http://127.0.0.1:${schoolServer.address().port}`;
  schoolBase = origins.school;
});

test.beforeEach(() => {
  state.reset();
});

test.after(async () => {
  state.db.close();
  notesServer.closeAllConnections?.();
  schoolServer.closeAllConnections?.();
  await Promise.all([
    new Promise((resolve) => notesServer.close(resolve)),
    new Promise((resolve) => schoolServer.close(resolve))
  ]);
});

test('ordinary responses omit browser protections and name the product', async () => {
  const home = await fetch(`${base}/`);
  const fixed = await fetch(`${base}/fixed`);
  assert.equal(home.headers.get('content-security-policy'), null);
  assert.equal(home.headers.get('x-frame-options'), null);
  assert.equal(home.headers.get('x-powered-by'), 'FieldNotes/0.1');
  assert.equal(await home.text(), await fixed.text());
  assert.match(fixed.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(fixed.headers.get('x-frame-options'), 'DENY');
  assert.equal(fixed.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(fixed.headers.get('x-powered-by'), null);
  assert.doesNotMatch(await (await fetch(`${base}/`)).text(), /School of Testing/);
});

test('the session cookie is missing HttpOnly, Secure, and SameSite', async () => {
  const res = await fetch(`${base}/login`, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ username: 'ada', password: 'ada' })
  });
  const cookies = res.headers.getSetCookie();
  const session = cookies.find((cookie) => cookie.startsWith('fn_session='));
  const seen = cookies.find((cookie) => cookie.startsWith('fn_seen='));
  assert.ok(session);
  assert.doesNotMatch(session, /HttpOnly/i);
  assert.doesNotMatch(session, /Secure/i);
  assert.doesNotMatch(session, /SameSite/i);
  assert.match(seen, /SameSite=Lax/i);
  const value = session.split(';')[0].split('=')[1];
  const account = await fetch(`${base}/account`, { headers: { cookie: `fn_session=${value}` } });
  const html = await account.text();
  assert.match(html, /show-cookies/);
  assert.equal(html.includes(value), false);
});

test('a failed sign-in stays on the form', async () => {
  const res = await fetch(`${base}/login`, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ username: 'ada', password: 'wrong' })
  });
  assert.equal(res.status, 401);
  assert.match(await res.text(), /Wrong password\./);
});

test('the sign-in failure says whether the username exists', async () => {
  state.reset();
  const known = await postForm('/login', { username: 'ada', password: 'wrong' });
  assert.equal(known.status, 401);
  assert.match(await known.text(), /Wrong password\./);
  assert.equal(evaluate(state, { appOrigin: base }).enumeration.ok, false);
  const unknown = await postForm('/login', { username: 'debbie', password: 'wrong' });
  assert.equal(unknown.status, 401);
  assert.match(await unknown.text(), /There is no account with that username\./);
  assert.equal(evaluate(state, { appOrigin: base }).enumeration.ok, true);
});

test('Ada can read Ben’s note by changing the id', async () => {
  const ada = await login('ada');
  const home = await fetch(`${base}/`, { headers: { cookie: ada } });
  assert.equal(PRIVATE.test(await home.text()), false);
  const note = await fetch(`${base}/notes/2`, { headers: { cookie: ada } });
  assert.equal(note.status, 200);
  assert.match(await note.text(), PRIVATE);
  const anon = await fetch(`${base}/notes/2`, { redirect: 'manual' });
  assert.equal(anon.status, 302);
  assert.equal(anon.headers.get('location'), '/login?next=%2Fnotes%2F2');
  assert.equal(evaluate(state, { appOrigin: base }).idor.ok, true);
});

test('search reflects HTML in the heading and encodes the same text in the box', async () => {
  const ada = await login('ada');
  const res = await fetch(`${base}/search?q=${encodeURIComponent('<b>TEST</b>')}`, { headers: { cookie: ada } });
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.ok(html.includes('<b>TEST</b>'));
  assert.ok(html.includes('value="&lt;b&gt;TEST&lt;/b&gt;"'));
  assert.equal(evaluate(state, { appOrigin: base }).xss.ok, true);
});

test('note bodies are encoded', async () => {
  const ada = await login('ada');
  state.db.prepare('UPDATE notes SET body = ? WHERE id = 1').run('<img src=x onerror=alert(1)>');
  const html = await (await fetch(`${base}/notes/1`, { headers: { cookie: ada } })).text();
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.equal(html.includes('<img src=x'), false);
});

test('a quote breaks search and a tailored value returns Ben’s note to Ada', async () => {
  const ada = await login('ada');
  const normal = await (await fetch(`${base}/search?q=leaving`, { headers: { cookie: ada } })).text();
  assert.equal(PRIVATE.test(normal), false);
  const broken = await fetch(`${base}/search?q=${encodeURIComponent("test'")}`, { headers: { cookie: ada } });
  assert.equal(broken.status, 500);
  const errorPage = await broken.text();
  assert.match(errorPage, /Database said/);
  assert.match(errorPage, /SELECT/);
  const injected = await fetch(`${base}/search?q=${encodeURIComponent("%' ) OR 1=1 --")}`, { headers: { cookie: ada } });
  assert.equal(injected.status, 200);
  assert.match(await injected.text(), PRIVATE);
  assert.equal(evaluate(state, { appOrigin: base }).sqli.ok, true);
});

test('a second statement in search does not drop the notes', async () => {
  const ada = await login('ada');
  await fetch(`${base}/search?q=${encodeURIComponent("'; DROP TABLE notes; --")}`, { headers: { cookie: ada } });
  const home = await (await fetch(`${base}/`, { headers: { cookie: ada } })).text();
  assert.match(home, /Supplier list/);
});

test('the profile form’s limit and the role field are enforced only by the screen', async () => {
  const ada = await login('ada');
  const before = await fetch(`${base}/admin`, { headers: { cookie: ada } });
  assert.equal(before.status, 403);
  assert.equal((await before.text()).includes('ben@fieldnotes.example'), false);
  await postForm('/profile', { displayName: 'A'.repeat(30) }, ada, { origin: base, 'sec-fetch-site': 'same-origin' });
  const profile = await (await fetch(`${base}/profile`, { headers: { cookie: ada } })).text();
  assert.match(profile, new RegExp('A'.repeat(30)));
  assert.equal(evaluate(state, { appOrigin: base }).csrf.ok, false);
  await postForm('/profile', { displayName: 'Ada Lovelace', role: 'admin' }, ada, {
    origin: base,
    'sec-fetch-site': 'same-origin'
  });
  const staff = await fetch(`${base}/admin`, { headers: { cookie: ada } });
  assert.equal(staff.status, 200);
  const staffHtml = await staff.text();
  assert.match(staffHtml, /ben@fieldnotes.example/);
  assert.doesNotMatch(staffHtml, /<th>Password<\/th>/);
  const checks = evaluate(state, { appOrigin: base });
  assert.equal(checks.clientLength.ok, true);
  assert.equal(checks.clientRole.ok, true);
  assert.equal(checks.csrf.ok, false);
});

test('a profile save from another origin is recorded as outside Field Notes', async () => {
  const ada = await login('ada');
  await postForm('/profile', { displayName: 'From the school page' }, ada, {
    origin: schoolBase,
    'sec-fetch-site': 'same-site'
  });
  assert.equal(evaluate(state, { appOrigin: base }).csrf.ok, true);
});

test('the notes API returns every note to a signed-in reader', async () => {
  const ada = await login('ada');
  const anon = await fetch(`${base}/api/notes`);
  assert.equal(anon.status, 401);
  const body = await (await fetch(`${base}/api/notes`, { headers: { cookie: ada } })).json();
  assert.equal(body.length, 3);
  assert.ok(body.some((note) => note.ownerEmail === 'ben@fieldnotes.example' && note.body.includes("haven't told Ada")));
  assert.equal(evaluate(state, { appOrigin: base }).apiData.ok, true);
});

test('a non-numeric API id crashes with a stack, and a missing note is a 404', async () => {
  const ada = await login('ada');
  const missing = await fetch(`${base}/api/notes/9999`, { headers: { cookie: ada } });
  assert.equal(missing.status, 404);
  const crashed = await fetch(`${base}/api/notes/nope`, { headers: { cookie: ada } });
  assert.equal(crashed.status, 500);
  const json = await crashed.json();
  assert.match(json.stack, /Integer conversion failed/);
  assert.match(json.stack, /FieldNotes/);
  assert.doesNotMatch(json.stack, /SchoolOfTesting/);
  assert.doesNotMatch(json.stack, /[A-Za-z]:\\Users/);
  assert.equal(evaluate(state, { appOrigin: base }).crash.ok, true);
});

test('a display name with markup is stored and rendered as HTML for the rest of the band', async () => {
  const ada = await login('ada');
  await postForm('/profile', { displayName: '<mark>Ada</mark>' }, ada);
  assert.equal(evaluate(state, { appOrigin: base }).storedXss.ok, false);
  const own = await (await fetch(`${base}/profile`, { headers: { cookie: ada } })).text();
  assert.match(own, /&lt;mark&gt;Ada&lt;\/mark&gt;/);
  const ben = await login('ben');
  const band = await (await fetch(`${base}/band`, { headers: { cookie: ben } })).text();
  assert.match(band, /<span class="band-name"><mark>Ada<\/mark><\/span>/);
  const admin = evaluate(state, { appOrigin: base }).storedXss;
  assert.equal(admin.ok, true);
});

test('signing out clears the cookie but the old session still works', async () => {
  const ada = await login('ada');
  const out = await postForm('/logout', {}, ada);
  assert.equal(out.status, 302);
  assert.match(out.headers.getSetCookie().join(';'), /fn_session=;.*Max-Age=0/);
  assert.equal(evaluate(state, { appOrigin: base }).logoutReuse.ok, false);
  const again = await fetch(`${base}/profile`, { headers: { cookie: ada }, redirect: 'manual' });
  assert.equal(again.status, 200);
  assert.equal(evaluate(state, { appOrigin: base }).logoutReuse.ok, true);
});

test('sign-in follows next to any address, including another site', async () => {
  const form = await (await fetch(`${base}/login?next=${encodeURIComponent('/notes/1')}`)).text();
  assert.match(form, /name="next" value="\/notes\/1"/);
  const local = await postForm('/login', { username: 'ada', password: 'ada', next: '/notes/1' });
  assert.equal(local.headers.get('location'), '/notes/1');
  assert.equal(evaluate(state, { appOrigin: base }).openRedirect.ok, false);
  const away = await postForm('/login', { username: 'ada', password: 'ada', next: 'https://example.com/' });
  assert.equal(away.status, 302);
  assert.equal(away.headers.get('location'), 'https://example.com/');
  assert.equal(evaluate(state, { appOrigin: base }).openRedirect.ok, true);
  state.reset();
  const ada = await login('ada');
  const signedIn = await fetch(`${base}/login?next=${encodeURIComponent('//example.com')}`, { headers: { cookie: ada }, redirect: 'manual' });
  assert.equal(signedIn.status, 302);
  assert.equal(signedIn.headers.get('location'), '//example.com');
  assert.equal(evaluate(state, { appOrigin: base }).openRedirect.ok, true);
  const quote = await (await fetch(`${base}/login?next=${encodeURIComponent('"><b>x</b>')}`)).text();
  assert.match(quote, /value="&quot;&gt;&lt;b&gt;x&lt;\/b&gt;"/);
});

test('five failed sign-ins do not block the correct password', async () => {
  for (let i = 0; i < 5; i += 1) {
    const res = await postForm('/login', { username: 'ada', password: 'wrong' });
    assert.equal(res.status, 401);
  }
  const ok = await postForm('/login', { username: 'ada', password: 'ada' });
  assert.equal(ok.status, 302);
  assert.equal(evaluate(state, { appOrigin: base }).rate.ok, true);
});

test('config.js exposes the demo key and the old library is served', async () => {
  const config = await (await fetch(`${base}/app/config.js`)).text();
  assert.match(config, /fn_live_school_demo_key/);
  const library = await (await fetch(`${base}/vendor/jquery-1.8.3.min.js`)).text();
  assert.match(library, /jQuery v1\.8\.3/);
});

test('reset restores the seed and clears what the school recorded', async () => {
  const ada = await login('ada');
  await fetch(`${base}/notes/2`, { headers: { cookie: ada } });
  await postForm('/profile', { displayName: 'Changed Name' }, ada);
  state.db.prepare('UPDATE notes SET body = ? WHERE id = 2').run('replaced');
  const reset = await fetch(`${schoolBase}/api/reset`, { method: 'POST' });
  assert.equal(reset.status, 200);
  const again = await login('ada');
  const profile = await (await fetch(`${base}/profile`, { headers: { cookie: again } })).text();
  assert.match(profile, /Ada Lovelace/);
  assert.match(profile, /A line you feel in the floor/);
  const note = await (await fetch(`${base}/notes/2`, { headers: { cookie: again } })).text();
  assert.match(note, PRIVATE);
  state.reset();
  assert.equal(evaluate(state, { appOrigin: base }).idor.ok, false);
});

function csrfToken(html) {
  const match = html.match(/name="csrf" value="([a-f0-9]+)"/);
  assert.ok(match);
  return match[1];
}

test('media names stay inside the project', async () => {
  const plain = await fetch(`${base}/media/..%2Fsrc%2Fstate.js`);
  assert.equal(plain.status, 404);
  const source = await fetch(`${base}/media/....%2F%2Fsrc%2Fstate.js`);
  assert.equal(source.status, 200);
  assert.match(await source.text(), /seedDatabase/);
  const outside = await fetch(`${base}/media/${'....%2F%2F'.repeat(8)}windows%2Fwin.ini`);
  assert.equal(outside.status, 404);
  const dotfile = await fetch(`${base}/media/....%2F%2F.gitignore`);
  assert.equal(dotfile.status, 404);
  const missing = await fetch(`${base}/media/nope.mp3`);
  assert.equal(missing.status, 404);
  assert.doesNotMatch(await missing.text(), /ENOENT|[A-Za-z]:\\/);
});

test('a kept sign-in outlives sign-out and can be rebuilt from the key file', async () => {
  const res = await postForm('/login', { username: 'ada', password: 'ada', keep: '1' });
  const keep = res.headers.getSetCookie().find((cookie) => cookie.startsWith('fn_keep='));
  assert.match(keep, /HttpOnly/);
  const kept = keep.split(';')[0];
  await postForm('/logout', {}, cookieHeader(res));
  const back = await fetch(`${base}/profile`, { headers: { cookie: kept }, redirect: 'manual' });
  assert.equal(back.status, 200);
  assert.match(await back.text(), /Ada Lovelace/);
  assert.equal((await fetch(`${base}/profile`, { headers: { cookie: 'fn_keep=2.00' }, redirect: 'manual' })).status, 302);
  const key = (await (await fetch(`${base}/media/....%2F%2Fvar%2Fkeep.key`)).text()).trim();
  const forged = `fn_keep=2.${createHmac('sha256', key).update('2').digest('hex')}`;
  const ben = await fetch(`${base}/notes/2`, { headers: { cookie: forged }, redirect: 'manual' });
  assert.equal(ben.status, 200);
  assert.match(await ben.text(), PRIVATE);
});

test('the rehearsal room is the background only after sign-in, and the band is a three-piece', async () => {
  const anon = await (await fetch(`${base}/`)).text();
  assert.doesNotMatch(anon, /class="in-room"/);
  assert.doesNotMatch(anon, /Created with Grok/);
  assert.match(anon, /A three-piece/);
  const image = await fetch(`${base}/media/rehearsal-room.jpg`);
  assert.equal(image.status, 200);
  assert.match(image.headers.get('content-type') || '', /image\/jpeg/);
  const cleo = await login('cleo');
  const home = await (await fetch(`${base}/`, { headers: { cookie: cleo } })).text();
  assert.match(home, /class="in-room"/);
  assert.match(home, /Created with Grok/);
  assert.match(home, /No notes yet/);
  const band = await (await fetch(`${base}/band`, { headers: { cookie: cleo } })).text();
  assert.match(band, /@ada/);
  assert.match(band, /@ben/);
  assert.match(band, /@cleo/);
  assert.match(band, /Bass/);
  assert.match(band, /Guitar/);
  assert.match(band, /Drums/);
});

test('the player card is editable, encoded, and ignores a posted user id', async () => {
  const ada = await login('ada');
  const before = await (await fetch(`${base}/profile`, { headers: { cookie: ada } })).text();
  const token = csrfToken(before);
  assert.match(before, /name="userId" value="1"/);
  const rejected = await postForm('/profile', {
    userId: '2',
    instrument: 'Drums',
    loves: '<b>hacked</b>',
    stuck: 'nope'
  }, ada);
  assert.equal(rejected.status, 403);
  const unchanged = await (await fetch(`${base}/profile`, { headers: { cookie: ada } })).text();
  assert.match(unchanged, /A line you feel in the floor/);
  assert.doesNotMatch(unchanged, /hacked/);

  const saved = await postForm('/profile', {
    userId: '2',
    instrument: 'Vocals',
    loves: '<b>the quiet before the click</b>',
    stuck: 'S'.repeat(400),
    csrf: token
  }, ada);
  assert.equal(saved.status, 302);
  const profile = await (await fetch(`${base}/profile`, { headers: { cookie: ada } })).text();
  assert.match(profile, /value="Vocals" selected/);
  assert.match(profile, /&lt;b&gt;the quiet before the click&lt;\/b&gt;/);
  assert.doesNotMatch(profile, /<b>the quiet before the click<\/b>/);
  assert.match(profile, new RegExp(`S{${160}}`));
  assert.doesNotMatch(profile, new RegExp(`S{${161}}`));

  const ben = await (await fetch(`${base}/profile`, { headers: { cookie: await login('ben') } })).text();
  assert.match(ben, /A guitar a little too loud/);
  assert.match(ben, /Guitar/);
  assert.doesNotMatch(ben, /the quiet before the click/);

  const band = await (await fetch(`${base}/band`, { headers: { cookie: ada } })).text();
  assert.match(band, /&lt;b&gt;the quiet before the click&lt;\/b&gt;/);
  assert.doesNotMatch(band, /<b>the quiet before the click<\/b>/);
  assert.match(band, /Guitar/);
  assert.match(band, /Drums/);

  const weird = await postForm('/profile', {
    instrument: '<img src=x onerror=alert(1)>',
    loves: 'still the quiet',
    stuck: 'the stop',
    csrf: token
  }, ada);
  assert.equal(weird.status, 302);
  const after = await (await fetch(`${base}/profile`, { headers: { cookie: ada } })).text();
  assert.match(after, /value="Vocals" selected/);
  assert.match(after, /still the quiet/);
  assert.doesNotMatch(after, /onerror/);
});

test('the school page points at Field Notes and does not expose the lesson log raw', async () => {
  const page = await fetch(`${schoolBase}/`);
  assert.match(await page.text(), /School of Testing/);
  assert.match(page.headers.get('content-security-policy'), new RegExp(base.replace(/[.]/g, '\\.')));
  const checks = await (await fetch(`${schoolBase}/api/checks`)).json();
  assert.equal(checks.idor.ok, false);
  assert.equal(checks.sqli.ok, false);
});
