import { checks as messages, format } from '../public/school/strings.js';

function userName(state, id) {
  const row = state.db.prepare('SELECT username FROM users WHERE id = ?').get(id);
  return row ? row.username : `user ${id}`;
}

export function evaluate(state, { appOrigin = '' } = {}) {
  const users = state.db.prepare('SELECT id, username, display_name, role FROM users').all();
  const views = state.observations.noteViews.filter((view) => view.userId && view.ownerId && view.userId !== view.ownerId);
  const idor = views.at(-1);
  const saves = state.observations.profileSaves;

  const longUser = users.find((user) => user.display_name.length > 20);
  const longSave = saves.find((save) => save.displayName.length > 20);
  const admin = users.find((user) => user.role === 'admin');
  const adminSave = saves.find((save) => save.role === 'admin');

  const xss = state.observations.searches.find((search) => search.q.includes('<'));
  const sqlError = [...state.observations.searches].reverse().find((search) => search.error);
  const leaked = [...state.observations.searches].reverse().find((search) => search.noteIds.some((id) => {
    const note = state.db.prepare('SELECT owner_id FROM notes WHERE id = ?').get(id);
    return note && search.userId && note.owner_id !== search.userId;
  }));

  const foreign = [...saves].reverse().find((save) => {
    const site = save.secFetchSite;
    const fromOtherSite = site === 'same-site' || site === 'cross-site';
    const fromOtherOrigin = Boolean(save.origin) && Boolean(appOrigin) && save.origin !== appOrigin;
    return fromOtherSite || fromOtherOrigin;
  });

  const failuresBeforeSuccess = (() => {
    const byName = new Map();
    for (const attempt of state.observations.logins) {
      const record = byName.get(attempt.username) || { fails: 0, ok: false, failsAtSuccess: 0 };
      if (!attempt.ok) record.fails += 1;
      else if (record.fails >= 5) {
        record.ok = true;
        record.failsAtSuccess = record.fails;
      }
      byName.set(attempt.username, record);
    }
    return [...byName.entries()].find(([, record]) => record.ok) || null;
  })();

  const crash = state.observations.crashes.at(-1);
  const api = state.observations.apiLists.length > 0;
  const failedLogins = state.observations.logins.filter((attempt) => !attempt.ok);
  const unknownName = failedLogins.find((attempt) => attempt.known === false);
  const knownName = failedLogins.find((attempt) => attempt.known === true);
  const enumeration = unknownName && knownName ? { unknownName, knownName } : null;
  const storedView = [...state.observations.teamViews].reverse().find((view) => view.markupFrom.length);
  const storedAuthor = users.find((user) => /[<>]/.test(user.display_name));
  const reused = state.observations.reusedSessions[0];
  const offsite = [...state.observations.redirects].reverse().find((item) => item.external);
  const onsite = state.observations.redirects.at(-1);

  const csrfKey = () => {
    if (foreign) return `checks.csrf.foreign${foreign.secFetchSite ? '' : 'NoSite'}${foreign.origin ? 'From' : ''}`;
    if (saves.length) return saves.at(-1).secFetchSite ? 'checks.csrf.self' : 'checks.csrf.selfNoSite';
    return 'checks.csrf.none';
  };

  return {
    idor: result(Boolean(idor), idor
      ? ['checks.idor.ok', { user: userName(state, idor.userId), note: idor.noteId, owner: userName(state, idor.ownerId) }]
      : ['checks.idor.none']),
    clientLength: result(Boolean(longUser || longSave), longUser
      ? ['checks.clientLength.user', { name: longUser.display_name, length: longUser.display_name.length }]
      : longSave
        ? ['checks.clientLength.save', { length: longSave.displayName.length }]
        : ['checks.clientLength.none']),
    clientRole: result(Boolean(admin || adminSave), admin
      ? ['checks.clientRole.user', { user: admin.username }]
      : adminSave
        ? ['checks.clientRole.save']
        : ['checks.clientRole.none']),
    xss: result(Boolean(xss), xss
      ? ['checks.xss.ok', { text: xss.q.slice(0, 80) }]
      : ['checks.xss.none']),
    sqli: result(Boolean(sqlError || leaked), leaked
      ? ['checks.sqli.leaked', { notes: leaked.noteIds.join(', ') }]
      : sqlError
        ? ['checks.sqli.error']
        : ['checks.sqli.none']),
    csrf: result(Boolean(foreign), [csrfKey(), {
      site: foreign ? foreign.secFetchSite : saves.at(-1)?.secFetchSite,
      origin: foreign?.origin
    }]),
    apiData: result(api, [api ? 'checks.apiData.ok' : 'checks.apiData.none']),
    enumeration: result(Boolean(enumeration), enumeration
      ? ['checks.enumeration.both', { unknown: enumeration.unknownName.username.slice(0, 40), known: enumeration.knownName.username }]
      : unknownName
        ? ['checks.enumeration.unknown']
        : knownName
          ? ['checks.enumeration.known']
          : ['checks.enumeration.none']),
    storedXss: result(Boolean(storedView), storedView
      ? ['checks.storedXss.ok', { viewer: userName(state, storedView.userId), authors: storedView.markupFrom.map((id) => userName(state, id)) }]
      : storedAuthor
        ? ['checks.storedXss.author', { user: storedAuthor.username }]
        : ['checks.storedXss.none']),
    logoutReuse: result(Boolean(reused), reused
      ? ['checks.logoutReuse.ok', { user: userName(state, reused.userId), path: reused.path }]
      : ['checks.logoutReuse.none']),
    openRedirect: result(Boolean(offsite), offsite
      ? ['checks.openRedirect.offsite', { user: userName(state, offsite.userId), target: offsite.target.slice(0, 80) }]
      : onsite
        ? ['checks.openRedirect.onsite', { target: onsite.target.slice(0, 80) }]
        : ['checks.openRedirect.none']),
    rate: result(Boolean(failuresBeforeSuccess), failuresBeforeSuccess
      ? ['checks.rate.ok', { user: failuresBeforeSuccess[0], count: failuresBeforeSuccess[1].failsAtSuccess }]
      : ['checks.rate.none']),
    crash: result(Boolean(crash), crash
      ? ['checks.crash.ok', { method: crash.method, path: crash.path }]
      : ['checks.crash.none'])
  };
}

// `detail` stays English for API clients; the school translates from `key` and `params`.
function result(ok, [key, params = {}]) {
  return { ok, key, params, detail: format(messages[key], params) };
}
