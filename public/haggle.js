// Haggling: give her your excuse and she cuts the price.
import { voiceFor } from '/house/lines.js';
import { isStop, STOP } from '/house/safety.js';
import { ding, unlock } from './audio.js';
import { patch } from './list.js';
import { live } from './live.js';
import { triage } from './mood.js';
import { fill, finale, stopScreen } from './onair.js';
import { $, bringUp, gsap, hide, phone, show, still, toTop } from './page.js';
import { post } from './sprite.js';
import { dim, freshVoice, quietly, recorded, say, stage, state, turn, words } from './studio.js';

export function openHaggle() {
  turn();
  hide('choose');
  show('haggle');
  $('excuse').value = '';
  $('haggle-note').textContent = '';
  $('call-excuse').hidden = $('call').hidden;
  quietly("Go on, then. What's the problem with it?");
  $('excuse').focus({ preventScroll: true });
  if (phone()) bringUp('haggle');
}
/** Her answer to an excuse. If she can't be reached, the page has a few of its own. */
async function answerTo(ask) {
  try {
    if (live.up === false) throw new Error('she is not there');
    return await post('/api/haggle', ask, 9500);
  } catch {
    const { makeHaggle } = await import('/house/show.js');
    return makeHaggle(ask);
  }
}
const voiceOf = (h, lang) => {
  if (h.source === 'house') return recorded(h.line, voiceFor('line'));
  return voiceFor('line', lang) ? freshVoice(h.id, 'haggle') : null;
};
export async function haggle(excuse) {
  const { offer } = live,
    s = offer.show,
    said = excuse.replace(/\s+/g, ' ').trim();
  if (!said) {
    $('excuse').focus();
    return;
  }
  const kind = triage(said);
  if (isStop(kind)) {
    stopScreen({ task: s.task, ...STOP[kind] });
    return;
  }
  unlock();
  const alive = turn();
  hide('haggle');
  if (phone()) toTop();
  state('hold', kind === 'gentle' ? 'gentle' : '');
  words('…');
  const round = offer.round + 1,
    h = await answerTo({ task: s.task, excuse: said, each: s.payments.minutes, round, lang: s.lang, first: offer.first });
  if (!alive()) return;
  if (h.mode === 'stop') {
    stopScreen(h);
    return;
  }
  const soft = h.mode === 'gentle',
    cheaper = { ...s, minutes: h.minutes, payments: h.payments, mode: soft ? 'gentle' : 'show' },
    voice = voiceOf(h, s.lang),
    first = h.source === 'house' || !offer.voices.first ? offer.voices.first : freshVoice(h.id, 'first');
  live.offer = { ...offer, show: cheaper, round, first: h.first, voices: { ...offer.voices, first } };
  if (soft) {
    patch(offer.id, () => ({ gentle: true }));
    stage.frenzy(false);
    stage.price(null);
    dim();
    fill(cheaper);
  } else {
    fill(cheaper);
    cutPrice(h.minutes);
  }
  finale(cheaper);
  await say(h.line, voice, alive);
  if (alive() && !soft) stage.price(null);
}
function cutPrice(minutes) {
  ding('sold');
  stage.price(minutes);
  gsap.fromTo(
    '#price,#pays',
    { scale: 1.7, color: '#CF2A22' },
    { scale: 1, duration: still ? 0 : 0.5, ease: 'back.out(2)', transformOrigin: '0 50%', clearProps: 'all' },
  );
}
