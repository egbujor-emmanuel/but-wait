// The first seconds. If one of the page's files doesn't arrive, the page is asked for again, and what was typed is still there.
// A button pressed before the page is ready is remembered, and does its job as soon as it is.
const KEPT = 'butwait.start', // in this tab only, and gone once the page has started
  PAUSES = [400, 1500, 4000], // ms before each new try
  TOO_LONG = 30_000;
const box = document.getElementById('task'),
  note = document.getElementById('call-note'),
  buttons = [...document.querySelectorAll('button')];
let started = false,
  going = false,
  pressed = -1; // which button, counted from the top of the page

function kept() {
  try {
    return JSON.parse(sessionStorage.getItem(KEPT)) || {};
  } catch {
    return {};
  }
}
function keep(what) {
  try {
    sessionStorage.setItem(KEPT, JSON.stringify(what));
    return true;
  } catch {
    return false; // nowhere to count the tries, so there must not be any
  }
}
function startAgain() {
  if (started || going) return;
  const { tries = 0 } = kept();
  going = tries < PAUSES.length && keep({ tries });
  if (!going) {
    note.textContent = "Part of the channel didn't arrive. Check your connection, then reload the page.";
    return;
  }
  setTimeout(() => {
    if (started) return;
    keep({ tries: tries + 1, typed: box.value, pressed }); // only now, or the last words typed would be lost
    location.reload();
  }, PAUSES[tries]);
}

const before = kept();
if (before.typed) box.value = before.typed;
pressed = before.pressed ?? -1;

addEventListener(
  'click',
  e => {
    const at = started ? -1 : buttons.indexOf(e.target.closest?.('button'));
    if (at < 0) return;
    pressed = at;
    note.textContent = 'One moment.';
  },
  true,
);
addEventListener('submit', e => started || e.preventDefault(), true);
addEventListener('load', startAgain); // everything has come or failed by now, and the page should be running
setTimeout(startAgain, TOO_LONG);
addEventListener('started', () => {
  started = true;
  try {
    sessionStorage.removeItem(KEPT);
  } catch {
    /* nothing was kept there */
  }
  if (pressed < 0) return;
  note.textContent = '';
  buttons[pressed].click();
});
