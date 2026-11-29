import { readText, writeText } from './history';
import { GAMES, MODES } from '../core/catalog.js';
export async function readSessions() {
  const entries = JSON.parse(await readText());
  if (!Array.isArray(entries)) throw Error('Unreadable history');
  return entries.filter(e => e && Object.hasOwn(GAMES, e.game) && Object.hasOwn(MODES, e.mode) && typeof e.id === 'string' && Number.isFinite(e.reps) && Number.isFinite(e.seconds) && Number.isFinite(e.date));
}
let queue = Promise.resolve();
export function saveSession(session) {
  const job = queue.catch(() => {}).then(async () => {
    const old = await readSessions(),
      rows = [session, ...old.filter(r => r.id !== session.id)].slice(0, 120);
    await writeText(JSON.stringify(rows));
    return rows;
  });
  queue = job;
  return job;
}
export const duration = seconds => Math.floor(seconds / 60) + 'm ' + String(Math.floor(seconds % 60)).padStart(2, '0') + 's';
