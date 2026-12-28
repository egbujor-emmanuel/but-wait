// The line-up under the stage: one row for each task, with the buttons it needs right now.
import { unlock } from './audio.js';
import { openKept } from './deal.js';
import { keep, owner, patch, takeBack } from './list.js';
import { live } from './live.js';
import { heavy } from './mood.js';
import { air } from './onair.js';
import { leave, openTonight } from './overnight.js';
import { $, make, OWNER, plural, toTop } from './page.js';
import { stage } from './studio.js';

/** Where a task stands, in her words, or in plain ones for a hard thing. */
function standing(t, soft) {
  if (t.status === 'done') return soft ? 'Done' : 'Done. It never has to be on television again.';
  if (t.status === 'bought') return soft ? 'Kept' : 'Sold to you';
  if (t.tonight) return t.show ? 'She worked on it. Your show is ready' : 'With her tonight';
  if (soft) return 'Here when you want it';
  if (t.show) return 'Show ready';
  if (t.skips) return `Returned ${t.skips === 1 ? 'once' : plural(t.skips, 'time')}`;
  return 'Waiting its turn';
}
/** The buttons for one task, as [what it says, what it does]. */
function choices(t, soft) {
  const waiting = t.status === 'waiting',
    all = [];
  if (waiting && t.tonight)
    all.push([
      'Look in on it',
      () => {
        unlock();
        toTop();
        openTonight(t.tonight);
      },
    ]);
  else if (waiting)
    all.push([
      soft ? 'Open' : t.show ? 'Watch it' : 'Put on air',
      () => {
        unlock();
        toTop();
        air(t.text, t.id, t.show || null);
      },
    ]);
  if (waiting && !t.tonight && live.up && !OWNER)
    all.push([
      'Leave it with her',
      () => {
        unlock();
        leave(t.text, t.id);
      },
    ]);
  if (t.status === 'bought' && t.show?.gift)
    all.push([
      'Open the gift',
      () => {
        unlock();
        openKept(t);
      },
    ]);
  if (t.status === 'bought')
    all.push(['Mark as done', () => (OWNER ? owner('done', { id: t.id }) : patch(t.id, () => ({ status: 'done' })))]);
  all.push(['Remove', () => remove(t)]);
  return all;
}
function remove(t) {
  if (OWNER) {
    owner('remove', { id: t.id });
    return;
  }
  takeBack(t);
  keep(live.list.filter(x => x.id !== t.id));
}
function row(t) {
  const li = document.createElement('li'),
    name = make('b', t.text),
    soft = heavy(t);
  name.append(make('small', standing(t, soft)));
  li.append(name);
  if (t.status !== 'waiting') li.className = 'won';
  for (const [label, onclick] of choices(t, soft)) {
    const b = Object.assign(make('button', label), { className: 'plain', type: 'button', onclick });
    b.setAttribute('aria-label', `${label}: ${t.text}`);
    li.append(b);
  }
  return li;
}
/** Remembers which button the keyboard is on, because drawing the list again takes that button away. */
function heldButton() {
  const at = document.activeElement;
  if (!$('list').contains(at)) return () => {};
  const index = [...$('list').children].indexOf(at.closest('li')),
    label = at.getAttribute('aria-label');
  return () => {
    const rows = $('list').children,
      same = [...$('list').querySelectorAll('button')].find(b => b.getAttribute('aria-label') === label),
      near = rows[Math.min(index, rows.length - 1)]?.querySelector('button');
    (same || near || $('lineup-h')).focus({ preventScroll: true });
  };
}
export function drawList() {
  const giveBack = heldButton(),
    { list } = live;
  $('list').replaceChildren(...[...list].reverse().map(row));
  giveBack();
  $('empty').hidden = list.length > 0;
  $('night').hidden = !list.some(t => t.status === 'waiting');
  stage.jumper(list.filter(t => t.status !== 'waiting' && !heavy(t)).length);
}
