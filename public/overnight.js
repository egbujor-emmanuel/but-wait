// Leaving a task with her overnight: the only time a visitor's task is kept on her Sprite. A private link is the only way back to it.
import { LINES } from '/house/lines.js';
import { saveEvent } from './calendar.js';
import { find, forgetHers, patch, remember, shown } from './list.js';
import { live } from './live.js';
import { heavy } from './mood.js';
import { air, stopScreen } from './onair.js';
import { $, bullets, clockTime, copy, flash, hide, OWNER, plural, settle, show, toTop } from './page.js';
import { post } from './sprite.js';
import { dim, idle, line, press, quietly, reset, say, stage, state, words } from './studio.js';

/** The next time she gets up. */
export const nextShift = () => {
  const d = new Date();
  d.setUTCHours(...live.shift, 0, 0);
  if (d <= Date.now()) d.setUTCDate(d.getUTCDate() + 1);
  return d;
};
const privateLink = key => `${location.origin}/#tonight=${key}`;
/** The key in the address, when the page was opened from a private link. */
export const inLink = () => !OWNER && /^#tonight=([\w-]{22})$/.exec(location.hash)?.[1];

export async function leave(task, id) {
  const item = find(id);
  toTop();
  const alive = reset();
  hide('order');
  show('tonight');
  waitingFor('One moment.');
  try {
    const g = await post('/api/tonight', { task, skips: item?.skips || 0, last: item?.last || '', ...shown(item) });
    if (!alive()) return;
    if (g.mode === 'stop') {
      stopScreen(g);
      return;
    }
    patch(id, () => ({ tonight: g.key, show: null }));
    tonightScreen(g.key, g);
    if (!heavy({ text: task })) say(LINES.left[0], line('left'), alive);
  } catch (e) {
    if (!alive()) return;
    idle(null);
    quietly(e.status === 429 ? e.message : "She can't be reached just now. It's still on your list.");
  }
}
function waitingFor(text) {
  $('tn-title').textContent = text;
  $('tn-text').textContent = '';
  $('tn-steps').replaceChildren();
  hide('tn-main', 'tn-cal', 'tn-link', 'tn-forget');
  settle($('tn-title'));
}
/** act: look at it, wake her for it, or skip the show she made. */
export async function openTonight(key, act = 'look') {
  const alive = reset(),
    wake = act === 'wake';
  state('tonight');
  hide('order');
  show('tonight');
  waitingFor(wake ? 'She is up, and working on it.' : 'One moment.');
  stage.product('box');
  try {
    const g = await post(`/api/tonight/${act}`, { key }, wake ? 45_000 : 9000);
    if (alive()) tonightScreen(key, g);
  } catch (e) {
    if (alive()) notThere(key, e.status === 404);
  }
}
function notThere(key, gone) {
  const old = gone && live.list.find(t => t.tonight === key);
  if (old) patch(old.id, () => ({ tonight: null }));
  waitingFor(gone ? 'This one is gone' : "She isn't answering");
  $('tn-text').textContent = gone
    ? 'She keeps a task for seven days, or until its owner takes it back. You can put it on air again any time.'
    : 'Your task is safe with her. Try this link again in a few minutes.';
}

/* ---- what the screen says about it ---- */
const titleFor = (g, soft) => {
  if (g.show) return soft ? 'It is ready when you are' : 'She worked on it';
  return g.busy ? 'Her writers are busy' : 'She has it';
};
const textFor = g => {
  const task = `“${g.task}”`,
    hour = `${clockTime(nextShift())} your time`;
  if (g.show) {
    const angle = g.skips ? `, and this is a new angle: you passed on it ${g.skips === 1 ? 'once' : plural(g.skips, 'time')}` : '';
    return `${task}. ${g.how === 'woken' ? 'You woke her' : 'She got up'} at ${clockTime(g.made)}${angle}.`;
  }
  if (g.busy)
    return `She got up, and every writer she asked had their hands full. ${task} is still with her. Wake her again in a few minutes, or leave it: she gets up at ${hour}.`;
  return `${task} is on her Sprite. She gets up at ${hour} and works on it while this page is closed${g.skips ? ', from a different angle this time' : ''}. Come back with this link. It is the only way in, and she forgets the task after seven days.`;
};
/** g: the task as her Sprite keeps it, with the show once there is one. */
function tonightScreen(key, g) {
  if (g.show?.mode === 'stop') {
    forgetHers(key);
    stopScreen(g.show);
    return;
  }
  const seen = g.paper ? { paper: g.paper, soft: g.soft, looks: g.looks } : {},
    id = live.list.find(t => t.tonight === key)?.id || remember(g.task, seen),
    soft = heavy({ text: g.task }) || g.show?.mode === 'gentle';
  patch(id, () => ({ tonight: key, show: g.show, skips: g.skips }));
  state('tonight', soft ? 'gentle' : '');
  if (soft) dim();
  else stage.product(g.show ? 'gift' : 'box');
  hide('order');
  show('tonight');
  if (location.hash !== `#tonight=${key}`) history.pushState({ air: 1 }, '', `#tonight=${key}`);
  words('');
  show('tn-main', 'tn-forget', 'tn-link');
  $('tn-cal').hidden = Boolean(g.show);
  $('tn-title').textContent = titleFor(g, soft);
  $('tn-text').textContent = textFor(g);
  $('tn-steps').replaceChildren(...bullets(g.show ? [...g.steps, ...g.caught.map(c => `What she caught: ${c}`)] : []));
  $('tn-main').textContent = g.show ? (soft ? 'Open it' : 'Watch it') : 'Wake her now';
  tonightButtons(key, g, id);
  $('tn-title').focus({ preventScroll: true });
}
function tonightButtons(key, g, id) {
  $('tn-main').onclick = () => {
    press();
    if (g.show) air(g.task, id, g.show);
    else openTonight(key, 'wake');
  };
  $('tn-cal').onclick = e => {
    saveEvent({ title: `But Wait: ${g.task}`, text: `She worked on it overnight. Open it here:\n${privateLink(key)}`, minutes: 15 });
    flash(e.target, 'Tomorrow at nine');
  };
  $('tn-link').onclick = e => copy(e.target, privateLink(key));
  $('tn-forget').onclick = async () => {
    try {
      await post('/api/tonight/forget', { key });
    } catch (e) {
      if (e.status !== 404) {
        $('tn-text').textContent = "That didn't reach her. Try again in a moment.";
        return;
      }
    }
    patch(id, () => ({ tonight: null, show: null }));
    idle(null);
    quietly('Forgotten. It is only on your own list now.');
  };
}
/** Coming back in the morning: what she finished is on the screen before anything is pressed. */
export async function morning() {
  let first = null;
  for (const t of live.list.filter(x => x.status === 'waiting' && x.tonight && !x.show).slice(-5))
    try {
      const g = await post('/api/tonight/look', { key: t.tonight }, 8000);
      if (g.show) {
        first ||= [t.tonight, g];
        patch(t.id, () => ({ show: g.show }));
      }
    } catch (e) {
      if (e.status === 404) patch(t.id, () => ({ tonight: null }));
    }
  if (first && document.body.dataset.state === 'idle' && !$('task').value && !live.clicked) {
    hide('hear');
    tonightScreen(...first);
  }
}
