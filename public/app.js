// The page: which button does what, and what happens when it opens. Each part of the channel has a file of its own.
import { LINES } from '/house/lines.js';
import { canListen, isMuted, onOutcome, setMuted, unlock } from './audio.js';
import { saveEvent } from './calendar.js';
import { callIn, order, showHer, showSample } from './caller.js';
import { after, buy, pass } from './deal.js';
import { giftText } from './gift.js';
import { haggle, openHaggle } from './haggle.js';
import { emptyOutbox, onList, owner, OWNER_NOTE, remember } from './list.js';
import { live } from './live.js';
import { drawLog, lastNight, night } from './nights.js';
import { ahead, air, finale, itemUp, reopen } from './onair.js';
import { inLink, morning, openTonight } from './overnight.js';
import { $, copy, flash, gsap, hide, OWNER, phone, show, still, toTop } from './page.js';
import { drawList } from './rows.js';
import { knock, onKnock, post } from './sprite.js';
import { greet, idle, quietly } from './studio.js';
import { startTicker } from './ticker.js';

/* ---- the order form ---- */
$('order').onsubmit = e => {
  e.preventDefault();
  order($('task').value);
};
$('ideas').onclick = e => {
  if (e.target.id === 'sample') showSample();
  else if (e.target.tagName === 'BUTTON') order(e.target.textContent);
};
$('call').onclick = () =>
  callIn($('call'), 'call-note', text => {
    $('task').value = text;
    order(text);
  });
$('photo').onclick = () => $('file').click();
$('file').onchange = e => {
  const [file] = e.target.files;
  e.target.value = '';
  showHer(file);
};
const fileIn = data => [...(data?.files || [])][0];
addEventListener('paste', e => {
  const file = fileIn(e.clipboardData);
  if (!file || document.body.dataset.state !== 'idle') return;
  e.preventDefault();
  showHer(file);
});
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => {
  const file = fileIn(e.dataTransfer);
  if (!file) return;
  e.preventDefault();
  if (document.body.dataset.state !== 'hold') showHer(file);
});

/* ---- the offer ---- */
$('ahead').onclick = ahead;
$('buy').onclick = buy;
$('skip').onclick = pass;
$('again').onclick = () => {
  idle();
  $('task').focus();
};
$('deal').onclick = openHaggle;
$('haggle').onsubmit = e => {
  e.preventDefault();
  haggle($('excuse').value);
};
$('excuses').onclick = e => {
  if (e.target.tagName === 'BUTTON') haggle(e.target.textContent);
};
$('call-excuse').onclick = () => callIn($('call-excuse'), 'haggle-note', haggle);
$('haggle-back').onclick = () => {
  if (phone()) toTop();
  finale(live.offer.show);
};
$('stop-back').onclick = () => idle();
$('tn-back').onclick = () => idle();

/* ---- the gift ---- */
const giftBody = () => giftText(live.offer.show.gift.body, live.offer.filled),
  gift = () => `${live.offer.show.gift.title}\n\n${giftBody()}`;
$('copy').onclick = e => copy(e.target, gift());
$('send').onclick = e => copy(e.target, `${location.origin}/#sell=${encodeURIComponent(live.offer.show.task)}`);
$('mail').onclick = () => {
  location.href = `mailto:?subject=${encodeURIComponent($('gift-title').textContent)}&body=${encodeURIComponent(giftBody())}`;
}; // opens their own mail app, already filled in
$('save').onclick = e => {
  const { task, minutes } = live.offer.show;
  saveEvent({ title: task, text: gift(), minutes });
  flash(e.target, 'Tomorrow at nine');
};

/* ---- the line-up ---- */
$('add').onsubmit = e => {
  e.preventDefault();
  const text = $('add-task').value.trim();
  if (!text) return;
  $('add-task').value = '';
  if (OWNER) owner('add', { text });
  else remember(text);
};
$('night').onclick = night;

/* ---- sound ---- */
const paintSound = () => {
  $('sound').textContent = isMuted() ? 'Turn sound on' : 'Mute';
  $('sound').className = isMuted() ? 'off' : '';
};
$('sound').onclick = () => {
  unlock();
  setMuted(!isMuted());
  paintSound();
  if (isMuted()) hide('hear', 'sound-help');
  else greet(); // hearing her at once proves it works
};
$('hear').onclick = greet;
$('stage').addEventListener('click', () => {
  if (!live.clicked && !isMuted()) greet();
});
const DEVICES = { iphone: /iPhone|iPad/, android: /Android/, windows: /Windows/, mac: /Mac/ },
  device = Object.keys(DEVICES).find(name => DEVICES[name].test(navigator.userAgent)) || 'other',
  told = new Set();
onOutcome(outcome => {
  if (told.has(outcome)) return;
  told.add(outcome);
  post('/api/sound', { outcome, device }).catch(() => {});
}); // only whether sound played, never what was said

/* ---- the back button ---- */
addEventListener('popstate', () => {
  const key = inLink();
  if (key) openTonight(key);
  else if (document.body.dataset.state !== 'idle') idle();
});

/* ---- opening the page ---- */
/** What is on first: a private link, the show that was on before a reload, or her greeting. */
function firstScreen() {
  const key = inLink(),
    { hash } = location;
  if (key) {
    openTonight(key);
    return;
  }
  if (OWNER || hash || !reopen()) idle();
  if (hash.startsWith('#sell=')) dared(hash);
  if (!OWNER) morning();
}
/** A friend sent this one: the task is typed in already, and the link stays in the address. */
function dared(hash) {
  history.replaceState(null, '', hash);
  try {
    $('task').value = decodeURIComponent(hash.slice('#sell='.length)).slice(0, 300);
    quietly(LINES.dare[0]);
  } catch {
    /* damaged link: an empty form is fine */
  }
}
function smoothScroll() {
  const lenis = new window.Lenis({ autoRaf: false, prevent: n => n.closest?.('#gift-page,.panel') });
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
/** The owner's private channel: the same page, with their own list and the show she made for them. */
function ownersChannel() {
  $('lineup-note').textContent = OWNER_NOTE;
  document.querySelector('#order .hint').textContent =
    'Three real things is a good start: a form, a message you owe someone, a job around the house. I do one a night, and the show is waiting here in the morning.';
  $('ideas').hidden = true;
  $('empty').textContent = 'Nothing here yet. Type your first one at the top.';
  document.querySelector('#order .big').textContent = 'Put it on the list';
  const signIn = key => post('/api/owner/sign-in', { key }).then(openChannel),
    given = location.hash.startsWith('#key=') && location.hash.slice(5);
  if (given) history.replaceState(null, '', location.pathname);
  (given ? signIn(given) : openChannel()).catch(e => {
    if (e.status === 401) show('signin');
  });
  document.querySelector('#signin form').onsubmit = e => {
    e.preventDefault();
    signIn($('key').value).catch(x => {
      $('signin-msg').textContent = x.message;
    });
  };
}
async function openChannel() {
  const { tasks } = await owner();
  hide('signin');
  const ready = tasks.find(t => t.show && t.status === 'waiting');
  if (!ready) return;
  idle('ready');
  hide('order');
  show('offer', 'after');
  hide('money', 'choose', 'ahead');
  itemUp(0, ready.text);
  const watch = () => {
    unlock();
    air(ready.text, ready.id, ready.show);
  };
  after('Prepared while you were asleep.', 'Watch my show', watch, 'Not now', () => idle());
}

onList(drawList);
onKnock(() => {
  $('call').hidden = !canListen() || !live.up;
  drawList();
});
paintSound();
startTicker();
knock();
emptyOutbox();
drawList();
drawLog();
lastNight();
firstScreen();
for (const part of ['/house/show.js', '/house/choose.js']) import(part).catch(() => {}); // so a show can start even if she stops answering
if (!still) smoothScroll();
if (OWNER) ownersChannel();
dispatchEvent(new Event('started')); // start.js is waiting to hear it
