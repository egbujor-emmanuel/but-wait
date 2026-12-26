// The night shift. A Sprite automation wakes the machine, runs this, and lets it go back to sleep.
import { pathToFileURL } from 'node:url';
import * as store from './store.js';
import { makeShow, validate, userPrompt, SYSTEM, SCHEMA } from './show.js';
import { writer, ask, saveToBox } from './connectors.js';
import { audio, parts, voiceFor, LINES } from './voice.js';
const DAY = 86_400_000, SHELF = 3, STALE = 2 * DAY - DAY / 12; // at most three shows waiting; two nights unwatched is a no

// Which task to work on is decided by rules a person can read, not by the AI.
export function choose(tasks, now = Date.now()) {
  const open = tasks.filter(t => t.status === 'waiting' && !t.show);
  const score = t => (now - t.added) / DAY + t.skips * 2;
  const pick = [...open].sort((a, b) => score(b) - score(a))[0];
  if (!pick) return null;
  const days = Math.floor((now - pick.added) / DAY);
  const why = pick.skips ? `passed on ${pick.skips} time${pick.skips > 1 ? 's' : ''}, so it gets a new angle` : days ? `waiting longest: ${days} day${days > 1 ? 's' : ''}` : 'next on the list';
  return { task: pick, why };
}

const CHECK = `You check a free gift before it goes on air: a draft, script or checklist meant to save someone time on their task. List problems only if they are real: an invented fact, name, number, price, link or law; something useless or off-task; missing brackets around an unknown. JSON: {"ok":true|false,"problems":["..."]}`;
const CHECK_SCHEMA = { type: 'object', properties: { ok: { type: 'boolean' }, problems: { type: 'array', items: { type: 'string' } } }, required: ['ok', 'problems'] };

export async function prepare(task, skips, { write = writer, askAi = ask } = {}) {
  const steps = [];
  let show = await makeShow(task, { skips, writer: write });
  steps.push(show.source === 'house' ? 'used the house reel' : `wrote it with ${show.source}`);
  if (show.source !== 'house' && show.mode === 'show') {
    try {
      const { raw } = await askAi(CHECK, `Task: """${task}"""\nGift: """${show.gift.title}\n${show.gift.body}"""`, CHECK_SCHEMA);
      const v = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
      if (v.ok || !v.problems?.length) steps.push('checked the gift: fine');
      else {
        const again = await askAi(SYSTEM, `${userPrompt(task, skips)}\nYour last gift had problems. Fix them: ${v.problems.slice(0, 4).join('; ').slice(0, 600)}`, SCHEMA);
        const s = validate(again.raw, show.mode);
        if (s.mode !== 'stop') { show = { ...show, ...s, payments: { count: 3, minutes: Math.ceil(s.minutes / 3) } }; steps.push('found a problem in the gift and rewrote it'); }
      }
    } catch (e) { steps.push(`could not double-check the gift (${e.message})`); }
  }
  return { show, steps };
}

export async function nightShift({ force = false, now = Date.now() } = {}) {
  const started = Date.now();
  const state = await store.expire(now, STALE);
  const ready = state.tasks.filter(t => t.status === 'waiting' && t.show).length;
  const pick = ready >= SHELF && !force ? null : choose(state.tasks, now);
  for (const l of Object.values(LINES).flat()) await audio(l, { keep: true }).catch(() => {});
  if (!pick) { const e = { at: started, result: ready ? `${ready} ${ready === 1 ? 'show' : 'shows'} already waiting` : 'nothing on the list', steps: [], ms: Date.now() - started }; await store.log(e); return e; }
  const { show, steps } = await prepare(pick.task.text, pick.task.skips);
  let recorded = 0;
  for (const [name, text] of Object.entries(parts(show))) { const voice = voiceFor(name, show.lang); if (!voice) continue; try { await audio(text, { keep: true, voice }); recorded++; } catch { break; } }
  if (recorded) steps.push(`recorded ${recorded} voice lines`);
  if (show.gift) { try { await saveToBox(`But Wait ${new Date(started).toISOString().slice(0, 10)} ${show.gift.title.replace(/[^\w -]/g, '')}.txt`, show.gift.body); steps.push('shipped the gift in a Box'); } catch { /* Box is optional */ } }
  await store.setShow(pick.task.id, show);
  const entry = { at: started, result: 'show ready', why: pick.why, by: show.source, steps, ms: Date.now() - started };
  await store.log(entry);
  return entry;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) nightShift().then(e => console.log(JSON.stringify(e))).catch(e => { console.error(e); process.exit(1); });
