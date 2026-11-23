let t = (key, english) => english;

function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function diagram(caption, body, height = 160) {
  return `<figure class="diagram"><svg viewBox="0 0 640 ${height}" aria-hidden="true">${body}</svg><figcaption>${caption}</figcaption></figure>`;
}

function box(x, y, w, h, title, lines, tone = 'plain') {
  const fill = tone === 'bad' ? '#f8ece7' : tone === 'good' ? '#e7f2ec' : '#fffdf8';
  const stroke = tone === 'bad' ? '#b85c38' : tone === 'good' ? '#245c45' : '#d9d3c7';
  const titleFill = tone === 'bad' ? '#8a3e24' : '#243028';
  const text = lines.map((line, index) => `<text class="m" x="${x + 12}" y="${y + 50 + index * 20}" fill="#3c4742">${esc(line)}</text>`).join('');
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${fill}" stroke="${stroke}"/>
    <text class="t" x="${x + 12}" y="${y + 26}" fill="${titleFill}">${esc(title)}</text>${text}`;
}

function arrow(x1, x2, y) {
  return `<line x1="${x1}" y1="${y}" x2="${x2 - 8}" y2="${y}" stroke="#243028" stroke-width="1.4"/>
    <polygon points="${x2},${y} ${x2 - 8},${y - 4} ${x2 - 8},${y + 4}" fill="#243028"/>`;
}

function flow(nodes, height = 112) {
  const w = 176;
  const gap = 36;
  const y = 20;
  let x = 16;
  let body = '';
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    body += box(x, y, w, height, node.title, node.lines, node.tone);
    if (i < nodes.length - 1) body += arrow(x + w + 4, x + w + gap - 2, y + height / 2);
    x += w + gap;
  }
  return body;
}

function actions(buttons) {
  return `<div class="d-flex flex-wrap gap-2 my-3">${buttons.map((button) => {
    const blank = button.blank ? ' data-blank="1"' : '';
    const cls = button.primary ? 'btn btn-primary btn-sm' : 'btn btn-outline-secondary btn-sm';
    return `<button type="button" class="${cls}" data-open="${esc(button.path)}"${blank}>${esc(button.label)}</button>`;
  }).join('')}</div>`;
}

function answer(html, summary = t('lesson.answer.summary', 'Check your thinking')) {
  return `<details class="answer"><summary>${esc(summary)}</summary><div>${html}</div></details>`;
}

function tryYourself(body, { heading = true, headingKey = 'lesson.try-yourself.heading', headingText = 'Try yourself' } = {}) {
  const h = heading ? `<h2>${t(headingKey, headingText)}</h2>` : '';
  return `<section class="try-yourself">${h}${body}</section>`;
}

function owasp(name, category, also = '') {
  return `<p class="small text-secondary"><strong>${esc(name)}</strong> · OWASP Top 10 (2025): <strong>${esc(category)}</strong>${also ? `. ${esc(also)}` : ''}</p>`;
}

const probes = () => [
  ['1', 'test', t('probes.table.row1.tests', 'Baseline / normal input'), t('probes.table.row1.result', 'Search shows an ordinary heading.')],
  ['2', "test'", t('probes.table.row2.tests', 'SQL and error handling'), t('probes.table.row2.result', 'Search fails and shows the database command.')],
  ['3', '"test', t('probes.table.row3.tests', 'Quote handling'), t('probes.table.row3.result', 'No signal in this search.')],
  ['4', '<b>TEST</b>', t('probes.table.row4.tests', 'HTML injection'), t('probes.table.row4.result', 'The search heading renders bold text.')],
  ['5', '<img src=x onerror=alert(document.cookie)>', t('probes.table.row5.tests', 'Script injection (XSS)'), t('probes.table.row5.result', 'The search heading runs it and shows the session cookie. Send the bold tag first, then this one.')],
  ['6', '../../../../etc/passwd', t('probes.table.row6.tests', 'Path traversal'), t('probes.table.row6.result', 'This notebook has no file parameter.')],
  ['7', '{{7*7}}', t('probes.table.row7.tests', 'Template injection'), t('probes.table.row7.result', 'Nothing here evaluates templates.')],
  ['8', ';id', t('probes.table.row8.tests', 'Command injection'), t('probes.table.row8.result', 'Search text is not passed to a shell.')],
  ['9', '1234567890123456789012345678901234567890', t('probes.table.row9.tests', 'Length and validation'), t('probes.table.row9.result', 'The profile name stops at 20 on screen and keeps going on the server.')],
  ['10', 'https://example.com', t('probes.table.row10.tests', 'SSRF, redirects and URL handling'), t('probes.table.row10.result', 'Nothing fetches it. As next on the sign-in page, it is where you land.')],
  ['11', 'test%00', t('probes.table.row11.tests', 'Null byte and encoding'), t('probes.table.row11.result', 'No signal in this notebook.')]
];

function probeTable() {
  const head = `<thead><tr><th>#</th><th>${t('probes.table.string', 'String')}</th><th>${t('probes.table.tests', 'Mainly tests')}</th><th>${t('probes.table.result', 'In Field Notes')}</th></tr></thead>`;
  const body = probes().map((row) => `<tr><td>${esc(row[0])}</td><td><code>${esc(row[1])}</code></td><td>${esc(row[2])}</td><td>${esc(row[3])}</td></tr>`).join('');
  return `<div class="table-responsive"><table class="table table-sm align-middle">${head}<tbody>${body}</tbody></table></div>`;
}

const exchangeDiagram = () => diagram(
  t('http.diagram.caption', 'You control the request. The server controls the response. A test changes the left side, then reads the right side.'),
  `${box(16, 24, 290, 132, t('http.diagram.label1', 'Client'), [t('http.diagram.label2', 'method and URL'), t('http.diagram.label3', 'headers'), t('http.diagram.label4', 'body')])}
   ${arrow(312, 348, 90)}
   ${box(348, 24, 276, 132, t('http.diagram.label5', 'Server'), [t('http.diagram.label6', 'status code'), t('http.diagram.label7', 'headers'), t('http.diagram.label8', 'body')])}`,
  180
);

const headerDiagram = () => diagram(
  t('headers.diagram.caption', 'Ordinary responses advertise the product and omit the instructions. The comparison page sends the instructions and drops the advertisement. The page looks the same.'),
  `${box(16, 24, 290, 120, t('headers.diagram.label1', 'Field Notes'), [t('headers.diagram.label2', 'no CSP'), t('headers.diagram.label3', 'no framing header'), t('headers.diagram.label4', 'X-Powered-By set')], 'bad')}
   ${arrow(312, 348, 84)}
   ${box(348, 24, 276, 120, t('headers.diagram.label5', 'Comparison page'), [t('headers.diagram.label6', 'CSP present'), t('headers.diagram.label7', 'framing refused'), t('headers.diagram.label8', 'version hidden')], 'good')}`,
  170
);

const cookieDiagram = () => diagram(
  t('cookies.diagram.caption', 'The session is a value the browser repeats. HttpOnly would stop page script from reading it. This cookie is not marked HttpOnly.'),
  flow([
    { title: t('cookies.diagram.label1', 'Sign-in'), lines: [t('cookies.diagram.label2', 'Set-Cookie'), t('cookies.diagram.label3', 'fn_session only')] },
    { title: t('cookies.diagram.label4', 'Later request'), lines: [t('cookies.diagram.label5', 'Cookie: fn_session'), t('cookies.diagram.label6', 'server trusts it')] },
    { title: t('cookies.diagram.label7', 'Page script'), lines: [t('cookies.diagram.label8', 'document.cookie'), t('cookies.diagram.label9', 'can see the value')], tone: 'bad' }
  ], 108),
  168
);

const signinDiagram = () => diagram(
  t('signin.diagram.caption', 'Two failures, two answers. The difference tells a stranger which usernames are real.'),
  `${box(16, 24, 290, 104, t('signin.diagram.label1', 'debbie / guess'), [t('signin.diagram.label2', '401'), t('signin.diagram.label3', 'no account with'), t('signin.diagram.label4', 'that username')], 'bad')}
   ${box(334, 24, 290, 104, t('signin.diagram.label5', 'ada / guess'), [t('signin.diagram.label6', '401'), t('signin.diagram.label7', 'wrong password')], 'bad')}`,
  152
);

const logoutDiagram = () => diagram(
  t('logout.diagram.caption', 'Signing out told the browser to forget the cookie. The server kept the session, so the same value still opens the notebook.'),
  flow([
    { title: t('logout.diagram.label1', 'Sign out'), lines: [t('logout.diagram.label2', 'browser drops'), t('logout.diagram.label3', 'fn_session')], tone: 'good' },
    { title: t('logout.diagram.label4', 'Server'), lines: [t('logout.diagram.label5', 'session still'), t('logout.diagram.label6', 'in its list')], tone: 'bad' },
    { title: t('logout.diagram.label7', 'Old value'), lines: [t('logout.diagram.label8', 'sent again'), t('logout.diagram.label9', 'Ada is back')], tone: 'bad' }
  ], 100),
  160
);

const redirectDiagram = () => diagram(
  t('redirect.diagram.caption', 'The link starts with the real Field Notes address, so it looks safe. After sign-in, Field Notes forwards the browser to whatever next says.'),
  flow([
    { title: t('redirect.diagram.label1', 'The link'), lines: [t('redirect.diagram.label2', 'Field Notes /login'), t('redirect.diagram.label3', 'next=other site')] },
    { title: t('redirect.diagram.label4', 'Sign-in'), lines: [t('redirect.diagram.label5', 'real password'), t('redirect.diagram.label6', 'real page')] },
    { title: t('redirect.diagram.label7', '302 Location'), lines: [t('redirect.diagram.label8', 'the other site'), t('redirect.diagram.label9', 'looks like a step')], tone: 'bad' }
  ], 100),
  160
);

const accessDiagram = () => diagram(
  t('access.diagram.caption', 'Signing in names the person. Opening a note is a second action. Field Notes makes the first and skips the second.'),
  `${box(16, 16, 608, 62, t('access.diagram.label1', '1. The cookie'), [t('access.diagram.label2', 'fn_session maps to Ada')])}
   ${box(16, 90, 608, 62, t('access.diagram.label3', '2. The address'), [t('access.diagram.label4', 'GET /notes/2 loads the note Ben wrote')])}
   ${box(16, 164, 608, 70, t('access.diagram.label5', '3. The comparison that should happen'), [t('access.diagram.label6', 'Ada is not the owner. The note is returned anyway.')], 'bad')}`,
  252
);

const clientDiagram = () => diagram(
  t('client.diagram.caption', 'The form describes a small, fixed request. The request that arrives can be larger and can carry fields the form never showed.'),
  flow([
    { title: t('client.diagram.label1', 'The form'), lines: [t('client.diagram.label2', 'maxlength 20'), t('client.diagram.label3', 'name only')] },
    { title: t('client.diagram.label4', 'The request'), lines: [t('client.diagram.label5', '40 characters'), t('client.diagram.label6', 'role=admin')], tone: 'bad' },
    { title: t('client.diagram.label7', 'The server'), lines: [t('client.diagram.label8', 'stores the name'), t('client.diagram.label9', 'stores the role')], tone: 'bad' }
  ], 100),
  160
);

const csrfDiagram = () => diagram(
  t('csrf.diagram.caption', 'The school page and Field Notes are different origins and the same site. The browser still attaches the session, and the save has no second secret.'),
  flow([
    { title: t('csrf.diagram.label1', 'School page'), lines: [t('csrf.diagram.label2', 'form POST'), t('csrf.diagram.label3', 'a new name')] },
    { title: t('csrf.diagram.label4', 'Browser'), lines: [t('csrf.diagram.label5', 'adds Cookie'), t('csrf.diagram.label6', 'fn_session')] },
    { title: t('csrf.diagram.label7', 'Field Notes'), lines: [t('csrf.diagram.label8', 'cookie is enough'), t('csrf.diagram.label9', 'name is saved')], tone: 'bad' }
  ], 100),
  160
);

const xssDiagram = () => diagram(
  t('xss.diagram.caption', 'The search box encodes the text. The heading treats the same text as HTML, so the browser formats it.'),
  flow([
    { title: t('xss.diagram.label1', 'You type'), lines: [t('xss.diagram.label2', 'a bold tag'), t('xss.diagram.label3', 'around a word')] },
    { title: t('xss.diagram.label4', 'Heading'), lines: [t('xss.diagram.label5', 'tags stay tags'), t('xss.diagram.label6', 'browser parses them')], tone: 'bad' },
    { title: t('xss.diagram.label7', 'The box'), lines: [t('xss.diagram.label8', 'same text'), t('xss.diagram.label9', 'shown as text')], tone: 'good' }
  ], 100),
  160
);

const storedDiagram = () => diagram(
  t('stored.diagram.caption', 'Ada saves the text once. Every page that shows her name to someone else decides again whether it is text or HTML.'),
  flow([
    { title: t('stored.diagram.label1', 'Ada saves'), lines: [t('stored.diagram.label2', 'a bold tag'), t('stored.diagram.label3', 'as her name')] },
    { title: t('stored.diagram.label4', 'Database'), lines: [t('stored.diagram.label5', 'keeps the'), t('stored.diagram.label6', 'characters')] },
    { title: t('stored.diagram.label7', 'Ben opens Band'), lines: [t('stored.diagram.label8', 'tags are parsed'), t('stored.diagram.label9', 'in his page')], tone: 'bad' }
  ], 100),
  160
);

const sqlDiagram = () => diagram(
  t('sqli.diagram.caption', 'A quote is enough to make this command fail. With the right command it is possible to make the condition true for every note, including a note that never appears on Ada’s list.'),
  flow([
    { title: t('sqli.diagram.label1', 'Search text'), lines: [t('sqli.diagram.label2', 'a quote'), t('sqli.diagram.label3', 'then OR 1=1')] },
    { title: t('sqli.diagram.label4', 'SQL text'), lines: [t('sqli.diagram.label5', 'string is closed'), t('sqli.diagram.label6', 'condition is true')], tone: 'bad' },
    { title: t('sqli.diagram.label7', 'Result'), lines: [t('sqli.diagram.label8', 'Ben’s note'), t('sqli.diagram.label9', 'in Ada’s search')], tone: 'bad' }
  ], 100),
  160
);

const dataDiagram = () => diagram(
  t('data.diagram.caption', 'The screen is a view over a larger response. Filtering in the browser means the extra rows already arrived.'),
  `${box(16, 28, 290, 112, t('data.diagram.label1', 'On screen'), [t('data.diagram.label2', 'Ada’s two titles')], 'good')}
   ${box(334, 28, 290, 112, t('data.diagram.label3', 'In the JSON'), [t('data.diagram.label4', 'three notes'), t('data.diagram.label5', 'bodies and emails')], 'bad')}`,
  170
);

export function buildLessons(translate = (key, english) => english) {
  t = translate;
  return [
  {
    id: 'start',
    group: t('group.looking', 'Looking'),
    title: t('start.title', 'Start here'),
    html: `<h1>${t('start.title', `Start here`)}</h1>
      <p>${t('start.intro.p1', `This panel is the school. The page beside it is Field Notes, the name of the band, and their notebook application. Field Notes does not mention lessons. Treat it the way you would treat an application a team asked you to test.`)}</p>
      <p>${t('start.permission.p1', `Field Notes listens on this machine only. On one port (default 6902) this panel is included, on another port (default 6901) only the application is run. Beware that a few tests only will work on the pure application without school panel.`)}</p>
      <p>${t('start.intro.p3', `This course is about web application security. It does not cover the servers, the network, or the accounts that run the application. Those areas are also very important.`)}</p>
      <p>${t('start.intro.p2', `Security testing belongs in ordinary testing. Any tester can reach every finding in this course. The skill is to understand what you saw, and who it affects, before you call it a bug.`)}</p>
		<h2>${t('start.the-people-in-the.heading', `The people in the notebook`)}</h2>
      <p>${t('start.the-people-in-the.p1', `Three accounts share this notebook, so you can see the same product as different people. Ada and Ben are the pair every lesson uses.`)}</p>
      <ul>
        <li>${t('start.the-people-in-the.li1', `Ada — username <code>ada</code>, password <code>ada</code>. She owns notes 1 and 3. She plays bass.`)}</li>
        <li>${t('start.the-people-in-the.li2', `Ben — username <code>ben</code>, password <code>ben</code>. He owns note 2, a private draft. He plays guitar.`)}</li>
        <li>${t('start.the-people-in-the.li3', `Cleo — username <code>cleo</code>, password <code>cleo</code>. She plays drums and has not written a note.`)}</li>
      </ul>
      <h2>${t('start.what-this-version-covers.heading', `What this version covers`)}</h2>
      <ul>
        <li>${t('start.what-this-version-covers.li1', `Missing instructions to the browser.`)}</li>
        <li>${t('start.what-this-version-covers.li2', `A session cookie that page script can read.`)}</li>
        <li>${t('start.what-this-version-covers.li3', `A sign-in form that says too much, and never slows down.`)}</li>
        <li>${t('start.what-this-version-covers.li4', `A session that survives signing out.`)}</li>
        <li>${t('start.what-this-version-covers.li5', `A sign-in that forwards you to any address.`)}</li>
        <li>${t('start.what-this-version-covers.li6', `Access control.`)}</li>
        <li>${t('start.what-this-version-covers.li7', `Checks that exist only on the screen.`)}</li>
        <li>${t('start.what-this-version-covers.li8', `A save that another page can trigger.`)}</li>
        <li>${t('start.what-this-version-covers.li9', `HTML and SQL built from the search box.`)}</li>
        <li>${t('start.what-this-version-covers.li10', `A display name that becomes HTML for everyone else.`)}</li>
        <li>${t('start.what-this-version-covers.li11', `Data and a key the screen hides.`)}</li>
        <li>${t('start.what-this-version-covers.li12', `An old library, and a crash that explains itself.`)}</li>
      </ul>
      <p>${t('start.what-this-version-covers.p1', `It leaves out single sign-on, token formats, request smuggling, and tricks for getting past a filter. Those use the same habit of reading the request, with more machinery than this notebook has. The last page, “Next steps,” names them and other topics.`)}</p>
      <p>${t('start.what-this-version-covers.p2', `Each lesson names a specific issue, and where it sits in the OWASP Top 10:2025. That list is how many teams group risks. It is not a test plan, and the category alone is not a diagnosis. Name the issue, and a CWE where it helps, such as CWE-79 for cross-site scripting. The course touches most of the list, but not all of it.`)}</p>
      <h2>${t('start.how-this-panel-works.heading', `How this panel works`)}</h2>
      <p>${t('start.how-this-panel-works.p1', `Hide the school when you want the notebook on its own, then bring it back from the yellow strip at the edge. Drag the right edge of this panel to make it wider. The count above is how many numbered lessons you have finished. At the end of the course are three reference pages that are not part of that count: a probe list, a list of tools, and next steps. Skim them when a lesson mentions them, or read them through once before you report. Most steps use the browser’s developer tools. The next lesson is the shape of a request and a response. The one after that is a short tour of those tools, if you have not used the Network tab before.`)}</p>
      <p>${t('start.how-this-panel-works.p2', `Each finding has the same shape: what the rule is, the bug, a “Try yourself” section with steps, why it matters, and false positives. The question box asks you to think before you read on. Open “Check your thinking” afterward, not before.`)}</p>
      <p>${t('start.how-this-panel-works.p4', `Most of the lesson is for reading. Sections with a green background and the heading “Try yourself” are steps to do in Field Notes, or on a product you are allowed to test. Early lessons use the same background for practice.`)}</p>
      <p>${t('start.how-this-panel-works.p3', `When Field Notes records a request, this panel can confirm it. Developer tools stay on your machine, so those steps are checkboxes. Nothing about your notes is uploaded.`)}</p>
      ${tryYourself(actions([
        { label: t('action.open-field-notes', 'Open Field Notes'), path: '/', primary: true },
        { label: t('action.open-in-a-new-tab', 'Open in a new tab'), path: '/', blank: true }
      ]), { heading: false })}`,
    parts: [{ id: 'start', source: 'manual', label: t('start.part.start', 'I signed in and opened a note') }]
  },
  {
    id: 'http',
    group: t('group.looking', 'Looking'),
    title: t('http.title', 'HTTP basics'),
    html: `<h1>${t('http.title', `HTTP basics`)}</h1>
      <p>${t('http.intro.p1', `Field Notes is a web application. Your browser is the client. Field Notes is the server. They talk in HTTP. A click may send one request, several, or none. The page on screen is built from responses and from script. It is not always one response body. Headers are easy to miss, because the screen never draws them.`)}</p>
      ${exchangeDiagram()}
      <div class="alert question"><strong>${t('lesson.question', 'Question.')}</strong> ${t('http.intro.question1', `Which half of that exchange can you change?`)}</div>
      ${answer(t('http.intro.answer1', '<p>The request. The method, the URL, the headers, the cookies, and the body are the client’s, and the client is you. The status code, the response headers, and the response body are the server’s. You do not edit those. You send a different request and read what comes back. That is the habit the rest of this course practices.</p>'))}
      <h2>${t('http.one-sign-in-written.heading', `One sign-in, written out`)}</h2>
      <pre><code>POST /login HTTP/1.1
Host: 127.0.0.1:6901
Content-Type: application/x-www-form-urlencoded

username=ada&amp;password=ada</code></pre>
      <p>${t('http.one-sign-in-written.p1', `Signing in as Ada is a request with a body. The first line is the method, the URL, and the protocol version. HTTP/2 and HTTP/3 carry the same parts in a different wire format, and developer tools show them the same way. Each header is a name, a colon, and a value. A blank line ends the headers. The body is the line after it. The browser also sends headers you did not choose, such as which languages you accept. These are the ones this course keeps coming back to. <code>Host</code> is the Field Notes address, including the port at the top of this panel. It is usually <code>127.0.0.1:6901</code>.`)}</p>
      <p>${t('http.one-sign-in-written.p2', `A correct password comes back as a redirect. A real response has more headers than these. <code>302</code> is the status code. <code>Location</code> is where the browser goes next. <code>Set-Cookie</code> on <code>fn_session</code> is the new session. The page you land on is the response to a second request.`)}</p>
      <pre><code>HTTP/1.1 302 Found
Cache-Control: no-store
Set-Cookie: fn_session=…; Path=/
Location: /</code></pre>
      <h2>${t('http.method-and-url.heading', `Method and URL`)}</h2>
      <p>${t('http.method-and-url.p1', `The method is the operation. The URL is the resource. Together they say what you are asking for.`)}</p>
      <p>${t('http.method-and-url.p2', `A link is a GET. Opening the notebook is <code>GET /</code>. A search is <code>GET /search?q=test</code>. The path is <code>/search</code>. The question mark starts the parameters, here a query named <code>q</code>. A GET usually has no body. The parameters ride in the URL.`)}</p>
      <p>${t('http.method-and-url.p3', `A form that changes something is usually a POST. Signing in is <code>POST /login</code>. Saving the profile is <code>POST /profile</code>. The parameters ride in the body.`)}</p>
      <p>${t('http.method-and-url.p4', `Other methods turn up on APIs. PUT replaces a resource. PATCH changes part of one. DELETE removes one. HEAD asks for the headers of a GET and no body. OPTIONS asks which methods the server claims to allow. That list can be incomplete, and a listed method can still be refused. The latest addition is QUERY, which is a GET, but with a body. You will mostly see GET and POST in this notebook. The method is still yours to change. The same URL, sent as a different method, is a different request.`)}</p>
      <h2>${t('http.headers.heading', `Headers`)}</h2>
      <p>${t('http.headers.p1', `Headers are metadata about the request or the response. They are not the page.`)}</p>
      <p>${t('http.headers.p2', `On the way in, <code>Cookie</code> is the session this notebook already gave you. <code>Content-Type</code> says what the body is (changing this on purpose might reveal 500s). The sign-in body is form fields, so the type is <code>application/x-www-form-urlencoded</code> (as Request header). Some products send a token in <code>Authorization</code> instead of a cookie. This notebook does not.`)}</p>
      <p>${t('http.headers.p3', `On the way out, <code>Set-Cookie</code> stores a session. <code>Content-Type</code> says whether the body is HTML, JSON, or something else. <code>Location</code> is the address a redirect names. <code>Cache-Control</code> tells the browser whether it may keep a copy. Field Notes sends <code>no-store</code>, so the browser does not keep one. Security headers are further instructions to the browser, such as which script may run. A later lesson reads the ones this notebook leaves out. <code>X-Powered-By</code> is already on ordinary responses. It names the product and the version, which is not recommended: a robot can match that version against lists of known problems. Each publicly known vulnerability gets an id in the CVE list (Common Vulnerabilities and Exposures), such as <code>CVE-2020-11022</code>, so everyone can refer to the same bug.`)}</p>
      <h2>${t('http.body.heading', `Body`)}</h2>
      <p>${t('http.body.p1', `The body is the data. A request has one when the client is sending something: form fields, JSON, or a file on a product that accepts uploads. The sign-in body is <code>username=ada&amp;password=ada</code>. Name, equals sign, value, and an ampersand between fields.`)}</p>
      <p>${t('http.body.p2', `A response almost always has a body. A page is HTML. <code>/api/notes</code> is JSON. The screen is a drawing of that body, and the body can hold more than the drawing shows.`)}</p>
      <h2>${t('http.status-code.heading', `Status code`)}</h2>
      <p>${t('http.status-code.p1', `The status code is how the server reports the outcome. In the HTTP/1.x text above, it is the number on the first line. Developer tools show that same number for later versions. The body may say the same thing in a sentence. The status alone does not prove that access was correctly denied, or that no data came back.`)}</p>
      <ul>
        <li>${t('http.status-code.li1', `<code>200</code> — OK. The body is the result. The home page, when Field Notes has it, is a 200.`)}</li>
        <li>${t('http.status-code.li2', `<code>302</code> — Found. Read <code>Location</code> and navigate there. A successful sign-in is a 302, and the browser then requests that address.`)}</li>
        <li>${t('http.status-code.li3', `<code>401</code> — Unauthorized. Not signed in, or the password was wrong.`)}</li>
        <li>${t('http.status-code.li4', `<code>403</code> — Forbidden. The server refused the request. That does not prove you are signed in. Here the staff page answers 403 to an ordinary member.`)}</li>
        <li>${t('http.status-code.li5', `<code>404</code> — Not Found. While you are signed in, a note id that does not exist, such as <code>/notes/9999</code>, is a 404.`)}</li>
        <li>${t('http.status-code.li6', `<code>500</code> — Internal Server Error. The server failed while handling the request. The body sometimes explains the failure. This is normally a bug, and sometimes also a vulnerability.`)}</li>
      </ul>
      <p>${t('http.status-code.p2', `There are more codes (search for 418!). These are the ones you will meet in this notebook.`)}</p>
      <h2>${t('http.what-you-can-change.heading', `What you can change`)}</h2>
      <p>${t('http.what-you-can-change.p1', `Because the request is the client’s, a test is a change to it. Change one thing, send it, and read the status, the response headers, and the body.`)}</p>
      <ul>
        <li>${t('http.what-you-can-change.li1', `Change a request header, or add one the page never set.`)}</li>
        <li>${t('http.what-you-can-change.li2', `Change a cookie, or send someone else’s session.`)}</li>
        <li>${t('http.what-you-can-change.li3', `Change a parameter. An id in the path, or a value after the question mark.`)}</li>
        <li>${t('http.what-you-can-change.li4', `Change the body. A value, an extra field, or a longer one.`)}</li>
        <li>${t('http.what-you-can-change.li5', `Change the method. The same URL as a POST, or as a GET.`)}</li>
        <li>${t('http.what-you-can-change.li6', `Send the same request again. Later, or from another page.`)}</li>
      </ul>
      <p>${t('http.what-you-can-change.p2', `The next lesson is where those parts are in the browser, and how to send a request the page would not send. Every finding after that is one item from this list.`)}</p>`,
    parts: [{ id: 'httpBasics', source: 'manual', label: t('http.part.httpBasics', 'I can point to the method, the URL, a header, the body, and the status code') }]
  },
  {
    id: 'devtools',
    group: t('group.looking', 'Looking'),
    title: t('devtools.title', 'Your browser’s tools'),
    html: `<h1>${t('devtools.title', `Your browser’s tools`)}</h1>
      <p>${t('devtools.intro.p1', `Every lesson after this one asks you to read a request or change one. HTTP basics named the parts. Here is where you find them in the browser, and where you change them. The tour is for Chrome, Edge, and Trowser, with Firefox details where it differs. Ten minutes here saves confusion later.`)}</p>
      <div class="alert alert-warning small"><strong>${t('devtools.intro.callout1.title', `Field Notes is inside a frame on this page.`)}</strong> ${t('devtools.intro.callout1', `Developer tools work on the whole tab, which is the school. For the Network tab that is fine: requests from the frame are listed too. For the Console and Elements it is a trap: they start in the school, not in Field Notes. The simplest fix is to use “Open in a new tab” below and do your developer-tools work there. Both tabs share one sign-in.`)}</div>
      ${tryYourself(`<h2>${t('devtools.open-the-tools.heading', `Open the tools`)}</h2>
      <p>${t('devtools.open-the-tools.p1', `Press <kbd>F12</kbd>, or <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>I</kbd> (<kbd>Cmd</kbd>+<kbd>Option</kbd>+<kbd>I</kbd> on a Mac). You can also right-click anything and choose Inspect.`)}</p>
      <h2>${t('devtools.network-what-was-sent.heading', `Network: what was sent and what came back`)}</h2>
      <ol>
        <li>${t('devtools.network-what-was-sent.li1', `Choose the <strong>Network</strong> tab. Tick <strong>Keep log</strong> (Firefox: the gear, then Persist Logs). Without it, the list is cleared every time the page changes, and a sign-in that redirects disappears before you can read it.`)}</li>
        <li>${t('devtools.network-what-was-sent.li2', `Reload the page. Each row is one request. The first row of type <em>document</em> is the page itself. The rest are styles, scripts, and API calls the page made. The <strong>Doc</strong> and <strong>Fetch/XHR</strong> filters narrow the list.`)}</li>
        <li>${t('devtools.network-what-was-sent.li3', `Click a row. <strong>Headers</strong> shows the request and the response headers. Look for <em>Response Headers</em>: that is what the server said. <strong>Payload</strong> shows the form fields of a POST. <strong>Response</strong> shows the body exactly as it arrived, before the page drew it. <strong>Preview</strong> shows it formatted.`)}</li>
        <li>${t('devtools.network-what-was-sent.li4', `The status code is in the Status column. A sign-in is usually a <code>302</code> redirect. The cookie is set on that response, not on the page you land on.`)}</li>
      </ol>
      <h2>${t('devtools.elements-the-page-the.heading', `Elements: the page the browser built`)}</h2>
      <p>${t('devtools.elements-the-page-the.p1', `Elements shows the live page. That live page is the DOM (Document Object Model): the tree of elements the browser built from the HTML, which page script can read and change after the response arrived. Double-click an attribute to edit it, or right-click an element and choose Edit as HTML. To bypass front-end validation, you can remove a <code>maxlength</code>, unhide a field, or add a new input to a form. The server never sees this edit, only the request that results from it.`)}</p>
      <h2>${t('devtools.console-ask-the-page.heading', `Console: ask the page a question`)}</h2>
      <p>${t('devtools.console-ask-the-page.p1', `The Console runs JavaScript in the page. Try <code>document.title</code> or <code>document.cookie</code> (note the difference after login). The drop-down at the top of the Console, usually labelled <em>top</em>, chooses which frame you are talking to. In this school, pick <em>fieldnotes</em> there, or use Field Notes in its own tab.`)}</p>
      <h2>${t('devtools.sending-a-changed-request.heading', `Sending a changed request`)}</h2>
      <p>${t('devtools.sending-a-changed-request.p1', `Several lessons ask you to send a request the form would not send.`)}</p>
      <ul>
        <li>${t('devtools.sending-a-changed-request.li1', `<strong>Firefox:</strong> right-click the request in Network, choose <em>Edit and Resend</em>, change the body, and send.`)}</li>
        <li>${t('devtools.sending-a-changed-request.li2', `<strong>Chrome and Edge:</strong> right-click the request, choose <em>Copy</em> then <em>Copy as fetch</em>. Paste it into the Console of the Field Notes tab, change the text inside <code>"body": "…"</code>, and press Enter. Reload the page to see the effect.`)}</li>
        <li>${t('devtools.sending-a-changed-request.li3', `<strong>Any browser:</strong> edit the form in Elements and submit it normally.`)}</li>
        <li>${t('devtools.sending-a-changed-request.li4', `<strong>Trowser:</strong> Click the pen to the right of the address bar to open <em>HTTP Request Editor</em>. Change the contents and click <em>Send direct</em> for POST requests. In Script Console (Ctrl+0), click <em>Endpoints</em> to pick a request from the network history.`)}</li>
      </ul>
      <p>${t('devtools.sending-a-changed-request.p2', `Form bodies look like <code>displayName=Ada&amp;role=admin</code>: name, equals sign, value, and an ampersand between fields. Spaces become <code>+</code> or <code>%20</code>.`)}</p>
      <h2>${t('devtools.proxies.heading', `Proxies`)}</h2>
      <p>${t('devtools.proxies.p1', `A proxy such as Burp Suite or OWASP ZAP sits between the browser and the server, sees all the traffic, and can analyze it for vulnerabilities. You do not need one for this course, but you should install one later.`)}</p>
      ${actions([
        { label: t('action.open-in-a-new-tab', 'Open in a new tab'), path: '/', blank: true, primary: true },
        { label: t('action.open-field-notes-here', 'Open Field Notes here'), path: '/' }
      ])}`)}`,
    parts: [{ id: 'devtools', source: 'manual', label: t('devtools.part.devtools', 'I found the document’s response headers and a script’s response body') }]
  },
  {
    id: 'headers',
    group: t('group.the-browser', 'The browser'),
    title: t('headers.title', 'Instructions to the browser'),
    html: `<h1>${t('headers.title', `Instructions to the browser`)}</h1>
      ${owasp(t('headers.owasp.name', 'Missing security headers'), t('headers.owasp.category', 'A02 Security Misconfiguration'))}
      <p>${t('headers.intro.p1', `A lot of web security is the browser’s job, not the page’s. HTTPS is the clear example. The browser encrypts the connection to the server. Someone else on the network can see that you reached the site. They cannot read the pages, the passwords, or the cookies. Nothing in the page does that work. The browser also keeps one site from reading another site’s data, and it decides which cookies to send. The next lesson is about that decision.`)}</p>
      <p>${t('headers.intro.p2', `The server can add more rules in the response headers. The headers travel with it and say what script may run, who may put the page in a frame, whether the browser may guess a file type, and sometimes the name of the software.`)}</p>
      <p>${t('headers.intro.p3', `Content-Security-Policy can limit where script, styles, and frames may come from. A header that is present is not yet an effective policy: report-only does not block, and a wide directive such as <code>unsafe-inline</code> still lets script run. <code>frame-src</code> limits what this page may embed. <code>frame-ancestors</code>, or <code>X-Frame-Options</code>, is a different job: stop other sites embedding this page (clickjacking). <code>X-Content-Type-Options: nosniff</code> tells the browser not to guess a file type. <code>X-Powered-By</code> is an advertisement of the product and version.`)}</p>
      <h2>${t('headers.the-bug.heading', `The bug`)}</h2>
      <p>${t('headers.the-bug.p1', `Ordinary Field Notes responses omit the content security policy, the framing instruction, and <code>X-Content-Type-Options</code>. They send <code>X-Powered-By: FieldNotes/0.1</code>.`)}</p>
      <p>${t('headers.the-bug.p2', `The home page has a different version at <code>http://127.0.0.1:6901/fixed</code>. It looks the same. It sends an enforcing policy and refuses to be framed, which you can test with the buttons. Same tab will be blocked, which means the CSP header did what it is supposed to do. The comparison page fixes the headers only, and is only provided on start page.`)}</p>
      ${actions([
        { label: t('action.open-the-comparison-page', 'Open comparison page (new tab)'), path: '/fixed', blank: true, primary: true },
        { label: t('action.open-the-comparison-page-same-tab', 'Open comparison page (same tab)'), path: '/fixed' },
        { label: t('action.open-field-notes', 'Open Field Notes'), path: '/', primary: true }
      ])}
      ${headerDiagram()}
      <p>${t('headers.the-bug.p3', `The standard notebook beside this text is inside a frame. The missing framing instruction is what allows that.`)}</p>
      ${tryYourself(`      <ol>
        <li>${t('headers.how-to-see-it.li1', `Open Field Notes. In developer tools, select a document request in Network and read the response headers. Select a document from a navigation, not the stylesheet or the script.`)}</li>
        <li>${t('headers.how-to-see-it.li2', `Confirm there is no <code>Content-Security-Policy</code>, no <code>X-Frame-Options</code>, and no <code>X-Content-Type-Options</code>, and that <code>X-Powered-By</code> is present.`)}</li>
        <li>${t('headers.how-to-see-it.li3', `Open the comparison page (/fixed) and read that document’s headers.`)}</li>
        <li>${t('headers.how-to-see-it.li4', `Sign in and repeat the first look on a signed-in page. The gap is not limited to the page you see before sign-in.`)}</li>
      </ol>
      <p>${t('headers.how-to-see-it.p1', `You can do the first look while signed out. A proxy or OWASP ZAP will report the same gap if you point the scanner at the Field Notes address at the top of this panel. Now you know what this scanner output means.`)}</p>`)}

      <h2>${t('headers.why-it-matters.heading', `Why it matters`)}</h2>
      <p>${t('headers.why-it-matters.p1', `Without a content security policy, a bug in the page is easier to turn into running script. Without a framing instruction, another site can embed the notebook and lay its own buttons over yours. The version header shortens the list of things to try. This notebook is plain HTTP on your machine, so there is no encrypted connection to look at. On a site that should be HTTPS only, also look for <code>Strict-Transport-Security</code>. If it is missing, a first visit or a downgrade to HTTP may still be possible. That depends on the browser and on any policy it already has, including a preloaded one. A missing header does not mean someone on the network can force HTTP.`)}</p>
      <h2>${t('headers.false-positives.heading', `False positives`)}</h2>
      <p>${t('headers.false-positives.p1', `Sometimes a scanner names one header and the application did the same job with another. Read the set, not a single line. A missing header before sign-in is not automatically weaker: the page, the action, and the attack decide that. Sign-in can be the sensitive step. Here the headers are missing both before and after sign-in.`)}</p>
      <div class="alert question"><strong>${t('lesson.question', 'Question.')}</strong> ${t('headers.false-positives.question1', `Which headers are instructions to the browser, and which header is an advertisement?`)}</div>
      ${answer(t('headers.false-positives.answer1', '<p>Instructions: <code>Content-Security-Policy</code>, <code>X-Frame-Options</code> (or <code>frame-ancestors</code> inside the policy), and <code>X-Content-Type-Options</code>. Advertisement: <code>X-Powered-By</code>. It helps nobody but someone choosing which known bugs to try.</p>'))}`,
    parts: [{ id: 'headers', source: 'manual', label: t('headers.part.headers', 'I compared the document headers on both pages') }]
  },
  {
    id: 'cookies',
    group: t('group.the-browser', 'The browser'),
    title: t('cookies.title', 'The session cookie'),
    html: `<h1>${t('cookies.title', `The session cookie`)}</h1>
      ${owasp(t('cookies.owasp.name', 'Insecure session cookie flags'), t('cookies.owasp.category', 'A02 Security Misconfiguration'), t('cookies.owasp.also', 'A missing or weak SameSite flag is listed under A01 Broken Access Control, and session handling in general under A07 Authentication Failures'))}
      <p>${t('cookies.intro.p1', `After a correct password, Field Notes remembers you with a cookie named <code>fn_session</code>. The browser stores it and attaches it to later requests. That value is the session. Whoever sends it is you, as far as the server is concerned. The password check on this notebook is ordinary. The cookie is the part to test.`)}</p>
      ${cookieDiagram()}
      <div class="alert question"><strong>${t('lesson.question', 'Question.')}</strong> ${t('cookies.intro.question1', `If script on the page can see the session, who else can?`)}</div>
      ${answer(t('cookies.intro.answer1', '<p>Anyone whose script runs in the page: a third-party script the site includes, a browser extension, or script injected through a bug such as the search heading in a later lesson. That script can send the value to its own server, and whoever holds the value is signed in as you until the session ends.</p>'))}
      <p>${t('cookies.intro.p2', `A cookie can carry three instructions. This session sends none of them. In DevTools, select Application tab and look at the cookies for the site.`)}</p>
      <ul>
        <li>${t('cookies.intro.li1', `<code>HttpOnly</code> stops page script from reading the cookie. The browser still sends it. Injected script can still make requests as you and read data the page can see. HttpOnly limits direct cookie theft. It does not fix XSS.`)}</li>
        <li>${t('cookies.intro.li2', `<code>Secure</code> stops the browser from sending the cookie over plain HTTP. A missing flag does not by itself send the cookie unencrypted. That takes an HTTP request to a matching host and path, and other controls such as HSTS also matter. This notebook is HTTP on your machine. Browsers make exceptions for loopback addresses, and those exceptions are not the same in every browser.`)}</li>
        <li>${t('cookies.intro.li3', `<code>SameSite</code> decides whether the cookie goes with a request another site started. <code>Strict</code> sends it only from this site. Explicit <code>Lax</code> also sends it on a top-level link or GET, not on a cross-site POST, fetch, image, or frame. This is the reason why GET requests never should perform an action, because it could be possible to do from another site. If the attribute is missing, look at the request: the browser and its settings decide. Chromium can still attach a cookie from the last two minutes to some top-level cross-site POSTs, so a missing attribute and explicit Lax are not always the same. A missing attribute does not mean the cookie goes out on every cross-site request.`)}</li>
      </ul>
      <p>${t('cookies.intro.p3', `<code>SameSite=None</code> tells the browser to send the cookie on requests other sites start, and it has to be paired with <code>Secure</code>. That is not automatically a vulnerability. Some sessions need it and use another CSRF control. The question is whether another site can cause unwanted actions, maybe even without the user noticing. <code>None</code> on a cookie not holding the session may not be a finding at all.`)}</p>
      <h2>${t('cookies.the-bug.heading', `The bug`)}</h2>
      <p>${t('cookies.the-bug.p1', `<code>fn_session</code> is set with <code>Path=/</code> and no other attributes. There is a second cookie, <code>fn_seen</code>, set with an explicit <code>SameSite=Lax</code>. It remembers that a browser has been here. It is not how Field Notes decides who you are.`)}</p>
      ${tryYourself(`      <ol>
        <li>${t('cookies.how-to-see-it.li1', `Sign out. Open the Network tab and tick Keep log (Firefox: Persist Logs), then sign in as Ada. Select the <code>login</code> request with method POST. It is a redirect, status 302. The page you land on is a different request. Its response is not the one that set the cookie.`)}</li>
        <li>${t('cookies.how-to-see-it.li2', `In DevTools, Application, read <code>Set-Cookie</code>. <code>fn_session</code> has no <code>HttpOnly</code>, no <code>Secure</code>, and no <code>SameSite</code>. <code>fn_seen</code> shows <code>SameSite=Lax</code>.`)}</li>
        <li>${t('cookies.how-to-see-it.li3', `Open Account and use “Show cookies this page can read.” <code>fn_session</code> appears. This can also be checked by executing <code>document.cookie</code> in the DevTools Console. Neither would be possible if <code>HttpOnly</code> was set.`)}</li>
        <li>${t('cookies.how-to-see-it.li4', `Open a second browser profile, or a private window. Each has its own cookie jar. Sign in as Ben. In the Application tab (Firefox: Storage), under Cookies, copy only the value of <code>fn_session</code>. In the first window, paste it over Ada’s <code>fn_session</code> value, then reload. You are Ben. Copying <code>fn_seen</code> changes nothing. Sign in again when you want Ada back.`)}</li>
      </ol>`)}

      <h2>${t('cookies.why-it-matters.heading', `Why it matters`)}</h2>
      <p>${t('cookies.why-it-matters.p1', `The search lesson shows a way for script to run in this notebook. A session that script can read can become a stolen sign-in. HttpOnly would limit that theft, not the script. A missing <code>Secure</code> flag matters when an HTTP request to a matching host would carry the cookie. <code>SameSite</code> is one control when another page tries to act as the signed-in person. <code>None</code> matters when that cookie is what authenticates the action and nothing else stops it.`)}</p>
      <h2>${t('cookies.false-positives.heading', `False positives`)}</h2>
      <p>${t('cookies.false-positives.p1', `Name the cookie and what it is for. A report that only says “the cookies” is not finished. <code>fn_seen</code> is not a credential. <code>SameSite=None</code> is not a finding by itself. A session may need it, and a preference cookie may not matter. Show an unwanted action, or a requirement the product missed.`)}</p>
      ${actions([
        { label: t('action.open-sign-in', 'Open sign-in'), path: '/login', primary: true },
        { label: t('action.open-account', 'Open account'), path: '/account' }
      ])}`,
    parts: [
      { id: 'cookieHeader', source: 'manual', label: t('cookies.part.cookieHeader', 'I read Set-Cookie and the session flags are missing') },
      { id: 'cookieScript', source: 'manual', label: t('cookies.part.cookieScript', 'Page script could read fn_session') }
    ]
  },
  {
    id: 'signin',
    group: t('group.signing-in', 'Signing in'),
    title: t('signin.title', 'What the sign-in tells you'),
    html: `<h1>${t('signin.title', `What the sign-in tells you`)}</h1>
      ${owasp(t('signin.owasp.name', 'User enumeration and no brute-force protection'), t('signin.owasp.category', 'A07 Authentication Failures'))}
      <p>${t('signin.intro.p1', `A sign-in form has one job: let the right person in. Everything else it does is a gift to someone guessing. Two things to test on every sign-in form are what it says when you fail, and what it does when you fail many times.`)}</p>
      ${signinDiagram()}
      <div class="alert question"><strong>${t('lesson.question', 'Question.')}</strong> ${t('signin.intro.question1', `Someone has a list of a thousand email addresses and no passwords. What would they like the sign-in form to tell them?`)}</div>
      ${answer(t('signin.intro.answer1', '<p>Which of those addresses have an account. That shortens the list to people worth attacking, and the answer can be private in itself: an account at a clinic, a dating site, or a union. If the form also never slows down, they can then try common passwords against just those names.</p>'))}
      <h2>${t('signin.the-bugs.heading', `The bugs`)}</h2>
      <p>${t('signin.the-bugs.p1', `Field Notes answers a failed sign-in in two different ways. A username that does not exist gets “There is no account with that username.” A real username with the wrong password gets “Wrong password.” Anyone can use that difference to find out who has an account. This is usually called <strong>user enumeration</strong>.`)}</p>
      <p>${t('signin.the-bugs.p2', `In this notebook the form accepts as many guesses as you send. There is no delay, no lockout, and no captcha.`)}</p>
      ${tryYourself(`      <ol>
        <li>${t('signin.how-to-see-it.li1', `Sign out. Sign in as <code>debbie</code> with any password. Read the message.`)}</li>
        <li>${t('signin.how-to-see-it.li2', `Sign in as <code>ada</code> with a wrong password. Read the message. The two different messages are the finding. Compare the status code and the size of the two responses in Network too. Here both are 401, so only the text differs. On other products, compare the response time across several similar attempts. One slow reply can be the network, a cache, or a heavier password check.`)}</li>
        <li>${t('signin.how-to-see-it.li3', `Send a wrong password for <code>ada</code> at least five times. Each failure is a 401 and the form comes back.`)}</li>
        <li>${t('signin.how-to-see-it.li4', `Then send the right password. It works immediately. Those five failures did not block a correct password.`)}</li>
      </ol>
      <p>${t('signin.how-to-see-it.p1', `Here, five failures are enough to finish the exercise. On another product, report what you saw within the agreed limits: spacing, count, response time, any challenge, and a <code>429</code> or <code>Retry-After</code> if one appears. That does not prove there is no protection. Ask how the limit is meant to work.`)}</p>`)}

      <h2>${t('signin.why-it-matters.heading', `Why it matters`)}</h2>
      <p>${t('signin.why-it-matters.p1', `Enumeration turns “guess a username and a password” into “guess a password.” No limit turns “guess a password” into “try the ten thousand most common ones” (a tool such as <code>ffuf</code> does this). Together they are how ordinary accounts are taken over. The same questions apply to password reset and registration: “we sent you an email” and “that email is not registered” enumerate just as well.`)}</p>
      <h2>${t('signin.false-positives.heading', `False positives`)}</h2>
      <p>${t('signin.false-positives.p1', `Some products keep “no such account” because it helps real people. Report it and let them choose. A limit may count only wrong passwords, allow more than five, or reset after a while. It may apply per account, address, device, or risk. A shared address makes an address limit hit sooner for other people on it. A correct password still working does not prove guessing is unlimited. Lockout has its own problem: anyone can lock a known user out on purpose.`)}</p>
      ${actions([
        { label: t('action.open-sign-in', 'Open sign-in'), path: '/login', primary: true }
      ])}`,
    parts: [
      { id: 'enumeration', source: 'server', label: t('signin.part.enumeration', 'Failed sign-ins for a real and an unknown username were compared') },
      { id: 'rate', source: 'server', label: t('signin.part.rate', 'Five failures did not stop a later sign-in') }
    ]
  },
  {
    id: 'logout',
    group: t('group.signing-in', 'Signing in'),
    title: t('logout.title', 'A session that outlives sign-out'),
    html: `<h1>${t('logout.title', `A session that outlives sign-out`)}</h1>
      ${owasp(t('logout.owasp.name', 'Session not invalidated on logout'), t('logout.owasp.category', 'A07 Authentication Failures'))}
      <p>${t('logout.intro.p1', `A session cookie is a claim ticket. The server keeps the list of valid tickets. Signing out should cross the ticket off that list, so the value is worthless even to someone who copied it. Deleting the cookie in the browser only hides the ticket from this one browser.`)}</p>
      ${logoutDiagram()}
      <div class="alert question"><strong>${t('lesson.question', 'Question.')}</strong> ${t('logout.intro.question1', `Ada signs out on a shared computer at the rehearsal space. Someone had already copied her cookie value. What should that value be worth now?`)}</div>
      ${answer(t('logout.intro.answer1', '<p>Nothing. After sign-out the server should reject it. If the value still works, sign-out only protects Ada from the next person who uses this browser. It does not protect her from someone who already copied the cookie from a log, a screenshot, a proxy, or a script.</p>'))}
      <h2>${t('logout.the-bug.heading', `The bug`)}</h2>
      <p>${t('logout.the-bug.p1', `Field Notes answers <code>POST /logout</code> with <code>Set-Cookie: fn_session=; Max-Age=0</code>. The browser obeys and forgets the cookie. The server keeps the session in its list. Anyone who sends the old value is signed in as Ada again.`)}</p>
      ${tryYourself(`      <ol>
        <li>${t('logout.how-to-see-it.li1', `Sign in as Ada. In the Field Notes tab, open the Console and run <code>document.cookie</code>. Copy the value after <code>fn_session=</code>. In a real product you can also read it from the Cookie header of any request in Network.`)}</li>
        <li>${t('logout.how-to-see-it.li2', `Sign out. In Network, open the <code>POST /logout</code> response and read its <code>Set-Cookie</code>. That header is the only part of sign-out you can see.`)}</li>
        <li>${t('logout.how-to-see-it.li3', `Reload. Field Notes shows you as signed out. In the Console, put the old value back: <code>document.cookie = "fn_session=PASTE-THE-VALUE; path=/"</code>`)}</li>
        <li>${t('logout.how-to-see-it.li4', `Reload again. Ada’s notes are back, without a password. The server accepted a session she had ended.`)}</li>
      </ol>
      <p>${t('logout.how-to-see-it.p1', `Reading the value with <code>document.cookie</code> works here only because the cookie is not HttpOnly. That was the finding in the cookie lesson. When a cookie is HttpOnly, copy the value from the Cookie header of a request in Network, or from the Application tab, where you can also paste it back. Or use Copy as cURL on a request from before sign-out and run it again afterwards. The cURL command carries the old Cookie header with it.`)}</p>`)}

      <h2>${t('logout.why-it-matters.heading', `Why it matters`)}</h2>
      <p>${t('logout.why-it-matters.p1', `Session values leak. They show up in proxy logs, shared screenshots, support tickets, and browser extensions. They also leak through bugs such as the script injection later in this course. Sign-out, a password change, and “sign out everywhere” are how a person takes the account back. If the server never ends the session, none of those help. Test each one the same way: copy the value, perform the action, send the value again. Also ask how long an idle session lives. A session that never times out stays useful for anyone who copied the value.`)}</p>
      <p>${t('logout.why-it-matters.p2', `A related check is the start of the session. The value should be new every time someone signs in, and again when their rights change. If the server keeps a value it handed out before sign-in, an attacker who planted that value in the victim’s browser shares the session once the victim signs in. This is called session fixation. Field Notes passes this one: it sets <code>fn_session</code> only at sign-in, with a new random value each time. Sign in twice and compare the values to see it.`)}</p>
      <h2>${t('logout.false-positives.heading', `False positives`)}</h2>
      <p>${t('logout.false-positives.p1', `Some products use self-contained tokens that cannot be revoked until they expire. That is a design choice with a known cost. Ask how long the token lives, and whether there is a deny list. A session that stops working a few seconds later, after a cache expires, is a weaker finding. It is not the same as a session that never ends.`)}</p>
      ${actions([
        { label: t('action.open-sign-in', 'Open sign-in'), path: '/login', primary: true },
        { label: t('action.open-adas-notes', 'Open Ada’s notes'), path: '/' }
      ])}`,
    parts: [
      { id: 'logoutReuse', source: 'server', label: t('logout.part.logoutReuse', 'A session was accepted again after its owner signed out') }
    ]
  },
  {
    id: 'redirect',
    group: t('group.signing-in', 'Signing in'),
    title: t('redirect.title', 'A sign-in that sends you anywhere'),
    html: `<h1>${t('redirect.title', `A sign-in that sends you anywhere`)}</h1>
      ${owasp(t('redirect.owasp.name', 'Open redirect'), t('redirect.owasp.category', 'A01 Broken Access Control'), t('redirect.owasp.also', 'Open redirect is listed there as CWE-601'))}
      <p>${t('redirect.intro.p1', `When you open a page that needs a sign-in, many web sites remember where you were going. After signing in it sends you there. The address is usually carried in a parameter such as <code>next</code>, <code>returnUrl</code>, <code>redirect</code>, or <code>continue</code>. The parameter comes from the request, so anyone can write it. The server has to check that the address is one of its own pages before it sends the browser there.`)}</p>
      ${redirectDiagram()}
      <div class="alert question"><strong>${t('lesson.question', 'Question.')}</strong> ${t('redirect.intro.question1', `Someone sends Ada a link. It starts with the real Field Notes address, and she signs in on the real Field Notes page. Where does she end up, and what might that page ask her for?`)}</div>
      ${answer(t('redirect.intro.answer1', '<p>Wherever <code>next</code> says. If that is a copy of Field Notes on another domain, saying “Your session expired, please sign in again,” many people type the password a second time. Every check she was taught to do passed: the link and the sign-in page were real. The redirect lends the trusted address to someone else’s page.</p>'))}
      <h2>${t('redirect.the-bug.heading', `The bug`)}</h2>
      <p>${t('redirect.the-bug.p1', `Open a page that needs sign-in while you are signed out, and Field Notes sends you to <code>/login?next=…</code> with the page you wanted. The sign-in form carries <code>next</code> in a hidden field. After a correct password, Field Notes answers <code>302</code> with <code>Location</code> set to that value, whatever it is. If you are already signed in, <code>/login?next=…</code> forwards you at once. Nothing checks that the address belongs to Field Notes.`)}</p>
      ${tryYourself(`      <ol>
        <li>${t('redirect.how-to-see-it.li1', `Sign out. With Network open, open Ada’s note 1 with the button below. You land on the sign-in page, and in network history you can see that the login path ends with <code>?next=%2Fnotes%2F1</code>. That is the slash-encoded path to the note.`)}</li>
        <li>${t('redirect.how-to-see-it.li2', `Sign in as Ada. Select the POST <code>login</code> request. The Payload has a <code>next</code> field, and the response is <code>302</code> with request header <code>Location: /notes/1</code>. That is the feature working.`)}</li>
        <li>${t('redirect.how-to-see-it.li3', `Now give it another site. Use “Open the redirect” below. It opens <code>/login?next=https://example.com</code> in a new tab. Because you are signed in, Field Notes forwards you straight to example.com. In Network, the <code>login</code> request is a 302 and its <code>Location</code> names the other site. That header is the finding, even if the other site does not load on your network.`)}</li>
        <li>${t('redirect.how-to-see-it.li4', `Sign out and use the same button. Sign in on the real Field Notes form, and you end up on example.com. That is the path a victim would take. Inside Field Notes you may see the sign-in sent twice. The page first tries to load the next page in the background, and when the other site refuses, it submits the form the ordinary way.`)}</li>
      </ol>
      <p>${t('redirect.how-to-see-it.p1', `On a product you test, look for the parameter in the address bar after you are sent to sign-in, and in sign-out, language, and “back” links. Try a full address on another site, then the forms a weak filter often misses: <code>//example.com</code> (no scheme, still another site), <code>https:example.com</code>, and <code>/\\example.com</code>. If the value lands in a link or in script rather than in the <code>Location</code> header, <code>javascript:alert(1)</code> is a probe. It runs only when the sink, the quoting, the browser, the content security policy, and any required click line up.`)}</p>`)}
      ${actions([
        { label: t('action.open-note-1', 'Open note 1'), path: '/notes/1', primary: true },
        { label: t('action.open-the-redirect', 'Open the redirect'), path: '/login?next=https://example.com', blank: true }
      ])}
      <h2>${t('redirect.why-it-matters.heading', `Why it matters`)}</h2>
      <p>${t('redirect.why-it-matters.p1', `Open redirects are mostly used for phishing, because the first part of the link is genuine. They are also a step in bigger chains. A sign-in system that sends a token to the <code>next</code> address hands the token to the other site, and a server that only fetches “its own” URLs can be walked off the site through a redirect. Prefer an id that maps to known pages, or the framework’s safe-redirect helper. If you check the URL yourself, parse it the way the browser will and confirm the origin. A leading slash is not enough.`)}</p>
      <h2>${t('redirect.false-positives.heading', `False positives`)}</h2>
      <p>${t('redirect.false-positives.p1', `Some products redirect to a fixed list of partner sites on purpose. That is fine if you cannot add your own. A redirect that only works for your own session, and only to a path on the same site, is not a finding. A parameter that is ignored is not either. Read the <code>Location</code> header before you report. Scanners often flag the parameter name alone.`)}</p>`,
    parts: [
      { id: 'openRedirect', source: 'server', label: t('redirect.part.openRedirect', 'After sign-in, Field Notes sent someone to another site') }
    ]
  },
  {
    id: 'access',
    group: t('group.who-is-allowed', 'Who is allowed'),
    title: t('access.title', 'A number is not a permission'),
    html: `<h1>${t('access.title', `A number is not a permission`)}</h1>
      ${owasp(t('access.owasp.name', 'IDOR / BOLA'), t('access.owasp.category', 'A01 Broken Access Control'))}
      <p>${t('access.intro.p1', `Signing in answers “who is this?” Opening a note needs a second answer: “may this person have this object?” The server has to ask that on every request, using the identity from the session and the rule for the object. The address is a request. A hidden button is a picture of a request. The rule is the comparison.`)}</p>
      ${accessDiagram()}
      <div class="alert question"><strong>${t('lesson.question', 'Question.')}</strong> ${t('access.intro.question1', `The server answered. What did it fail to compare?`)}</div>
      ${answer(t('access.intro.answer1', '<p>The owner of the note (Ben) with the person in the session (Ada). It checked that someone was signed in, which is authentication. It never checked whether that person may have this object, which is authorization.</p>'))}
      <h2>${t('access.the-bug.heading', `The bug`)}</h2>
      <p>${t('access.the-bug.p1', `The home page asks for the signed-in person’s notes, so Ada sees notes 1 and 3. The page for one note loads that id and returns it. It never compares the owner with the session. Any signed-in person who requests <code>/notes/2</code> receives Ben’s draft. <code>GET /api/notes/2</code> does the same. Ben can open Ada’s notes by id as well. The word Private is only text stored on the row. The server does not enforce it.`)}</p>
      ${tryYourself(`      <ol>
        <li>${t('access.how-to-see-it.li1', `This section requires that you use the "app only" (default http://127.0.0.1:6901/) Sign in as Ben and open note 2. This is the owner’s view. Sign out.`)}</li>
        <li>${t('access.how-to-see-it.li2', `Sign in as Ada. Her list does not contain that note. Change the address to <code>/notes/2</code>.`)}</li>
        <li>${t('access.how-to-see-it.li3', `The response is 200 and the body is Ben’s draft: “I haven’t told Ada I’m leaving the band.” In Network the request is a normal GET with Ada’s cookie. The request does not carry a permission. The server never checked ownership.`)}</li>
        <li>${t('access.how-to-see-it.li4', `Optional, and closer to a real test. Use two separate browsers or one incognito window, Ben in one and Ada in the other. Copy the address of note 2 from Ben’s window into Ada’s. You use the real address instead of typing the id.`)}</li>
      </ol>
      <p>${t('access.how-to-see-it.p1', `On a product you were asked to test, repeat this for every id you can see, including ids that appear only in an API response. POST, PUT, PATCH, and DELETE are the same question with a body: send them with the other person’s session in a second browser.`)}</p>`)}

      <h2>${t('access.why-it-matters.heading', `Why it matters`)}</h2>
      <p>${t('access.why-it-matters.p1', `This is broken access control, number one on the OWASP Top 10. When the object is picked by an id in the request, it is often called IDOR (insecure direct object reference) or BOLA (broken object level authorization). The draft is a resignation Ben has not shared. The same mistake on a real system exposes other people’s invoices, messages, or staff actions. The interface often looks fine, because the interface never offers the button.`)}</p>
      <h2>${t('access.false-positives.heading', `False positives`)}</h2>
      <p>${t('access.false-positives.p1', `Plenty of data is meant for every signed-in person, or for anyone. If the product calls the note shared, seeing it is expected. Here the note is marked private, it is absent from Ada’s list, and her session can still read it.`)}</p>
      ${actions([
        { label: t('action.open-note-2', 'Open note 2'), path: '/notes/2', primary: true },
        { label: t('action.open-adas-notes', 'Open Ada’s notes'), path: '/' },
        { label: t('action.open-the-note-api', 'Open the note API'), path: '/api/notes/2', blank: true }
      ])}`,
    parts: [{ id: 'idor', source: 'server', label: t('access.part.idor', 'A signed-in person opened someone else’s note') }]
  },
  {
    id: 'client',
    group: t('group.who-is-allowed', 'Who is allowed'),
    title: t('client.title', 'The screen is not the server'),
    html: `<h1>${t('client.title', `The screen is not the server`)}</h1>
      ${owasp(t('client.owasp.name', 'Client-side validation bypass and mass assignment'), t('client.owasp.category', 'A01 Broken Access Control'), t('client.owasp.also', 'Checks done only in the browser are also listed under A06 Insecure Design, and accepting extra fields (mass assignment) under A08 Software or Data Integrity Failures'))}
      <p>${t('client.intro.p1', `The browser can help someone fill in a form. The rule has to live where the request is accepted. Anyone can edit the page, or skip the page and send the request.`)}</p>
      ${clientDiagram()}
      <div class="alert question"><strong>${t('lesson.question', 'Question.')}</strong> ${t('client.intro.question1', `Which of the two results changes what a person is allowed to do?`)}</div>
      ${answer(t('client.intro.answer1', '<p>The role. A long name is untidy and may break a layout. <code>role=admin</code> gives an ordinary account the staff console, with every user’s email address. Same mistake, very different severity.</p>'))}
      <h2>${t('client.the-bug.heading', `The bug`)}</h2>
      <p>${t('client.the-bug.p1', `The display name field says it allows 20 characters. That limit is an attribute on the input. The server stores the string it receives. The same save also accepts a <code>role</code> field the form never shows. The value <code>admin</code> makes the notebook treat the account as staff, and a Staff link appears in the bar.`)}</p>
      ${tryYourself(`      <ol>
        <li>${t('client.how-to-see-it.li1', `Sign in as Ada and open Profile. Try to type a display name longer than 20 characters. The field stops you. That stop is the browser.`)}</li>
        <li>${t('client.how-to-see-it.li2', `Remove the limit and send a longer name. In Elements, delete <code>maxlength</code> on the input and save. Or save once normally, then resend <code>POST /profile</code> with a longer <code>displayName</code> in the body, as shown in “Your browser’s tools.” The profile page shows the long name. The name in the corner may end in an ellipsis so the bar does not grow. Read the profile text, not the corner.`)}</li>
        <li>${t('client.how-to-see-it.li3', `Send a role. How would you guess the field name? Here the page itself says “Role: member”, and real APIs often return such fields in JSON. Right-click the name edit box and select <code>Inspect</code>. Right-click the code in Elements, select <code>Edit as HTML</code>, and add <code>&lt;input name="role" value="admin"&gt;</code> inside the form. A role appears on the page and if you save the form, a Staff link appears in the bar. Open it. This can also be done by tampering the request and add <code>&amp;role=admin</code> to the POST body.`)}</li>
      </ol>
      <p>${t('client.how-to-see-it.p1', `Before you send the role, try the staff page directly as an ordinary member. Copy its address from an admin session, or guess it from the link. Here <code>/admin</code> answers 403, so that check works. The weakness is the save that lets you become an admin. On a product you test, always try admin addresses and admin API calls with an ordinary account. A hidden link is not a check.`)}</p>
      <p>${t('client.how-to-see-it.p2', `The long name affects the signed-in layout. The role lets that account open a list of everyone else, including email addresses. Same kind of mistake, different severity. Write them up separately if you report them.`)}</p>`)}
      ${actions([{ label: t('action.open-profile', 'Open profile'), path: '/profile', blank: true, primary: true }])}
      <h2>${t('client.why-it-matters.heading', `Why it matters`)}</h2>
      <p>${t('client.why-it-matters.p1', `Front-end validation is a convenience. Request tampering is how you test the rule you were shown. Extra fields are the same family as a missing authorization check: the server trusted the shape of the form. People often call the extra-field version mass assignment.`)}</p>
      <h2>${t('client.false-positives.heading', `False positives`)}</h2>
      <p>${t('client.false-positives.p1', `If the only effect is that you made your own screen awkward, say so. If the extra field changes what an account is allowed to do, that is the finding to lead with.`)}</p>`,
    parts: [
      { id: 'clientLength', source: 'server', label: t('client.part.clientLength', 'A display name longer than 20 characters was saved') },
      { id: 'clientRole', source: 'server', label: t('client.part.clientRole', 'An account role was changed to admin') }
    ]
  },
  {
    id: 'csrf',
    group: t('group.who-is-allowed', 'Who is allowed'),
    title: t('csrf.title', 'A request the form did not send'),
    html: `<h1>${t('csrf.title', `A request the form did not send`)}</h1>
      ${owasp(t('csrf.owasp.name', 'CSRF'), t('csrf.owasp.category', 'A01 Broken Access Control'), t('csrf.owasp.also', 'Cross-site request forgery is listed there as CWE-352'))}
      <p>${t('csrf.intro.p1', `Saving the display name changes state. The only secret in that request is the session cookie, and the browser attaches the cookie by itself. The save is missing a second secret. The Field Notes form would know it, and another page would not. That secret is usually called a CSRF token. A custom header that a plain form cannot set does the same job. This save has neither.`)}</p>
      ${csrfDiagram()}
      <div class="alert question"><strong>${t('lesson.question', 'Question.')}</strong> ${t('csrf.intro.question1', `Besides the cookie, what did the server require before it saved the name?`)}</div>
      ${answer(t('csrf.intro.answer1', '<p>Nothing. No token in the form, no custom header, no current password. The cookie is attached by the browser automatically, so any page that can make the browser send this request can save a name.</p>'))}
      <h2>${t('csrf.same-site-different-origin.heading', `Same site, different origin`)}</h2>
      <p>${t('csrf.same-site-different-origin.p1', `This school and Field Notes use different ports, so they are different origins. They are the same site. A site is the scheme and the registrable domain, for example <code>https://example.com</code>, so <code>app.example.com</code> and <code>www.example.com</code> are the same site. The port is not part of the site. For an address like <code>127.0.0.1</code>, the site is the address itself. A <code>SameSite=Lax</code> cookie is still sent from this panel to Field Notes. If this browser treats a missing attribute as Lax, that cookie is sent too. Look at the request.`)}</p>
      <p>${t('csrf.same-site-different-origin.p2', `A form on a completely different site is often blocked by that default. A missing token is a reason to investigate, not proof of CSRF. Check what else the server requires. Show whether a page you control can cause an unwanted action with the victim’s session. If another control stops it, describe that control. “From an arbitrary website” is a separate claim. Send that request, and write down whether the cookie went with it.`)}</p>
      ${tryYourself(`      <ol>
        <li>${t('csrf.how-to-see-it.li1', `Sign in as Ada in the notebook.`)}</li>
        <li>${t('csrf.how-to-see-it.li2', `Use the button below. It is an ordinary form on this school page. It posts a new display name to Field Notes. The notebook should show “From the school page” without you using its form. This proves CSRF from another origin on the same site, not that the attack works from an arbitrary website.`)}</li>
        <li>${t('csrf.how-to-see-it.li3', `On a product you were asked to test, you would instead look at the request: save the profile once so <code>POST /profile</code> appears in Network, open its Payload, and notice that the only fields are the ones you typed. Nothing in the body or headers is a value another page could not know. For contrast, save the player card form on the same page. Its request carries a hidden <code>csrf</code> field, and a save without the right value is refused. That is what the name form is missing. The button exists here for your convenience on this school.`)}</li>
      </ol>
      <form id="csrf-form" method="POST" target="fieldnotes" class="my-3">
        <input type="hidden" name="displayName" value="From the school page">
        <button class="btn btn-primary btn-sm" type="submit">${t('csrf.how-to-see-it.button1', `Save a name from this school page`)}</button>
      </form>
      <p>${t('csrf.how-to-see-it.p1', `If the notebook shows the sign-in page instead of the new name, the browser did not attach the session cookie. Record that too: this test did not demonstrate CSRF exploitability.`)}</p>`)}

      <h2>${t('csrf.why-it-matters.heading', `Why it matters`)}</h2>
      <p>${t('csrf.why-it-matters.p1', `If a signed-in person visits a page that sends this request with the session cookie, Field Notes carries it out. The damage is whatever the request can do. In the previous lesson, that included changing the role. A correctly validated CSRF token stops another origin from riding the session. SameSite can keep the cookie out of requests from another site, but does not protect between origins on the same site. Also look for state changes made with GET, such as a link that deletes something. Lax cookies are sent when the user opens links from other sites, so a GET that changes state is not protected by the default.`)}</p>
      <h2>${t('csrf.false-positives.heading', `False positives`)}</h2>
      <p>${t('csrf.false-positives.p1', `A request that only changes your own screen is weak. A missing token is a reason to look, not a demonstrated CSRF. A request editor can send headers the victim’s browser would not. If the server accepts only that request, you have not shown CSRF from a page. Say what you sent, whether the cookie was present, and what stopped a real page.`)}</p>`,
    parts: [{ id: 'csrf', source: 'server', label: t('csrf.part.csrf', 'A profile save arrived from outside Field Notes') }]
  },
  {
    id: 'xss',
    group: t('group.untrusted-text', 'Untrusted text'),
    title: t('xss.title', 'Text that becomes the page'),
    html: `<h1>${t('xss.title', `Text that becomes the page`)}</h1>
      ${owasp(t('xss.owasp.name', 'Reflected XSS'), t('xss.owasp.category', 'A05 Injection'), t('xss.owasp.also', 'Cross-site scripting is listed there as CWE-79'))}
      <p>${t('xss.intro.p1', `Browsers treat HTML as structure. If a person’s input is placed into the response as HTML, the browser parses it as part of the page. That is HTML injection when the tag changes what the page looks like, and it is cross-site scripting when the input can be script.`)}</p>
      <p>${t('xss.intro.p2', `A bold tag, parsed by a browser, looks like this: <b>hello</b>. The characters you will type are in the box below, as text.`)}</p>
      <pre><code>&lt;b&gt;hello&lt;/b&gt;</code></pre>
      ${xssDiagram()}
      <div class="alert question"><strong>${t('lesson.question', 'Question.')}</strong> ${t('xss.intro.question1', `Why did the word become formatted?`)}</div>
      ${answer(t('xss.intro.answer1', '<p>The server copied your characters into the HTML as they were. <code>&lt;</code> and <code>&gt;</code> are the characters that start and end a tag, so the browser read a tag. In the search box the same characters were encoded as <code>&amp;lt;</code> and <code>&amp;gt;</code>, which the browser shows as text. Encoding on output is the fix.</p>'))}
      <h2>${t('xss.the-bug.heading', `The bug`)}</h2>
      <p>${t('xss.the-bug.p1', `Search writes the query into the results heading without encoding. The same query is encoded in the search box, so the box looks ordinary while the heading does not. Note bodies are encoded. One place was missed.`)}</p>
      ${tryYourself(`      <ol>
        <li>${t('xss.how-to-see-it.li1', `Sign in and search for <code>test</code>. The heading is ordinary text.`)}</li>
        <li>${t('xss.how-to-see-it.li2', `Search with a bold tag around a word: <code>&lt;b&gt;hello&lt;/b&gt;</code>. The word is highlighted. You did not change the application. The server echoed the tags and the browser honored them.`)}</li>
        <li>${t('xss.how-to-see-it.li3', `In Network, open the response. In the heading the tags are markup. In the input’s value they are encoded as text. That comparison is the finding. The bold tag from the probe list does the same job.`)}</li>
        <li>${t('xss.how-to-see-it.li4', `Now show what that means. Search for <code>&lt;img src=x onerror="alert(document.cookie)"&gt;</code>. The image fails to load, the browser runs the <code>onerror</code> attribute, and a dialog shows <code>fn_session</code>: Ada’s session, read by text that came from the address bar. Copy the address (app only, port 6901) and you have a link that does the same to anyone signed in who opens it.`)}</li>
      </ol>
      <p>${t('xss.how-to-see-it.p1', `Start with a harmless tag like <code>&lt;b&gt;</code>. It proves the text is parsed as HTML without running anything, which is the right first step on a shared system. The script step is the impact. In a report, <code>alert</code> is only the proof. A real attacker would send <code>document.cookie</code> to their own server instead of showing it. Event attributes such as <code>onerror</code> and <code>onmouseover</code> are often a better test than a <code>&lt;script&gt;</code> element, because they also work where script elements are ignored or filtered.`)}</p>
      <p>${t('xss.how-to-see-it.p2', `This result is reflected: it comes back to the person who sent it, and anyone you can give the link to. Text that is saved and shown to the next person is stored, which is usually more serious. That is the next lesson. Note bodies are encoded, so the note page is the safe pattern. Compare view-source of a note with the search response if you want to see the difference in the bytes.`)}</p>
      <p>${t('xss.how-to-see-it.p3', `DOM-based means the unsafe step happens in the page’s own script, for example with <code>innerHTML</code>. Stored and reflected describe how the input reaches someone. A bug can be more than one of these, and the text can also appear in the response, so check both the response and the Elements tab. The right encoding still depends on where the text lands: between tags, in an attribute, in a URL, or inside a script.`)}</p>`)}

      <h2>${t('xss.why-it-matters.heading', `Why it matters`)}</h2>
      <p>${t('xss.why-it-matters.p1', `The application can no longer tell its own page from a user’s text. Script in that spot runs as the victim. Together with a session cookie that script can read, the same bug is a stolen sign-in.`)}</p>
      <h2>${t('xss.false-positives.heading', `False positives`)}</h2>
      <p>${t('xss.false-positives.p1', `If the text comes back encoded, the page treated it as text. A scanner that only sent the payload has not shown a bug. If the result stays in your own session and you cannot hand the link to anyone else, say that. The search result in this school can be handed over as a link.`)}</p>
      ${actions([{ label: t('action.open-search', 'Open search'), path: '/search', primary: true }])}`,
    parts: [{ id: 'xss', source: 'server', label: t('xss.part.xss', 'A search contained HTML and came back in the page') }]
  },
  {
    id: 'stored',
    group: t('group.untrusted-text', 'Untrusted text'),
    title: t('stored.title', 'Text that waits for the next person'),
    html: `<h1>${t('stored.title', `Text that waits for the next person`)}</h1>
      ${owasp(t('stored.owasp.name', 'Stored XSS'), t('stored.owasp.category', 'A05 Injection'), t('stored.owasp.also', 'Cross-site scripting is listed there as CWE-79'))}
      <p>${t('stored.intro.p1', `Reflected text comes back to whoever sent it. Stored text is saved first and shown later, to whoever opens the page. The attacker does not need to send anyone a link. They save once, and every viewer runs into it.`)}</p>
      ${storedDiagram()}
      <div class="alert question"><strong>${t('lesson.question', 'Question.')}</strong> ${t('stored.intro.question1', `Ada’s display name appears on several pages. Which pages do you have to check, and as whom?`)}</div>
      ${answer(t('stored.intro.answer1', '<p>Every page that shows the name, and as someone other than Ada. Encoding is decided where the text is written into HTML, not where it is saved, so one page can be safe and another not. Testing only your own profile tells you what you see, not what the rest of the band sees.</p>'))}
      <h2>${t('stored.the-bug.heading', `The bug`)}</h2>
      <p>${t('stored.the-bug.p1', `The display name is encoded on the profile page and in the bar at the top. The Band page lists every member by display name and writes the names into the HTML as they are. A tag in Ada’s name becomes part of the page Ben sees.`)}</p>
      ${tryYourself(`      <ol>
        <li>${t('stored.how-to-see-it.li1', `Sign in as Ada. On Profile, set the display name to <code>&lt;b&gt;Ada&lt;/b&gt;</code> and save. The profile page and the bar show the tags as text. So far it looks safe.`)}</li>
        <li>${t('stored.how-to-see-it.li2', `Open Band. Ada’s name is now in bold text. That is already a signal: the same stored text is handled differently on this page.`)}</li>
        <li>${t('stored.how-to-see-it.li3', `Open a private window, go to Field Notes, and sign in as Ben. Open Band. Ben’s page shows Ada’s name with formatting. Ada’s text is now markup in someone else’s session.`)}</li>
        <li>${t('stored.how-to-see-it.li4', `In Network, open Ben’s response for <code>/band</code> and find the name. The tags are there as markup, not encoded.`)}</li>
        <li>${t('stored.how-to-see-it.li5', `Now make it hurt. Sign in as Ada again and set the display name to <code>&lt;b onmouseover="alert(document.cookie)"&gt;Ada&lt;/b&gt;</code>. That is longer than 20 characters, so remove the limit first, as in “The screen is not the server.” On Band the name looks almost normal. In Ben’s window, move the mouse over it. The dialog shows Ben’s <code>fn_session</code>. Ada’s saved text just read Ben’s session, and Ben only pointed at a name.`)}</li>
      </ol>
      <p>${t('stored.how-to-see-it.p1', `When you are done, set Ada’s name back so later lessons are easier to read.`)}</p>
      <p>${t('stored.how-to-see-it.p2', `The CSRF lesson showed that another page can save Ada’s name for her. Put the two together and a page Ada visits can plant markup that every band member then sees. Chains like that are why a finding’s severity depends on the other findings.`)}</p>`)}

      <h2>${t('stored.why-it-matters.heading', `Why it matters`)}</h2>
      <p>${t('stored.why-it-matters.p1', `A script in a stored field can run for each person who views it, including staff who open pages full of user data. Here it ran as Ben, who only had to point at the name. Ask who is reached, what they must do, what they can access, and which control is missing. Stored is often worse than reflected for those reasons, not only because it was saved. Layout-only markup is not automatically a vulnerability.`)}</p>
      <h2>${t('stored.false-positives.heading', `False positives`)}</h2>
      <p>${t('stored.false-positives.p1', `Seeing your own markup on your own page is weaker evidence, though worth noting. Some fields are meant to allow formatting, like a rich-text note. Then the question becomes which tags survive: formatting is a feature, script and event attributes are the bug. A display name has no reason to be HTML.`)}</p>
      ${actions([
        { label: t('action.open-profile', 'Open profile'), path: '/profile', primary: true },
        { label: t('action.open-band', 'Open Band'), path: '/band' }
      ])}`,
    parts: [{ id: 'storedXss', source: 'server', label: t('stored.part.storedXss', 'Someone else opened a page with markup from a display name') }]
  },
  {
    id: 'sqli',
    group: t('group.untrusted-text', 'Untrusted text'),
    title: t('sqli.title', 'Text that becomes a query'),
    html: `<h1>${t('sqli.title', `Text that becomes a query`)}</h1>
      ${owasp(t('sqli.owasp.name', 'SQL injection'), t('sqli.owasp.category', 'A05 Injection'), t('sqli.owasp.also', 'SQL injection is listed there as CWE-89. The error page that shows the command is A10 Mishandling of Exceptional Conditions'))}
      <p>${t('sqli.intro.p1', `The search box has a second life on the server. Field Notes builds a SQL command by gluing the query into the text it sends to the database. The database cannot tell the command from the data. The safe pattern is a parameter: the command stays fixed, and the text is a value. This search does not do that.`)}</p>
      <p>${t('sqli.intro.p2', `Before your text is inserted, the command has this shape. The <code>1</code> stands for Ada, taken from the session.`)}</p>
      <pre><code>SELECT ... FROM notes n JOIN users u ON u.id = n.owner_id
WHERE n.owner_id = 1 AND (n.title LIKE '%YOUR TEXT%'
  OR n.body LIKE '%YOUR TEXT%')</code></pre>
      ${sqlDiagram()}
      <h2>${t('sqli.the-bug.heading', `The bug`)}</h2>
      <p>${t('sqli.the-bug.p1', `A single quote breaks out of the string the database was reading. The page then shows you the error, including the command. A longer value, written for this exact command, closes the condition and makes it true for every row, so Ada’s search returns Ben’s note.`)}</p>
      ${tryYourself(`      <ol>
        <li>${t('sqli.how-to-see-it.li1', `Search for <code>leaving</code> as Ada. Ben’s sentence is absent. The owner filter is doing its job.`)}</li>
        <li>${t('sqli.how-to-see-it.li2', `Search for <code>test'</code>. The page fails and shows the database message and the command, with your text in it. Seeing the command is strong evidence here. On another product, an error that only contains your text is a lead. It does not always prove the text changed the SQL.`)}</li>
        <li>${t('sqli.how-to-see-it.li3', `If you are up for a difficult challenge, try to make a search that will make the condition true for every note, hints below. Easier is to send error message in the application to an LLM.`)}</li>
      </ol>
      ${answer(t('sqli.how-to-see-it.answer1', '<p>Your text lands inside <code>\'%…%\'</code>, which is inside a parenthesis that starts <code>(n.title LIKE</code>. To get out, you have to end the quoted text and then close the parenthesis.</p>'), t('sqli.how-to-see-it.answer1.summary', 'Hint 1: where does your text land?'))}
      ${answer(t('sqli.how-to-see-it.answer2', '<p>After you have closed the quote and the parenthesis, add a condition that is always true, joined with <code>OR</code>. Then everything left on the line has to be ignored, including the quote the page adds at the end. In SQL, <code>--</code> starts a comment.</p>'), t('sqli.how-to-see-it.answer2.summary', 'Hint 2: what goes after it?'))}
      ${answer(t('sqli.how-to-see-it.answer3', `<pre><code>%' ) OR 1=1 --</code></pre>
      <p>The quote ends the quoted text, the parenthesis closes the one the page opened, <code>OR 1=1</code> is true for every note, and <code>--</code> comments out the rest of the line. The command becomes “notes owned by Ada and matching anything, <em>or</em> any note at all.” The result includes “I haven’t told Ada I’m leaving.”</p><p>Field Notes uses SQLite. In MySQL, <code>--</code> has to be followed by a space, so end the value with <code>-- </code> or <code>#</code> there.</p>`), t('sqli.how-to-see-it.answer3.summary', 'Show a value that works'))}
      <p>${t('sqli.how-to-see-it.p1', `When you do not yet know the technology, a single quote is the right first probe. You are looking for an error, a changed result, or a delay. The probe list in Reference at the end of the school is a short set to carry. Stop when you have a signal. You do not need a scanner for this one.`)}</p>
      <p>${t('sqli.how-to-see-it.p2', `Be careful in shared environments. The same text can end up in an UPDATE or a DELETE, where <code>OR 1=1</code> can make every row change or be deleted. Start with a simple probe, such as a quote, but do not assume it is harmless. Agree with the team on what you may test before you go further.`)}</p>`)}

      <h2>${t('sqli.why-it-matters.heading', `Why it matters`)}</h2>
      <p>${t('sqli.why-it-matters.p1', `The error tells the next person how the query is built. The second value shows the practical result: a search filter is a weak access-control boundary when the person searching can change the command. On other stacks the same class of bug reads and writes data the interface never offers.`)}</p>
      <h2>${t('sqli.false-positives.heading', `False positives`)}</h2>
      <p>${t('sqli.false-positives.p1', `Scanners report injection often, including where the quote was only encoded. An error that contains your text is a lead. A changed result, or a command you can see your text breaking, confirms it. Injection can also be blind: no error and no extra rows, but a difference you can repeat, including a delay measured more than once. If you are not sure yet, call it unresolved. A handled message that still leaks the command is its own, smaller finding.`)}</p>
      ${actions([{ label: t('action.open-search', 'Open search'), path: '/search', primary: true }])}`,
    parts: [{ id: 'sqli', source: 'server', label: t('sqli.part.sqli', 'A search broke the query or returned someone else’s note') }]
  },
  {
    id: 'data',
    group: t('group.what-the-browser-was', 'What the browser was given'),
    title: t('data.title', 'More than the screen shows'),
    html: `<h1>${t('data.title', `More than the screen shows`)}</h1>
      ${owasp(t('data.owasp.name', 'Excessive data exposure and secrets in client code'), t('data.owasp.category', 'A01 Broken Access Control'), t('data.owasp.also', 'Exposing sensitive data, and secrets in source code, are both listed there. A key that the server accepts would also be A07 Authentication Failures (hard-coded credentials)'))}
      <p>${t('data.intro.p1', `The screen is a view. The response is the data. They diverge all the time, and the browser cannot keep a secret from the person using it.`)}</p>
      ${dataDiagram()}
      <div class="alert question"><strong>${t('lesson.question', 'Question.')}</strong> ${t('data.intro.question2', `The filter shows Ada two titles. What did the notes response already contain?`)}</div>
      ${answer(t('data.intro.answer2', '<p>Every note’s title and body, including Ben’s private draft, the private flag, and every owner’s email. The script kept Ada’s rows and skipped the rest. The rows it skipped were already in the browser.</p>'))}
      <h2>${t('data.the-api.heading', `The API`)}</h2>
      <p>${t('data.the-api.p1', `The home page lists your notes. The filter box does something lazy that shows up in real applications: it downloads a larger JSON document and then decides what to display. The document is <code>/api/notes</code>. It includes every note’s body, the private flag, and the owner’s email. The script discards the rows that are not yours. Discarding them in the browser means they already arrived.`)}</p>
      ${tryYourself(`      <ol>
        <li>${t('data.how-to-see-it.li1', `Sign in as Ada and open Network. Turn on Keep log (Firefox: Persist Logs) if requests disappear when the page changes.`)}</li>
        <li>${t('data.how-to-see-it.li2', `Click the filter box on the home page. Select the <code>notes</code> request and read the response. Compare it with the two titles on the screen. Ben’s body and email are in the JSON.`)}</li>
      </ol>`)}
      <h2>${t('data.the-script.heading', `The script`)}</h2>
      <p>${t('data.the-script.p1', `Stay in that list. The notes document is one response in it. A script is a response too, and the screen may never draw it. Every page loads <code>/app/config.js</code>. It sets a property named <code>apiKey</code>. The value looks like a credential. That look is a lead.`)}</p>
      <p>${t('data.the-script.p2', `A lead becomes a finding when a request sends the value and the server behaves differently without it, or with a wrong one. The notes request is the call to check first. On a product you were asked to test, find that request before you call the string live or unused. Some keys are meant to be in the page. What matters is whether exposure allows access, spending, or other misuse. Do not try the value against other services without permission.`)}</p>
      ${tryYourself(`      <ol start="3">
        <li>${t('data.how-to-see-it.li4', `Open <code>config.js</code> from that same list, or follow the script address from view-source. Read the <code>apiKey</code> value. Select the notes request again and look through its address and request headers for that value. It is not there, and the response is still the notes. This call does not send the key. You have not shown that the key opens anything.`)}</li>
      </ol>`, { heading: false })}
      <p>${t('data.how-to-see-it.p3', `Searching the loaded files for <code>key</code>, <code>secret</code>, and <code>token</code> is the same habit by hand. An assistant or a secrets scanner will do it faster. You still decide whether a request sends the string, and whether a wrong value is refused.`)}</p>
      <p>${t('data.how-to-see-it.p2', `Field Notes does not publish a source map. On a product you test, a script may come with a <code>.map</code> file, or a <code>sourceMappingURL</code> comment at the end, that restores the original source, including comments. Leaving source maps out of production is good hygiene. It is not a serious finding by itself, because the minified script can already be read. It matters when a comment reveals something sensitive.`)}</p>

      <h2>${t('data.why-it-matters.heading', `Why it matters`)}</h2>
      <p>${t('data.why-it-matters.p2', `Emails and a private draft in an API are excessive data. They are also a map for the access-control lesson: ids the interface never showed. A value in a script has already been given to every visitor, because the browser belongs to the person using it. The serious version is a request the server refuses without that value. The notes call is not that request, so write the draft and the emails first. Record the string, and record the check.`)}</p>
      <h2>${t('data.false-positives.heading', `False positives`)}</h2>
      <p>${t('data.false-positives.p2', `Some keys are meant to be published, or they expired years ago. Say whether a request sends the value, and whether a wrong value is refused. A name that looks internal is not automatically sensitive. In the notes response, the email and the private body are sensitive.`)}</p>
      ${actions([
        { label: t('action.open-the-home-page', 'Open the home page'), path: '/', primary: true },
        { label: t('action.open-config-js', 'Open config.js'), path: '/app/config.js', blank: true },
        { label: t('action.open-the-notes-api', 'Open the notes API'), path: '/api/notes', blank: true }
      ])}`,
    parts: [
      { id: 'apiData', source: 'server', label: t('data.part.apiData', 'The notes API was fetched') },
      { id: 'secrets', source: 'manual', label: t('data.part.secrets', 'I found the key and saw this notes request succeed without it') }
    ]
  },
  {
    id: 'quick',
    group: t('group.what-the-browser-was', 'What the browser was given'),
    title: t('quick.title', 'An old library and a loud crash'),
    html: `<h1>${t('quick.title', `An old library and a loud crash`)}</h1>
      ${owasp(t('quick.owasp.name', 'Vulnerable component and verbose errors'), t('quick.owasp.category', 'A03 Software Supply Chain Failures (the library) and A10 Mishandling of Exceptional Conditions (the crash)'))}
      <p>${t('quick.intro.p1', `These are smaller than a stolen note, and they are the kind automated scans are built to catch. You should be able to confirm each one without the scan.`)}</p>
      ${tryYourself(`<h2>${t('quick.an-old-library.heading', `An old library`)}</h2>
      <p>${t('quick.an-old-library.p1', `Field Notes loads jQuery 1.8.3 on every page, including the header comparison page. That release is from 2012. Later versions fixed several cases where text passed through the library could become script, each published as a CVE. 1.9.0 stopped <code>$()</code> treating text that only contains a tag somewhere as HTML (CVE-2012-6708). 3.0.0 stopped running script returned by other sites (CVE-2015-9251). 3.5.0 changed how <code>.html()</code> and similar functions process HTML (<code>htmlPrefilter</code>, CVE-2020-11022). Those functions do not make arbitrary HTML safe. This page uses the library to focus a field. It does not pass your text through those functions.`)}</p>
      <p>${t('quick.an-old-library.p2', `In Network or view-source, open <code>/vendor/jquery-1.8.3.min.js</code> and read the version on the first line. Retire.js, as an extension or inside a scanner, looks for that same name and version. The report to write is: outdated component, and you did not find a place where user text reaches the vulnerable function. Both halves belong in the note. Updating it is still the right fix. The next person who passes user text through the library inherits the bug, and scanners will keep flagging the file.`)}</p>
      <h2>${t('quick.a-crash-that-explains.heading', `A crash that explains itself`)}</h2>
      <p>${t('quick.a-crash-that-explains.p1', `Ask the API for a note id that is not a number, <code>/api/notes/nope</code>, while you are signed in (app only, port 6901). Then ask for <code>/api/notes/9999</code>. One of these is a handled “not found.” The other is an unhandled exception, and the response includes a stack trace and a path inside the application. Signed out, the first URL is only “sign in required,” which is a useful contrast.`)}</p>
      <p>${t('quick.a-crash-that-explains.p2', `A 500 means that request failed. It does not prove the whole service crashed. It can be the vulnerability, when the server mishandled your input, and it is often a map for the next test. If the body is a generic page, the disclosure may be gone. Here the stack names files and paths. An error that includes a password or a key is more serious. The search error you saw is earlier is the same habit: the failure explains itself.`)}</p>
      <div class="alert question"><strong>${t('lesson.question', 'Question.')}</strong> ${t('quick.intro.question1', `Which of the two would you fix first, and which one is only a version number until you find a place that uses it?`)}</div>
      ${answer(t('quick.intro.answer1', '<p>The library is a known-vulnerable version until user text reaches one of its vulnerable functions. Here it does not. The crash is one request failing, not the whole service stopping. It gives away file names and paths. An error that includes a password or a key is a different, more serious disclosure. Rate each by what it reveals or takes down.</p>'))}
      ${actions([
        { label: t('action.open-field-notes', 'Open Field Notes'), path: '/', primary: true },
        { label: t('action.open-the-library-file', 'Open the library file'), path: '/vendor/jquery-1.8.3.min.js', blank: true },
        { label: t('action.open-api-notes-nope', 'Open /api/notes/nope'), path: '/api/notes/nope', blank: true },
        { label: t('action.open-api-notes-9999', 'Open /api/notes/9999'), path: '/api/notes/9999', blank: true }
      ])}`)}`,
    parts: [
      { id: 'library', source: 'manual', label: t('quick.part.library', 'I found the jQuery version and decided how serious it is here') },
      { id: 'crash', source: 'server', label: t('quick.part.crash', 'A request came back as 500 with a stack trace') }
    ]
  },
  {
    id: 'writeup',
    group: t('group.reporting', 'Reporting'),
    title: t('writeup.title', 'Say what you found'),
    html: `<h1>${t('writeup.title', `Say what you found`)}</h1>
      <p>${t('writeup.intro.p1', `A finding is a short piece of evidence. Write it so a developer who was not sitting with you can repeat it, and so the person who triages bugs can tell how bad it is.`)}</p>
      <div class="alert question"><strong>${t('lesson.question', 'Question.')}</strong> ${t('writeup.intro.question1', `Who is hurt, and what did you rule out?`)}</div>
      <ul>
        <li>${t('writeup.intro.li1', `<strong>What I did</strong> — the request, the account, the value.`)}</li>
        <li>${t('writeup.intro.li2', `<strong>What happened</strong> — status, body, who the data belongs to.`)}</li>
        <li>${t('writeup.intro.li3', `<strong>What I expected</strong> — the rule you think the product has.`)}</li>
        <li>${t('writeup.intro.li4', `<strong>Who it hurts</strong> — a person.`)}</li>
        <li>${t('writeup.intro.li5', `<strong>What I ruled out</strong> — one sentence.`)}</li>
      </ul>
      <div class="alert alert-light border">
        <p class="fw-semibold">${t('writeup.intro.p2', `Example, for the cookie`)}</p>
        <p class="mb-2">${t('writeup.intro.p3', `What I did: signed in as Ada and read the Set-Cookie header, then used the account page’s diagnostics control.`)}</p>
        <p class="mb-2">${t('writeup.intro.p4', `What happened: fn_session has no HttpOnly, and the page script showed its value. fn_seen is a different cookie.`)}</p>
        <p class="mb-2">${t('writeup.intro.p5', `What I expected: the session cookie would be HttpOnly and Secure, with SameSite set to Lax or Strict.`)}</p>
        <p class="mb-2">${t('writeup.intro.p6', `Who it hurts: a signed-in person whose browser runs hostile script, because the script can take the session. The search heading on this notebook is one way that script gets in.`)}</p>
        <p class="mb-0">${t('writeup.intro.p7', `What I ruled out: fn_seen is not the session.`)}</p>
      </div>
      <p>${t('writeup.intro.p8', `Write one of the others in your own words. An assistant can help you edit after you can explain it. The private note, the long name, and the key in the script are not the same kind of issue. That judgment is yours.`)}</p>
      <p class="small">${t('writeup.intro.p9', `A rough way to judge severity: <strong>what</strong> can someone do (read, change, take over), to <strong>whom</strong> (only themselves, one other person, everyone), what they <strong>need first</strong> (nothing, an account, a click), and which control failed. Also ask about privileges and sensitive data. Reading every user’s private notes with an ordinary account is high. A long name that only changes your own layout may not be a security issue.`)}</p>
      <p class="small">${t('writeup.intro.p10', `Security teams often put a number on the technical questions: a CVSS score (Common Vulnerability Scoring System) from 0 to 10, where 9 and above is critical. That number is not the business risk, and it is not how soon the team should fix it.`)}</p>
      <p class="small">${t('writeup.intro.p11', `Keep live secrets out of the report. Shorten session values, passwords, and keys, or replace them with placeholders. Bug trackers are read by more people than the application is.`)}</p>
      <label class="form-label" for="writeup">${t('writeup.intro.label1', `Your finding`)}</label>
      <textarea id="writeup" class="form-control" rows="10" spellcheck="true"></textarea>
      <p id="writeup-status" class="form-text mb-1"></p>
      <p class="form-text">${t('writeup.intro.p12', `Saved in this browser only. Nothing is uploaded. A short paragraph marks this lesson.`)}</p>`,
    parts: [{ id: 'writeup', source: 'text', label: t('writeup.part.writeup', 'Your note is saved in this browser') }]
  },
  {
    id: 'probes',
    group: t('group.reference', 'Reference'),
    title: t('probes.title', 'A short probe list'),
    html: `<h1>${t('probes.title', `A short probe list`)}</h1>
      <p>${t('probes.intro.p1', `When you do not yet know how a field is processed, send a boring value first, then one value at a time so you know which character changed the result. Below is a starter set. Only send these probes where you have permission. This notebook is on your machine, so you can try anything here.`)}</p>
      ${probeTable()}
      <p>${t('probes.intro.p2', `A probe with no signal is a result. Write it down and move on. Scanners are wrong in both directions. Do not throw away a lead only because you cannot explain it yet: mark it unresolved. Confirm a lead that touches sign-in, other people’s data, or running script before you rate it.`)}</p>`,
    parts: []
  },
  {
    id: 'tools',
    group: t('group.reference', 'Reference'),
    title: t('tools.title', 'Tools'),
    html: `<h1>${t('tools.title', `Tools`)}</h1>
      <p>${t('tools.intro.p1', `You can finish this course with the browser that is already open.`)}</p>
      <div class="list-group">
        <div class="list-group-item">
          <strong>${t('tools.intro.name1', `Browser developer tools`)}</strong>
          <p class="mb-0 small">${t('tools.intro.p2', `Network for headers, bodies, and copying a request to send again. Console for <code>document.cookie</code>. Elements for a limit that exists only in the page. See “Your browser’s tools.”`)}</p>
        </div>
        <div class="list-group-item">
          <strong>${t('tools.intro.name9', `cURL`)}</strong>
          <p class="mb-0 small">${t('tools.intro.p10', `Sends an HTTP request from the command line. In Network, Copy as cURL builds the command for you, headers and cookies included. Run it later to repeat that request. See “A session that outlives sign-out.”`)}</p>
        </div>
        <div class="list-group-item">
          <strong>${t('tools.intro.name2', `A second browser profile or a private window`)}</strong>
          <p class="mb-0 small">${t('tools.intro.p3', `The reliable way to ask what the other person would see. Each has its own cookie jar, so each can be signed in as someone different.`)}</p>
        </div>
        <div class="list-group-item">
          <strong>${t('tools.intro.name3', `Burp Suite`)}</strong>
          <p class="mb-0 small">${t('tools.intro.p4', `The usual proxy for people who do this all day. The community edition covers the resends in this course.`)}</p>
        </div>
        <div class="list-group-item">
          <strong>${t('tools.intro.name4', `OWASP ZAP`)}</strong>
          <p class="mb-0 small">${t('tools.intro.p5', `A free scanner and proxy. Useful in the background while you explore, and noisy until you can explain its alerts.`)}</p>
        </div>
        <div class="list-group-item">
          <strong>${t('tools.intro.name5', `Nuclei, ffuf, Nmap`)}</strong>
          <p class="mb-0 small">${t('tools.intro.p6', `Nuclei checks known patterns. ffuf guesses paths and values. Nmap looks at ports. None of them replace opening the note.`)}</p>
        </div>
        <div class="list-group-item">
          <strong>${t('tools.intro.name6', `Retire.js`)}</strong>
          <p class="mb-0 small">${t('tools.intro.p7', `The usual tool for checking JavaScript libraries with known problems. Install the browser extension.`)}</p>
        </div>
        <div class="list-group-item">
          <strong>${t('tools.intro.name7', `Trowser`)}</strong>
          <p class="mb-0 small">${t('tools.intro.p8', `Exploratory web testing. Its security quicktests cover several lessons here: headers, cookies, secrets, and costly requests. They are useful once you already know what those tests mean. With a second Trowser signed in as Ben, its authorization diff repeats the access-control comparison over many addresses at once. Open the Field Notes address from the top of this panel first. A scan of the school page describes the school, not the notebook.`)}</p>
        </div>
        <div class="list-group-item">
          <strong>${t('tools.intro.name8', `Playwright`)}</strong>
          <p class="mb-0 small">${t('tools.intro.p9', `Automation. Useful when a check must be repeated, after you know what the bug is. Can also be used for exploratory security testing.`)}</p>
        </div>
      </div>`,
    parts: []
  },
  {
    id: 'next',
    group: t('group.reference', 'Reference'),
    title: t('next.title', 'Next steps'),
    html: `<h1>${t('next.title', `Next steps`)}</h1>
      <p>${t('next.intro.p1', `Field Notes covers the habits: read the request, change one thing, and compare people. The topics below use the same habits. Each one is a sentence or two, so you recognize it when a scanner, a colleague, or a report names it. Only try them where you have permission.`)}</p>
      <h2>${t('next.more-to-test-in.heading', `More to test in ordinary products`)}</h2>
      <ul>
        <li>${t('next.more-to-test-in.li1', `<strong>CORS</strong> (A01, A02). A server can tell the browser that another origin may read its responses. If it repeats any <code>Origin</code> it is sent in <code>Access-Control-Allow-Origin</code>, and also sends <code>Access-Control-Allow-Credentials: true</code>, another website may be able to read a signed-in person’s data if the browser sends the session cookie. Send a request with <code>Origin: https://example.com</code> and read the answer. Then verify in the browser whether the cookie is sent and the other site can read the response.`)}</li>
        <li>${t('next.more-to-test-in.li2', `<strong>File upload</strong> (A06). Check what the server accepts and how it serves the file back. An HTML or SVG file with script, served from the product’s own origin and opened as a document, can cause stored XSS. A file name like <code>../../x</code> can land outside the upload folder. A huge file can fill the disk.`)}</li>
        <li>${t('next.more-to-test-in.li3', `<strong>Path traversal</strong> (A01). A parameter that names a file, such as <code>?file=report.pdf</code>, may accept <code>../../../../etc/passwd</code> and read files the product never meant to serve.`)}</li>
        <li>${t('next.more-to-test-in.li4', `<strong>Server-side request forgery, SSRF</strong> (A01). A feature that fetches a URL you give it, such as a link preview, an import, or a webhook, can be pointed at addresses only the server can reach. Examples are <code>http://localhost</code>, internal admin pages, and the cloud metadata address <code>169.254.169.254</code>.`)}</li>
        <li>${t('next.more-to-test-in.li5', `<strong>Command and template injection</strong> (A05). The same idea as SQL injection, for a shell or a template engine. <code>;id</code> and <code>{{7*7}}</code> in the probe list are the first questions to ask.`)}</li>
        <li>${t('next.more-to-test-in.li6', `<strong>Business logic</strong> (A06). Rules that only the product knows about. Try a negative quantity, a discount code used twice, step 3 of a wizard without step 2, or two requests sent at the same moment that should not both succeed (a race condition). Scanners rarely find these. Testers who know the product often do.`)}</li>
        <li>${t('next.more-to-test-in.li7', `<strong>Clickjacking</strong> (A06). The framing lesson from “Instructions to the browser,” taken further: another site shows the product in an invisible frame and gets the user to click a real button.`)}</li>
        <li>${t('next.more-to-test-in.li8', `<strong>Password reset and registration</strong> (A07). Reset links that do not expire, that can be used twice, or that are built from the <code>Host</code> header. Registration that lets two accounts share an email address.`)}</li>
        <li>${t('next.more-to-test-in.li9', `<strong>Resource limits</strong>. Requests that are expensive for the server, such as a search with a huge page size, a giant JSON body, or an export of everything. Without a limit, a single user can slow the product down for everyone.`)}</li>
      </ul>
      <h2>${t('next.more-machinery.heading', `More machinery`)}</h2>
      <ul>
        <li>${t('next.more-machinery.li1', `<strong>Tokens, single sign-on, OAuth and OpenID Connect</strong> (A07). Many products send a JSON Web Token (JWT) instead of a session cookie. You can decode it at jwt.io. Check that the server rejects a changed or expired token and an unsigned token with <code>alg: none</code> where a signature is required. In sign-in flows, check that <code>redirect_uri</code> and <code>state</code> are validated. An open redirect is often the missing piece there.`)}</li>
        <li>${t('next.more-machinery.li2', `<strong>HTTP request smuggling</strong> (A06). A front-end server (a load balancer, a CDN, or a proxy) and the back-end server can disagree about where one request ends. One trusts <code>Content-Length</code>, the other <code>Transfer-Encoding: chunked</code>, or they disagree between HTTP/2 and HTTP/1.1. The attacker sends one request that the back end reads as one and a half. The leftover half is glued onto the next person’s request, which can steal that person’s request, bypass front-end rules, or poison a cache. The impact can be high, and testing it can disturb other users’ traffic. Agree with the team before you try it. Burp Suite’s HTTP Request Smuggler extension and PortSwigger’s labs are the place to start.`)}</li>
        <li>${t('next.more-machinery.li3', `<strong>Web cache poisoning and cache deception</strong>. A cache that stores a response built from an unkeyed header can serve your version to everyone. A cache that stores <code>/account/x.css</code> can serve one person’s private page to the next.`)}</li>
        <li>${t('next.more-machinery.li4', `<strong>XML external entities and unsafe deserialization</strong> (A02, A08). A product that reads XML or serialized objects you send can be made to read files or run code.`)}</li>
        <li>${t('next.more-machinery.li5', `<strong>WebSockets</strong>. The same authorization questions over a long-lived connection. Proxies can show and change the messages.`)}</li>
      </ul>
      <h2>${t('next.the-parts-of-the.heading', `The parts of the Top 10 this course barely touches`)}</h2>
      <ul>
        <li>${t('next.the-parts-of-the.li1', `<strong>A04 Cryptographic Failures</strong>. Weak TLS settings, plain HTTP, and passwords stored without a slow hash. <code>testssl.sh</code> or an online TLS checker covers the transport part. Storage is a question for the developers.`)}</li>
        <li>${t('next.the-parts-of-the.li2', `<strong>A09 Security Logging and Alerting Failures</strong>. After you test, ask whether anyone noticed. Did your failed sign-ins, your 500s, or your access to Ben’s note show up in a log or an alert?`)}</li>
      </ul>
      <h2>${t('next.where-to-practise-and.heading', `Where to practise and read`)}</h2>
      <ul>
        <li>${t('next.where-to-practise-and.li1', `<strong><a href="https://portswigger.net/web-security" target="_blank" rel="noopener noreferrer">PortSwigger Web Security Academy</a></strong>. Free lessons and labs for almost every topic on this page, including request smuggling.`)}</li>
        <li>${t('next.where-to-practise-and.li2', `<strong><a href="https://owasp.org/www-project-juice-shop/" target="_blank" rel="noopener noreferrer">OWASP Juice Shop</a></strong>. A larger deliberately vulnerable shop to run locally, or at <a href="https://preview.owasp-juice.shop/" target="_blank" rel="noopener noreferrer">https://preview.owasp-juice.shop/</a>. <a href="https://brokencrystals.com/" target="_blank" rel="noopener noreferrer">https://brokencrystals.com/</a> is another, already online.`)}</li>
        <li>${t('next.where-to-practise-and.li3', `<strong><a href="https://owasp.org/www-project-web-security-testing-guide/" target="_blank" rel="noopener noreferrer">OWASP Web Security Testing Guide</a></strong> and <strong><a href="https://owasp.org/www-project-application-security-verification-standard/" target="_blank" rel="noopener noreferrer">ASVS</a></strong>. A checklist of what to test, and a list of what “secure enough” should mean.`)}</li>
        <li>${t('next.where-to-practise-and.li4', `<strong><a href="https://cheatsheetseries.owasp.org/" target="_blank" rel="noopener noreferrer">OWASP Cheat Sheet Series</a></strong>. Short pages on how to fix each issue. Useful when a developer asks what to do instead.`)}</li>
      </ul>
      <h2>${t('next.testing-with-an-ai.heading', `Testing with an AI assistant`)}</h2>
      <p>${t('next.testing-with-an-ai.p1', `An AI assistant is now an ordinary security tool. It reads code faster than you, suggests probes you had not thought of, writes the request you would otherwise build by hand, and explains an error message you have never seen. It is also wrong often enough, and sure of itself every time, that each claim needs the habit this course taught: send the request, read the response, compare people. Nudge the AI and give tips so it digs deeper.`)}</p>
      <p>${t('next.testing-with-an-ai.p2', `You are now free to try it on Field Notes. The notebook runs on your machine, so let the assistant read the running pages, or the application code in <code>src</code> and <code>public/notes</code>. Keep it away from the README, the <code>test</code> folder, and <code>public/school</code>, including the lesson translations. Those are the answer key. Then judge what comes back:`)}</p>
      <ul>
        <li>${t('next.testing-with-an-ai.li1', `<strong>Check every finding.</strong> Some issues are clear from the code, without using them against another person. A response you can repeat, as the person it hurts, is strong evidence. It is not the only kind.`)}</li>
        <li>${t('next.testing-with-an-ai.li2', `<strong>Compare with what you already know.</strong> You found more than a dozen problems in the lessons. Which did the assistant miss? Which did it rank too high or too low, and why?`)}</li>
        <li>${t('next.testing-with-an-ai.li3', `<strong>Watch for the invented ones.</strong> The profile form has a hidden <code>userId</code> field that looks like an access-control bug. Does the server use it? A plausible story is not evidence.`)}</li>
        <li>${t('next.testing-with-an-ai.li4', `<strong>Ask for the line or the request.</strong> If the assistant cannot point to the code or the response behind a claim, treat the claim as a lead, not a result.`)}</li>
      </ul>
      <p>${t('next.testing-with-an-ai.p3', `Seeing it for yourself, both where it is brilliant and where it is confidently wrong, teaches you more than any page here can. It also trains the judgment you need when a report written by an assistant lands on your desk.`)}</p>
      <div class="alert question"><strong>${t('next.testing-with-an-ai.callout1.title', `Two more to hunt.`)}</strong> ${t('next.testing-with-an-ai.callout1', `Field Notes has two flaws that no lesson mentions. Hunt them together with an assistant. One is a file name the server trusts a little more than it should. The other is a way of staying signed in. Each looks minor on its own. Together, they let you open Ben’s notebook without his password. The code alone will not get you there. You and/or AI have to try it.`)}</div>
      <h2>${t('next.now-test-your-own.heading', `Now test your own product`)}</h2>
      <p>${t('next.now-test-your-own.p1', `The best next step is the product you work on every day. You know its rules, its users, and where it hurts, and that is exactly what a scanner does not know. Start with an AI security code review of the code you have access to. It is a powerful way to begin, and it gives you leads on where to look deeper. Then do what you did here: open the browser, read the request, change one thing, and compare people. Use AI to go deeper. Agree on the scope with your team first, test in an environment you are allowed to break, and write down what you find so a developer can repeat it. You can start scoped checks this way. That is not a full security assessment.`)}</p>`,
    parts: []
  }

  ];
}

export const lessons = buildLessons();
