// The owner's list and the log of her nights.
import { randomUUID, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { readBytes, shelf, writeBytes } from './place.js';
import { cleanTask } from './show.js';
const EMPTY = { tasks: [], log: [] };
const owner = shelf('owner.json', EMPTY);
export const { read, update } = owner;

export const add = (text, { paper = '', soft = false, looks = 0, from = '' } = {}) => {
  const t = cleanTask(text);
  if (!t) throw new Error('empty task');
  return update(s => ({
    ...s,
    tasks: [
      ...s.tasks,
      {
        id: randomUUID(),
        text: t,
        ...(paper ? { paper, soft, looks } : {}),
        ...(from ? { from } : {}),
        added: Date.now(),
        skips: 0,
        status: 'waiting',
        show: null,
      },
    ],
  }));
};
const change = (id, f) => update(s => ({ ...s, tasks: s.tasks.map(t => (t.id === id ? f(t) : t)) }));
const back = (t, now) => ({ ...t, status: 'waiting', skips: t.skips + 1, skipped: now, last: t.show?.pitch || t.last || '', show: null });
export const buy = id => change(id, t => ({ ...t, status: 'bought', bought: Date.now() }));
export const done = id => change(id, t => ({ ...t, status: 'done', finished: Date.now() }));
export const skip = id => change(id, t => back(t, Date.now()));
export const remove = id => update(s => ({ ...s, tasks: s.tasks.filter(t => t.id !== id) }));
// The owner may have finished or passed on the task while she was writing. What the owner did wins.
export const setShow = (id, show, skips) =>
  change(id, t => (t.status === 'waiting' && (skips === undefined || t.skips === skips) ? { ...t, show, made: Date.now() } : t));
// A show left on the shelf counts as a no, so the task goes back to be sold differently.
export const expire = (now, maxAge) =>
  update(s => ({
    ...s,
    tasks: s.tasks.map(t => (t.status === 'waiting' && t.show && now - (t.made || now) >= maxAge ? back(t, now) : t)),
  }));
// Papers from the owner's Box: the ones she has dealt with, how often she has failed to read one, and the names her owner should look at.
const setAside = (names = [], name, aside) => [...names.filter(n => n !== name), ...(aside ? [name] : [])].slice(-8);
export const sawPaper = ({ id, sha1, name }, { aside = false } = {}) =>
  update(s => {
    const { seen, tries: { [id]: _, ...tries } = {}, aside: names } = s.box || {};
    return { ...s, box: { seen: { ...seen, [id]: sha1 }, tries, aside: setAside(names, name, aside) } };
  });
const GIVE_NOTICE = 3; // failed nights before its owner is told. She keeps trying after that, when nothing newer is waiting
export const missedPaper = ({ id, name }) =>
  update(s => {
    const { seen = {}, tries = {}, aside: names } = s.box || {},
      n = (tries[id] || 0) + 1;
    return { ...s, box: { seen, tries: { ...tries, [id]: n }, aside: setAside(names, name, n >= GIVE_NOTICE) } };
  });
/** One line for each night: writing it again replaces it. */
export const log = entry => update(s => ({ ...s, log: [...s.log.filter(n => n.at !== entry.at), entry].slice(-200) }));
export const setEpisode = episode => update(s => ({ ...s, episodes: [...(s.episodes || []), episode].slice(-14) }));

/** The key to the owner's channel. The first call makes it. */
export async function ownerKey() {
  const kept = String((await readBytes('owner.key')) || '').trim();
  if (kept) return kept;
  await writeBytes('owner.key', randomBytes(24).toString('base64url'), 0o600);
  return String(await readBytes('owner.key')).trim();
}
const h = s => createHash('sha256').update(String(s)).digest();
export const isOwner = async key => Boolean(key) && timingSafeEqual(h(key), h(await ownerKey()));
