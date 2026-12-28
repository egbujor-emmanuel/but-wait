// The night shift: running it now on the viewer's own list, the show she made last night for everyone, and her log.
import { unlock } from './audio.js';
import { owner, patch, remember, shown } from './list.js';
import { live } from './live.js';
import { heavy } from './mood.js';
import { air } from './onair.js';
import { $, bullets, lost, make, OWNER, show, still, toTop, wait } from './page.js';
import { ask, get, there } from './sprite.js';
import { press, voicesFor } from './studio.js';

const DAY = 86_400_000,
  MOST = 8; // tasks sent along for one shift

const step = text => $('steps').append(make('li', text));
export async function night() {
  const button = $('night');
  if (button.getAttribute('aria-disabled')) return;
  unlock();
  button.setAttribute('aria-disabled', 'true');
  button.textContent = 'Justine is working on it';
  $('steps').replaceChildren();
  step('Woke up and read your list');
  try {
    await (OWNER ? ownersNight() : visitorsNight(button));
  } catch {
    step('That did not work this time. Your list is safe; run it again in a moment.');
  } finally {
    button.removeAttribute('aria-disabled');
    button.textContent = 'Run the night shift now';
  }
}
async function ownersNight() {
  const { log } = await owner('night'),
    done = log[0];
  if (!done) return;
  if (done.why) step(`Picked one: ${done.why}`);
  (done.steps.length ? done.steps : [done.result]).forEach(step);
}
async function visitorsNight(button) {
  const waiting = live.list.filter(t => t.status === 'waiting'),
    here = waiting.filter(t => !t.tonight),
    todo = here.filter(t => !t.show),
    tasks = [todo, here, waiting].find(some => some.length).slice(-MOST),
    j = await nightFor(tasks),
    task = tasks[j.picked],
    stopped = j.show.mode === 'stop',
    voices = stopped ? null : voicesFor(j.show);
  step(`Picked “${task.text}”: ${j.why}`);
  for (const s of j.steps) {
    await wait(still ? 0 : 450);
    step(s);
  }
  for (const c of j.caught || []) step(`What she caught: ${c}`);
  if (j.show.busy) {
    step('It is still on your list. Run the shift again in a few minutes.');
    return;
  }
  if (!stopped) patch(task.id, () => ({ show: j.show }));
  const go = Object.assign(make('button', heavy(task) ? 'It is ready. Open it' : 'Your show is ready. Watch it'), {
      type: 'button',
      className: 'second',
      onclick: () => {
        unlock();
        toTop();
        air(task.text, task.id, j.show, voices);
      },
    }),
    li = make('li', '');
  li.append(go);
  $('steps').append(li);
  if (document.activeElement === button || lost()) go.focus({ preventScroll: true });
}
/** Her Sprite picks one and works on it. If it doesn't answer, the same rules are run on this page. */
async function nightFor(tasks) {
  if (await there(8000))
    try {
      const sent = tasks.map(t => ({ text: t.text, skips: t.skips, last: t.last, days: (Date.now() - t.added) / DAY, ...shown(t) }));
      return await ask('/api/night', { tasks: sent }, 45_000);
    } catch {
      live.up = false;
    }
  const [{ choose }, { makeShow }] = await Promise.all([import('/house/choose.js'), import('/house/show.js')]),
    { task, why } = choose(tasks.map(t => ({ ...t, show: null }))),
    made = await makeShow(task.text, { skips: task.skips, ...shown(task) });
  return {
    picked: tasks.findIndex(t => t.id === task.id),
    why,
    show: made,
    steps: [
      made.busy
        ? 'Her Sprite is not answering, so there is no show for this one yet'
        : 'Used a show from the shelf, because her Sprite is not answering',
    ],
    caught: [],
  };
}

/** The show she made last night for anyone to watch, with her own mistakes left in. */
export async function lastNight() {
  const { episode: e } = await get('/api/episode').catch(() => ({}));
  if (!e) return;
  $('ep-task').textContent = `“${e.task}”`;
  $('ep-when').textContent = new Date(e.at).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  $('ep-caught').replaceChildren(...bullets(e.caught));
  $('ep-why').hidden = !e.caught.length;
  $('ep-watch').onclick = () => {
    press();
    air(e.task, remember(e.task), e.show, voicesFor(e.show, e.voices));
  };
  show('episode');
}

const row = cells => {
  const tr = document.createElement('tr');
  tr.append(...cells.map(c => make('td', c)));
  return tr;
};
const nightRow = n =>
  row([
    new Date(n.at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }),
    `${[n.why ? `Picked the owner's task (${n.why.replace('you passed', 'passed')})` : n.result, ...n.steps].join('. ')}.`,
    `${Math.max(1, Math.round(n.ms / 1000))} s`,
  ]);
/** The last week of her log. It also says at what hour she gets up. */
export async function drawLog() {
  try {
    const { nights } = await get('/api/log');
    if (!nights.length) {
      $('nights').replaceChildren(row(['Tonight', 'Her first shift starts at two in the morning.', '']));
      return;
    }
    const last = new Date(nights[0].at);
    live.shift = [last.getUTCHours(), last.getUTCMinutes()];
    $('nights').replaceChildren(...nights.slice(0, 7).map(nightRow));
  } catch {
    $('nights').replaceChildren(row(['', "The log lives on her Sprite, and it isn't answering right now.", '']));
  }
}
