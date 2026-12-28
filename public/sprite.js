// Her Sprite. The page asks it for nearly everything, and carries on alone if it doesn't answer.
import { live } from './live.js';
import { wait } from './page.js';

export async function post(path, data, ms = 11_000) {
  const r = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(ms),
  });
  const j = await r.json();
  if (!r.ok) throw Object.assign(new Error(j.error || 'No answer'), { status: r.status });
  return j;
}
/** For questions, where asking twice does no harm: a connection that drops for a moment gets a second try. */
export async function ask(path, data, ms) {
  try {
    return await post(path, data, ms);
  } catch (e) {
    if (!(e instanceof TypeError)) throw e; // she answered, or took too long
    await wait(700);
    return post(path, data, ms);
  }
}
export async function get(path) {
  const r = await fetch(path, { signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw Object.assign(new Error('No answer'), { status: r.status });
  return r.json();
}

let tell = () => {};
/** What the page does each time it finds out whether she is there. */
export const onKnock = f => {
  tell = f;
};
export async function knock() {
  try {
    const r = await fetch('/api/health', { signal: AbortSignal.timeout(8000) });
    live.up = r.ok && Boolean((await r.json()).ok);
  } catch {
    live.up = false;
  }
  tell();
}
/** Is she there? After a no she gets a moment to say yes, before the page carries on alone. */
export async function there(patience = 2500) {
  if (live.up === false) await Promise.race([knock(), wait(patience)]);
  return live.up !== false;
}
