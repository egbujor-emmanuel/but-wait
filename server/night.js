// The night shift. A Sprite automation wakes the machine, runs this, and lets it go back to sleep.
import { pathToFileURL } from 'node:url';
import * as store from './store.js';
import * as guests from './guests.js';
import { prepare, BUSY } from './prepare.js';
import { openTray, sendBack } from './intray.js';
import { nightWriter, askAtNight, readPaper, ownersBox } from './connectors.js';
import { audio } from './voice.js';
import { parts, voiceFor, LINES } from './lines.js';
import { choose } from './choose.js';
import { openTask } from './open.js';

const DAY = 86_400_000,
  SHELF = 3,
  STALE = 2 * DAY - DAY / 12; // at most three shows waiting; two nights on the shelf is a no
// How long she keeps starting new work, for the owner and then for visitors. The automation gives the whole night an hour.
const OWNER_TIME = 300_000,
  LEFT_TIME = 900_000,
  AT_ONCE = 3;
// How long she waits for the Box to wake up (see intray.js), and how often she knocks.
const RENEWAL = 200_000,
  KNOCK = 21_000;
const AT_NIGHT = { write: nightWriter, askAi: askAtNight };

/** Records her lines for a show, so it plays at once in the morning. */
async function record(show) {
  let n = 0;
  for (const [name, text] of Object.entries(parts(show))) {
    const voice = voiceFor(name, show.lang);
    if (!voice) continue;
    try {
      await audio(text, { keep: true, voice });
      n++;
    } catch {
      break;
    }
  }
  return n;
}

/** The owner's own work: the hardest task to face, and every paper that came in today. */
async function forTheOwner(steps, { box, read, wait, deps, force, now, ownerTime }) {
  const post = box
    ? await openTray(box, read, wait).catch(e => {
        console.warn('the Box would not open:', e.message);
        return { fresh: [], steps: ["Could not open the owner's Box tonight"], shut: true };
      })
    : { fresh: [], steps: [] };
  steps.push(...post.steps);
  const { tasks } = await store.expire(now, STALE),
    ready = tasks.filter(t => t.status === 'waiting' && t.show).length,
    pick = ready >= SHELF && !force ? null : choose(tasks, now),
    tonight = [...(pick ? [pick.task] : []), ...post.fresh.filter(t => t.id !== pick?.task.id)];
  if (!tonight.length)
    return { result: ready ? `${ready} ${ready === 1 ? 'show' : 'shows'} already waiting` : "Nothing on the owner's list" };
  let made = 0,
    by;
  for (const until = Date.now() + ownerTime; tonight.length && Date.now() < until;) {
    const t = tonight.shift(),
      did = await prepare(t.text, t.skips, { ...deps, last: t.last, paper: t.paper, soft: t.soft });
    if (did.shelf) {
      steps.push(BUSY); // a prewritten show is not work done, so the task stays on the list
      continue;
    }
    steps.push(...did.steps);
    by ||= did.show.source;
    const lines = await record(did.show);
    if (lines) steps.push(`Recorded ${lines} voice lines`);
    if (box && did.show.gift) steps.push(await sendBack(box, did.show, t, { ...wait, patience: post.shut ? 0 : wait.patience / 4 }));
    await store.setShow(t.id, did.show, t.skips);
    made++;
  }
  const result = made > 1 ? `${made} shows ready` : made ? 'show ready' : 'no show tonight, so it stays on the list';
  return { result, why: pick?.why, by };
}

/** The show anyone can watch. Nothing prewritten goes out as last night's work. */
async function forEveryone(at, trigger, deps) {
  const { episodes = [] } = await store.read(),
    task = openTask(episodes),
    { show, steps, caught, shelf } = await prepare(task, 0, deps);
  if (shelf || show.mode !== 'show') return null;
  await record(show);
  await store.setEpisode({ at, trigger, task, show, caught, steps });
  return task;
}

/** The tasks visitors left with her, three at a time. What she can't get to, or can't get a writer for, goes first tomorrow. */
async function forVisitors(deps, leftTime) {
  const todo = await guests.waiting(),
    until = Date.now() + leftTime;
  let made = 0;
  const worker = async () => {
    for (let g; Date.now() < until && (g = todo.shift());)
      try {
        const did = await prepare(g.task, g.skips, { ...deps, last: g.last, paper: g.paper, soft: g.soft });
        if (did.shelf) continue;
        await guests.finish(g.h, g.skips, did, 'night');
        made++;
      } catch (e) {
        console.warn('a left task failed:', e.message);
      }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return made;
}

const workedOn = n => `Worked on ${n === 1 ? 'one task a visitor' : `${n} tasks visitors`} left with her`;
/** What visitors left and she could not get to earlier the same night. It is added to that night's line in the log. */
export async function restOfTheNight(night, { leftTime = LEFT_TIME, deps = AT_NIGHT } = {}) {
  const more = await forVisitors(deps, leftTime);
  if (!more) return night;
  const left = (night.left || 0) + more,
    entry = { ...night, left, steps: [...night.steps.filter(s => s !== workedOn(night.left)), workedOn(left)] };
  await store.log(entry);
  return entry;
}

/** One part of the night may fail without costing her the rest. */
const orElse = (what, instead) => e => {
  console.warn(`${what} failed:`, e.message);
  return instead;
};

/**
 * @param {object} [options]
 * @param {'schedule'|'hand'|'button'} [options.trigger] Only the automation says 'schedule', and only those nights are shown in public.
 * With 'button' the owner is watching, so she works on their list alone, with the quick writers.
 */
export async function nightShift({
  trigger = 'hand',
  force = false,
  now = Date.now(),
  open = trigger !== 'button',
  deps = trigger === 'button' ? {} : AT_NIGHT,
  read = readPaper,
  box = ownersBox(),
  patience = trigger === 'button' ? RENEWAL / 2 : RENEWAL,
  every = KNOCK,
  at = Date.now(),
  ownerTime = OWNER_TIME,
  leftTime = LEFT_TIME,
} = {}) {
  const steps = [],
    night = { at, trigger, result: 'Started, and not finished', steps, left: 0, ms: 0 };
  const began = Date.now();
  await store.log(night); // first, so that a night which is cut off is in the log as well
  const over = async more => {
    const entry = { ...night, ...more, steps, ms: Date.now() - began };
    await store.log(entry);
    return entry;
  };
  try {
    for (const l of Object.values(LINES).flat()) await audio(l, { keep: true }).catch(() => {});
    const own = await forTheOwner(steps, { box: await box, read, wait: { patience, every }, deps, force, now, ownerTime });
    if (open) {
      const aired = await forEveryone(night.at, trigger, deps).catch(orElse('open show', null));
      steps.push(aired ? `Made the open show: “${aired}”` : 'Could not make the open show tonight');
    }
    const left = trigger === 'button' ? 0 : await forVisitors(deps, leftTime).catch(orElse('left tasks', 0));
    if (left) steps.push(workedOn(left));
    return await over({ ...own, left });
  } catch (e) {
    await over({ result: 'The night broke off early' }).catch(() => {});
    throw e;
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href)
  nightShift({ trigger: process.argv[2] === 'scheduled' ? 'schedule' : 'hand' })
    .then(e => console.log(JSON.stringify(e)))
    .catch(e => {
      console.error(e);
      process.exit(1);
    });
