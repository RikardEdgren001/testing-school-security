# Agent notes

School of Testing is a local course. The **school** is the lesson panel (default `http://127.0.0.1:6902`). **Field Notes** is the notebook beside it (default `http://127.0.0.1:6901`). Both listen on `127.0.0.1` only. `src/server.js` starts them and they share one in-memory state.

This file is for a small change to the course: lesson or school UI text, a new planted flaw with the lesson that teaches it, and translation. Learner setup is in [README.md](README.md). The full translation spec is in [LOCALIZATION.md](LOCALIZATION.md).

The flaws in Field Notes are the coursework. Keep every planted flaw, including the two that only the Next steps page hints at. Add another only when the task asks for it. Leave the listen address on loopback. [SECURITY.md](SECURITY.md) says what is coursework and what is a real defect in the school.

## Field Notes

Field Notes is a three-piece demo band’s notebook. The server is `src/fieldnotes.js`. Pages are HTML strings. `public/notes/app.js` and `notes.css` are the browser side. `vendor/jquery-1.8.3.min.js` is the old library the lessons point at. Data lives in `node:sqlite` in memory and is reseeded by `state.reset()`, which the school’s Reset button calls.

| Who | Username and password | Owns |
|-----|------------------------|------|
| Ada Lovelace, bass | `ada` / `ada` | Notes 1 and 3, both public |
| Ben, guitar | `ben` / `ben` | Note 2, private: he has not told Ada he is leaving |
| Cleo Marsh, drums | `cleo` / `cleo` | No notes |

Everyone starts as `member`. Passwords are the usernames, stored as plain text, because the lesson is not about password storage.

A signed-in request carries `fn_session`, a random id in `state.sessions`. The cookie is `Path=/` and has no `HttpOnly`, `Secure`, or `SameSite`. Logout adds that id to `state.signedOut` and clears the cookie in the browser. The map entry remains, so the old value still loads the user. “Keep me signed in” sets `fn_keep` to `userId` plus an HMAC. The key is random per process and written to `var/keep.key`. If `fn_session` is missing, a valid `fn_keep` creates a new session. That pair is the hinted chain on Next steps. Leave it there unless the task is to teach it.

`esc()` is the default for anything a person typed. A planted injection is a place that skips it. A planted access bug is a place that checks “is someone signed in?” and skips “is this their object?”. The player card is the strict contrast, and it stays that way: instrument is an allow-list, the two text areas are length-capped on the server, the HTML is encoded, the form has a `csrf` value checked with `timingSafeEqual`, and the hidden `userId` is never read. The display-name form on the same page is the loose one: `maxlength` is only in the browser, a posted `role` is stored, and there is no token.

Routes, and what a learner is meant to notice:

| Route | Behavior |
|-------|----------|
| `GET /`, `GET /fixed` | Home. `/fixed` adds the missing browser headers and drops `X-Powered-By`. Every other flaw remains. |
| `GET /login`, `POST /login` | Unknown username and wrong password are different sentences. Nothing slows repeated failures. `next` is sent as `Location` with no allow-list. |
| `POST /logout` | Clears the browser cookie. The server session remains. |
| `GET /notes/:id`, `GET /api/notes/:id` | Any signed-in user can read any id. Private is a label. A non-numeric API id throws, and the error handler returns the stack. |
| `GET /search` | The query is concatenated into SQL. A failure prints the statement. The heading inserts the query as HTML. The search box and the note text are encoded. |
| `POST /profile` | Display name and `role` are stored as sent. The player-card half is the strict form above. |
| `GET /band` | Display names are inserted as HTML. The other profile fields are encoded. |
| `GET /api/notes` | Every note, body, and owner email, for any signed-in user. The title filter in `app.js` hides other people’s titles in the page. |
| `GET /app/config.js` | A demo `apiKey`. No route checks it. |
| `GET /admin` | `role === 'admin'` only. Lists names and emails. |
| `GET /account` | A button that prints `document.cookie`. |
| `GET /media/:name` | One `../` strip, then a file under the project. The path must stay inside the project folder. This is the other hinted flaw. |
| `GET /vendor/jquery-1.8.3.min.js` | The old library, on every page. |

Static files, `/login`, `/`, `/fixed`, and `/media` are reachable signed out. Other pages redirect to `/login?next=…`. The client swaps same-origin HTML into the current document and recreates `script` tags from that HTML, which is why a reflected tag can run after navigation.

Each interesting request appends to `state.observations` through `pushCapped` (lists keep the last 200). `src/checks.js` reads those lists and the database. `GET /api/checks` on the school returns one result per lesson part. The part’s `id` is the property name (`idor`, `xss`, `clientRole`, …). `ok` marks the part done when `source` is `server`. The message is `checks.<id>.*` in `strings.js`, with `{placeholders}` filled by `format`. The text is plain, never HTML. Add a new list in `freshObservations()` so Reset clears it.

## Adding a planted flaw

Plant one deliberate miss. Keep the rest of that route strict: encode the output that is not the lesson, and require a session where the lesson still requires one.

1. Change `src/fieldnotes.js` (and `public/notes/app.js` or `notes.css` when the screen has to hide or reveal it). Record a small observation if the school should confirm the request.
2. Add the matching result in `evaluate()`. Its property name is the new part id. Add `checks.<id>.ok` and `checks.<id>.none` in `strings.js`. A halfway message is useful when the learner has done only the first step.
3. Add or extend the lesson in `buildLessons()`, next to the lesson it depends on. Copy the shape of `access`: title, `owasp(...)`, a short introduction, a question, `answer(...)`, then **The bug**, **Try yourself**, **Why it matters**, and **False positives**. `actions()` buttons open a Field Notes path in the iframe. A part with `source: 'server'` uses the check id. Use `manual` when the evidence stays in developer tools (headers, cookie flags, the demo key) and `text` only for the write-up.
4. A lesson with a non-empty `parts` array counts in the header progress. `probes`, `tools`, and `next` stay `parts: []`. Mention a new numbered lesson in the start page’s “What this version covers” list. The `0 / 15` in `index.html` is only the first paint. `school.js` replaces it.
5. Add a row to the planted-vulnerability table in `README.md`. Leave the two hint-only flaws as hints unless the task is to write their lesson.
6. Add a test in `test/fieldnotes.test.js`. Assert the miss still happens, assert the neighboring case still fails closed, and assert `evaluate(state).thePart.ok` becomes true only after the miss. `beforeEach` calls `state.reset()`.
7. Run `npm test`, then `npm run i18n -- extract --bump`. A new lesson id, meaning a new key prefix other than `ui`, `checks`, `group`, `action`, or `lesson`, is a **major** bump. New keys inside an existing lesson are a **minor** bump. Published translations go out of date. Report `npm run i18n -- status sv` and translate only when that is part of the task.

Stay on `127.0.0.1`. The new behavior makes no outbound request, starts no shell, and writes nothing outside the project. `/fixed` still changes headers only. The player-card `userId` stays unread. Quote Field Notes labels in English inside the lesson, because that is what the notebook shows.

## Run and check

Node.js 22 or newer. `npm install` once, then:

```bash
npm start          # school and Field Notes
npm test           # includes translation checks
npm run i18n --    # translation commands; see below
```

After a school UI or lesson change, open the school URL and use the changed lesson. `?lang=sv#xss` shows Swedish, drafts included. Progress and the saved finding stay in the browser and do not depend on language.

`reading/` is generated by `npm run reader` and is not committed. Run it when lesson text changed and an offline copy is part of the task.

## Where the school lives

| Change | Edit |
|--------|------|
| Lesson wording | `public/school/lessons.js`, inside `t('key', 'English')` |
| Buttons, banners, check results | `public/school/strings.js` (`ui.*` and `checks.*`) |
| Header chrome | `public/school/index.html`, `school.css`, `school.js` |
| What a check confirms | `src/checks.js`, `src/state.js` (`observations`), and the matching `checks.*` string |
| A planted flaw or a Field Notes page | `src/fieldnotes.js`, and `public/notes/` when the screen changes |
| School HTTP (static files, `/api/config`, `/api/checks`, `/api/reset`) | `src/school.js` |

`public/school/i18n/en.json` is generated. Never edit it by hand.

Each lesson is `{ id, group, title, html, parts }`. A lesson with `parts` counts toward the progress total. `probes`, `tools`, and `next` have `parts: []` and stay reference pages. A part is `manual` (a checkbox in this browser), `server` (Field Notes recorded it; `src/checks.js` decides), or `text` (the finding box).

The school sends `Content-Security-Policy` with `script-src 'self'`. Lesson HTML is inserted as HTML. New text uses the tags already in that sentence. No inline script, no event-handler attributes.

Voice for learner text: short, plain, direct sentences that speak to the reader. Diagram labels (`*.diagram.label*`) stay about as short as the English, because they sit in fixed boxes. Sample requests live in `<pre>` and are not passed through `t()`.

## A small English change

1. Put every new learner-facing sentence in `t('key', 'English')` or in `strings.js`. A header string in `index.html` uses `data-i18n`, `data-i18n-aria-label`, or `data-i18n-title`, and the visible English matches `strings.js`.
2. Keep a key when the meaning is the same. Give a rewritten paragraph a new key in the same lesson, such as `xss.how-to-see-it.p4`. The same key always carries the same English. Keys are not shown to learners, so the numbers need not stay in order.
3. Run `npm run i18n -- extract`, read the suggested version bump, then `npm run i18n -- extract --bump`.
   - **patch** — existing English was corrected
   - **minor** — an entry was added or removed
   - **major** — a lesson was added or removed
4. Run `npm test`.
5. `en.json` and `manifest.json` belong with the English change. Published translations (today: Swedish, `sv`) go out of date on purpose. Report `npm run i18n -- status sv`. Update them only when translation is part of the task. For a typo whose meaning did not change, `npm run i18n -- accept sv --key <key>` records the new English without a new translation. When the meaning changed, leave the entry for a translator.

## Translation

Only the school is translated. Field Notes stays in English, and a lesson that quotes its buttons, pages, or messages keeps that quote in English. A short translation may follow in parentheses.

An agent may write a draft. A native speaker reviews it before it is treated as finished. Until then the school shows a machine-draft notice. Do not pass `--reviewed`, do not `publish`, and do not `accept --all --reviewed` unless the user says a native speaker has accepted that text.

| File | Role |
|------|------|
| `public/school/lessons.js`, `strings.js` | English source |
| `public/school/i18n/en.json` | Generated catalogue |
| `public/school/i18n/<code>.json` | The translation you edit |
| `public/school/i18n/<code>.state.json` | Written by the tool: English source (`src`) and `reviewed` |
| `public/school/i18n/manifest.json` | Curriculum version and `draft` or `published` |

```bash
npm run i18n -- extract [--bump]
npm run i18n -- add sv "Svenska"                 # draft; use the language's own name
npm run i18n -- status sv [--diff]
npm run i18n -- todo sv --lesson xss             # missing and outdated only
npm run i18n -- merge sv <file>                  # drafts; add --reviewed only after native review
npm run i18n -- review sv                        # i18n-work/sv.review.txt, including drafts that already have text
npm run i18n -- accept sv --key <key> --reviewed
npm run i18n -- accept sv --through-key <key> --reviewed
npm run i18n -- prune sv
npm run i18n -- publish sv                       # refuses while anything is missing, outdated, or unreviewed
npm run i18n -- check
```

`*.todo.json` is a work file and is gitignored. Write a large todo under `var/i18n-work/` (`--out`). `i18n-work/<code>.review.txt` is the native speaker's list and may be committed.

Fill `translation` on each item. On an outdated entry, `previousEn` and `current` are the old pair: change the translation only as far as the new English requires. `merge` rejects a translation whose tags or `{placeholders}` differ from the English, and it rejects `<script>`, event handlers, `style`, and `javascript:` URLs. Later merges add keys. They do not remove earlier ones.

Rules for the translated string:

- Keep every HTML tag and attribute, with the same count. Tags may move inside the sentence.
- Keep `{placeholders}` as written. They may move.
- Leave text inside `<code>`, `<kbd>`, and `<pre>` in English, and leave URLs, header names, cookie names, HTTP methods, usernames (`ada`, `ben`, `cleo`), and passwords in English.
- Leave established security terms in English, including their spell-outs: XSS, CSRF, SQL injection, IDOR, BOLA, SSRF, CORS, CSP, CVE, CVSS, JWT, OWASP, OWASP Top 10 category names, clickjacking, phishing.
- Keep `*.diagram.label*` about as short as the English. `check` warns when a label is much longer.

Preview with `http://127.0.0.1:6902/?lang=<code>#<lesson>`. Then `npm run i18n -- check` and `npm test`.

The offline introduction is `ui.reader.*` in `strings.js`, so it lives in the same catalogue. A missing translation stays in English. Publish only after native review of every entry, then run `npm run reader`. Commit `manifest.json`, `<code>.json`, and `<code>.state.json` together. Leave `reading/` untracked.

The prompt to give another model, with a todo file, is in [LOCALIZATION.md](LOCALIZATION.md) under **Suggested translation prompt**.
