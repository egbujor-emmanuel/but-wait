// Brings the channel over from the Sprite: the owner's key and list, and the nights worked there.
import { randomUUID } from 'node:crypto';
import * as store from '../server/store.js';
import { writeBytes } from '../server/place.js';
const day = n => new Date(n.at).toISOString().slice(0, 10);
/** Nights from both places, in order. For a day that both have, the copy keeps its own. */
const nights = (own = [], theirs = []) => {
  const days = new Set(own.map(day));
  return [...theirs.filter(n => !days.has(day(n))), ...own].sort((a, b) => a.at - b.at);
};
const VOICE = /^[0-9a-f]{32}\.mp3$/;

/** @param {{owner: object, key: string}} from what is on the Sprite's disk @param {{fetchVoice: (name: string) => Promise<Buffer>, voices?: string[]}} how */
export async function bring({ owner, key }, { fetchVoice, voices = [] }) {
  if (!Array.isArray(owner?.tasks) || !Array.isArray(owner?.log) || !/^[\w-]{32}$/.test(key)) throw new Error('that is not a channel');
  await writeBytes('owner.key', key);
  const now = await store.update(s => ({
    ...s,
    tasks: owner.tasks.map(t => ({ ...t, id: t.id || randomUUID() })),
    box: owner.box || s.box,
    log: nights(s.log, owner.log).slice(-200),
    episodes: nights(s.episodes, owner.episodes).slice(-14),
  }));
  let heard = 0;
  for (const name of voices.filter(v => VOICE.test(v))) {
    await writeBytes(`voice/${name}`, await fetchVoice(name));
    heard++;
  }
  return { tasks: now.tasks.length, nights: now.log.length, episodes: now.episodes.length, voices: heard };
}
