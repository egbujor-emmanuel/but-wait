// Tasks visitors chose to leave with her overnight. Each one opens only with its private link. The link itself is never stored,
// only a fingerprint of it, and a task is gone after seven days or as soon as its owner says so.
import { randomBytes, createHash } from 'node:crypto';
import { shelf } from './store.js';
import { cleanTask } from './show.js';

const DAY = 86_400_000;
export const KEPT_DAYS = 7,
  MOST = 40, // waiting for her at any one time. A finished task gives its place to the next one
  ROOM = 400; // and everything on the shelf together
const { read: readAll, update: change } = shelf('guests.json', { guests: [] }, { backup: false }); // no second copy, so "forget it" means forgotten
const print = key => createHash('sha256').update(String(key)).digest('hex');
const fresh = (list, now = Date.now()) => list.filter(g => now - g.added < KEPT_DAYS * DAY);
const save = f => change(s => ({ guests: f(fresh(s.guests)) }));
const swap = (h, f) => save(list => list.map(g => (g.h === h ? f(g) : g)));

/** Keeps one task and hands back the only key to it, or null when every place is taken. */
export async function leave({ task, skips = 0, last = '', paper = '', soft = false, looks = 0 }) {
  const key = randomBytes(16).toString('base64url'),
    text = cleanTask(task);
  if (!text) throw new Error('empty task');
  let kept = false;
  await save(list => {
    kept = list.length < ROOM && list.filter(g => !g.show).length < MOST;
    return kept
      ? [...list, { h: print(key), task: text, paper, soft, looks, skips, last, added: Date.now(), show: null, steps: [], caught: [] }]
      : list;
  });
  return kept ? key : null;
}
export const all = async () => fresh((await readAll()).guests);
export const find = async key => {
  const h = print(key);
  return (await all()).find(g => g.h === h) || null;
};
export const forget = key => {
  const h = print(key);
  return save(list => list.filter(g => g.h !== h));
};
export const skip = key =>
  swap(print(key), g => (g.show ? { ...g, skips: g.skips + 1, last: g.show.pitch || g.last, show: null, steps: [], caught: [] } : g));
/** What she made. It is dropped if the task was taken back, or passed on again, while she was writing. */
export const finish = (h, skips, { show, steps, caught }, how, at = Date.now()) =>
  swap(h, g => (g.skips === skips ? { ...g, show, steps, caught, how, made: at } : g));
/** Tonight's work: everything without a show, longest wait first. Also clears out what is past its seven days. */
export const waiting = async () => {
  const { guests } = await save(list => list);
  return guests.filter(g => !g.show).sort((a, b) => a.added - b.added);
};
