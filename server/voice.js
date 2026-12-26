import { mkdir, readFile, writeFile, rename, access } from 'node:fs/promises';
import { join } from 'node:path';
import { speak } from './connectors.js';
import { recording, voiceFor } from './lines.js';
export const SHIPPED = join(import.meta.dirname, '..', 'public', 'voice');
const DIR = join(process.env.DATA_DIR || 'data', 'voice');
const pending = new Map();
export const kept = async name => {
  for (const f of [join(DIR, name), join(SHIPPED, name)])
    if (
      await access(f).then(
        () => true,
        () => false,
      )
    )
      return f;
  return null;
};
const first = async (...files) => {
  for (const f of files)
    try {
      return await readFile(f);
    } catch {
      /* try the next place */
    }
  return null;
};

// keep=false for visitors: their words are held in memory for playback and never written to disk.
export async function audio(text, { keep = false, say = speak, voice = voiceFor('line') } = {}) {
  const name = await recording(text, voice),
    f = join(DIR, name);
  const had = await first(join(SHIPPED, name), f);
  if (had) return had;
  if (pending.has(name)) return pending.get(name);
  const p = (async () => {
    const buf = await say(text, voice);
    if (keep) {
      await mkdir(DIR, { recursive: true });
      await writeFile(f + '.part', buf);
      await rename(f + '.part', f);
    }
    return buf;
  })().finally(() => pending.delete(name));
  pending.set(name, p);
  return p;
}
