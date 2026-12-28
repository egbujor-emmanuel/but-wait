// After the offer: taking it, two minutes on the clock, or turning it down.
import { LINES, parts } from '/house/lines.js';
import { ding, unlock } from './audio.js';
import { find, owner, patch, takeBack } from './list.js';
import { live } from './live.js';
import { look } from './mood.js';
import { air, fill, giftOut, itemUp } from './onair.js';
import { leave, nextShift, openTonight } from './overnight.js';
import { $, bringUp, clockTime, gsap, hide, OWNER, phone, show, still, toTop } from './page.js';
import { dim, forget, idle, light, line, reset, say, stage, state, turn, words } from './studio.js';

const DEPOSIT = 120; // seconds

/** What happens next, in one line and two buttons. */
export function after(text, main, onMain, other, onOther) {
  hide('choose', 'ahead');
  $('after-text').textContent = text;
  $('after-main').textContent = main;
  $('after-main').onclick = onMain;
  $('after-other').textContent = other;
  $('after-other').onclick = onOther;
  show('after', 'after-other');
  $('after-main').focus({ preventScroll: true });
}

/* ---- taking it ---- */
const finished = () => {
  const { id, show: s } = live.offer;
  if (OWNER) owner('done', { id });
  else patch(id, () => ({ status: 'done', show: null }));
  clearInterval(live.clock);
  toTop();
  idle(s.mode === 'gentle' ? null : 'paid');
};
/** The first step, with the clock for a chore and without it for a hard thing. */
const firstStep = (text, soft) =>
  after(
    text,
    soft ? 'I did it' : 'Start my two minutes',
    soft ? finished : startClock,
    soft ? 'Later' : 'Already did it',
    soft ? () => idle(null) : finished,
  );
export function buy() {
  const { id, show: s, voices, first, filled } = live.offer,
    soft = s.mode === 'gentle',
    alive = turn();
  hide('haggle', 'money');
  stage.price(null);
  forget();
  if (OWNER) owner('buy', { id });
  else {
    takeBack(find(id));
    patch(id, () => ({ status: 'bought', tonight: null, show: { ...s, first }, filled }));
  }
  state('sold', look(s));
  if (!soft) stamp();
  say(parts({ ...s, first }).first, voices.first, alive);
  firstStep(`${soft ? 'One small thing, whenever you are ready.' : 'Two minutes is the deposit. Start with this:'} ${first}`, soft);
  if (phone()) {
    toTop();
    setTimeout(() => alive() && bringUp('after'), 2300);
  }
}
function stamp() {
  ding('sold');
  gsap.fromTo(
    '#sold',
    { visibility: 'visible', scale: 3, rotation: 12, opacity: 0 },
    { scale: 1, rotation: -11, opacity: 1, duration: still ? 0 : 0.32, ease: 'power4.in' },
  );
  gsap.to('#sold', { opacity: 0, delay: 2.4, duration: 0.4 });
}
function startClock() {
  const end = Date.now() + DEPOSIT * 1000;
  const draw = left => {
    $('clock').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  };
  draw(DEPOSIT);
  show('timer');
  clearInterval(live.clock);
  live.clock = setInterval(() => {
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    draw(left);
    if (left) return;
    clearInterval(live.clock);
    ding('sold');
    hide('after-other');
    $('after-text').textContent = "That's your deposit, paid. Stopping is allowed. Carrying on is also allowed.";
  }, 250);
  $('after-main').textContent = 'I did it';
  $('after-main').onclick = finished;
  $('after-other').textContent = 'Stop the clock';
  $('after-other').onclick = () => {
    toTop();
    idle('refund');
  };
}
/** A gift that was taken earlier, opened again from the list. */
export function openKept(t) {
  toTop();
  reset();
  const soft = t.show.mode === 'gentle';
  live.offer = { id: t.id, show: t.show, voices: {}, round: 3, first: t.show.first, filled: t.filled || { ...live.mine } };
  state('sold', look(t.show));
  hide('order', 'money', 'ahead', 'choose', 'item-facts');
  show('offer');
  itemUp(live.list.indexOf(t), t.text);
  if (soft) light(t.show);
  else stage.product('gift');
  fill(t.show);
  words('');
  giftOut();
  firstStep(`Start with this: ${t.show.first}`, soft);
}

/* ---- turning it down ---- */
export function pass() {
  const { id, show: s } = live.offer,
    again = () => {
      unlock();
      air(s.task, id);
    };
  if (s.busy) {
    again(); // nothing was turned down, so nothing is counted
    return;
  }
  const alive = reset(),
    key = find(id)?.tonight,
    turnedDown = t => ({ skips: t.skips + 1, last: s.pitch, show: null });
  forget();
  if (key) {
    patch(id, turnedDown);
    hide('order');
    openTonight(key, 'skip');
    return;
  }
  const soft = s.mode === 'gentle';
  state('later', soft ? 'gentle' : '');
  show('offer');
  hide('money');
  toTop();
  if (OWNER) owner('skip', { id });
  else patch(id, t => ({ ...turnedDown(t), status: 'waiting' }));
  if (soft) {
    dim();
    words('');
    after("That's all right. It will be on your list when you want it.", 'Back to the start', () => idle(null), 'Open it again', again);
    return;
  }
  stage.product(s.prop || 'box');
  say(LINES.later[0], line('later'), alive);
  if (OWNER || !live.up) {
    const next = OWNER
      ? "Tonight I'll work out a new angle and have another show ready by morning."
      : "Next time she'll try to sell it for a different reason.";
    after(`It's back on the shelf. ${next}`, 'Fine, try me again', again, 'Sell me something else', () => idle());
    return;
  }
  after(
    `It's back on the shelf. Or leave it with her: she gets up at ${clockTime(nextShift())} your time, tries a different angle, checks her own work and has it ready in the morning.`,
    'Leave it with her tonight',
    () => {
      unlock();
      leave(s.task, id);
    },
    'Fine, try me again',
    again,
  );
}
