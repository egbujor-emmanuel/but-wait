import { makeStage } from './stage.js';
import { LINES, parts, voiceFor, recording } from '/house/lines.js';
import { triage as decide, isStop, STOP, ordinary } from '/house/safety.js';
import { heading } from '/house/paper.js';
const triage = t => {
  const k = decide(t);
  return k === 'quiet' ? 'gentle' : k;
}; // on screen the two look the same
import { drawGift, giftText } from './gift.js';
import { saveEvent } from './calendar.js';
import { develop } from './photo.js';
import { unlock, isMuted, setMuted, stop as hush, fetchVoice, sayLine, ding, onOutcome, canListen, listen } from './audio.js';
const $ = id => document.getElementById(id),
  gsap = window.gsap;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches,
  OWNER_NOTE = 'This list lives on your Sprite. Justine works on one item every night at two.',
  OWNER = location.pathname === '/my-channel';
const stage = makeStage($('stage'), { still });
const HOLD = LINES.hold;
/* A gentle show dims the studio. A plain one, for when her writers are busy, only drops the jokes. */
const look = s => (s.busy ? 'plain' : s.mode === 'gentle' ? 'gentle' : '');
const light = s => {
  if (look(s) === 'gentle') stage.lights(0.42);
  else stage.product('box');
};
/* When a button that was just pressed disappears, the keyboard goes to the next sensible place, not back to the top of the page. */
const lost = () => {
  const a = document.activeElement;
  return !a || a === document.body || !a.getClientRects().length;
};
const settle = el => {
  if (lost()) el.focus({ preventScroll: true });
};
const quietly = text => {
  words(text);
  [...$('words').children].forEach(x => x.classList.add('on'));
};
/* ---- where she is: this page asks her Sprite, and carries on alone if it doesn't answer ---- */
let up = null; // null: not known yet
const knock = () =>
  fetch('/api/health', { signal: AbortSignal.timeout(8000) })
    .then(r => r.ok && r.json())
    .then(j => {
      up = Boolean(j?.ok);
    })
    .catch(() => {
      up = false;
    })
    .then(() => {
      $('call').hidden = !canListen() || !up;
      drawList();
    });
const wait = ms => new Promise(r => setTimeout(r, ms));
const recorded = (text, voice, after) =>
  voice
    ? fetchVoice(
        recording(text, voice).then(f => `/voice/${f}`),
        after,
      )
    : null;
const line = (kind, n = 0) => recorded(LINES[kind][n], voiceFor('line'));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const post = async (path, data, ms = 11000) => {
  const r = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(ms),
  });
  const j = await r.json();
  if (!r.ok) throw Object.assign(new Error(j.error || 'No answer'), { status: r.status });
  return j;
};

/* ---- the list: this browser for visitors, the Sprite for the owner ---- */
const KEY = 'butwait.list';
const load = () => {
  try {
    const l = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
};
let list = OWNER ? [] : load();
const keep = next => {
  list = next;
  if (!OWNER)
    try {
      localStorage.setItem(KEY, JSON.stringify(list.slice(-40)));
    } catch {
      /* private window: the list lasts until the tab closes */
    }
  drawList();
};
const owner = async (act, data = {}) => {
  const j = await (act
    ? post(`/api/owner/${act}`, data, act === 'night' ? 240_000 : 60_000)
    : fetch('/api/owner').then(async r => {
        if (!r.ok) throw Object.assign(new Error('locked'), { status: r.status });
        return r.json();
      }));
  keep(j.tasks);
  inTray(j.box);
  return j;
};
const inTray = box => {
  if (!box?.on) return;
  $('lineup-note').textContent =
    `${OWNER_NOTE} Put a photo of a letter in the "But Wait" folder in your Box, and the answer is in the Finished folder there by morning.` +
    (box.aside.length
      ? ` I couldn't help with ${box.aside.join(', ')}. Please look at ${box.aside.length === 1 ? 'that one' : 'those'} yourself.`
      : '');
};
const heavy = t => t.gentle || t.soft || triage(t.text) === 'gentle'; // the jokes stay off a hard thing everywhere, the list included
const patch = (id, f) => keep(list.map(t => (t.id === id ? { ...t, ...f(t) } : t)));
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
function remember(text, seen = {}) {
  const old = list.find(t => t.text.toLowerCase() === text.toLowerCase());
  if (old) {
    patch(old.id, () => ({ status: 'waiting', ...seen }));
    return old.id;
  }
  const id = newId();
  keep([...list, { id, text, skips: 0, added: Date.now(), status: 'waiting', ...seen }]);
  return id;
}

if (!OWNER)
  addEventListener('storage', e => {
    if (e.key === KEY) {
      list = load();
      drawList();
    }
  }); // the same list open in another tab

function drawList() {
  const held = $('list').contains(document.activeElement)
    ? {
        row: [...$('list').children].indexOf(document.activeElement.closest('li')),
        label: document.activeElement.getAttribute('aria-label'),
      }
    : null;
  $('list').replaceChildren(
    ...[...list].reverse().map(t => {
      const li = document.createElement('li'),
        b = document.createElement('b'),
        s = document.createElement('small');
      b.textContent = t.text;
      const soft = heavy(t);
      s.textContent =
        t.status === 'done'
          ? soft
            ? 'Done'
            : 'Done. It never has to be on television again.'
          : t.status === 'bought'
            ? soft
              ? 'Kept'
              : 'Sold to you'
            : t.tonight
              ? t.show
                ? 'She worked on it. Your show is ready'
                : 'With her tonight'
              : soft
                ? 'Here when you want it'
                : t.show
                  ? 'Show ready'
                  : t.skips
                    ? `Returned ${t.skips === 1 ? 'once' : plural(t.skips, 'time')}`
                    : 'Waiting its turn';
      b.append(s);
      li.append(b);
      if (t.status !== 'waiting') li.className = 'won';
      const btn = (label, fn) => {
        const x = document.createElement('button');
        x.className = 'plain';
        x.type = 'button';
        x.textContent = label;
        x.setAttribute('aria-label', `${label}: ${t.text}`);
        x.onclick = fn;
        li.append(x);
      };
      if (t.status === 'waiting' && t.tonight)
        btn('Look in on it', () => {
          unlock();
          toTop();
          openTonight(t.tonight);
        });
      else if (t.status === 'waiting')
        btn(soft ? 'Open' : t.show ? 'Watch it' : 'Put on air', () => {
          unlock();
          toTop();
          air(t.text, t.id, t.show || null);
        });
      if (t.status === 'waiting' && !t.tonight && up && !OWNER)
        btn('Leave it with her', () => {
          unlock();
          leave(t.text, t.id);
        });
      if (t.status === 'bought' && t.show?.gift)
        btn('Open the gift', () => {
          unlock();
          openKept(t);
        });
      if (t.status === 'bought') btn('Mark as done', () => (OWNER ? owner('done', { id: t.id }) : patch(t.id, () => ({ status: 'done' }))));
      btn('Remove', () => (OWNER ? owner('remove', { id: t.id }) : takeBack(t) || keep(list.filter(x => x.id !== t.id))));
      return li;
    }),
  );
  const waiting = list.filter(t => t.status === 'waiting').length;
  if (held) {
    const rows = $('list').children,
      row = rows[Math.min(held.row, rows.length - 1)];
    (
      [...$('list').querySelectorAll('button')].find(b => b.getAttribute('aria-label') === held.label) ||
      row?.querySelector('button') ||
      $('lineup-h')
    ).focus({ preventScroll: true });
  }
  $('empty').hidden = list.length > 0;
  $('night').hidden = !waiting;
  stage.jumper(list.filter(t => t.status !== 'waiting' && !heavy(t)).length);
}

/* ---- the show ---- */
let run = 0,
  now = null,
  clock = null;
const show = (...ids) =>
    ids.forEach(i => {
      $(i).hidden = false;
    }),
  hide = (...ids) =>
    ids.forEach(i => {
      $(i).hidden = true;
    });
function words(text, box = $('words')) {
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
async function say(text, voice, alive, opts = {}) {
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
function state(s, mode = '') {
  document.body.dataset.state = s;
  document.body.dataset.mode = mode;
}
function reset() {
  run++;
  hush();
  hide('voice-note', 'sound-help', 'hear');
  clearInterval(clock);
  hide('caller', 'gift', 'offer', 'stop', 'after', 'timer', 'haggle', 'tonight');
  gsap.set('#sold', { visibility: 'hidden' });
  stage.product(null);
  stage.price(null);
  stage.gesture(false);
  stage.frenzy(false);
  stage.lights(0);
  stage.mouth(0);
  return run;
}
const GREETING = OWNER ? 'private' : 'hello',
  greeting = line(GREETING);
let clicked = false; // browsers keep a page silent until the first click, so she waits for one and says so
function idle(kind = GREETING, aloud = kind && kind !== GREETING) {
  // kind null: nothing cheerful after a hard thing
  const moved = document.activeElement !== document.body,
    me = reset();
  state('idle');
  now = null;
  held = null;
  note('');
  forget();
  if (/^#(?:tonight|sell)=/.test(location.hash)) history.replaceState(null, '', location.pathname);
  show('order');
  stage.product('box');
  $('hear').hidden = clicked || isMuted();
  hide('sound-help');
  if (moved) settle($('name'));
  if (aloud && clicked) {
    say(LINES[kind][0], line(kind), () => me === run);
    return;
  }
  words(kind ? LINES[kind][0] : '');
  [...$('words').children].forEach(s => s.classList.add('on'));
}
async function greet() {
  unlock();
  clicked = true;
  hide('hear');
  if (document.body.dataset.state !== 'idle') return;
  hush();
  const me = ++run;
  await say(LINES[GREETING][0], greeting, () => me === run);
  if (me === run) show('sound-help');
}
const toTop = () => scrollTo({ top: 0, behavior: 'instant' });

// Our own sample paper is never met with an apology: its gift was written in advance, for when every writer is busy.
async function ownSample(task) {
  const [{ houseShow }, { finish }, { gift }] = await Promise.all([
    import('/house/house.js'),
    import('/house/show.js'),
    fetch('/sample/parking-fine.json').then(r => r.json()),
  ]);
  return finish(task, { ...houseShow('parking fine'), gift }, 'house');
}
const shown = t => (t?.paper ? { paper: t.paper, soft: Boolean(t.soft), looks: t.looks || 0 } : {}); // what she read, sent along with the task it belongs to
async function getShow(task, item) {
  const { skips = 0, last = '' } = item || {};
  if (up === false) await Promise.race([knock(), wait(2500)]); // she may be back; if not, tonight's show comes from this page
  if (up !== false)
    try {
      const s = await post('/api/pitch', { task, skips, last, ...shown(item) }, 14000);
      up = true;
      return s.busy && item?.sample ? ownSample(task).catch(() => s) : s;
    } catch {
      up = false;
    }
  if (item?.sample) return ownSample(task);
  const { makeShow } = await import('/house/show.js');
  return makeShow(task, { skips, ...shown(item) });
}
// Her first line is fetched before the rest, so a slow connection never opens on silence.
function voicesFor(s, files = null) {
  const text = parts(s),
    names = Object.keys(text),
    voices = {};
  let first = null;
  for (const p of names) {
    const v = voiceFor(p, s.lang),
      after = first && Promise.race([first.ready, wait(4000)]);
    voices[p] = !v
      ? null
      : files
        ? files[p]
          ? fetchVoice(`/voice/${files[p]}`, after)
          : null
        : s.source === 'house'
          ? recorded(text[p], v, after)
          : fetchVoice(`/api/voice?id=${encodeURIComponent(s.id)}&part=${p}`, after);
    first ||= voices[p];
  }
  return voices;
}
async function air(task, id, ready = null, voices = null) {
  const kind = triage(task);
  if (isStop(kind)) {
    stopScreen({ task, ...STOP[kind] });
    return;
  } // decided here, before anything is said or sent
  toTop();
  if (!history.state?.air) history.pushState({ air: 1 }, '');
  const me = reset(),
    alive = () => me === run,
    item = list.find(t => t.id === id),
    quiet = kind === 'gentle' || Boolean(item?.gentle);
  state('hold', quiet ? 'gentle' : '');
  hide('order');
  show('offer');
  hide('choose', 'money', 'ahead');
  if (quiet) {
    stage.lights(0.42);
    quietly('One moment.');
  }
  $('item-no').textContent = String(Math.max(1, list.findIndex(t => t.id === id) + 1)).padStart(3, '0');
  $('item-name').textContent = task;
  settle($('item-name'));
  const n = Math.floor(Math.random() * HOLD.length),
    asked = ready ? Promise.resolve(ready) : getShow(task, item),
    picture = pictures.get(id);
  if (picture && !quiet) stage.product('letter', picture);
  drawFacts(item);
  const calm = !ordinary(task);
  let here = false;
  asked.then(() => {
    here = true;
  }); // not plainly a chore: one neutral line and no patter until she has read it
  const stall = async () => {
    for (let i = n; i < n + HOLD.length && alive(); i++) {
      if (!calm || i === n) {
        const k = calm ? 0 : i % 3;
        await say(HOLD[k], line('hold', k), alive, { patience: 1500 });
      }
      for (let ms = 0; ms < 1800 && !here; ms += 100) await wait(100);
      if (here) return;
    }
  }; // no dead air on a slow night
  const talk = ready || quiet ? Promise.resolve() : stall();
  const s = await asked;
  if (!alive()) return;
  if (s.mode === 'stop') {
    stopScreen(s);
    return;
  }
  const v = voices || voicesFor(s),
    text = parts(s);
  now = { id, show: s, voices: v, round: 0, first: s.first, filled: { ...mine } };
  bookmark();
  if (look(s) === 'gentle') patch(id, () => ({ gentle: true }));
  else if (!s.busy) {
    fill(s);
    show('ahead');
  } // the gift is one press away as soon as it exists
  await talk;
  if (!alive()) return;
  state('pitch', look(s));
  fill(s);
  if (s.mode === 'gentle') {
    light(s);
    finale(s);
    say(text.pitch, v.pitch, alive);
    return;
  } // nobody waits for help
  stage.product(s.prop, picture);
  stage.gesture(true);
  await say(text.pitch, v.pitch, alive);
  if (!alive()) return;
  hide('item-facts');
  show('money');
  stage.price(s.minutes);
  ding();
  gsap.from('#money > div', { x: -30, opacity: 0, stagger: 0.12, duration: still ? 0 : 0.35, clearProps: 'all' });
  await say(text.price, v.price, alive);
  if (!alive()) return;
  stage.gesture(false);
  stage.price(null);
  show('caller');
  gsap.from('#caller', { x: 60, opacity: 0, duration: still ? 0 : 0.4 });
  await say(`“${text.said}”`, v.said, alive, { phone: true });
  if (!alive()) return;
  hide('caller');
  stage.gesture(true);
  stage.frenzy(true);
  stage.product('gift');
  stage.price(null);
  ding('jingle');
  setTimeout(() => alive() && giftOut(), still ? 0 : 1300);
  await say(text.gift, v.gift, alive);
  if (!alive()) return;
  finale(s);
}
/* ---- what she read on it: shown while she writes, and kept with the gift, so a wrong reading is caught ---- */
const pictures = new Map(); // only in this tab, only until it closes
/** A paper that came by another road, such as the owner's Box, has its facts at the top: a line to say what it is, then one for each. */
const factsOf = item => item?.facts || (item?.paper ? heading(item.paper).split('\n').slice(1) : []);
function factList(ul, facts) {
  ul.replaceChildren(
    ...facts.map(f => {
      const li = document.createElement('li');
      li.textContent = f.replace(/\(\?\)/g, ' (check this one)');
      return li;
    }),
  );
}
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
let mine = {}; // the viewer's own name, typed once and offered in the next gift until the page closes
function fill(s) {
  $('retail').textContent = s.retail;
  $('price').textContent = plural(s.minutes, 'minute');
  $('pays').textContent = `3, at ${plural(s.payments.minutes, 'minute')} each`;
  const soft = s.mode === 'gentle';
  document.querySelector('#gift .tag').textContent = s.busy ? 'No sales talk' : soft ? 'Already written for you' : 'Your free gift';
  $('send').hidden = soft;
  $('talk').hidden = !soft;
  $('talk-lead').textContent = s.busy ? 'If this is more than a job on a list, you can' : 'If you would rather talk to someone,';
  $('again').textContent = soft ? 'Back to the start' : 'Sell me something else';
  $('gift-title').textContent = s.gift.title;
  $('gift-tip').textContent = s.gift.tip ? `Just for you: ${s.gift.tip}` : '';
  $('gift-tip').hidden = !s.gift.tip;
  const item = list.find(t => t.id === now.id);
  drawRead(s.source === 'house' && !item?.sample ? null : item);
  drawGift($('gift-body'), s.gift.body, (now.filled ||= { ...mine }), (key, value) => {
    now.filled = { ...now.filled, [key]: value };
    if (key === 'your name') mine = { [key]: value };
    bookmark();
  });
}
function giftOut() {
  if (!$('gift').hidden) return;
  show('gift');
  $('gift-page').scrollTop = 0;
  gsap.from('#gift', { y: 160, scale: 0.5, rotation: 9, opacity: 0, duration: still ? 0 : 0.65, ease: 'back.out(1.5)', clearProps: 'all' });
}
function finale(s) {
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
  $('deal').hidden = soft || now.round >= 3;
  $('buy').focus({ preventScroll: true });
}
function ahead() {
  const v = now,
    s = v?.show;
  if (!s) return;
  const me = reset();
  now = v;
  show('offer');
  stage.product('gift');
  ding('jingle');
  finale(s);
  say(parts(s).gift, v.voices.gift, () => me === run);
}

/* ---- haggling: give her your excuse and she cuts the price ---- */
function openHaggle() {
  run++;
  hush();
  hide('choose');
  show('haggle');
  $('excuse').value = '';
  $('haggle-note').textContent = '';
  $('call-excuse').hidden = $('call').hidden;
  words("Go on, then. What's the problem with it?");
  [...$('words').children].forEach(x => x.classList.add('on'));
  $('excuse').focus({ preventScroll: true });
  if (phone()) $('haggle').scrollIntoView({ block: 'center', behavior: still ? 'instant' : 'smooth' });
}
async function haggle(excuse) {
  const v = now,
    s = v.show,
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
  const me = ++run,
    alive = () => me === run;
  hide('haggle');
  if (phone()) toTop();
  state('hold', kind === 'gentle' ? 'gentle' : '');
  words('…');
  const ask = { task: s.task, excuse: said, each: s.payments.minutes, round: v.round + 1, lang: s.lang, first: v.first };
  let h;
  try {
    if (up === false) throw 0;
    h = await post('/api/haggle', ask, 9500);
  } catch {
    const { makeHaggle } = await import('/house/show.js');
    h = await makeHaggle(ask);
  }
  if (!alive()) return;
  if (h.mode === 'stop') {
    stopScreen(h);
    return;
  }
  const soft = h.mode === 'gentle',
    cheaper = { ...s, minutes: h.minutes, payments: h.payments, mode: soft ? 'gentle' : 'show' },
    voice =
      h.source === 'house'
        ? recorded(h.line, voiceFor('line'))
        : !voiceFor('line', s.lang)
          ? null
          : fetchVoice(`/api/voice?id=${encodeURIComponent(h.id)}&part=haggle`);
  now = {
    ...v,
    show: cheaper,
    round: v.round + 1,
    first: h.first,
    voices: {
      ...v.voices,
      first: h.source === 'house' || !v.voices.first ? v.voices.first : fetchVoice(`/api/voice?id=${encodeURIComponent(h.id)}&part=first`),
    },
  };
  if (soft) {
    patch(v.id, () => ({ gentle: true }));
    stage.frenzy(false);
    stage.price(null);
    stage.lights(0.42);
    fill(cheaper);
  } else {
    fill(cheaper);
    ding('sold');
    stage.price(h.minutes);
    gsap.fromTo(
      '#price,#pays',
      { scale: 1.7, color: '#CF2A22' },
      { scale: 1, duration: still ? 0 : 0.5, ease: 'back.out(2)', transformOrigin: '0 50%', clearProps: 'all' },
    );
  }
  state('offer', soft ? 'gentle' : '');
  finale(cheaper);
  await say(h.line, voice, alive);
  if (alive() && !soft) stage.price(null);
}

/* ---- calling in: she hears one sentence, then the sound is gone ---- */
async function callIn(button, note, done) {
  unlock();
  clicked = true;
  hide('hear', 'sound-help');
  run++;
  hush();
  stage.mouth(0);
  ding();
  const label = button.textContent;
  button.classList.add('live');
  button.textContent = 'Listening. Press when done';
  $(note).textContent = '';
  try {
    const sound = await listen(button);
    button.textContent = 'One moment';
    if (!sound) throw new Error('nothing');
    const r = await fetch('/api/call', {
        method: 'POST',
        headers: { 'content-type': sound.type },
        body: sound,
        signal: AbortSignal.timeout(12000),
      }),
      { text } = await r.json();
    if (!text) throw new Error('nothing');
    done(text.replace(/[.!]+$/, ''));
  } catch (e) {
    $(note).textContent =
      e.name === 'NotAllowedError'
        ? 'Your browser kept the microphone off. Typing works just as well.'
        : "It's a bad line. Say it again, or type it.";
  } finally {
    button.classList.remove('live');
    button.textContent = label;
  }
}

/* ---- showing her something: a photo, a PDF, a screenshot or some text ---- */
let held = null; // read already, and waiting for the viewer to say what the job is
const note = text => {
  $('call-note').textContent = text;
};
async function showHer(file, { sample = null } = {}) {
  if (!file) return;
  unlock();
  clicked = true;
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
  const me = reset(),
    alive = () => me === run;
  held = null;
  state('hold');
  hide('order', 'choose', 'money', 'ahead', 'item-facts');
  show('offer');
  $('item-no').textContent = String(list.length + 1).padStart(3, '0');
  $('item-name').textContent = typed || 'Whatever this is';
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
    backToOrder(
      typed,
      r.unread
        ? "She couldn't make that out. Try again closer, flat and in better light, or type what it is."
        : "Her glasses are being cleaned. Type what it is and she'll start on that, or try again in a minute.",
      r.soft,
    );
    return;
  }
  const seen = {
      paper: r.paper,
      facts: r.facts,
      looks: r.looks,
      soft: r.soft,
      sample: Boolean(sample),
      ...(r.soft ? { gentle: true } : {}),
    },
    task = typed || r.task;
  if (!task) {
    backToOrder('', `She can see it${r.what ? `: ${r.what}` : ''}. What have you been putting off about it?`, r.soft);
    held = { seen, picture: print.picture };
    $('task').focus();
    return;
  }
  if (!r.soft) await talk;
  if (alive()) start(task, seen, print.picture, r.show);
}
const SAMPLE_PATIENCE = 9000; // our own sample has a reading on file, so nobody waits long for a fresh one
async function readIt(print, sample) {
  try {
    const r = await fetch('/api/read', {
      method: 'POST',
      headers: { 'content-type': print.type },
      body: print.body,
      signal: AbortSignal.timeout(sample ? SAMPLE_PATIENCE : 28000),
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
  idle(null, false);
  $('task').value = typed;
  if (soft) quietly('');
  note(text);
}
async function start(task, seen, picture, ready = null) {
  $('task').value = '';
  held = null;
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

/* ---- a reload or the back button never loses a show ---- */
const SHOW = 'butwait.show';
function bookmark() {
  try {
    sessionStorage.setItem(SHOW, JSON.stringify({ id: now.id, show: now.show, round: now.round, first: now.first, filled: now.filled }));
  } catch {
    /* private window */
  }
}
function forget() {
  try {
    sessionStorage.removeItem(SHOW);
  } catch {
    /* private window */
  }
}
function reopen() {
  let b;
  try {
    b = JSON.parse(sessionStorage.getItem(SHOW));
  } catch {
    return false;
  }
  if (!b?.show?.gift || !b.show.payments) return false;
  reset();
  hide('order');
  show('offer');
  $('item-no').textContent = String(Math.max(1, list.findIndex(t => t.id === b.id) + 1)).padStart(3, '0');
  $('item-name').textContent = b.show.task;
  now = { ...b, voices: voicesFor(b.show) };
  if (b.show.mode === 'gentle') light(b.show);
  else stage.product('gift');
  fill(b.show);
  words(b.show.pitch);
  [...$('words').children].forEach(x => x.classList.add('on'));
  finale(b.show);
  return true;
}
const inLink = () => !OWNER && /^#tonight=([\w-]{22})$/.exec(location.hash)?.[1];
addEventListener('popstate', () => {
  const key = inLink();
  if (key) {
    openTonight(key);
    return;
  }
  if (document.body.dataset.state !== 'idle') idle();
});

function stopScreen(s) {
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
  list.filter(t => t.text === s.task).forEach(takeBack);
  keep(list.filter(t => t.text !== s.task));
}

/* ---- after the offer ---- */
function after(text, main, onMain, other, onOther) {
  hide('choose', 'ahead');
  $('after-text').textContent = text;
  $('after-main').textContent = main;
  $('after-main').onclick = onMain;
  $('after-other').textContent = other;
  $('after-other').onclick = onOther;
  show('after', 'after-other');
  $('after-main').focus({ preventScroll: true });
}
const finished = () => {
  const { id, show: s } = now;
  OWNER ? owner('done', { id }) : patch(id, () => ({ status: 'done', show: null }));
  clearInterval(clock);
  toTop();
  idle(s.mode === 'gentle' ? null : 'paid');
};
function buy() {
  const { id, show: s, voices, first } = now,
    gentle = s.mode === 'gentle',
    me = ++run;
  hush();
  hide('haggle', 'money');
  stage.price(null);
  forget();
  if (OWNER) owner('buy', { id });
  else {
    takeBack(list.find(t => t.id === id));
    patch(id, () => ({ status: 'bought', tonight: null, show: { ...s, first }, filled: now.filled }));
  }
  state('sold', look(s));
  if (!gentle) {
    ding('sold');
    gsap.fromTo(
      '#sold',
      { visibility: 'visible', scale: 3, rotation: 12, opacity: 0 },
      { scale: 1, rotation: -11, opacity: 1, duration: still ? 0 : 0.32, ease: 'power4.in' },
    );
    gsap.to('#sold', { opacity: 0, delay: 2.4, duration: 0.4 });
  }
  say(parts({ ...s, first }).first, voices.first, () => me === run);
  after(
    `${gentle ? 'One small thing, whenever you are ready.' : 'Two minutes is the deposit. Start with this:'} ${first}`,
    gentle ? 'I did it' : 'Start my two minutes',
    gentle ? finished : startClock,
    gentle ? 'Later' : 'Already did it',
    gentle ? () => idle(null) : finished,
  );
  if (phone()) {
    toTop();
    setTimeout(() => me === run && $('after').scrollIntoView({ block: 'center', behavior: still ? 'instant' : 'smooth' }), 2300);
  }
}
const phone = () => matchMedia('(max-width:820px),(max-aspect-ratio:1/1)').matches;
function startClock() {
  let left = 120;
  const draw = () => {
    $('clock').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  };
  draw();
  show('timer');
  const end = Date.now() + 120000;
  clearInterval(clock);
  clock = setInterval(() => {
    left = Math.max(0, Math.round((end - Date.now()) / 1000));
    draw();
    if (!left) {
      clearInterval(clock);
      ding('sold');
      hide('after-other');
      $('after-text').textContent = "That's your deposit, paid. Stopping is allowed. Carrying on is also allowed.";
    }
  }, 250);
  $('after-main').textContent = 'I did it';
  $('after-main').onclick = finished;
  $('after-other').textContent = 'Stop the clock';
  $('after-other').onclick = () => {
    toTop();
    idle('refund');
  };
}
function pass() {
  if (now.show.busy) {
    const { id, show: s } = now;
    unlock();
    air(s.task, id);
    return;
  } // nothing was turned down, so nothing is counted
  const { id, show: s } = now,
    soft = s.mode === 'gentle',
    me = reset(),
    task = s.task,
    item = list.find(t => t.id === id);
  forget();
  if (item?.tonight) {
    patch(id, t => ({ skips: t.skips + 1, last: s.pitch, show: null }));
    hide('order');
    openTonight(item.tonight, 'skip');
    return;
  }
  state('later', soft ? 'gentle' : '');
  show('offer');
  hide('money');
  toTop();
  if (OWNER) owner('skip', { id });
  else patch(id, t => ({ skips: t.skips + 1, status: 'waiting', last: s.pitch, show: null }));
  if (soft) {
    stage.lights(0.42);
    words('');
    after(
      "That's all right. It will be on your list when you want it.",
      'Back to the start',
      () => idle(null),
      'Open it again',
      () => {
        unlock();
        air(task, id);
      },
    );
    return;
  }
  stage.product(s.prop || 'box');
  say(LINES.later[0], line('later'), () => me === run);
  if (!OWNER && up) {
    after(
      `It's back on the shelf. Or leave it with her: she gets up at ${clockTime(nextShift())} your time, tries a different angle, checks her own work and has it ready in the morning.`,
      'Leave it with her tonight',
      () => {
        unlock();
        leave(task, id);
      },
      'Fine, try me again',
      () => {
        unlock();
        air(task, id);
      },
    );
    return;
  }
  after(
    OWNER
      ? "It's back on the shelf. Tonight I'll work out a new angle and have another show ready by morning."
      : "It's back on the shelf. Next time she'll try to sell it for a different reason.",
    'Fine, try me again',
    () => {
      unlock();
      air(task, id);
    },
    'Sell me something else',
    () => idle(),
  );
}

/* ---- leaving one with her overnight: the only time a visitor's task is kept on her Sprite ---- */
let shift = [1, 0]; // when she gets up, in hours and minutes UTC. Her own log puts it right, whatever timezone her owner is in
const nextShift = () => {
  const d = new Date();
  d.setUTCHours(...shift, 0, 0);
  if (d <= Date.now()) d.setUTCDate(d.getUTCDate() + 1);
  return d;
};
const clockTime = d => new Date(d).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const privateLink = key => `${location.origin}/#tonight=${key}`;
// Taking one back has to reach her. If it doesn't, the key waits in this browser and is sent again the next time the page opens.
const OUTBOX = 'butwait.forget';
const outbox = () => {
  try {
    const k = JSON.parse(localStorage.getItem(OUTBOX));
    return Array.isArray(k) ? k : [];
  } catch {
    return [];
  }
};
const setOutbox = keys => {
  try {
    localStorage.setItem(OUTBOX, JSON.stringify([...new Set(keys)].slice(-20)));
  } catch {
    /* private window */
  }
};
const forgetHers = async key => {
  setOutbox([...outbox(), key]);
  try {
    await post('/api/tonight/forget', { key });
  } catch (e) {
    if (e.status !== 404) return;
  }
  setOutbox(outbox().filter(k => k !== key));
};
const takeBack = t => {
  if (t?.tonight) forgetHers(t.tonight);
  return false;
};
async function leave(task, id) {
  const item = list.find(t => t.id === id);
  toTop();
  const me = reset();
  hide('order');
  show('tonight');
  waitingFor('One moment.');
  try {
    const g = await post('/api/tonight', { task, skips: item?.skips || 0, last: item?.last || '', ...shown(item) });
    if (me !== run) return;
    if (g.mode === 'stop') {
      stopScreen(g);
      return;
    }
    patch(id, () => ({ tonight: g.key, show: null }));
    tonightScreen(g.key, g);
    if (!heavy({ text: task })) say(LINES.left[0], line('left'), () => run === me);
  } catch (e) {
    if (me === run) {
      idle(null);
      quietly(e.status === 429 ? e.message : "She can't be reached just now. It's still on your list.");
    }
  }
}
function waitingFor(text) {
  $('tn-title').textContent = text;
  $('tn-text').textContent = '';
  $('tn-steps').replaceChildren();
  hide('tn-main', 'tn-cal', 'tn-link', 'tn-forget');
  settle($('tn-title'));
}
async function openTonight(key, act = 'look') {
  const me = reset();
  state('tonight');
  hide('order');
  show('tonight');
  waitingFor(act === 'wake' ? 'She is up, and working on it.' : 'One moment.');
  stage.product('box');
  try {
    const g = await post(`/api/tonight/${act}`, { key }, act === 'wake' ? 45000 : 9000);
    if (me === run) tonightScreen(key, g);
  } catch (e) {
    if (me !== run) return;
    const gone = e.status === 404;
    if (gone) {
      const old = list.find(t => t.tonight === key);
      if (old) patch(old.id, () => ({ tonight: null }));
    }
    waitingFor(gone ? 'This one is gone' : "She isn't answering");
    $('tn-text').textContent = gone
      ? 'She keeps a task for seven days, or until its owner takes it back. You can put it on air again any time.'
      : 'Your task is safe with her. Try this link again in a few minutes.';
  }
}
function tonightScreen(key, g) {
  if (g.show?.mode === 'stop') {
    forgetHers(key);
    stopScreen(g.show);
    return;
  }
  const id = list.find(t => t.tonight === key)?.id || remember(g.task, g.paper ? { paper: g.paper, soft: g.soft, looks: g.looks } : {}),
    soft = heavy({ text: g.task }) || g.show?.mode === 'gentle';
  patch(id, () => ({ tonight: key, show: g.show, skips: g.skips }));
  state('tonight', soft ? 'gentle' : '');
  if (soft) stage.lights(0.42);
  else stage.product(g.show ? 'gift' : 'box');
  hide('order');
  show('tonight');
  if (location.hash !== `#tonight=${key}`) history.pushState({ air: 1 }, '', `#tonight=${key}`);
  const step = t => {
      const li = document.createElement('li');
      li.textContent = t;
      return li;
    },
    main = $('tn-main');
  $('tn-title').textContent = g.show
    ? soft
      ? 'It is ready when you are'
      : 'She worked on it'
    : g.busy
      ? 'Her writers are busy'
      : 'She has it';
  words('');
  show('tn-main', 'tn-forget', 'tn-link');
  $('tn-cal').hidden = Boolean(g.show);
  $('tn-text').textContent = g.show
    ? `“${g.task}”. ${g.how === 'woken' ? 'You woke her' : 'She got up'} at ${clockTime(g.made)}${g.skips ? `, and this is a new angle: you passed on it ${g.skips === 1 ? 'once' : plural(g.skips, 'time')}` : ''}.`
    : g.busy
      ? `She got up, and every writer she asked had their hands full. “${g.task}” is still with her. Wake her again in a few minutes, or leave it: she gets up at ${clockTime(nextShift())} your time.`
      : `“${g.task}” is on her Sprite. She gets up at ${clockTime(nextShift())} your time and works on it while this page is closed${g.skips ? ', from a different angle this time' : ''}. Come back with this link. It is the only way in, and she forgets the task after seven days.`;
  $('tn-steps').replaceChildren(...(g.show ? [...g.steps, ...g.caught.map(c => `What she caught: ${c}`)].map(step) : []));
  main.textContent = g.show ? (soft ? 'Open it' : 'Watch it') : 'Wake her now';
  main.onclick = () => {
    unlock();
    clicked = true;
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
  $('tn-title').focus({ preventScroll: true });
}
// Coming back in the morning: what she finished is on the screen before anything is pressed.
async function morning() {
  let first = null;
  for (const t of list.filter(x => x.status === 'waiting' && x.tonight && !x.show).slice(-5))
    try {
      const g = await post('/api/tonight/look', { key: t.tonight }, 8000);
      if (g.show) {
        first ||= [t.tonight, g];
        patch(t.id, () => ({ show: g.show }));
      }
    } catch (e) {
      if (e.status === 404) patch(t.id, () => ({ tonight: null }));
    }
  if (first && document.body.dataset.state === 'idle' && !$('task').value && !clicked) {
    hide('hear');
    tonightScreen(...first);
  }
}
function openKept(t) {
  toTop();
  const me = reset(),
    soft = t.show.mode === 'gentle';
  now = { id: t.id, show: t.show, voices: {}, round: 3, first: t.show.first, filled: t.filled || { ...mine } };
  state('sold', look(t.show));
  hide('order', 'money', 'ahead', 'choose', 'item-facts');
  show('offer');
  $('item-no').textContent = String(list.indexOf(t) + 1).padStart(3, '0');
  $('item-name').textContent = t.text;
  if (soft) light(t.show);
  else stage.product('gift');
  fill(t.show);
  words('');
  giftOut();
  after(
    `Start with this: ${t.show.first}`,
    soft ? 'I did it' : 'Start my two minutes',
    soft ? finished : startClock,
    soft ? 'Later' : 'Already did it',
    soft ? () => idle(null) : finished,
  );
  return me;
}

/* ---- the night shift ---- */
async function nightFor(mine) {
  if (up !== false)
    try {
      return await post(
        '/api/night',
        { tasks: mine.map(t => ({ text: t.text, skips: t.skips, last: t.last, days: (Date.now() - t.added) / 864e5, ...shown(t) })) },
        45000,
      );
    } catch {
      up = false;
    }
  const [{ choose }, { makeShow }] = await Promise.all([import('/house/choose.js'), import('/house/show.js')]); // same rules, run on this page
  const { task, why } = choose(mine.map(t => ({ ...t, show: null }))),
    show = await makeShow(task.text, { skips: task.skips, ...shown(task) });
  return {
    picked: mine.findIndex(t => t.id === task.id),
    why,
    show,
    steps: [
      show.busy
        ? 'Her Sprite is not answering, so there is no show for this one yet'
        : 'Used a show from the shelf, because her Sprite is not answering',
    ],
    caught: [],
  };
}
async function night() {
  const b = $('night');
  if (b.getAttribute('aria-disabled')) return;
  unlock();
  b.setAttribute('aria-disabled', 'true');
  b.textContent = 'Justine is working on it';
  const ol = $('steps');
  ol.replaceChildren();
  const step = t => {
    const li = document.createElement('li');
    li.textContent = t;
    ol.append(li);
  };
  step('Woke up and read your list');
  try {
    if (OWNER) {
      const j = await owner('night');
      const e = j.log[0];
      if (e?.why) step(`Picked one: ${e.why}`);
      (e?.steps || []).forEach(step);
      if (e && !e.steps.length) step(e.result);
      return;
    }
    const all = list.filter(t => t.status === 'waiting' && !t.tonight),
      todo = all.filter(t => !t.show),
      rest = (todo.length ? todo : all.length ? all : list.filter(t => t.status === 'waiting')).slice(-8),
      j = await nightFor(rest),
      t = rest[j.picked],
      voices = j.show.mode === 'stop' ? null : voicesFor(j.show);
    step(`Picked “${t.text}”: ${j.why}`);
    for (const x of j.steps) {
      await wait(still ? 0 : 450);
      step(x);
    }
    for (const c of j.caught || []) step(`What she caught: ${c}`);
    if (j.show.busy) {
      step('It is still on your list. Run the shift again in a few minutes.');
      return;
    }
    if (j.show.mode !== 'stop') patch(t.id, () => ({ show: j.show }));
    const li = document.createElement('li'),
      go = document.createElement('button');
    go.type = 'button';
    go.className = 'second';
    go.textContent = heavy(t) ? 'It is ready. Open it' : 'Your show is ready. Watch it';
    go.onclick = () => {
      unlock();
      toTop();
      air(t.text, t.id, j.show, voices);
    };
    li.append(go);
    ol.append(li);
    if (document.activeElement === b || lost()) go.focus({ preventScroll: true });
  } catch {
    step('That did not work this time. Your list is safe; run it again in a moment.');
  } finally {
    b.removeAttribute('aria-disabled');
    b.textContent = 'Run the night shift now';
  }
}
// The show she made last night for anyone to watch, with her own mistakes left in.
async function lastNight() {
  const get = path =>
    fetch(path, { signal: AbortSignal.timeout(9000) }).then(r => {
      if (!r.ok) throw new Error('none');
      return r.json();
    });
  const { episode: e } = await get('/api/episode').catch(() => ({}));
  if (!e) return;
  $('ep-task').textContent = `“${e.task}”`;
  $('ep-when').textContent = new Date(e.at).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  $('ep-caught').replaceChildren(
    ...e.caught.map(c => {
      const li = document.createElement('li');
      li.textContent = c;
      return li;
    }),
  );
  $('ep-why').hidden = !e.caught.length;
  $('ep-watch').onclick = () => {
    unlock();
    clicked = true;
    air(e.task, remember(e.task), e.show, voicesFor(e.show, e.voices));
  };
  show('episode');
}
async function nights() {
  const tb = $('nights'),
    row = cells => {
      const tr = document.createElement('tr');
      cells.forEach(c => {
        const td = document.createElement('td');
        td.textContent = c;
        tr.append(td);
      });
      return tr;
    };
  const get = path =>
    fetch(path, { signal: AbortSignal.timeout(9000) }).then(r => {
      if (!r.ok) throw new Error('no log');
      return r.json();
    });
  try {
    const j = await get('/api/log');
    if (!j.nights.length) {
      tb.replaceChildren(row(['Tonight', 'Her first shift starts at two in the morning.', '']));
      return;
    }
    const last = new Date(j.nights[0].at);
    shift = [last.getUTCHours(), last.getUTCMinutes()];
    tb.replaceChildren(
      ...j.nights
        .slice(0, 7)
        .map(n =>
          row([
            new Date(n.at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }),
            `${[n.why ? `Picked the owner's task (${n.why.replace('you passed', 'passed')})` : n.result, ...n.steps].join('. ')}.`,
            `${Math.max(1, Math.round(n.ms / 1000))} s`,
          ]),
        ),
    );
  } catch {
    tb.replaceChildren(row(['', "The log lives on her Sprite, and it isn't answering right now.", '']));
  }
}

/* ---- ticker ---- */
const TICKS = [
  'The decorations come down tomorrow. She has been saying that since tomorrow.',
  'Operators are standing by. There is one operator. She lives on a very small computer.',
  'All tasks sold as seen, mostly avoided.',
  'No refunds on minutes already spent.',
  'Call now. Or tomorrow. She will still be here tomorrow.',
  'Not available in shops, because it is already in your house.',
  'Your task may appear larger than it is.',
];
$('tick').textContent = TICKS.join('          ');
let crawl = null;
const startTicker = () => {
  if (still) return;
  const w = $('tick').scrollWidth;
  crawl?.kill();
  crawl = gsap.fromTo('#tick', { x: innerWidth }, { x: -w, duration: (w + innerWidth) / 75, ease: 'none', repeat: -1 });
  crawl.progress(0.13);
};
document.fonts.ready.then(startTicker);
if (still) $('hold').hidden = true;
$('hold').onclick = e => {
  const p = !crawl.paused();
  crawl.paused(p);
  e.target.textContent = p ? 'Play' : 'Pause';
  e.target.setAttribute('aria-pressed', p);
};

/* ---- buttons ---- */
async function order(text) {
  hide('hear');
  const t = text.replace(/\s+/g, ' ').trim();
  if (!t) {
    $('task').focus();
    return;
  }
  unlock();
  clicked = true;
  if (held) {
    start(t, held.seen, held.picture);
    return;
  }
  note('');
  $('task').value = '';
  if (OWNER) {
    await owner('add', { text: t });
    idle('listed');
    return;
  }
  air(t, remember(t));
}
$('order').onsubmit = e => {
  e.preventDefault();
  order($('task').value);
};
$('ideas').onclick = e => {
  if (e.target.id === 'sample') showSample();
  else if (e.target.tagName === 'BUTTON') order(e.target.textContent);
};
const showSample = async () => {
  unlock();
  $('task').value = '';
  try {
    const r = await fetch('/sample/parking-fine.jpg');
    if (!r.ok) throw 0;
    await showHer(await r.blob(), { sample: '/sample/parking-fine.json' });
  } catch {
    note("That one didn't load. Try your own.");
  }
};
$('photo').onclick = () => $('file').click();
$('file').onchange = e => {
  const [file] = e.target.files;
  e.target.value = '';
  showHer(file);
};
const files = d => [...(d?.files || [])][0];
addEventListener('paste', e => {
  const file = files(e.clipboardData);
  if (!file || document.body.dataset.state !== 'idle') return;
  e.preventDefault();
  showHer(file);
});
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => {
  const file = files(e.dataTransfer);
  if (!file) return;
  e.preventDefault();
  if (document.body.dataset.state !== 'hold') showHer(file);
});
$('add').onsubmit = e => {
  e.preventDefault();
  const t = $('add-task').value.trim();
  if (!t) return;
  $('add-task').value = '';
  OWNER ? owner('add', { text: t }) : remember(t);
};
$('deal').onclick = openHaggle;
$('haggle').onsubmit = e => {
  e.preventDefault();
  haggle($('excuse').value);
};
$('haggle-back').onclick = () => {
  if (phone()) toTop();
  finale(now.show);
};
$('excuses').onclick = e => {
  if (e.target.tagName === 'BUTTON') haggle(e.target.textContent);
};
$('call').onclick = () =>
  callIn($('call'), 'call-note', t => {
    $('task').value = t;
    order(t);
  });
$('call-excuse').onclick = () => callIn($('call-excuse'), 'haggle-note', haggle);
$('buy').onclick = buy;
$('skip').onclick = pass;
$('ahead').onclick = ahead;
$('again').onclick = () => {
  idle();
  $('task').focus();
};
$('stop-back').onclick = () => idle();
$('night').onclick = night;
const paintSound = () => {
  $('sound').textContent = isMuted() ? 'Turn sound on' : 'Mute';
  $('sound').className = isMuted() ? 'off' : '';
};
paintSound();
$('sound').onclick = () => {
  unlock();
  setMuted(!isMuted());
  paintSound();
  if (isMuted()) hide('hear', 'sound-help');
  else greet();
}; // hearing her at once proves it works
$('hear').onclick = greet;
$('stage').addEventListener('click', () => {
  if (!clicked && !isMuted()) greet();
});
const told = new Set(),
  device = /iPhone|iPad/.test(navigator.userAgent)
    ? 'iphone'
    : /Android/.test(navigator.userAgent)
      ? 'android'
      : /Windows/.test(navigator.userAgent)
        ? 'windows'
        : /Mac/.test(navigator.userAgent)
          ? 'mac'
          : 'other';
onOutcome(outcome => {
  if (told.has(outcome)) return;
  told.add(outcome);
  post('/api/sound', { outcome, device }).catch(() => {});
}); // only whether sound played, never what was said
const flash = (b, t) => {
  const o = (b.dataset.label ||= b.textContent);
  b.textContent = t;
  setTimeout(() => {
    b.textContent = o;
  }, 1800);
};
const copy = async (b, text) => {
  try {
    await navigator.clipboard.writeText(text);
    flash(b, 'Copied');
  } catch {
    flash(b, 'Select and copy it');
  }
};
$('tn-back').onclick = () => idle();
$('copy').onclick = e => copy(e.target, gift());
$('send').onclick = e => copy(e.target, `${location.origin}/#sell=${encodeURIComponent(now.show.task)}`);
const giftBody = () => giftText(now.show.gift.body, now.filled),
  gift = () => `${now.show.gift.title}\n\n${giftBody()}`;
$('mail').onclick = () => {
  location.href = `mailto:?subject=${encodeURIComponent($('gift-title').textContent)}&body=${encodeURIComponent(giftBody())}`;
}; // opens their own mail app, already filled in
$('save').onclick = e => {
  saveEvent({ title: now.show.task, text: gift(), minutes: now.show.minutes });
  flash(e.target, 'Tomorrow at nine');
};

/* ---- start ---- */
knock();
outbox().forEach(forgetHers);
drawList();
nights();
lastNight();
const invited = inLink();
if (invited) openTonight(invited);
else if (OWNER || location.hash || !reopen()) {
  const h = location.hash;
  idle();
  if (h.startsWith('#sell=')) history.replaceState(null, '', h);
}
if (!invited && !OWNER) morning();
import('/house/show.js').catch(() => {});
import('/house/choose.js').catch(() => {});
if (location.hash.startsWith('#sell=')) {
  try {
    $('task').value = decodeURIComponent(location.hash.slice(6)).slice(0, 300);
    words(LINES.dare[0]);
    [...$('words').children].forEach(s => s.classList.add('on'));
  } catch {
    /* damaged link: an empty form is fine */
  }
}
if (!still) {
  const lenis = new window.Lenis({ autoRaf: false, prevent: n => n.closest?.('#gift-page,.panel') });
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
if (OWNER) {
  $('lineup-note').textContent = OWNER_NOTE;
  document.querySelector('#order .hint').textContent =
    'Three real things is a good start: a form, a message you owe someone, a job around the house. I do one a night, and the show is waiting here in the morning.';
  $('ideas').hidden = true;
  $('empty').textContent = 'Nothing here yet. Type your first one at the top.';
  document.querySelector('#order .big').textContent = 'Put it on the list';
  const open = () =>
    owner().then(j => {
      hide('signin');
      const t = j.tasks.find(x => x.show && x.status === 'waiting');
      if (t) {
        idle('ready');
        hide('order');
        show('offer', 'after');
        hide('money', 'choose', 'ahead');
        $('item-no').textContent = '001';
        $('item-name').textContent = t.text;
        after(
          'Prepared while you were asleep.',
          'Watch my show',
          () => {
            unlock();
            air(t.text, t.id, t.show);
          },
          'Not now',
          () => idle(),
        );
      }
    });
  const given = location.hash.startsWith('#key=') && location.hash.slice(5);
  if (given) history.replaceState(null, '', location.pathname);
  (given ? post('/api/owner/sign-in', { key: given }) : Promise.resolve()).then(open).catch(e => {
    if (e.status === 401) show('signin');
  });
  document.querySelector('#signin form').onsubmit = e => {
    e.preventDefault();
    post('/api/owner/sign-in', { key: $('key').value })
      .then(open)
      .catch(x => {
        $('signin-msg').textContent = x.message;
      });
  };
}
