// The list: in this browser for visitors, on the Sprite for the owner.
import { live } from './live.js';
import { $, OWNER } from './page.js';
import { post } from './sprite.js';

const KEY = 'butwait.list',
  MOST = 40;
/** Something kept in this browser. Whatever is damaged or missing counts as empty. */
const stored = key => {
  try {
    const kept = JSON.parse(localStorage.getItem(key));
    return Array.isArray(kept) ? kept : [];
  } catch {
    return [];
  }
};
const store = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private window: it lasts until the tab closes */
  }
};

let redraw = () => {};
/** Who draws the list whenever it changes. */
export const onList = f => {
  redraw = f;
};
export const keep = next => {
  live.list = next;
  if (!OWNER) store(KEY, next.slice(-MOST));
  redraw();
};
if (!OWNER) {
  live.list = stored(KEY);
  addEventListener('storage', e => {
    if (e.key !== KEY) return;
    live.list = stored(KEY);
    redraw();
  }); // the same list open in another tab
}

export const find = id => live.list.find(t => t.id === id);
export const patch = (id, change) => keep(live.list.map(t => (t.id === id ? { ...t, ...change(t) } : t)));
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
/** Puts a task on the list, or finds it there. seen: what she read, when it came with a paper. */
export function remember(text, seen = {}) {
  const old = live.list.find(t => t.text.toLowerCase() === text.toLowerCase());
  if (old) {
    patch(old.id, () => ({ status: 'waiting', ...seen }));
    return old.id;
  }
  const id = newId();
  keep([...live.list, { id, text, skips: 0, added: Date.now(), status: 'waiting', ...seen }]);
  return id;
}
/** What she read, sent along with the task it belongs to. */
export const shown = t => (t?.paper ? { paper: t.paper, soft: Boolean(t.soft), looks: t.looks || 0 } : {});

/* ---- the owner's list ---- */
export const OWNER_NOTE = 'This is your own list, and only your key opens it. Justine works on one item every night at two.';
/** One press on the owner's list. With no act it only asks for the list. */
export async function owner(act, data = {}) {
  const j = act ? await post(`/api/owner/${act}`, data, act === 'night' ? 240_000 : 60_000) : await ownersList();
  keep(j.tasks);
  if (j.box?.on) $('lineup-note').textContent = aboutBox(j.box.aside);
  return j;
}
async function ownersList() {
  const r = await fetch('/api/owner');
  if (!r.ok) throw Object.assign(new Error('locked'), { status: r.status });
  return r.json();
}
function aboutBox(aside) {
  const how = 'Put a photo of a letter in the "But Wait" folder in your Box, and the answer is in the Finished folder there by morning.',
    failed = `I couldn't help with ${aside.join(', ')}. Please look at ${aside.length === 1 ? 'that one' : 'those'} yourself.`;
  return [OWNER_NOTE, how, ...(aside.length ? [failed] : [])].join(' ');
}

/* ---- taking one back that was left with her overnight ---- */
// It has to reach her. If it doesn't, the key waits in this browser and is sent again the next time the page opens.
const OUTBOX = 'butwait.forget';
const setOutbox = keys => store(OUTBOX, [...new Set(keys)].slice(-20));
export async function forgetHers(key) {
  setOutbox([...stored(OUTBOX), key]);
  try {
    await post('/api/tonight/forget', { key });
  } catch (e) {
    if (e.status !== 404) return;
  }
  setOutbox(stored(OUTBOX).filter(k => k !== key));
}
export const takeBack = t => {
  if (t?.tonight) forgetHers(t.tonight);
};
export const emptyOutbox = () => stored(OUTBOX).forEach(forgetHers);
