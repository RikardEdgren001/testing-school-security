import { DatabaseSync } from 'node:sqlite';

function freshObservations() {
  return {
    noteViews: [],
    searches: [],
    profileSaves: [],
    logins: [],
    apiLists: [],
    crashes: [],
    teamViews: [],
    reusedSessions: [],
    redirects: [],
    configReads: 0,
    vendorReads: 0,
    fixedReads: 0
  };
}

function seedDatabase() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY,
      username TEXT NOT NULL,
      password TEXT NOT NULL,
      display_name TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL,
      instrument TEXT NOT NULL,
      loves TEXT NOT NULL,
      stuck TEXT NOT NULL
    );
    CREATE TABLE notes (
      id INTEGER PRIMARY KEY,
      owner_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      private INTEGER NOT NULL
    );
  `);
  const user = db.prepare(`INSERT INTO users (id, username, password, display_name, email, role, instrument, loves, stuck)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  user.run(1, 'ada', 'ada', 'Ada Lovelace', 'ada@fieldnotes.example', 'member',
    'Bass',
    'A line you feel in the floor a moment before you hear it.',
    'The stop in the bridge of the Friday demo.');
  user.run(2, 'ben', 'ben', 'Ben', 'ben@fieldnotes.example', 'member',
    'Guitar',
    'A guitar a little too loud for the room we hired.',
    'The riff from soundcheck. Nobody wrote it down.');
  user.run(3, 'cleo', 'cleo', 'Cleo Marsh', 'cleo@fieldnotes.example', 'member',
    'Drums',
    'The count-in. The room goes quiet, then everyone lands together.',
    'A fill with one hit too many. It stays in anyway.');
  const note = db.prepare(`INSERT INTO notes (id, owner_id, title, body, private)
    VALUES (?, ?, ?, ?, ?)`);
  note.run(1, 1, 'Supplier list', 'Friday demo uses the side entrance. Badge the visitors.', 0);
  note.run(2, 2, 'Before I tell Ada', "I haven't told Ada I'm leaving the band.", 1);
  note.run(3, 1, 'Room booking', 'Lab 2 is booked at 10. Bring the spare keyboard.', 0);
  return db;
}

export function createState() {
  const state = {
    sessions: new Map(),
    signedOut: new Set(),
    profileTokens: new Map(),
    observations: freshObservations(),
    db: null,
    reset() {
      state.sessions.clear();
      state.signedOut.clear();
      state.profileTokens.clear();
      state.observations = freshObservations();
      if (state.db) state.db.close();
      state.db = seedDatabase();
    }
  };
  state.reset();
  return state;
}

export function pushCapped(list, item, max = 200) {
  list.push(item);
  if (list.length > max) list.shift();
}
