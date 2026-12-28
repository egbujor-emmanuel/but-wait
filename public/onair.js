// One show, from the hold music to the offer. The jokes, the price and the hat stay off anything hard.
import { LINES, parts } from '/house/lines.js';
import { heading } from '/house/paper.js';
import { isStop, ordinary, STOP } from '/house/safety.js';
import { ding } from './audio.js';
import { drawGift } from './gift.js';
import { find, keep, patch, shown, takeBack } from './list.js';
import { live } from './live.js';
import { look, triage } from './mood.js';
import { $, bullets, gsap, hide, plural, settle, show, still, toTop, wait } from './page.js';
import { knock, post } from './sprite.js';
import { bookmark, bookmarked, dim, forget, light, line, quietly, reset, say, stage, state, voicesFor, words } from './studio.js';

/* ---- where a show comes from ---- */
// Our own sample paper is never met with an apology: its gift was written in advance, for when every writer is busy.
async function ownSample(task) {
  const [{ houseShow }, { finish }, { gift }] = await Promise.all([
    import('/house/house.js'),
    import('/house/show.js'),
    fetch('/sample/parking-fine.json').then(r => r.json()),
  ]);
  return finish(task, { ...houseShow('parking fine'), gift }, 'house');
}
async function getShow(task, item) {
  const { skips = 0, last = '' } = item || {};
  if (live.up === false) await Promise.race([knock(), wait(2500)]); // she may be back; if not, tonight's show comes from this page
  if (live.up !== false)
    try {
      const s = await post('/api/pitch', { task, skips, last, ...shown(item) }, 14_000);
      live.up = true;
      return s.busy && item?.sample ? ownSample(task).catch(() => s) : s;
    } catch {
      live.up = false;
    }
  if (item?.sample) return ownSample(task);
  const { makeShow } = await import('/house/show.js');
  return makeShow(task, { skips, ...shown(item) });
}

/* ---- the show ---- */
/** Puts the task's name up, and dims the studio for a quiet one. */
function opening(task, id, item, quiet) {
  state('hold', quiet ? 'gentle' : '');
  hide('order');
  show('offer');
  hide('choose', 'money', 'ahead');
  if (quiet) {
    dim();
    quietly('One moment.');
  } else if (pictures.has(id)) stage.product('letter', pictures.get(id));
  itemUp(
    live.list.findIndex(t => t.id === id),
    task,
  );
  settle($('item-name'));
  drawFacts(item);
}
/** Which item this is on the list, and what it is called. */
export function itemUp(index, name) {
  $('item-no').textContent = String(Math.max(1, index + 1)).padStart(3, '0');
  $('item-name').textContent = name;
}
/** No dead air on a slow night. If it isn't plainly a chore, one neutral line and no patter until she has read it. */
async function stall(asked, alive, careful) {
  const HOLD = LINES.hold,
    from = Math.floor(Math.random() * HOLD.length);
  let here = false;
  asked.then(() => {
    here = true;
  });
  for (let i = from; i < from + HOLD.length && alive(); i++) {
    if (!careful || i === from) {
      const k = careful ? 0 : i % HOLD.length;
      await say(HOLD[k], line('hold', k), alive, { patience: 1500 });
    }
    for (let ms = 0; ms < 1800 && !here; ms += 100) await wait(100);
    if (here) return;
  }
}
/** Puts a task on air. ready: a show that is already made. voices: and its recordings. */
export async function air(task, id, ready = null, voices = null) {
  const kind = triage(task);
  if (isStop(kind)) {
    stopScreen({ task, ...STOP[kind] }); // decided here, before anything is said or sent
    return;
  }
  toTop();
  if (!history.state?.air) history.pushState({ air: 1 }, '');
  const alive = reset(),
    item = find(id),
    quiet = kind === 'gentle' || Boolean(item?.gentle);
  opening(task, id, item, quiet);
  const asked = ready ? Promise.resolve(ready) : getShow(task, item),
    talk = ready || quiet ? Promise.resolve() : stall(asked, alive, !ordinary(task)),
    s = await asked;
  if (!alive()) return;
  if (s.mode === 'stop') {
    stopScreen(s);
    return;
  }
  const v = voices || voicesFor(s);
  live.offer = { id, show: s, voices: v, round: 0, first: s.first, filled: { ...live.mine } };
  bookmark();
  if (look(s) === 'gentle') patch(id, () => ({ gentle: true }));
  else if (!s.busy) {
    fill(s);
    show('ahead'); // the gift is one press away as soon as it exists
  }
  await talk;
  if (!alive()) return;
  state('pitch', look(s));
  fill(s);
  if (s.mode === 'gentle') {
    light(s);
    finale(s); // nobody waits for help
    say(parts(s).pitch, v.pitch, alive);
  } else if (await sell(s, v, alive, pictures.get(id))) finale(s);
}
/** The pitch, the price, the caller and the gift, one after another. False if something else came on meanwhile. */
async function sell(s, v, alive, picture) {
  const text = parts(s);
  stage.product(s.prop, picture);
  stage.gesture(true);
  await say(text.pitch, v.pitch, alive);
  if (!alive()) return false;
  hide('item-facts');
  show('money');
  stage.price(s.minutes);
  ding();
  gsap.from('#money > div', { x: -30, opacity: 0, stagger: 0.12, duration: still ? 0 : 0.35, clearProps: 'all' });
  await say(text.price, v.price, alive);
  if (!alive()) return false;
  stage.gesture(false);
  stage.price(null);
  show('caller');
  gsap.from('#caller', { x: 60, opacity: 0, duration: still ? 0 : 0.4 });
  await say(`“${text.said}”`, v.said, alive, { phone: true });
  if (!alive()) return false;
  hide('caller');
  stage.gesture(true);
  stage.frenzy(true);
  stage.product('gift');
  stage.price(null);
  ding('jingle');
  setTimeout(() => alive() && giftOut(), still ? 0 : 1300);
  await say(text.gift, v.gift, alive);
  return alive();
}

/* ---- what she read on it: shown while she writes, and kept with the gift, so a wrong reading is caught ---- */
export const pictures = new Map(); // only in this tab, only until it closes
/** A paper that came by another road, such as the owner's Box, has its facts at the top: a line to say what it is, then one for each. */
const factsOf = item => item?.facts || (item?.paper ? heading(item.paper).split('\n').slice(1) : []);
const factList = (ul, facts) => ul.replaceChildren(...bullets(facts.map(f => f.replace(/\(\?\)/g, ' (check this one)'))));
function drawFacts(item) {
  const facts = factsOf(item);
  factList($('item-facts'), facts);
  $('item-facts').hidden = !facts.length;
}
function drawRead(item) {
  const box = $('gift-read'),
    facts = factsOf(item);
  factList(box.querySelector('ul'), facts);
  box.querySelector('summary').textContent =
    item?.looks === 2 ? 'What she read on it, twice to be sure' : 'What she read on it. Check it against yours';
  box.hidden = !facts.length;
}

/* ---- the gift and the offer ---- */
/** Fills in the price and the gift. A box the viewer types in is remembered, and their name goes in the next gift too. */
export function fill(s) {
  const soft = s.mode === 'gentle',
    item = find(live.offer.id);
  $('retail').textContent = s.retail;
  $('price').textContent = plural(s.minutes, 'minute');
  $('pays').textContent = `3, at ${plural(s.payments.minutes, 'minute')} each`;
  document.querySelector('#gift .tag').textContent = s.busy ? 'No sales talk' : soft ? 'Already written for you' : 'Your free gift';
  $('send').hidden = soft;
  $('talk').hidden = !soft;
  $('talk-lead').textContent = s.busy ? 'If this is more than a job on a list, you can' : 'If you would rather talk to someone,';
  $('again').textContent = soft ? 'Back to the start' : 'Sell me something else';
  $('gift-title').textContent = s.gift.title;
  $('gift-tip').textContent = s.gift.tip ? `Just for you: ${s.gift.tip}` : '';
  $('gift-tip').hidden = !s.gift.tip;
  drawRead(s.source === 'house' && !item?.sample ? null : item);
  drawGift($('gift-body'), s.gift.body, (live.offer.filled ||= { ...live.mine }), (key, value) => {
    live.offer.filled = { ...live.offer.filled, [key]: value };
    if (key === 'your name') live.mine = { [key]: value };
    bookmark();
  });
}
export function giftOut() {
  if (!$('gift').hidden) return;
  show('gift');
  $('gift-page').scrollTop = 0;
  gsap.from('#gift', { y: 160, scale: 0.5, rotation: 9, opacity: 0, duration: still ? 0 : 0.65, ease: 'back.out(1.5)', clearProps: 'all' });
}
/** The end of the show: the gift is out, and it is the viewer's turn. */
export function finale(s) {
  const soft = s.mode === 'gentle';
  state('offer', look(s));
  stage.frenzy(false);
  giftOut();
  hide('ahead', 'haggle', 'item-facts');
  show('choose');
  if (!soft) show('money');
  bookmark();
  $('buy').textContent = soft ? 'Keep this' : "I'll take it";
  $('skip').textContent = s.busy ? 'Ask her again' : soft ? 'Another time' : 'Not tonight';
  $('deal').hidden = soft || live.offer.round >= 3;
  $('buy').focus({ preventScroll: true });
}
/** Straight to the gift, for a viewer who has seen enough. */
export function ahead() {
  const { offer } = live,
    s = offer?.show;
  if (!s) return;
  const alive = reset();
  live.offer = offer;
  show('offer');
  stage.product('gift');
  ding('jingle');
  finale(s);
  say(parts(s).gift, offer.voices.gift, alive);
}
/** After a reload: the show that was on, as it was left. */
export function reopen() {
  const b = bookmarked();
  if (!b) return false;
  reset();
  hide('order');
  show('offer');
  itemUp(
    live.list.findIndex(t => t.id === b.id),
    b.show.task,
  );
  live.offer = { ...b, voices: voicesFor(b.show) };
  if (b.show.mode === 'gentle') light(b.show);
  else stage.product('gift');
  fill(b.show);
  quietly(b.show.pitch);
  finale(b.show);
  return true;
}

/* ---- some things are never sold ---- */
/** No show, only where to find a person to talk to. The task leaves the list, here and on her Sprite. */
export function stopScreen(s) {
  toTop();
  reset();
  forget();
  state('stop', 'gentle');
  stage.lights(0.7);
  words('');
  hide('order');
  $('stop-title').textContent = s.title;
  $('stop-text').textContent = s.pitch;
  const a = $('stop-link');
  a.hidden = !s.link;
  if (s.link) {
    a.href = s.link.href;
    a.textContent = s.link.label;
  }
  show('stop');
  $('stop-title').focus({ preventScroll: true });
  live.list.filter(t => t.text === s.task).forEach(takeBack);
  keep(live.list.filter(t => t.text !== s.task));
}
