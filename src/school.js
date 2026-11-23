import express from 'express';
import { evaluate } from './checks.js';
import { buildDiploma, courseComplete } from './diploma.js';
import { bootstrapPath, schoolRoot } from './paths.js';

export function createSchool({ state, getAppOrigin, getSchoolOrigin }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('etag', false);

  app.use((req, res, next) => {
    const appOrigin = getAppOrigin() || '';
    const frameSrc = appOrigin || "'none'";
    const formAction = appOrigin ? `'self' ${appOrigin}` : "'self'";
    res.set('Content-Security-Policy', `default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-src ${frameSrc}; base-uri 'self'; form-action ${formAction}`);
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'no-referrer');
    res.set('X-Frame-Options', 'DENY');
    res.set('Cache-Control', 'no-store');
    next();
  });

  app.get('/favicon.ico', (req, res) => res.status(204).end());
  app.get('/favicon.svg', (req, res) => {
    res.type('image/svg+xml').send('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="3" fill="#1f4b6e"/></svg>');
  });
  app.get('/vendor/bootstrap.min.css', (req, res) => res.sendFile(bootstrapPath));

  app.get('/api/config', (req, res) => {
    res.json({
      appOrigin: getAppOrigin(),
      schoolOrigin: getSchoolOrigin()
    });
  });

  app.get('/api/checks', (req, res) => {
    res.json(evaluate(state, { appOrigin: getAppOrigin() }));
  });

  app.post('/api/reset', (req, res) => {
    state.reset();
    res.json({ ok: true });
  });

  app.post('/api/diploma', express.json({ limit: '4kb' }), async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    if (!courseComplete(evaluate(state, { appOrigin: getAppOrigin() }), body)) {
      res.status(403).json({ error: 'incomplete' });
      return;
    }
    try {
      const pdf = await buildDiploma({ name: body.name, lang: body.lang });
      res.set('Content-Type', 'application/pdf');
      res.set('Content-Disposition', 'attachment; filename="field-notes-diploma.pdf"');
      res.send(Buffer.from(pdf));
    } catch (err) {
      const code = err && (err.code === 'missing' || err.code === 'long' || err.code === 'name') ? err.code : 'failed';
      res.status(code === 'failed' ? 500 : 400).json({ error: code });
    }
  });

  app.use(express.static(schoolRoot, { index: 'index.html' }));
  app.use((req, res) => {
    res.status(404).type('text').send('Not found');
  });
  return app;
}
