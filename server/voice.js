import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { speak } from './connectors.js';
import { recording, voiceFor } from './lines.js';
import { has, readBytes, writeBytes } from './place.js';
export const SHIPPED = join(import.meta.dirname, '..', 'public', 'voice');
const pending = new Map();
const mine = name => `voice/${name}`;
const shipped = name => readFile(join(SHIPPED, name)).catch(() => null);
export const kept = async name =>
  (await access(join(SHIPPED, name)).then(
    () => true,
    () => false,
  )) || has(mine(name));
/** A recording by its name, or null. @param {string} name @returns {Promise<Buffer|null>} */
export const recorded = async name => (await shipped(name)) || readBytes(mine(name));

// keep=false for visitors: their words are held in memory for playback and never written down. stored=false when she can't have recorded it before.
export async function audio(text, { keep = false, stored = true, say = speak, voice = voiceFor('line') } = {}) {
  const name = await recording(text, voice),
    had = await (keep || stored ? recorded : shipped)(name).catch(() => null);
  if (had) return had;
  if (pending.has(name)) return pending.get(name);
  const p = (async () => {
    const buf = await say(text, voice);
    if (keep) await writeBytes(mine(name), buf);
    return buf;
  })().finally(() => pending.delete(name));
  pending.set(name, p);
  return p;
}
