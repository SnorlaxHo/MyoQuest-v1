import { readText, writeText } from './mq11_data_history';
import { GAMES, MODES } from './mq11_core_catalog';
export async function readSessions() {
  const entries = JSON.parse(await readText());
  if (!Array.isArray(entries)) throw Error('Unreadable history');
  return entries.filter(e => e && Object.hasOwn(GAMES, e.game) && Object.hasOwn(MODES, e.mode) && typeof e.id === 'string' && Number.isInteger(e.reps) && e.reps >= 0 && e.reps <= 6 && Number.isFinite(e.seconds) && e.seconds >= 0 && Number.isFinite(e.date) && Number.isFinite(new Date(e.date).getTime()));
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
