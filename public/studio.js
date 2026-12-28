// The studio: her stage, her voice, the words on the screen, and the quiet moment between two shows.
import { LINES, parts, voiceFor, recording } from '/house/lines.js';
import { fetchVoice, isMuted, sayLine, stop as hush, unlock } from './audio.js';
import { live } from './live.js';
import { look } from './mood.js';
import { $, gsap, hide, OWNER, settle, show, still, wait } from './page.js';
import { makeStage } from './stage.js';

export const stage = makeStage($('stage'), { still });
const DIM = 0.42;
export const dim = () => stage.lights(DIM);
export const light = s => (look(s) === 'gentle' ? dim() : stage.product('box'));

/* ---- turns: only one thing is on at a time ---- */
/** Something new starts, and whatever was still talking stops. Ask what it returns whether that is still what is on. */
export function turn() {
  const mine = ++live.turn;
  hush();
  return () => mine === live.turn;
}
export function state(name, mode = '') {
  document.body.dataset.state = name;
  document.body.dataset.mode = mode;
}
/** Clears the stage for something new. */
export function reset() {
  const alive = turn();
  hide('voice-note', 'sound-help', 'hear');
  clearInterval(live.clock);
  hide('caller', 'gift', 'offer', 'stop', 'after', 'timer', 'haggle', 'tonight');
  gsap.set('#sold', { visibility: 'hidden' });
  stage.product(null);
  stage.price(null);
  stage.gesture(false);
  stage.frenzy(false);
  stage.lights(0);
  stage.mouth(0);
  return alive;
}

/* ---- the words on the screen, and her voice ---- */
export function words(text, box = $('words')) {
  if (box !== $('words')) $('words').replaceChildren();
  box.replaceChildren(
    ...text.split(/\s+/).flatMap(w => {
      const s = document.createElement('span');
      s.textContent = w;
      return [s, ' '];
    }),
  );
  $('live').textContent = text;
}
/** Words that are simply there, with nobody saying them. */
export const quietly = text => {
  words(text);
  [...$('words').children].forEach(x => x.classList.add('on'));
};
/** She says a line, and each word lights up as she gets to it. */
export async function say(text, voice, alive, opts = {}) {
  const box = opts.phone ? $('caller-text') : $('words');
  words(text, box);
  const spans = [...box.children];
  if (still) spans.forEach(s => s.classList.add('on'));
  const heard = await sayLine(text, voice, {
    alive,
    onMouth: opts.phone ? () => {} : stage.mouth,
    onProgress: k => {
      const n = Math.ceil(k * 1.06 * spans.length);
      for (let i = 0; i < n && i < spans.length; i++) spans[i].classList.add('on');
    },
    ...opts,
  });
  if (alive()) {
    $('voice-note').textContent = "Her voice didn't load for that line, so you got the words. The show carries on.";
    $('voice-note').hidden = heard;
  }
}
/** A line that was recorded in advance and is shipped with the page. */
export const recorded = (text, voice, after) =>
  voice
    ? fetchVoice(
        recording(text, voice).then(f => `/voice/${f}`),
        after,
      )
    : null;
export const line = (kind, n = 0) => recorded(LINES[kind][n], voiceFor('line'));
export const freshVoice = (id, part, after) => fetchVoice(`/api/voice?id=${encodeURIComponent(id)}&part=${part}`, after);
/** The voices for a whole show. Her first line is fetched before the rest, so a slow connection never opens on silence. */
export function voicesFor(s, files = null) {
  const text = parts(s),
    voices = {};
  let first = null;
  const fetched = (part, voice, after) => {
    if (files) return files[part] ? fetchVoice(`/voice/${files[part]}`, after) : null;
    return s.source === 'house' ? recorded(text[part], voice, after) : freshVoice(s.id, part, after);
  };
  for (const part of Object.keys(text)) {
    const voice = voiceFor(part, s.lang);
    voices[part] = voice ? fetched(part, voice, first && Promise.race([first.ready, wait(4000)])) : null;
    first ||= voices[part];
  }
  return voices;
}

/* ---- a reload or the back button never loses a show ---- */
const SHOW = 'butwait.show';
export function bookmark() {
  try {
    const { id, show: s, round, first, filled } = live.offer;
    sessionStorage.setItem(SHOW, JSON.stringify({ id, show: s, round, first, filled }));
  } catch {
    /* private window */
  }
}
export function forget() {
  try {
    sessionStorage.removeItem(SHOW);
  } catch {
    /* private window */
  }
}
export function bookmarked() {
  try {
    const b = JSON.parse(sessionStorage.getItem(SHOW));
    return b?.show?.gift && b.show.payments ? b : null;
  } catch {
    return null;
  }
}

/* ---- between shows ---- */
const GREETING = OWNER ? 'private' : 'hello',
  greeting = line(GREETING);
/** The line under the order form. */
export const note = text => {
  $('call-note').textContent = text;
};
/** Back to the order form. kind: which line she has for it. null: nothing cheerful, after a hard thing. */
export function idle(kind = GREETING, aloud = kind && kind !== GREETING) {
  const moved = document.activeElement !== document.body,
    alive = reset();
  state('idle');
  live.offer = null;
  live.held = null;
  note('');
  forget();
  if (/^#(?:tonight|sell)=/.test(location.hash)) history.replaceState(null, '', location.pathname);
  show('order');
  stage.product('box');
  $('hear').hidden = live.clicked || isMuted();
  if (moved) settle($('name'));
  if (aloud && live.clicked) say(LINES[kind][0], line(kind), alive);
  else quietly(kind ? LINES[kind][0] : '');
}
/** The first press on the page: from here on she may speak. */
export const press = () => {
  unlock();
  live.clicked = true;
};
export async function greet() {
  press();
  hide('hear');
  if (document.body.dataset.state !== 'idle') return;
  const alive = turn();
  await say(LINES[GREETING][0], greeting, alive);
  if (alive()) show('sound-help');
}
