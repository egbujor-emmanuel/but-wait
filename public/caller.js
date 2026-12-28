// What the viewer brings her: a task typed in, a sentence said out loud, or a photo, a PDF, a screenshot or some text held up to the camera.
import { LINES } from '/house/lines.js';
import { ding, listen, unlock } from './audio.js';
import { owner, remember } from './list.js';
import { live } from './live.js';
import { air, itemUp, pictures, stopScreen } from './onair.js';
import { $, hide, OWNER, settle, show, toTop } from './page.js';
import { develop } from './photo.js';
import { idle, line, note, press, quietly, reset, say, stage, state, turn } from './studio.js';

/* ---- typing ---- */
export async function order(text) {
  hide('hear');
  const task = text.replace(/\s+/g, ' ').trim();
  if (!task) {
    $('task').focus();
    return;
  }
  press();
  if (live.held) {
    start(task, live.held.seen, live.held.picture);
    return;
  }
  note('');
  $('task').value = '';
  if (OWNER) {
    await owner('add', { text: task });
    idle('listed');
    return;
  }
  air(task, remember(task));
}

/* ---- calling in: she hears one sentence, then the sound is gone ---- */
export async function callIn(button, under, done) {
  press();
  hide('hear', 'sound-help');
  turn();
  stage.mouth(0);
  ding();
  const label = button.textContent;
  button.classList.add('live');
  button.textContent = 'Listening. Press when done';
  $(under).textContent = '';
  try {
    const sound = await listen(button);
    button.textContent = 'One moment';
    if (!sound) throw new Error('nothing');
    const r = await fetch('/api/call', {
        method: 'POST',
        headers: { 'content-type': sound.type },
        body: sound,
        signal: AbortSignal.timeout(12_000),
      }),
      { text } = await r.json();
    if (!text) throw new Error('nothing');
    done(text.replace(/[.!]+$/, ''));
  } catch (e) {
    $(under).textContent =
      e.name === 'NotAllowedError'
        ? 'Your browser kept the microphone off. Typing works just as well.'
        : "It's a bad line. Say it again, or type it.";
  } finally {
    button.classList.remove('live');
    button.textContent = label;
  }
}

/* ---- showing her something ---- */
const UNREAD = "She couldn't make that out. Try again closer, flat and in better light, or type what it is.",
  BUSY = "Her glasses are being cleaned. Type what it is and she'll start on that, or try again in a minute.",
  PATIENCE = 28_000,
  SAMPLE_PATIENCE = 9000; // our own sample has a reading on file, so nobody waits long for a fresh one
/** sample: where the reading of our own sample paper is on file, in case she is busy. */
export async function showHer(file, { sample = null } = {}) {
  if (!file) return;
  press();
  const typed = $('task').value.trim();
  note('');
  let print;
  try {
    print = await develop(file);
  } catch (e) {
    note(e.message);
    return;
  }
  toTop();
  if (!history.state?.air) history.pushState({ air: 1 }, '');
  const alive = reset();
  live.held = null;
  state('hold');
  hide('order', 'choose', 'money', 'ahead', 'item-facts');
  show('offer');
  itemUp(live.list.length, typed || 'Whatever this is');
  settle($('item-name'));
  stage.product('letter', print.picture);
  const talk = say(LINES.look[0], line('look'), alive, { patience: 1500 }),
    r = await readIt(print, sample);
  if (!alive()) return;
  if (r.mode === 'stop') {
    stopScreen({ ...r, task: typed });
    return;
  }
  if (r.unread || r.busy) {
    backToOrder(typed, r.unread ? UNREAD : BUSY, r.soft);
    return;
  }
  const seen = seenIn(r, sample),
    task = typed || r.task;
  if (!task) {
    backToOrder('', `She can see it${r.what ? `: ${r.what}` : ''}. What have you been putting off about it?`, r.soft);
    live.held = { seen, picture: print.picture };
    $('task').focus();
    return;
  }
  if (!r.soft) await talk;
  if (alive()) start(task, seen, print.picture, r.show);
}
const seenIn = (r, sample) => ({
  paper: r.paper,
  facts: r.facts,
  looks: r.looks,
  soft: r.soft,
  sample: Boolean(sample),
  ...(r.soft ? { gentle: true } : {}),
});
async function readIt(print, sample) {
  try {
    const r = await fetch('/api/read', {
      method: 'POST',
      headers: { 'content-type': print.type },
      body: print.body,
      signal: AbortSignal.timeout(sample ? SAMPLE_PATIENCE : PATIENCE),
    });
    const j = await r.json();
    if (r.ok && !(sample && (j.busy || j.unread))) return j;
  } catch {
    /* she can't be reached: the viewer can still type */
  }
  return sample
    ? fetch(sample)
        .then(x => x.json())
        .catch(() => ({ busy: true }))
    : { busy: true };
}
function backToOrder(typed, text, soft) {
  idle(null);
  $('task').value = typed;
  if (soft) quietly('');
  note(text);
}
async function start(task, seen, picture, ready = null) {
  $('task').value = '';
  live.held = null;
  note('');
  if (OWNER) {
    await owner('add', { text: task, paper: seen.paper, soft: seen.soft, looks: seen.looks });
    idle('listed');
    return;
  }
  const id = remember(task, seen);
  if (picture) pictures.set(id, picture);
  air(task, id, ready);
}
export async function showSample() {
  unlock();
  $('task').value = '';
  try {
    const r = await fetch('/sample/parking-fine.jpg');
    if (!r.ok) throw new Error('not there');
    await showHer(await r.blob(), { sample: '/sample/parking-fine.json' });
  } catch {
    note("That one didn't load. Try your own.");
  }
}
