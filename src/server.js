import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { bootstrapPath, jqueryPath } from './paths.js';
import { createState } from './state.js';
import { createFieldNotes } from './fieldnotes.js';
import { createSchool } from './school.js';

function listen(app, port) {
  const server = createServer(app);
  return new Promise((resolve, reject) => {
    const onError = (err) => {
      server.off('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.off('error', onError);
      resolve(server);
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, '127.0.0.1');
  });
}

async function listenPreferred(app, preferred) {
  let lastError = null;
  for (let port = preferred; port < preferred + 30; port += 1) {
    try {
      const server = await listen(app, port);
      return { server, port };
    } catch (err) {
      lastError = err;
      if (err.code !== 'EADDRINUSE') throw err;
    }
  }
  throw lastError;
}

export async function startSchool() {
  if (!existsSync(jqueryPath) || !existsSync(bootstrapPath)) {
    throw new Error('Missing dependencies. Run npm install in this folder.');
  }
  const state = createState();
  const origins = { app: '', school: '' };
  const notes = createFieldNotes(state);
  const school = createSchool({
    state,
    getAppOrigin: () => origins.app,
    getSchoolOrigin: () => origins.school
  });
  const notesListener = await listenPreferred(notes, 6901);
  origins.app = `http://127.0.0.1:${notesListener.port}`;
  const schoolListener = await listenPreferred(school, 6902);
  origins.school = `http://127.0.0.1:${schoolListener.port}`;
  return { state, origins, notesListener, schoolListener };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  startSchool().then(({ origins, notesListener, schoolListener }) => {
    console.log('');
    console.log('School of Testing');
    console.log(`  Open this:   ${origins.school}`);
    console.log(`  Field Notes: ${origins.app}`);
    console.log('  Listening on 127.0.0.1 only.');
    if (notesListener.port !== 6901 || schoolListener.port !== 6902) {
      console.log('');
      console.log('  WARNING: port 6901 or 6902 was already in use, so these addresses differ from the lessons.');
      console.log('  Another copy of the school may still be running and serving older code on the usual ports.');
      console.log('  Stop it, then start this one again.');
    }
    console.log('');
  }).catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
