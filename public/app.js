import { makeStage } from './stage.js';
import { LINES, parts, voiceFor, recording } from '/house/lines.js';
import { unlock, isMuted, setMuted, stop as hush, fetchVoice, sayLine, ding, onOutcome } from './audio.js';
const $ = id => document.getElementById(id), gsap = window.gsap;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, OWNER = location.pathname === '/my-channel';
const stage = makeStage($('stage'), { still });
const HOLD = LINES.hold;
/* ---- where she is: this page asks her Sprite, and carries on alone if it doesn't answer ---- */
const API = document.querySelector('meta[name=sprite]')?.content || '';
let up = null; // null: not known yet
const knock = () => fetch(`${API}/api/health`, { signal: AbortSignal.timeout(8000) }).then(r => r.ok && r.json()).then(j => { up = Boolean(j?.ok); }).catch(() => { up = false; });
const recorded = (text, voice) => fetchVoice(recording(text, voice).then(f => `/voice/${f}`));
const line = (kind, n = 0) => recorded(LINES[kind][n], voiceFor('line'));
const wait = ms => new Promise(r => setTimeout(r, ms));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const post = async (path, data, ms = 11000) => { const r = await fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data), signal: AbortSignal.timeout(ms) }); const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error || 'No answer'), { status: r.status }); return j; };

/* ---- the list: this browser for visitors, the Sprite for the owner ---- */
const KEY = 'butwait.list';
const load = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l : []; } catch { return []; } };
let list = OWNER ? [] : load();
const keep = next => { list = next; if (!OWNER) try { localStorage.setItem(KEY, JSON.stringify(list.slice(-40))); } catch { /* private window: the list lasts until the tab closes */ } drawList(); };
const owner = async (act, data = {}) => { const j = await (act ? post(`/api/owner/${act}`, data, 60000) : fetch('/api/owner').then(async r => { if (!r.ok) throw Object.assign(new Error('locked'), { status: r.status }); return r.json(); })); keep(j.tasks); return j; };
const patch = (id, f) => keep(list.map(t => t.id === id ? { ...t, ...f(t) } : t));
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
function remember(text) { const old = list.find(t => t.text.toLowerCase() === text.toLowerCase()); if (old) { patch(old.id, () => ({ status: 'waiting' })); return old.id; } const id = newId(); keep([...list, { id, text, skips: 0, added: Date.now(), status: 'waiting' }]); return id; }

function drawList() {
  $('list').replaceChildren(...[...list].reverse().map(t => {
    const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('small');
    b.textContent = t.text; s.textContent = t.status === 'done' ? 'Done. It never has to be on television again.' : t.status === 'bought' ? 'Sold to you' : t.show ? 'Show ready' : t.skips ? `Returned ${t.skips === 1 ? 'once' : plural(t.skips, 'time')}` : 'Waiting its turn';
    b.append(s); li.append(b); if (t.status !== 'waiting') li.className = 'won';
    const btn = (label, fn) => { const x = document.createElement('button'); x.className = 'plain'; x.type = 'button'; x.textContent = label; x.setAttribute('aria-label', `${label}: ${t.text}`); x.onclick = fn; li.append(x); };
    if (t.status === 'waiting') btn(t.show ? 'Watch it' : 'Put on air', () => { unlock(); toTop(); air(t.text, t.id, t.show || null); });
    if (t.status === 'bought') btn('Mark as done', () => OWNER ? owner('done', { id: t.id }) : patch(t.id, () => ({ status: 'done' })));
    btn('Remove', () => OWNER ? owner('remove', { id: t.id }) : keep(list.filter(x => x.id !== t.id)));
    return li; }));
  const waiting = list.filter(t => t.status === 'waiting').length;
  $('empty').hidden = list.length > 0; $('night').hidden = !waiting;
}

/* ---- the show ---- */
let run = 0, now = null, clock = null;
const show = (...ids) => ids.forEach(i => { $(i).hidden = false; }), hide = (...ids) => ids.forEach(i => { $(i).hidden = true; });
function words(text, box = $('words')) { if (box !== $('words')) $('words').replaceChildren(); box.replaceChildren(...text.split(/\s+/).flatMap(w => { const s = document.createElement('span'); s.textContent = w; return [s, ' ']; })); $('live').textContent = text; }
async function say(text, voice, alive, opts = {}) {
  const box = opts.phone ? $('caller-text') : $('words'); words(text, box); const spans = [...box.children]; if (still) spans.forEach(s => s.classList.add('on'));
  const heard = await sayLine(text, voice, { alive, onMouth: opts.phone ? () => {} : stage.mouth, onProgress: k => { const n = Math.ceil(k * 1.06 * spans.length); for (let i = 0; i < n && i < spans.length; i++) spans[i].classList.add('on'); }, ...opts });
  if (alive()) { $('voice-note').textContent = "Her voice didn't load for that line, so you got the words. The show carries on."; $('voice-note').hidden = heard; }
}
function state(s, mode = '') { document.body.dataset.state = s; document.body.dataset.mode = mode; }
function reset() { run++; hush(); hide('voice-note', 'sound-help', 'hear'); clearInterval(clock); hide('caller', 'gift', 'offer', 'stop', 'after', 'timer'); gsap.set('#sold', { visibility: 'hidden' }); stage.product(null); stage.price(null); stage.gesture(false); stage.frenzy(false); stage.lights(0); stage.mouth(0); return run; }
const GREETING = OWNER ? 'private' : 'hello', greeting = line(GREETING);
let clicked = false; // browsers keep a page silent until the first click, so she waits for one and says so
function idle(kind = GREETING, aloud = kind !== GREETING) {
  const me = reset(); state('idle'); now = null; show('order'); stage.product('box'); $('hear').hidden = clicked || isMuted(); hide('sound-help');
  if (aloud && clicked) { say(LINES[kind][0], line(kind), () => me === run); return; }
  words(LINES[kind][0]); [...$('words').children].forEach(s => s.classList.add('on'));
}
async function greet() {
  unlock(); clicked = true; hide('hear'); if (document.body.dataset.state !== 'idle') return;
  hush(); const me = ++run; await say(LINES[GREETING][0], greeting, () => me === run); if (me === run) show('sound-help');
}
const toTop = () => scrollTo({ top: 0, behavior: 'instant' });

async function getShow(task, skips) {
  if (up === false) knock(); // play tonight's show from this page, and see whether she is back for the next one
  else try { const s = await post('/api/pitch', { task, skips }, 9000); up = true; return s; } catch { up = false; }
  const { makeShow } = await import('/house/show.js'); return makeShow(task, { skips });
}
function voicesFor(s) {
  const names = s.mode === 'gentle' ? ['pitch', 'first'] : ['pitch', 'price', 'said', 'gift', 'first'], text = s.source === 'house' ? parts(s) : {};
  return Object.fromEntries(names.map(p => [p, s.source === 'house' ? recorded(text[p], voiceFor(p)) : fetchVoice(`${API}/api/voice?id=${encodeURIComponent(s.id)}&part=${p}`)]));
}
async function air(task, id, ready = null) {
  toTop(); const me = reset(), alive = () => me === run, skips = list.find(t => t.id === id)?.skips || 0;
  state('hold'); hide('order'); show('offer', 'ahead'); hide('choose', 'money', 'ahead');
  $('item-no').textContent = String(Math.max(1, list.findIndex(t => t.id === id) + 1)).padStart(3, '0'); $('item-name').textContent = task;
  const n = Math.floor(Math.random() * HOLD.length), asked = ready ? Promise.resolve(ready) : getShow(task, skips);
  let here = false; asked.then(() => { here = true; });
  const stall = async () => { for (let i = n; i < n + HOLD.length && alive(); i++) { await say(HOLD[i % 3], line('hold', i % 3), alive, { patience: 2500 }); for (let ms = 0; ms < 1500 && !here; ms += 100) await wait(100); if (here) return; } }; // no dead air on a slow night
  const talk = ready ? Promise.resolve() : stall();
  const s = await asked; if (!alive()) return;
  if (s.mode === 'stop') { stopScreen(s); return; }
  const v = voicesFor(s); now = { id, show: s, voices: v };
  await talk; if (!alive()) return;
  state('pitch', s.mode); fill(s);
  if (s.mode === 'gentle') { stage.lights(.42); await say(s.pitch, v.pitch, alive); if (alive()) finale(s, true); return; }
  stage.product(s.prop); stage.gesture(true); show('ahead');
  await say(s.pitch, v.pitch, alive); if (!alive()) return;
  show('money'); stage.price(s.minutes); ding(); gsap.from('#money > div', { x: -30, opacity: 0, stagger: .12, duration: still ? 0 : .35, clearProps: 'all' });
  await say(`You could keep paying ${s.retail.replace(/[.!]+$/, '')}. Or tonight, take it home for ${plural(3, 'easy payment')} of ${plural(s.payments.minutes, 'minute')}.`, v.price, alive); if (!alive()) return;
  stage.gesture(false); stage.price(null); show('caller'); gsap.from('#caller', { x: 60, opacity: 0, duration: still ? 0 : .4 });
  await say(`“${s.said}”`, v.said, alive, { phone: true }); if (!alive()) return;
  hide('caller'); stage.gesture(true); stage.frenzy(true); stage.product('gift'); stage.price(null); ding(); setTimeout(() => alive() && giftOut(), still ? 0 : 1300);
  await say(`But wait, there's more! ${s.but.charAt(0).toUpperCase()}${s.but.slice(1)}`, v.gift, alive); if (!alive()) return;
  finale(s);
}
function fill(s) { $('retail').textContent = s.retail; $('price').textContent = plural(s.minutes, 'minute'); $('pays').textContent = `3, at ${plural(s.payments.minutes, 'minute')} each`; const soft = s.mode === 'gentle'; document.querySelector('#gift .tag').textContent = soft ? 'Already written for you' : 'Your free gift'; $('send').hidden = soft; $('again').textContent = soft ? 'Back to the start' : 'Sell me something else'; $('gift-title').textContent = s.gift.title; $('gift-body').textContent = s.gift.body; }
function giftOut() { if (!$('gift').hidden) return; show('gift'); $('gift-body').scrollTop = 0; gsap.from('#gift', { y: 160, scale: .5, rotation: 9, opacity: 0, duration: still ? 0 : .65, ease: 'back.out(1.5)', clearProps: 'all' }); }
function finale(s, gentle = false) { state('offer', gentle ? 'gentle' : ''); stage.frenzy(false); giftOut(); hide('ahead'); show('choose'); if (!gentle) show('money'); $('buy').textContent = gentle ? 'Keep this' : "I'll take it"; $('skip').textContent = gentle ? 'Another time' : 'Not tonight'; $('buy').focus({ preventScroll: true }); }
function ahead() { const s = now?.show; if (!s) return; const v = now; const me = reset(); now = v; show('offer'); state('offer'); stage.product('gift'); finale(s); const line = `But wait, there's more! ${s.but.charAt(0).toUpperCase()}${s.but.slice(1)}`; say(line, v.voices.gift, () => me === run); }
function stopScreen(s) { reset(); state('stop', 'gentle'); stage.lights(.7); words(''); hide('order'); $('stop-title').textContent = s.title; $('stop-text').textContent = s.pitch; const a = $('stop-link'); a.hidden = !s.link; if (s.link) { a.href = s.link.url || s.link.href || s.link; a.textContent = s.link.label || s.link.text || 'Talk to someone now'; } show('stop'); $('stop-title').focus({ preventScroll: true }); keep(list.filter(t => t.text !== s.task)); }

/* ---- after the offer ---- */
function after(text, main, onMain, other, onOther) { hide('choose', 'ahead'); $('after-text').textContent = text; $('after-main').textContent = main; $('after-main').onclick = onMain; $('after-other').textContent = other; $('after-other').onclick = onOther; show('after'); $('after-main').focus({ preventScroll: true }); }
const finished = () => { const { id, show: s } = now; OWNER ? owner('done', { id }) : patch(id, () => ({ status: 'done' })); clearInterval(clock); s.mode === 'gentle' ? idle() : idle('paid'); };
function buy() {
  const { id, show: s, voices } = now, gentle = s.mode === 'gentle', me = ++run; hush();
  OWNER ? owner('buy', { id }) : patch(id, () => ({ status: 'bought' })); state('sold', gentle ? 'gentle' : '');
  if (!gentle) { ding('sold'); gsap.fromTo('#sold', { visibility: 'visible', scale: 3, rotation: 12, opacity: 0 }, { scale: 1, rotation: -11, opacity: 1, duration: still ? 0 : .32, ease: 'power4.in' }); gsap.to('#sold', { opacity: 0, delay: 2.4, duration: .4 }); }
  say(gentle ? s.first : `Your first step: ${s.first}`, voices.first, () => me === run);
  after(`${gentle ? 'One small thing, whenever you are ready.' : 'Your first payment is two minutes, starting with this:'} ${s.first}`, gentle ? 'I did it' : 'Start my two minutes', gentle ? finished : startClock, gentle ? 'Later' : 'Already did it', gentle ? () => idle() : finished);
  if (phone()) { toTop(); setTimeout(() => me === run && $('after').scrollIntoView({ block: 'center', behavior: still ? 'instant' : 'smooth' }), 2300); }
}
const phone = () => matchMedia('(max-width:820px),(max-aspect-ratio:1/1)').matches;
function startClock() { let left = 120; const draw = () => { $('clock').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; }; draw(); show('timer'); const end = Date.now() + 120000; clearInterval(clock);
  clock = setInterval(() => { left = Math.max(0, Math.round((end - Date.now()) / 1000)); draw(); if (!left) { clearInterval(clock); ding('sold'); $('after-text').textContent = "That's your first payment, paid. Stopping is allowed. Carrying on is also allowed."; } }, 250);
  $('after-main').textContent = 'I did it'; $('after-main').onclick = finished; $('after-other').textContent = 'Stop the clock'; $('after-other').onclick = () => idle('refund'); }
function pass() {
  const { id, show: s } = now, me = reset(); state('later'); show('offer'); hide('money'); stage.product(s.prop || 'box');
  const task = s.task; if (OWNER) owner('skip', { id }); else patch(id, t => ({ skips: t.skips + 1, status: 'waiting' }));
  toTop(); say(LINES.later[0], line('later'), () => me === run);
  after(OWNER ? "It's back on the shelf. Tonight I'll work out a new angle and have another show ready by morning." : "It's back on the shelf, and it will be back on this channel with a completely different pitch.", 'Fine, try me again', () => { unlock(); air(task, id); }, 'Sell me something else', () => idle());
}

/* ---- the night shift ---- */
async function nightFor(mine) {
  if (up !== false) try { return await post('/api/night', { tasks: mine.map(t => ({ text: t.text, skips: t.skips, days: (Date.now() - t.added) / 864e5 })) }, 32000); } catch { up = false; }
  const [{ choose }, { makeShow }] = await Promise.all([import('/house/choose.js'), import('/house/show.js')]); // same rules, run on this page
  const { task, why } = choose(mine.map(t => ({ ...t, show: null }))), show = await makeShow(task.text, { skips: task.skips });
  return { picked: mine.findIndex(t => t.id === task.id), why, show, steps: ['used a show from the shelf, because her Sprite is not answering'] };
}
async function night() {
  unlock(); const b = $('night'); b.disabled = true; b.textContent = 'Justine is working on it'; const ol = $('steps'); ol.replaceChildren(); const step = t => { const li = document.createElement('li'); li.textContent = t; ol.append(li); };
  step('Woke up and read your list');
  try {
    if (OWNER) { const j = await owner('night'); const e = j.log[0]; if (e?.why) step(`Picked one: ${e.why}`); (e?.steps || []).forEach(x => step(x[0].toUpperCase() + x.slice(1))); if (e && !e.steps.length) step(e.result); return; }
    const mine = list.filter(t => t.status === 'waiting').slice(-8), j = await nightFor(mine), t = mine[j.picked];
    step(`Picked “${t.text}”: ${j.why}`); for (const x of j.steps) { await wait(still ? 0 : 450); step(x[0].toUpperCase() + x.slice(1)); }
    const li = document.createElement('li'), go = document.createElement('button'); go.type = 'button'; go.className = 'second'; go.textContent = 'Your show is ready. Watch it'; go.onclick = () => { unlock(); toTop(); air(t.text, t.id, j.show); }; li.append(go); ol.append(li);
  } catch { step('That did not work this time. Your list is safe; run it again in a moment.'); }
  finally { b.disabled = false; b.textContent = 'Run the night shift now'; }
}
async function nights() {
  const tb = $('nights'), row = cells => { const tr = document.createElement('tr'); cells.forEach(c => { const td = document.createElement('td'); td.textContent = c; tr.append(td); }); return tr; };
  const get = path => fetch(path, { signal: AbortSignal.timeout(9000) }).then(r => { if (!r.ok) throw new Error('no log'); return r.json(); });
  try {
    const j = await get(`${API}/api/log`).catch(() => get('/nights.json')); // a saved copy ships with the page
    if (j.saved) $('nights-note').textContent = `Her Sprite isn't answering right now, so this is the copy saved on ${new Date(j.saved).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}.`;
    if (!j.nights.length) { tb.replaceChildren(row(['Tonight', 'Her first shift starts at two in the morning.', ''])); return; }
    tb.replaceChildren(...j.nights.slice(0, 7).map(n => row([new Date(n.at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }), [n.why && `Picked one ${n.why}`, ...n.steps].filter(Boolean).join('. ').replace(/^./, c => c.toUpperCase()) || n.result, `${Math.max(1, Math.round(n.ms / 1000))} s`])));
  } catch { tb.replaceChildren(row(['', "The log lives on her Sprite, and it isn't answering right now.", ''])); }
}

/* ---- ticker ---- */
const TICKS = ['Operators are standing by. There is one operator. She lives on a very small computer.', 'All tasks sold as seen, mostly avoided.', 'No refunds on minutes already spent.', 'Call now. Or tomorrow. She will still be here tomorrow.', 'Not available in shops, because it is already in your house.', 'Your task may appear larger than it is.'];
$('tick').textContent = TICKS.join('          ');
let crawl = null; const startTicker = () => { if (still) return; const w = $('tick').scrollWidth; crawl?.kill(); crawl = gsap.fromTo('#tick', { x: innerWidth }, { x: -w, duration: (w + innerWidth) / 75, ease: 'none', repeat: -1 }); crawl.progress(.13); };
document.fonts.ready.then(startTicker); if (still) $('hold').hidden = true;
$('hold').onclick = e => { const p = !crawl.paused(); crawl.paused(p); e.target.textContent = p ? 'Play' : 'Pause'; e.target.setAttribute('aria-pressed', p); };

/* ---- buttons ---- */
async function order(text) { const t = text.replace(/\s+/g, ' ').trim(); if (!t) { $('task').focus(); return; } unlock(); clicked = true; $('task').value = '';
  if (OWNER) { await owner('add', { text: t }); idle('listed'); return; }
  air(t, remember(t)); }
$('order').onsubmit = e => { e.preventDefault(); order($('task').value); };
$('ideas').onclick = e => { if (e.target.tagName === 'BUTTON') order(e.target.textContent); };
$('add').onsubmit = e => { e.preventDefault(); const t = $('add-task').value.trim(); if (!t) return; $('add-task').value = ''; OWNER ? owner('add', { text: t }) : remember(t); };
$('buy').onclick = buy; $('skip').onclick = pass; $('ahead').onclick = ahead; $('again').onclick = () => { idle(); $('task').focus(); }; $('stop-back').onclick = () => idle(); $('night').onclick = night;
const paintSound = () => { $('sound').textContent = isMuted() ? 'Turn sound on' : 'Mute'; $('sound').className = isMuted() ? 'off' : ''; }; paintSound();
$('sound').onclick = () => { unlock(); setMuted(!isMuted()); paintSound(); if (isMuted()) hide('hear', 'sound-help'); else greet(); }; // hearing her at once proves it works
$('hear').onclick = greet; $('stage').addEventListener('click', () => { if (!clicked && !isMuted()) greet(); });
const told = new Set(), device = /iPhone|iPad/.test(navigator.userAgent) ? 'iphone' : /Android/.test(navigator.userAgent) ? 'android' : /Windows/.test(navigator.userAgent) ? 'windows' : /Mac/.test(navigator.userAgent) ? 'mac' : 'other';
onOutcome(outcome => { if (told.has(outcome)) return; told.add(outcome); post('/api/sound', { outcome, device }).catch(() => {}); }); // only whether sound played, never what was said
const flash = (b, t) => { const o = b.dataset.label ||= b.textContent; b.textContent = t; setTimeout(() => { b.textContent = o; }, 1800); };
const copy = async (b, text) => { try { await navigator.clipboard.writeText(text); flash(b, 'Copied'); } catch { flash(b, 'Select and copy it'); } };
$('copy').onclick = e => copy(e.target, `${$('gift-title').textContent}\n\n${$('gift-body').textContent}`);
$('send').onclick = e => copy(e.target, `${location.origin}/#sell=${encodeURIComponent(now.show.task)}`);
$('save').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([`${$('gift-title').textContent}\n\n${$('gift-body').textContent}\n`], { type: 'text/plain' })); a.download = 'free-gift.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };

/* ---- start ---- */
knock(); drawList(); idle(); nights(); import('/house/show.js').catch(() => {}); import('/house/choose.js').catch(() => {});
if (location.hash.startsWith('#sell=')) { try { $('task').value = decodeURIComponent(location.hash.slice(6)).slice(0, 140); words(LINES.dare[0]); [...$('words').children].forEach(s => s.classList.add('on')); } catch { /* damaged link: an empty form is fine */ } }
if (!still) { const lenis = new window.Lenis({ autoRaf: false, prevent: n => n.closest?.('#gift-body,.panel') }); gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
if (OWNER) { $('lineup-note').textContent = "This list lives on your Sprite. Justine works on one item every night at two."; document.querySelector('#order .hint').textContent = "Three real things is a good start: a form, a message you owe someone, a job around the house. I do one a night, and the show is waiting here in the morning."; $('ideas').hidden = true; $('empty').textContent = 'Nothing here yet. Type your first one at the top.'; document.querySelector('#order .big').textContent = 'Put it on the list';
  const open = () => owner().then(j => { hide('signin'); const t = j.tasks.find(x => x.show && x.status === 'waiting'); if (t) { idle('ready'); hide('order'); show('offer', 'after'); hide('money', 'choose', 'ahead'); $('item-no').textContent = '001'; $('item-name').textContent = t.text; after('Prepared while you were asleep.', 'Watch my show', () => { unlock(); air(t.text, t.id, t.show); }, 'Not now', () => idle()); } });
  const given = location.hash.startsWith('#key=') && location.hash.slice(5); if (given) history.replaceState(null, '', location.pathname);
  (given ? post('/api/owner/sign-in', { key: given }) : Promise.resolve()).then(open).catch(e => { if (e.status === 401) show('signin'); });
  document.querySelector('#signin form').onsubmit = e => { e.preventDefault(); post('/api/owner/sign-in', { key: $('key').value }).then(open).catch(x => { $('signin-msg').textContent = x.message; }); }; }
