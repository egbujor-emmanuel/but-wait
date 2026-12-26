import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { speak } from './connectors.js';
// Justine, and the caller from next Thursday. A language without a voice simply plays with her words on screen.
const HOST = { en: 'aura-2-thalia-en', es: 'aura-2-celeste-es', fr: 'aura-2-agathe-fr', de: 'aura-2-viktoria-de', it: 'aura-2-livia-it', nl: 'aura-2-rhea-nl' };
const CALLER = { en: 'aura-2-orion-en' };
export const voiceFor = (part, lang = 'en') => (part === 'said' ? CALLER : HOST)[lang] || null;
const DIR = join(process.env.DATA_DIR || 'data', 'voice');
const pending = new Map();
const file = (text, voice) => join(DIR, createHash('sha256').update(voice + '\n' + text).digest('hex').slice(0, 32) + '.mp3');

export const LINES = {
  hold: ["Hold the line, caller. I'm fetching it from the back.", "Ooh, that's a good one. Don't touch that dial.", "Somebody get the good pedestal. We have a caller."],
  sold: ['Sold! To the person who has been avoiding it.'],
  later: ["Not tonight? That's fine. I know where you live. In a caring way."]
};
// keep=false for visitors: their words are held in memory for playback and never written to disk.
export async function audio(text, { keep = false, say = speak, voice = HOST.en } = {}) {
  const f = file(text, voice);
  try { return await readFile(f); } catch { /* not recorded yet */ }
  if (pending.has(f)) return pending.get(f);
  const p = (async () => {
    const buf = await say(text, voice);
    if (keep) { await mkdir(DIR, { recursive: true }); await writeFile(f + '.part', buf); await rename(f + '.part', f); }
    return buf;
  })().finally(() => pending.delete(f));
  pending.set(f, p);
  return p;
}
export function parts(show) {
  if (show.mode !== 'show') return show.mode === 'gentle' ? { pitch: show.pitch, first: show.first } : {};
  if (show.lang && show.lang !== 'en') return { pitch: show.pitch, gift: show.but, first: show.first };
  return { pitch: show.pitch, said: show.said,
    price: `You could keep paying ${show.retail}. Or tonight, take it home for ${show.payments.count} easy payments of ${show.payments.minutes} ${show.payments.minutes === 1 ? 'minute' : 'minutes'}.`,
    gift: `But wait, there's more! ${show.but.charAt(0).toUpperCase() + show.but.slice(1)}`, first: `Your first step: ${show.first}` };
}
