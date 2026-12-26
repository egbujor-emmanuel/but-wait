// The owner's list, on the Sprite's own disk. One small file, replaced in one move so a crash can't half-write it.
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { randomUUID, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { join } from 'node:path';
import { cleanTask } from './show.js';
const dir = () => process.env.DATA_DIR || 'data';
const path = () => join(dir(), 'owner.json');
let chain = Promise.resolve();

export async function read() {
  try { return JSON.parse(await readFile(path(), 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return { tasks: [], log: [] }; throw e; }
}
async function write(state) { await mkdir(dir(), { recursive: true }); await writeFile(path() + '.part', JSON.stringify(state, null, 1), { mode: 0o600 }); await rename(path() + '.part', path()); return state; }
export function update(fn) { const p = chain.then(async () => write(fn(await read()))); chain = p.catch(() => {}); return p; }

export const add = text => { const t = cleanTask(text); if (!t) throw new Error('empty task'); return update(s => ({ ...s, tasks: [...s.tasks, { id: randomUUID(), text: t, added: Date.now(), skips: 0, status: 'waiting', show: null }] })); };
const change = (id, f) => update(s => ({ ...s, tasks: s.tasks.map(t => t.id === id ? f(t) : t) }));
export const buy = id => change(id, t => ({ ...t, status: 'bought', bought: Date.now() }));
export const done = id => change(id, t => ({ ...t, status: 'done', finished: Date.now() }));
export const skip = id => change(id, t => ({ ...t, status: 'waiting', skips: t.skips + 1, skipped: Date.now(), show: null }));
export const remove = id => update(s => ({ ...s, tasks: s.tasks.filter(t => t.id !== id) }));
export const setShow = (id, show) => change(id, t => ({ ...t, show, made: Date.now(), status: 'waiting' }));
// A show nobody watched counts as a no, so the task goes back to be sold differently.
export const expire = (now, maxAge) => update(s => ({ ...s, tasks: s.tasks.map(t => t.status === 'waiting' && t.show && now - (t.made || now) >= maxAge ? { ...t, skips: t.skips + 1, skipped: now, show: null } : t) }));
export const log = entry => update(s => ({ ...s, log: [...s.log, entry].slice(-200) }));

export async function ownerKey() {
  const f = join(dir(), 'owner.key');
  try { return (await readFile(f, 'utf8')).trim(); }
  catch { const k = randomBytes(24).toString('base64url'); await mkdir(dir(), { recursive: true }); await writeFile(f, k, { mode: 0o600 }); return k; }
}
const h = s => createHash('sha256').update(String(s)).digest();
export const isOwner = async key => Boolean(key) && timingSafeEqual(h(key), h(await ownerKey()));
