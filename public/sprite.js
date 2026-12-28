// Her Sprite. The page asks it for nearly everything, and carries on alone if it doesn't answer.
import { live } from './live.js';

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
