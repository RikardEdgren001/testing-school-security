import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PDFDocument, PDFName, StandardFonts, rgb } from 'pdf-lib';
import { buildLessons } from '../public/school/lessons.js';
import { format, ui } from '../public/school/strings.js';
import { projectRoot, schoolRoot } from './paths.js';

const LANG = /^[a-z]{2,3}(-[A-Z]{2})?$/;
const NAME = /^(?=.*\p{L})[\p{L} .,'’-]+$/u;
const PHOTO = path.join(projectRoot, 'resources', 'rehearsal-room.jpg');
const BOLT = 'M 18.5 1 L 7 18 L 15.2 18 L 13 31 L 26.5 12.8 L 17.2 12.8 Z';

const PAPER = rgb(246 / 255, 237 / 255, 217 / 255);
const INK = rgb(27 / 255, 20 / 255, 15 / 255);
const BLOOD = rgb(225 / 255, 6 / 255, 0);
const AMBER = rgb(1, 176 / 255, 0);

const PAGE_W = 841.89;
const PAGE_H = 595.28;

const COPY_KEYS = [
  'ui.diploma.eyebrow',
  'ui.diploma.kicker',
  'ui.diploma.certifies',
  'ui.diploma.completed',
  'ui.diploma.wings',
  'ui.diploma.issued',
  'ui.diploma.photo'
];

export function cleanName(value) {
  const name = String(value ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!name) return { error: 'missing' };
  if ([...name].length > 48) return { error: 'long' };
  if (!NAME.test(name)) return { error: 'name' };
  return { name };
}

const FINDING_MIN = 80;

export function recordedComplete(results) {
  const items = Object.values(results || {});
  return items.length > 0 && items.every((item) => item?.ok === true);
}

// The same rule as the lesson count: every numbered lesson, including boxes
// kept in the browser and the finding. Field Notes still has to have recorded
// every check. The browser is the only place the boxes and the finding exist.
export function courseComplete(results, claim = {}) {
  if (!recordedComplete(results)) return false;
  const manual = claim.manual && typeof claim.manual === 'object' && !Array.isArray(claim.manual) ? claim.manual : {};
  const finding = Number(claim.writeupLength);
  const course = buildLessons().filter((lesson) => lesson.parts.length);
  return course.length > 0 && course.every((lesson) => lesson.parts.every((part) => {
    if (part.source === 'server') return results[part.id]?.ok === true;
    if (part.source === 'manual') return manual[part.id] === true;
    if (part.source === 'text') return finding >= FINDING_MIN;
    return false;
  }));
}

function catalog(lang) {
  const copy = {};
  for (const key of COPY_KEYS) copy[key] = ui[key];
  if (!lang || lang === 'en' || !LANG.test(lang)) return { lang: 'en', copy };
  const dir = path.join(schoolRoot, 'i18n');
  const file = path.join(dir, `${lang}.json`);
  if (!file.startsWith(`${dir}${path.sep}`)) return { lang: 'en', copy };
  try {
    const translated = JSON.parse(readFileSync(file, 'utf8'));
    for (const key of COPY_KEYS) {
      if (typeof translated[key] === 'string' && translated[key]) copy[key] = translated[key];
    }
    return { lang, copy };
  } catch {
    return { lang: 'en', copy };
  }
}

function drawable(font, text) {
  try {
    font.encodeText(text);
    return true;
  } catch {
    return false;
  }
}

function pick(font, text, fallback) {
  return drawable(font, text) ? text : fallback;
}

function wrapLines(font, text, size, maxWidth) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) line = next;
    else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

function drawCentered(page, text, center, baseline, font, size, color) {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: center - width / 2, y: baseline, size, font, color });
}

function fitWidth(font, text, maxWidth, size, min) {
  let next = size;
  while (next > min && font.widthOfTextAtSize(text, next) > maxWidth) next -= 0.5;
  return next;
}

function issuedLine(template, lang, issued) {
  let locale = lang === 'en' ? 'en-GB' : lang;
  let formatted;
  try {
    formatted = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(issued);
  } catch {
    locale = 'en-GB';
    formatted = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(issued);
  }
  return format(template, { date: formatted }, locale);
}

export async function buildDiploma({ name, lang, issued = new Date() }) {
  const cleaned = cleanName(name);
  if (cleaned.error) {
    const err = new Error('The diploma name cannot be printed.');
    err.code = cleaned.error;
    throw err;
  }

  const chosen = catalog(lang);
  const doc = await PDFDocument.create();
  doc.setTitle('Field Notes diploma');
  doc.setAuthor('School of Testing');
  doc.setCreator('School of Testing');
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  if (!drawable(bold, cleaned.name)) {
    const err = new Error('The diploma name cannot be printed.');
    err.code = 'name';
    throw err;
  }

  const locale = chosen.lang === 'en' ? 'en-GB' : chosen.lang;
  const wordmark = pick(
    bold,
    chosen.copy['ui.diploma.eyebrow'].toLocaleUpperCase(locale),
    ui['ui.diploma.eyebrow'].toLocaleUpperCase('en-GB')
  );
  const kicker = pick(
    bold,
    chosen.copy['ui.diploma.kicker'].toLocaleUpperCase(locale),
    ui['ui.diploma.kicker'].toLocaleUpperCase('en-GB')
  );
  const certifies = pick(regular, chosen.copy['ui.diploma.certifies'], ui['ui.diploma.certifies']);
  const completed = pick(regular, chosen.copy['ui.diploma.completed'], ui['ui.diploma.completed']);
  const wings = pick(regular, chosen.copy['ui.diploma.wings'], ui['ui.diploma.wings']);
  let dated = issuedLine(chosen.copy['ui.diploma.issued'], chosen.lang, issued);
  if (!drawable(regular, dated)) dated = issuedLine(ui['ui.diploma.issued'], 'en', issued);
  const credit = pick(regular, chosen.copy['ui.diploma.photo'], ui['ui.diploma.photo']);

  const page = doc.addPage([PAGE_W, PAGE_H]);
  page.node.set(PDFName.of('Group'), doc.context.obj({
    Type: 'Group',
    S: 'Transparency',
    CS: PDFName.of('DeviceRGB')
  }));

  const photo = await doc.embedJpg(readFileSync(PHOTO));
  page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: PAPER });
  const cover = Math.max(PAGE_W / photo.width, PAGE_H / photo.height);
  const drawW = photo.width * cover;
  const drawH = photo.height * cover;
  page.drawImage(photo, {
    x: (PAGE_W - drawW) / 2,
    y: (PAGE_H - drawH) / 2,
    width: drawW,
    height: drawH,
    opacity: 0.5
  });

  const card = { w: 628, h: 456 };
  card.x = (PAGE_W - card.w) / 2;
  card.y = (PAGE_H - card.h) / 2 - 4;
  page.drawRectangle({ x: card.x + 8, y: card.y - 8, width: card.w, height: card.h, color: BLOOD });
  page.drawRectangle({
    x: card.x,
    y: card.y,
    width: card.w,
    height: card.h,
    color: PAPER,
    opacity: 0.9
  });
  page.drawRectangle({
    x: card.x + 3,
    y: card.y + card.h - 12,
    width: card.w - 6,
    height: 8,
    color: BLOOD
  });
  page.drawRectangle({
    x: card.x,
    y: card.y,
    width: card.w,
    height: card.h,
    borderColor: INK,
    borderWidth: 3
  });

  const maxWidth = card.w - 88;
  const center = card.x + card.w / 2;
  const boltScale = 0.86;
  const wordmarkSize = fitWidth(bold, wordmark, maxWidth, 42, 18);
  const kickerSize = fitWidth(bold, kicker, maxWidth, 11, 8);
  const nameSize = fitWidth(bold, cleaned.name, maxWidth, 28, 14);
  const bodySize = 13;
  const completedLines = wrapLines(regular, completed, bodySize, maxWidth);
  const wingLines = wrapLines(regular, wings, bodySize, maxWidth);
  const nameWidth = Math.min(maxWidth, Math.max(132, bold.widthOfTextAtSize(cleaned.name, nameSize)));

  const pieces = [];
  const add = (h, draw) => pieces.push({ h, draw });
  add(31 * boltScale, (top) => {
    page.drawSvgPath(BOLT, {
      x: center - ((7 + 26.5) / 2) * boltScale,
      y: top,
      scale: boltScale,
      color: AMBER
    });
  });
  add(12, () => {});
  add(wordmarkSize, (top) => {
    drawCentered(page, wordmark, center, top - wordmarkSize * 0.78, bold, wordmarkSize, INK);
  });
  add(10, () => {});
  add(4, (top) => {
    const width = 156;
    page.drawRectangle({ x: center - width / 2, y: top - 3, width, height: 3, color: BLOOD });
  });
  add(14, () => {});
  add(kickerSize + 2, (top) => {
    drawCentered(page, kicker, center, top - kickerSize * 0.8, bold, kickerSize, BLOOD);
  });
  add(24, () => {});
  add(16, (top) => {
    drawCentered(page, certifies, center, top - 12, regular, 13, INK);
  });
  add(10, () => {});
  add(nameSize + 4, (top) => {
    drawCentered(page, cleaned.name, center, top - nameSize * 0.8, bold, nameSize, INK);
  });
  add(8, (top) => {
    page.drawRectangle({
      x: center - nameWidth / 2,
      y: top - 3,
      width: nameWidth,
      height: 2.5,
      color: AMBER
    });
  });
  add(16, () => {});
  add(completedLines.length * 17, (top) => {
    let baseline = top - 13;
    for (const line of completedLines) {
      drawCentered(page, line, center, baseline, regular, bodySize, INK);
      baseline -= 17;
    }
  });
  add(8, () => {});
  add(wingLines.length * 17, (top) => {
    let baseline = top - 13;
    for (const line of wingLines) {
      drawCentered(page, line, center, baseline, regular, bodySize, INK);
      baseline -= 17;
    }
  });
  add(22, () => {});
  add(12, (top) => {
    drawCentered(page, dated, center, top - 10, regular, 10, INK);
  });

  const creditSize = 8;
  page.drawText(credit, {
    x: PAGE_W - 36 - regular.widthOfTextAtSize(credit, creditSize),
    y: 22,
    size: creditSize,
    font: regular,
    color: INK
  });

  const innerTop = card.y + card.h - 28;
  const innerBottom = card.y + 26;
  const used = pieces.reduce((sum, piece) => sum + piece.h, 0);
  const slack = Math.max(0, innerTop - innerBottom - used);
  let cursor = innerTop - slack / 2;
  for (const piece of pieces) {
    piece.draw(cursor);
    cursor -= piece.h;
  }

  return doc.save();
}
