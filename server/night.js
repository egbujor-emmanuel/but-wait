// The night shift. A Sprite automation wakes the machine, runs this, and lets it go back to sleep.
import { pathToFileURL } from 'node:url';
import * as store from './store.js';
import { makeShow, validate, userPrompt, finish, quietShow, SYSTEM, SCHEMA } from './show.js';
import { patientWriter, nightWriter, ask, askAtNight, saveToBox } from './connectors.js';
import { audio } from './voice.js';
import { parts, voiceFor, LINES } from './lines.js';
import { cleanPaper } from './paper.js';
import { choose } from './choose.js';
import { openTask } from './open.js';
import * as guests from './guests.js';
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

const AT_NIGHT = { write: nightWriter, askAi: askAtNight };
export async function nightShift({
  force = false,
  now = Date.now(),
  trigger = 'schedule',
  open = trigger === 'schedule',
  deps = trigger === 'schedule' ? AT_NIGHT : {},
} = {}) {
  const started = Date.now(),
    state = await store.expire(now, STALE),
    ready = state.tasks.filter(t => t.status === 'waiting' && t.show).length;
  const pick = ready >= SHELF && !force ? null : choose(state.tasks, now),
    steps = [];
  for (const l of Object.values(LINES).flat()) await audio(l, { keep: true }).catch(() => {});
  let result = ready ? `${ready} ${ready === 1 ? 'show' : 'shows'} already waiting` : "Nothing on the owner's list",
    why,
    by;
  if (pick) {
    const { show, steps: did } = await prepare(pick.task.text, pick.task.skips, {
        ...deps,
        last: pick.task.last,
        paper: pick.task.paper,
        soft: pick.task.soft,
      }),
      lines = show.busy ? 0 : await record(show, show.lang);
    steps.push(...did, ...(lines ? [`Recorded ${lines} voice lines`] : []));
    result = show.busy ? 'no show tonight, so it stays on the list' : 'show ready';
    why = pick.why;
    by = show.source;
    if (show.gift && !show.busy) {
      try {
        await saveToBox(
          `But Wait ${new Date(started).toISOString().slice(0, 10)} ${show.gift.title.replace(/[^\w -]/g, '')}.txt`,
          show.gift.body,
        );
        steps.push('Shipped the gift in a Box');
      } catch {
        /* Box is optional */
      }
    }
    if (!show.busy) await store.setShow(pick.task.id, show, pick.task.skips);
  }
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
