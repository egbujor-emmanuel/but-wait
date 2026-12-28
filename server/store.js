// The owner's list, on the Sprite's own disk. The server and the night shift are two programs, so they take turns with a lock.
import { mkdir, readFile, writeFile, rename, copyFile, rmdir, stat } from 'node:fs/promises';
import { randomUUID, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { join } from 'node:path';
import { cleanTask } from './show.js';
const dir = () => process.env.DATA_DIR || 'data';
const EMPTY = { tasks: [], log: [] },
  LOCK_STALE = 10_000,
  LOCK_PATIENCE = 15_000;
const load = async f => {
  try {
    return JSON.parse(await readFile(f, 'utf8'));
  } catch (e) {
    return e.code === 'ENOENT' ? null : Promise.reject(e);
  }
};

/** One file on the disk that two programs can read and change safely. */
export function shelf(file, empty, { backup = true } = {}) {
  const path = () => join(dir(), file);
  let chain = Promise.resolve();
  async function read() {
    // if the file is ever damaged, the last good copy takes over
    try {
      return (await load(path())) ?? empty;
    } catch (e) {
      const old = backup ? await load(path() + '.bak') : empty;
      if (old) {
        console.error(`${file} damaged, using the last good copy:`, e.message);
        return old;
      }
      throw e;
    }
  }
  async function write(state) {
    const part = `${path()}.${process.pid}-${randomUUID()}.part`;
    await writeFile(part, JSON.stringify(state, null, 1), { mode: 0o600 });
    if (backup && (await load(path()).catch(() => null))) await copyFile(path(), path() + '.bak');
    for (let i = 0; ; i++)
      try {
        await rename(part, path());
        return state;
      } catch (e) {
        if (i > 20 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e;
        await new Promise(r => setTimeout(r, 15));
      } // Windows says no while someone is reading
  }
  async function locked(fn) {
    // a folder can only be made once, which makes it a lock both programs respect
    await mkdir(dir(), { recursive: true });
    const lock = path() + '.lock',
      give = Date.now() + LOCK_PATIENCE;
    for (;;) {
      try {
        await mkdir(lock);
        break;
      } catch (e) {
        if (!['EEXIST', 'EPERM', 'EACCES'].includes(e.code)) throw e;
        const age = await stat(lock).then(
          s => Date.now() - s.mtimeMs,
          () => 0,
        );
        if (age > LOCK_STALE) await rmdir(lock).catch(() => {}); // its owner stopped half way
        if (Date.now() > give) throw new Error('the list is busy');
        await new Promise(r => setTimeout(r, 8 + Math.random() * 20));
      }
    }
    try {
      return await fn();
    } finally {
      await rmdir(lock).catch(() => {});
    }
  }
  const update = fn => {
    const p = chain.then(() => locked(async () => write(fn(await read()))));
    chain = p.catch(() => {});
    return p;
  };
  return { read, update };
}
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

/** The key to the owner's channel. The first call makes it, beside its place and then moved there, so nobody ever reads half a key. */
export async function ownerKey() {
  const file = join(dir(), 'owner.key');
  const kept = await readFile(file, 'utf8').catch(e => (e.code === 'ENOENT' ? '' : Promise.reject(e)));
  if (kept.trim()) return kept.trim();
  const part = `${file}.${randomUUID()}.part`;
  await mkdir(dir(), { recursive: true });
  await writeFile(part, randomBytes(24).toString('base64url'), { mode: 0o600 });
  await rename(part, file);
  return (await readFile(file, 'utf8')).trim();
}
const h = s => createHash('sha256').update(String(s)).digest();
export const isOwner = async key => Boolean(key) && timingSafeEqual(h(key), h(await ownerKey()));
