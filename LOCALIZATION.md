# Localization

> **Important: an LLM may write the first draft, but a native speaker must edit it.**
> This is educational material. Learners use it to understand security problems they will report to
> other people, and a sentence that is almost right teaches the wrong thing. Machine translation on its
> own is not good enough. Every entry must be read, corrected and accepted by a native speaker who
> understands the subject before the language is published. Drafts are shown with a visible
> "machine draft" notice until then.

Only the **school** (the lesson panel) is translated. Field Notes, the application under test, stays in
English. The lessons quote it in English, and that is intentional.

## How it works

| File | What it is |
|------|------------|
| `public/school/lessons.js` | English lesson text. Each translatable piece is written as `t('key', 'English text')`. |
| `public/school/strings.js` | English text for the school interface (`ui.*`), the offline reading-copy introduction (`ui.reader.*`), and the check results (`checks.*`). |
| `public/school/i18n/en.json` | Generated from the two files above. The source catalogue, never edit it by hand. |
| `public/school/i18n/<code>.json` | The translation: key → translated text. This is the file you edit. |
| `public/school/i18n/<code>.state.json` | For each key: the English it was translated from (`src`), and whether a native speaker has reviewed it (`reviewed`). Written by the tools. |
| `public/school/i18n/manifest.json` | Curriculum version and the list of languages (`draft` or `published`). |
| `scripts/i18n.js` | The tool, run as `npm run i18n -- <command>`. |

There is one key per paragraph, list item, heading, question, answer, button label and diagram label.
Key names look like `xss.how-to-see-it.li3`: lesson, section, element. Code blocks (`<pre>`) are not
translated.

**In the browser:**

- A first-time visitor gets their browser language if there is a published translation for it.
  Otherwise they get English.
- The language picker in the school header shows English and every published language. The choice is
  remembered in the browser.
- `?lang=<code>` opens any language, drafts included. Use it while translating and reviewing.
- An entry that is not translated yet is shown in English. The lesson then says that parts of it are
  in English.
- If the English changed after an entry was translated, the old translation is still shown, with a
  note that the English version was updated.
- Entries a native speaker has not reviewed yet, and every entry of a draft language, get the
  machine-draft notice. The reading copy shows that same notice on each lesson that still has an
  unreviewed entry, including when the language is already published.
- Progress (checkmarks and the saved finding) does not depend on the language.

## Versions

The curriculum has a semantic version in `manifest.json` (`source.version`):

| Change | Meaning | Effect on translations |
|--------|---------|------------------------|
| **major** (2.0.0) | A lesson was added or removed | The new lesson shows up as *missing* |
| **minor** (1.1.0) | A paragraph (or other entry) was added or removed | New entries are *missing*, removed ones are *obsolete* |
| **patch** (1.0.1) | Existing English was corrected | The affected entries are *outdated* |

You don't need to work out which kind of change you made. `npm run i18n -- extract` compares the new
English with `en.json` and suggests the bump, and `--bump` applies it.

The version only labels the change. The tools track every entry precisely: each translation records
the exact English it was made from, so `status` lists the affected paragraphs and `status --diff` shows
what changed in the English. Each language has a `translatedVersion`, which is the newest curriculum
version it is complete for. It is updated automatically when nothing is missing, outdated, or still
unreviewed. A draft translation does not move it forward.

## Commands

```bash
npm run i18n -- extract [--bump]              # after changing English: rebuild en.json, suggest/apply version bump
npm run i18n -- add sv "Svenska"              # add a language (as a draft)
npm run i18n -- status [sv] [--diff]          # per lesson: done / missing / outdated / draft
npm run i18n -- review sv                     # write i18n-work/sv.review.txt for the entries you still have to read
npm run i18n -- todo sv [--lesson xss]        # write the entries that need work to public/school/i18n/sv.todo.json
npm run i18n -- merge sv <file> [--reviewed]  # merge a filled-in todo file (drafts unless --reviewed)
npm run i18n -- accept sv --lesson xss --reviewed   # mark entries as up to date and reviewed
npm run i18n -- accept sv --through-key http.part.httpBasics --reviewed   # from the first key through this one (catalogue order)
npm run i18n -- accept sv --key xss.intro.p1        # mark one entry as up to date
npm run i18n -- prune sv                      # remove entries whose English no longer exists
npm run i18n -- publish sv                    # show it in the picker (refuses until everything is reviewed)
npm run i18n -- unpublish sv
npm run i18n -- check                         # validate everything (also part of npm test)
```

`*.todo.json` files are work files and are not committed. `i18n-work/<code>.review.txt` is the native speaker's list and can be committed, so someone else can review from the same list. `todo` lists keys that are missing or outdated, for filling in a translation. It does not list a draft that already has text. `review` does, and it gives the line in `<code>.json`.

The school banner only says that a lesson still contains a draft. It does not say which paragraph. Use the review file for that.

## Workflows

### Add a language and make the first translation

1. `npm run i18n -- add sv "Svenska"`. Use the language's own name for itself.
2. Work one lesson at a time: `npm run i18n -- todo sv --lesson start --lesson ui`.
3. Get a first draft by giving the todo file and the [suggested prompt](#suggested-translation-prompt) to
   an LLM, or translate by hand by filling in `translation` in the todo file.
4. `npm run i18n -- merge sv public/school/i18n/sv.todo.json`. This stores the entries as **drafts**,
   and it rejects entries whose HTML or placeholders don't match the English.
5. Open `http://127.0.0.1:6902/?lang=sv#start` and read the lesson as a learner would, when you want to hear how it sounds.
6. **Native review:** run `npm run i18n -- review sv`. Open `i18n-work/sv.review.txt`. Each block is one entry you have not accepted yet: the line in `public/school/i18n/sv.json`, the English, and the current translation. Edit `sv.json` at those lines. Then mark what you accepted:
   `npm run i18n -- accept sv --key <key> --reviewed`. If you reviewed in file order, use
   `--through-key` with the key on the line where you stopped (same order as `en.json` and
   `sv.json`): `npm run i18n -- accept sv --through-key http.part.httpBasics --reviewed`.
   `--lesson start` accepts a whole lesson once you have read every block from that lesson.
7. Repeat for every lesson, plus `ui`, `checks`, `group`, `action`, `lesson` and `probes`.
8. When `status sv` shows nothing missing, outdated or unreviewed, follow [Finishing a language](#finishing-a-language).

### Finishing a language

When the native speaker is happy with the whole translation:

1. If you edited `sv.json` without running `accept` for each chunk, mark every entry reviewed:
   `npm run i18n -- accept sv --all --reviewed`.
2. Confirm nothing is open: `npm run i18n -- status sv --all-rows` (every row should show zero
   missing, outdated and draft).
3. `npm run i18n -- publish sv` — the language appears in the school header and for matching browser
   languages.
4. `npm run i18n -- check` and `npm test`.
5. Regenerate offline reading copies: `npm run reader` (writes `reading/security-school-<code>.html`). Do this
   after the entries are accepted. Until then, a lesson that still has a draft shows the machine-draft
   notice in the file. The introduction above the lessons is `ui.reader.*`, translated with the rest of
   the catalogue. A missing line stays in English.
6. Commit `manifest.json`, `<code>.json`, and `<code>.state.json` together. Reading copies stay
   generated: `.gitignore` leaves `reading/` out of the repository, and `make-zip.ps1` puts them in the archive.

**Filling the first draft for a whole language:** Step 2 is still one lesson at a time for hand
translation, but the catalogue can be 500+ keys. For a machine first draft, write the full todo once
(`npm run i18n -- todo sv --out var/i18n-work/sv.todo.json` keeps it out of the way), split `items`
into batches of roughly 100–180 keys grouped by lesson id, give each batch and the
[suggested prompt](#suggested-translation-prompt) to an LLM, then `merge` each filled batch in turn.
Later merges add keys; they do not remove entries merged earlier. Run `npm run i18n -- check` when all
batches are in; shorten any diagram labels that trigger a length warning before you review in the
browser.

### After the English changes

Maintainer:

1. Change the English in `lessons.js` or `strings.js`.
2. Run `npm run i18n -- extract`, read the suggested bump, and run `npm run i18n -- extract --bump`
   (or set the version yourself).
3. Run `npm test`, then commit `en.json` and `manifest.json` together with the change.

Translator, for each language:

- Run `npm run i18n -- review sv` and open `i18n-work/sv.review.txt`. New entries are marked `new`, corrections `changed`. The `changed` blocks include the previous English and a word diff (`[-removed-]{+added+}`).
- **New lesson (major) or new paragraph (minor):** if the review file says `missing`, run `todo sv`, translate, and `merge`. Then `review` again: the new text is listed as `new`, with its line in `sv.json`. Edit there if needed, then `accept --reviewed`. Until then learners see the new parts in English, with a notice.
- **Correction (patch):** the review file marks the entry `changed`. Update the translation in `sv.json` if the meaning changed, then run `accept sv --key <key> --reviewed`. `todo` also lists outdated entries, with `previousEn` and `current`, when you want a file to translate rather than a guide.
- **Removed entries:** run `prune sv`.

### Fixing English that doesn't change the meaning

For a typo or punctuation fix in the English, a translation can be accepted without re-translating:
`npm run i18n -- accept sv --key <key>`. Do this only when the meaning is unchanged. When in doubt, ask
the translator.

### Keys

- Never reuse a key for different content. If a paragraph is rewritten so much that its old translation
  would mislead, give it a **new key**. It then shows up as *missing* rather than *outdated*, and the
  old key becomes obsolete.
- A small correction keeps its key, so the translation is flagged *outdated* with a diff.
- A new paragraph needs a new, unique key in the same lesson and section, for example
  `xss.how-to-see-it.p4`. Key names are never shown to learners, so the numbers don't need to stay in
  order.

## Translation rules

- Keep every HTML tag and attribute exactly as in the English: the same tags, the same attributes, the
  same number of each. You may move them within the sentence.
- Keep `{placeholders}` such as `{user}` or `{count}` exactly as they are. You may move them.
- Don't translate anything inside `<code>`, `<kbd>` or `<pre>`, or URLs, header names, cookie names,
  usernames (`ada`, `ben`), passwords or HTTP methods.
- Don't translate established security terms or their spell-outs: XSS (cross-site scripting), CSRF
  (cross-site request forgery), SQL injection, IDOR, BOLA, SSRF, CORS, CSP, CVE, CVSS, JWT, OWASP and
  the OWASP Top 10 category names, clickjacking, phishing and so on. Use your judgement for everything
  else, and write the way a good teacher in that language would.
- Keep Field Notes text in English when a lesson quotes it, because that is what learners see in the
  app: "Sign in", "Wrong password.", "There is no account with that username.", "Band", "Profile",
  "From the school page" and so on. You may add a translation in parentheses.
- Keep diagram labels (`*.diagram.label*`) about as short as the English, because they are drawn in
  fixed-size boxes. `check` warns about labels that are much longer.
- Keep the tone: short, plain, direct sentences that speak to the reader.

### Why the HTML rules are strict

Lesson text is inserted into the page as HTML. A translation that adds a tag or attribute, such as
`<img src=x onerror=...>`, would be stored XSS in the school itself. That would be ironic in a
security course, but it would also be real. `merge`, `accept`, `check` and `npm test` therefore reject:

- any translation whose tags and attributes differ from the English;
- `<script>`, event-handler attributes, `style` and `javascript:` URLs.

The school's Content-Security-Policy (`script-src 'self'`, no inline script) is a second layer of
protection, not the first.

## Suggested translation prompt

Give this to an LLM together with the contents of a todo file (`npm run i18n -- todo <code> --lesson <id>`).
Replace `<LANGUAGE>` first.

```text
You are translating a hands-on web security testing course from English into <LANGUAGE>.
The readers are software testers learning security testing. The text is educational, so accuracy
matters more than elegance, but it must read naturally to a native speaker.

You get a JSON todo file. For every entry in "items", write the translation of "en" into the
"translation" field. If the entry has "previousEn" and "current", the English was corrected after an
earlier translation: update "current" so it matches the new "en", changing as little as needed.
Return the complete JSON file and nothing else.

Rules:
1. Keep every HTML tag and attribute exactly as in the English (same tags, same attributes, same
   count). You may move tags within the sentence. Never add new tags or attributes.
2. Keep {placeholders} such as {user}, {count}, {title} exactly as written. You may move them.
3. Do not translate anything inside <code>, <kbd> or <pre>, or URLs, HTTP header names, cookie names,
   HTTP methods, usernames or passwords.
4. Do not translate established security terms or their spell-outs, for example XSS and cross-site
   scripting, CSRF and cross-site request forgery, SQL injection, IDOR, BOLA, SSRF, CORS, CSP,
   clickjacking, CVE, CVSS, JWT, and the OWASP Top 10 category names (such as "A01 Broken Access
   Control"). For all other terms, use your judgement: use the established term in <LANGUAGE> if
   testers there actually use one, and keep the English word if that is what they normally say.
5. The course is about an English application called Field Notes. When the text quotes its buttons,
   pages or messages (for example "Sign in", "Wrong password.", "Band", "Profile",
   "From the school page"), keep the quote in English. You may add a short translation in
   parentheses.
6. Keys containing ".diagram.label" are labels drawn in small fixed-size boxes. Keep them about as
   short as the English.
7. Keep the style: short, plain, direct sentences that address the reader. Do not add explanations
   or drop details.
```

After the LLM:

1. Merge as a draft: `npm run i18n -- merge <code> <file>`. Don't use `--reviewed`.
2. A native speaker reviews the lesson in the browser with `?lang=<code>` and edits `<code>.json`.
3. Then mark it reviewed: `npm run i18n -- accept <code> --lesson <id> --reviewed`.

## Moving to Weblate later

The file layout already works with [Weblate](https://weblate.org/) (Hosted Weblate is free for libre
open-source projects). Component settings:

- File format: *JSON file* (monolingual, flat keys)
- File mask: `public/school/i18n/*.json`. Set the language filter so that `en`, `manifest` and the
  `*.state` files are not treated as languages, for example `^[a-z]{2,3}(-[A-Z]{2})?$`.
- Monolingual base language file: `public/school/i18n/en.json`
- Add the checks "XML markup" and "Placeholders" (`{name}` style)

Weblate tracks changed English and review state itself. Once it is the main workflow,
`<code>.state.json` is only needed for `npm run i18n -- status`. Keep `npm run i18n -- check` in CI
either way, because it is the safety net for the HTML rules above.

## Maintainer checklist for English changes

- [ ] New or changed text goes through `t('key', '...')` (lessons) or `strings.js` (interface and checks)
- [ ] New keys are unique, and rewritten paragraphs got new keys
- [ ] `npm run i18n -- extract --bump`
- [ ] `npm test` passes (includes `en.json` freshness and translation validation)
- [ ] `en.json` and `manifest.json` committed with the change
