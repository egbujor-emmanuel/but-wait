// The night on a host that stops a program after five minutes. The timer knocks six times between two and four:
// the first knock is the night itself, and the rest finish what is left, or start again if a night was cut off.
import * as store from '../server/store.js';
import { nightShift, restOfTheNight } from '../server/night.js';
const CUT_OFF = 6 * 60_000, // after this long an unfinished night is not running any more
  OWNER_TIME = 100_000,
  LEFT_TIME = 60_000,
  REST_TIME = 180_000,
  BOX_TIME = 20_000;
const day = at => new Date(at).toISOString().slice(0, 10);
const broken = n => /^(?:Started, and not finished|The night broke off early)$/.test(n.result);

/** @returns {Promise<{did: 'night'|'rest'|'nothing', result?: string}>} */
export async function knock({ now = Date.now(), shift = nightShift, rest = restOfTheNight, box, trigger = 'schedule' } = {}) {
  const { log } = await store.read(),
    tonight = trigger !== 'schedule' ? null : log.filter(n => n.trigger === 'schedule' && day(n.at) === day(now)).at(-1);
  if (tonight && broken(tonight) && now - tonight.at < CUT_OFF) return { did: 'nothing' }; // she is at it now
  if (tonight && !broken(tonight)) return { did: 'rest', left: (await rest(tonight, { leftTime: REST_TIME })).left };
  const night = await shift({
    trigger,
    ownerTime: OWNER_TIME,
    leftTime: LEFT_TIME,
    patience: BOX_TIME,
    every: 5000,
    ...(tonight ? { at: tonight.at } : {}),
    ...(box === undefined ? {} : { box }),
  });
  return { did: 'night', result: night.result };
}
