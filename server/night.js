// The night shift. A Sprite automation wakes the machine, runs this, and lets it go back to sleep.
import { pathToFileURL } from 'node:url';
import * as store from './store.js';
import { makeShow, validate, userPrompt, finish, quietShow, SYSTEM, SCHEMA } from './show.js';
import { patientWriter, nightWriter, ask, askAtNight, readPaper, ownersBox } from './connectors.js';
import { audio } from './voice.js';
import { parts, voiceFor, LINES } from './lines.js';
import { cleanPaper } from './paper.js';
import { choose } from './choose.js';
import { openTask } from './open.js';
import * as guests from './guests.js';
import { giftName } from './box.js';
import { wordFile } from './word.js';
const DAY = 86_400_000,
  SHELF = 3,
  STALE = 2 * DAY - DAY / 12; // at most three shows waiting; two nights on the shelf is a no

const CHECK = `You check a free gift before it goes on air: a draft, script or checklist meant to save someone time on their task. List problems only if they are real: an invented fact, name, number, price, link or law; a detail of the viewer's own situation that the task does not mention, including a count ("the three new tables") or something that supposedly happened; a safety step left out of a job with water, power, heat or height; something useless, obvious or off-task; missing brackets around an unknown. Each problem is one short plain sentence. JSON: {"ok":true|false,"problems":["..."]}`;
const CHECK_SCHEMA = {
  type: 'object',
  properties: { ok: { type: 'boolean' }, problems: { type: 'array', items: { type: 'string' } } },
  required: ['ok', 'problems'],
};
const parse = raw => JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));

// Writes a show, reads its own gift back as a stranger would, and rewrites it once if something is wrong.
export async function prepare(task, skips, { write = patientWriter, askAi = ask, last = '', paper: shown = '', soft = false } = {}) {
  const paper = cleanPaper(shown),
    show = await makeShow(task, { skips, last, paper, soft, writer: write });
  if (show.mode === 'stop') return { show, steps: ['Stopped, because this needs a person and not a show'], caught: [] };
  if (show.quiet) return { show, steps: ['Kept it quiet, with words fixed in advance'], caught: [] };
  if (show.busy) return { show, steps: ['Every writer she can ask was busy'], caught: [] };
  if (show.source === 'house') return { show, steps: ['Used a show from the shelf'], caught: [] };
  const wrote = `${paper ? 'Read what you showed her, and wrote' : 'Wrote'} it with ${show.source}`,
    seen = paper ? `\nThe viewer showed this, so nothing on it is invented: """${paper}"""` : '';
  try {
    const v = parse(
      (await askAi(CHECK, `Task: """${task}"""${seen}\nGift: """${show.gift.title}\n${show.gift.body}"""`, CHECK_SCHEMA)).raw,
    );
    if (v.ok || !v.problems?.length) return { show, steps: [wrote, 'Checked the gift, and it was fine'], caught: [] };
    const caught = v.problems.slice(0, 4).map(p => String(p).slice(0, 160)),
      again = await askAi(
        SYSTEM,
        `${userPrompt(task, skips, last, paper)}\nYour last gift had problems. Fix them: ${caught.join('; ')}`,
        SCHEMA,
      );
    const s = validate(again.raw, show.mode, task, paper);
    if (s.mode === 'stop' || s.mode === 'quiet')
      return { show: quietShow(show.task), steps: [wrote, 'Read it again and kept it quiet instead'], caught: [] };
    return {
      show: finish(show.task, s, again.by || show.source),
      steps: [wrote, `Found ${caught.length === 1 ? 'a problem' : `${caught.length} problems`} in the gift and rewrote it`],
      caught,
    };
  } catch (e) {
    console.warn('gift check failed:', e.message);
    return { show, steps: [wrote, 'Could not double-check the gift tonight'], caught: [] };
  }
}
async function record(show, lang) {
  let n = 0;
  for (const [name, text] of Object.entries(parts(show))) {
    const voice = voiceFor(name, lang);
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
// The show anyone can watch. It may fail without touching the owner's own.
async function openShow(started, trigger, deps) {
  const { episodes = [] } = await store.read(),
    task = openTask(episodes),
    { show, steps, caught } = await prepare(task, 0, deps);
  if (show.source === 'house' || show.mode !== 'show') return null; // nothing prewritten goes out as last night's work
  await record(show, show.lang);
  await store.setEpisode({ at: started, trigger, task, show, caught, steps });
  return task;
}

// The tasks visitors left with her, three at a time. The automation gives her ten minutes, so she stops starting new ones after seven; the rest go first tomorrow.
const LEFT_MOST = guests.MOST,
  LEFT_TIME = 420_000,
  AT_ONCE = 3;
async function leftWithHer(started, deps) {
  let made = 0;
  const todo = (await guests.waiting()).slice(0, LEFT_MOST);
  const worker = async () => {
    for (let g; Date.now() - started < LEFT_TIME && (g = todo.shift());) {
      try {
        const did = await prepare(g.task, g.skips, { ...deps, last: g.last, paper: g.paper, soft: g.soft });
        if (did.show.busy) continue; // still hers to do tomorrow
        await guests.finish(g.h, g.skips, did, 'night');
        made++;
      } catch (e) {
        console.warn('a left task failed:', e.message);
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return made;
}

// Papers the owner dropped into their Box since last time. Each one goes on the list with what she read on it.
const PAPERS = 3, // a night
  OWNER_TIME = 300_000; // the automation gives her ten minutes, and there are other people's tasks to do
// Box's login lasts an hour. The first knock after that has Fly's gateway renew it, and it can answer 500 for a minute or two while it does.
const RENEWAL = 200_000,
  KNOCK = 21_000,
  worthWaiting = e => !e.status || e.status >= 500;
async function patiently(job, { patience, every }) {
  for (const until = Date.now() + patience; ;) {
    try {
      return await job();
    } catch (e) {
      if (!worthWaiting(e) || Date.now() + every > until) throw e;
      await new Promise(r => setTimeout(r, every));
    }
  }
}
async function emptyBox(box, read, wait) {
  const { box: known } = await store.read(),
    papers = (await patiently(() => box.incoming(known?.seen), wait)).slice(0, PAPERS),
    fresh = [];
  let aside = 0;
  for (const p of papers) {
    try {
      const r = await read(await box.take(p), p.type, { budget: 40_000 }),
        task = r.task || (r.what && `deal with ${r.what}`),
        hers = task && !['stop', 'unread'].includes(r.mode); // the rest needs its owner's own eyes
      if (hers) {
        const soft = r.mode !== 'show',
          s = await store.add(task, { paper: r.paper, soft, from: p.name });
        fresh.push(s.tasks.at(-1));
      } else aside++;
      await store.sawPaper(p, { aside: !hers });
    } catch (e) {
      console.warn('a paper from the Box has to wait:', e.message); // it is still in there tomorrow
    }
  }
  const n = papers.length,
    steps = n ? [`Opened the owner's Box and took out ${n === 1 ? 'one paper' : `${n} papers`}`] : [];
  if (aside) steps.push(`Left ${aside === 1 ? 'one' : aside} of them for the owner to look at`);
  return { fresh, steps };
}
async function shipIt(box, show, from, wait) {
  try {
    await patiently(() => box.ship(giftName(show.gift.title, from), wordFile(show.gift.body)), wait);
    return 'Put the gift in the Box as a Word file';
  } catch (e) {
    console.warn('the Box would not take it:', e.message);
    return 'Could not get the gift into the Box tonight';
  }
}

const AT_NIGHT = { write: nightWriter, askAi: askAtNight };
export async function nightShift({
  force = false,
  now = Date.now(),
  trigger = 'schedule',
  open = trigger === 'schedule',
  deps = trigger === 'schedule' ? AT_NIGHT : {},
  read = readPaper,
  box = ownersBox(),
  patience = trigger === 'schedule' ? RENEWAL : RENEWAL / 2, // somebody who pressed the button is watching
  every = KNOCK,
} = {}) {
  const started = Date.now(),
    hers = await box,
    post = hers
      ? await emptyBox(hers, read, { patience, every }).catch(e => {
          console.warn('the Box would not open:', e.message);
          return { fresh: [], steps: ["Could not open the owner's Box tonight"], shut: true };
        })
      : { fresh: [], steps: [] },
    state = await store.expire(now, STALE),
    ready = state.tasks.filter(t => t.status === 'waiting' && t.show).length;
  const pick = ready >= SHELF && !force ? null : choose(state.tasks, now),
    steps = [...post.steps];
  for (const l of Object.values(LINES).flat()) await audio(l, { keep: true }).catch(() => {});
  let result = ready ? `${ready} ${ready === 1 ? 'show' : 'shows'} already waiting` : "Nothing on the owner's list",
    why,
    by;
  // the hardest one to face, and every paper that came in today
  const tonight = [...(pick ? [pick.task] : []), ...post.fresh.filter(t => t.id !== pick?.task.id)];
  let made = 0;
  const opened = Date.now(); // waiting for the Box is not taken out of the time for the work
  for (const t of tonight) {
    if (Date.now() - opened > OWNER_TIME) break; // the rest stay on the list
    const { show, steps: did } = await prepare(t.text, t.skips, { ...deps, last: t.last, paper: t.paper, soft: t.soft });
    steps.push(...did);
    by ||= show.source;
    if (show.busy) continue;
    const lines = await record(show, show.lang);
    if (lines) steps.push(`Recorded ${lines} voice lines`);
    if (hers && show.gift) steps.push(await shipIt(hers, show, t.from, { patience: post.shut ? 0 : patience / 4, every }));
    await store.setShow(t.id, show, t.skips);
    made++;
  }
  if (tonight.length) result = made > 1 ? `${made} shows ready` : made ? 'show ready' : 'no show tonight, so it stays on the list';
  why = pick?.why;
  const aired = open
    ? await openShow(started, trigger, deps).catch(e => {
        console.warn('open show failed:', e.message);
        return null;
      })
    : null;
  if (aired) steps.push(`Made the open show: “${aired}”`);
  const left =
    trigger === 'schedule'
      ? await leftWithHer(started, deps).catch(e => {
          console.warn('left tasks failed:', e.message);
          return 0;
        })
      : 0;
  if (left) steps.push(`Worked on ${left === 1 ? 'one task a visitor' : `${left} tasks visitors`} left with her`);
  const entry = { at: started, trigger, result, why, by, steps, left, ms: Date.now() - started };
  await store.log(entry);
  return entry;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href)
  nightShift()
    .then(e => console.log(JSON.stringify(e)))
    .catch(e => {
      console.error(e);
      process.exit(1);
    });
