// English source for the school's interface and for the check results from /api/checks.
// Lesson text lives in lessons.js. Run `npm run i18n -- extract` after changing anything here.

export const ui = {
  'ui.title': 'School of Testing',
  'ui.subtitle': 'Security',
  'ui.pageTitle': '{lesson} · School of Testing',
  'ui.reset': 'Reset app',
  'ui.clearMarks': 'Clear marks',
  'ui.hide': 'Hide',
  'ui.jumpTo': 'Jump to',
  'ui.jumpToLesson': 'Jump to a lesson',
  'ui.allLessons': 'All lessons',
  'ui.hideList': 'Hide list',
  'ui.lessonsNav': 'Lessons',
  'ui.language': 'Language',
  'ui.languageDraft': '{name} (draft)',
  'ui.starting': 'Starting…',
  'ui.resize': 'Resize the school panel',
  'ui.appFrame': 'Field Notes, the application under test',
  'ui.next': 'Next: {title}',
  'ui.confirmHeading': 'What the school can confirm',
  'ui.confirmNote': 'Some items you check yourself. Some items are recorded by Field Notes.',
  'ui.checkButton': 'Check if Field Notes recorded this',
  'ui.checking': 'Checking…',
  'ui.notRecorded': 'Not recorded yet.',
  'ui.writeupSaved': 'Saved in this browser.',
  'ui.writeupNeed': '{count} of {need} characters saved. This lesson is marked at {need}.',
  'ui.logError': 'The school could not read the log.',
  'ui.confirmReset': 'Reset Field Notes to the starting notes and sign everyone out?',
  'ui.confirmClear': 'Clear the checkboxes and the finding saved in this browser? Field Notes is not reset.',
  'ui.diploma.heading': 'Your diploma',
  'ui.diploma.waiting': 'The diploma is here when every numbered lesson is finished: the boxes you check yourself, your finding, and every check Field Notes records.',
  'ui.diploma.ready': 'Every numbered lesson is finished. Enter the name to print on the diploma.',
  'ui.diploma.name': 'Name',
  'ui.diploma.button': 'Get your diploma',
  'ui.diploma.working': 'Making the diploma…',
  'ui.diploma.saved': 'The diploma was saved by the browser.',
  'ui.diploma.failed': 'The diploma could not be made. Try again.',
  'ui.diploma.nameMissing': 'Enter the name to print on the diploma.',
  'ui.diploma.nameLong': 'Use 48 characters or fewer.',
  'ui.diploma.nameInvalid': 'That name cannot be printed. Use letters, spaces, hyphens, or apostrophes.',
  'ui.diploma.eyebrow': 'Field Notes',
  'ui.diploma.kicker': 'School of security testing',
  'ui.diploma.certifies': 'This certifies that',
  'ui.diploma.completed': 'has completed the Field Notes school of security testing.',
  'ui.diploma.wings': 'This is just the basics, but you are now ready to try your wings.',
  'ui.diploma.issued': 'Issued {date}',
  // Credit for the rehearsal-room photograph. Keep the name Grok as written.
  'ui.diploma.photo': 'Created with Grok',
  'ui.banner.missing': 'Parts of this lesson are not translated yet and are shown in English.',
  'ui.banner.outdated': 'The English version of this lesson was updated after it was translated.',
  'ui.banner.draft': 'This translation is a machine draft that a native speaker has not reviewed yet.',
  // Introduction of the offline reading copy. The school panel does not show these.
  'ui.reader.title': 'Reading copy',
  'ui.reader.contents': 'Contents',
  'ui.reader.skip': 'Skip to the lessons',
  'ui.reader.p1': 'This file is the lesson text from the School of Testing. A browser is enough to read it, offline.',
  'ui.reader.p2': 'The full course runs Field Notes beside this text: a small notebook with flaws you find by sending requests. That is recommended because it would mean a stronger experiential learning.',
  'ui.reader.p3': 'Steps in the green “Try yourself” sections are what you would do in Field Notes, so you can try the same on an application you are allowed to test. Buttons that open the notebook are left out. A sentence may still mention a button or the page beside the text.',
  'ui.reader.p4': 'Open “Check your thinking” after you have answered the question. Nothing in this file is saved or uploaded. To keep a PDF, use the browser’s print dialog. The answers are included in the print.'
};

export const checks = {
  'checks.idor.ok': '{user} opened note {note}, which belongs to {owner}.',
  'checks.idor.none': 'No signed-in person has opened a note they do not own.',
  'checks.clientLength.user': '{name} is saved, and it is {length} characters.',
  'checks.clientLength.save': 'A display name of {length} characters was saved.',
  'checks.clientLength.none': 'Every display name is still 20 characters or fewer.',
  'checks.clientRole.user': '{user} has the role admin.',
  'checks.clientRole.save': 'A profile save set a role of admin.',
  'checks.clientRole.none': 'Every account still has the role member.',
  'checks.xss.ok': 'A search included this text: {text}',
  'checks.xss.none': 'No search has included a < character yet.',
  'checks.sqli.leaked': 'A search returned note {notes} to someone who does not own all of those notes.',
  'checks.sqli.error': 'A search made the database reject the command, and the page showed that failure.',
  'checks.sqli.none': 'Search has not returned another person’s note, and it has not shown a database error.',
  'checks.csrf.foreign': 'A profile save arrived with Sec-Fetch-Site “{site}”.',
  'checks.csrf.foreignFrom': 'A profile save arrived with Sec-Fetch-Site “{site}” from {origin}.',
  'checks.csrf.foreignNoSite': 'A profile save arrived with Sec-Fetch-Site “not set”.',
  'checks.csrf.foreignNoSiteFrom': 'A profile save arrived with Sec-Fetch-Site “not set” from {origin}.',
  'checks.csrf.self': 'Profile was saved from Field Notes itself (Sec-Fetch-Site: {site}). Use the button on the school page.',
  'checks.csrf.selfNoSite': 'Profile was saved from Field Notes itself (Sec-Fetch-Site: not set). Use the button on the school page.',
  'checks.csrf.none': 'Profile has not been saved in this session.',
  'checks.apiData.ok': 'The notes API was requested. The interesting part is the response body, in the network panel.',
  'checks.apiData.none': 'The notes API has not been requested yet. Focus the filter box on the home page.',
  'checks.enumeration.both': 'A failed sign-in for a name that does not exist ({unknown}) and one for a name that does ({known}) were both recorded. Compare the two messages.',
  'checks.enumeration.unknown': 'A failed sign-in for a name that does not exist is recorded. Now fail with a name that does exist.',
  'checks.enumeration.known': 'A failed sign-in for a real username is recorded. Now fail with a name that does not exist.',
  'checks.enumeration.none': 'No failed sign-in is recorded yet.',
  'checks.storedXss.ok': '{viewer} opened the Band page while {authors} had markup in a display name.',
  'checks.storedXss.author': '{user} has markup in the display name. Now open the Band page as someone else.',
  'checks.storedXss.none': 'No display name contains markup yet.',
  'checks.logoutReuse.ok': 'A session that had been signed out was accepted again for {user} on {path}.',
  'checks.logoutReuse.none': 'No signed-out session has been used again.',
  'checks.openRedirect.offsite': 'After sign-in, Field Notes sent {user} to {target}.',
  'checks.openRedirect.onsite': 'After sign-in, Field Notes followed next to {target}. Now try an address on another site.',
  'checks.openRedirect.none': 'No sign-in has followed a next address yet.',
  'checks.rate.ok': '{user} signed in after {count} failed attempts. Those attempts did not block this sign-in.',
  'checks.rate.none': 'Nobody has failed five times and then signed in.',
  'checks.crash.ok': '{method} {path} came back as 500 with a stack trace.',
  'checks.crash.none': 'No unhandled error is recorded. /api/notes/9999 is a normal not-found and does not count.'
};

// Arrays become a list ("Ada and Ben") in the given language. Output is plain text, never HTML.
export function format(template, params = {}, lang = 'en') {
  return template.replace(/\{(\w+)\}/g, (match, name) => {
    if (!(name in params)) return match;
    const value = params[name];
    if (Array.isArray(value)) return listFormat(value, lang);
    return String(value);
  });
}

function listFormat(items, lang) {
  if (lang === 'en' || typeof Intl === 'undefined' || !Intl.ListFormat) return items.join(' and ');
  return new Intl.ListFormat(lang, { type: 'conjunction' }).format(items.map(String));
}
