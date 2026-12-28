// The first seconds. The server puts this inside the page itself, right after the form, so it is there before the form can be used and
// even when nothing else is. If one of the page's files doesn't arrive, the page is asked for again as soon as there is a connection, with
// what was typed still in the box. A button pressed before the page is ready is remembered, and does its job once it is.
(() => {
  const KEPT = 'butwait.start', // in this tab only, and gone once everything is in place
    MOST_TRIES = 3,
    LAST_PAUSE = 25_000,
    TOO_LONG = 30_000; // ms, for a file that neither comes nor fails
  const box = document.getElementById('task'),
    note = document.getElementById('call-note'),
    buttons = () => [...document.querySelectorAll('button')];

  const kept = () => {
    try {
      return JSON.parse(sessionStorage.getItem(KEPT)) || {};
    } catch {
      return {};
    }
  };
  const keep = what => {
    try {
      if (what) sessionStorage.setItem(KEPT, JSON.stringify(what));
      else sessionStorage.removeItem(KEPT);
      return true;
    } catch {
      return false; // nowhere to count the tries, so there must not be any
    }
  };

  const { typed = '', pressed: earlier = -1 } = kept();
  let started = false,
    going = false,
    pressed = earlier; // which button, counted from the top of the page
  if (typed) box.value = typed;

  const dressed = () => {
    try {
      return document.querySelector('link[rel="stylesheet"]').sheet.cssRules.length > 0;
    } catch {
      return false; // the style sheet never came
    }
  };
  const complete = () => started && dressed();
  const online = () =>
    fetch('/api/health', { cache: 'no-store', signal: AbortSignal.timeout(5000) }).then(
      r => r.ok,
      () => false,
    );
  const startAgain = async () => {
    if (going || complete()) return;
    going = true;
    const { tries = 0 } = kept();
    if (tries < MOST_TRIES && keep({ tries }))
      for (let ms = 400; ms <= LAST_PAUSE; ms *= 2) {
        await new Promise(r => setTimeout(r, ms));
        if (complete()) return;
        if (!(await online())) continue; // a new start without a connection would lose the page altogether
        const save = () => keep({ tries: tries + 1, typed: box.value, pressed });
        save();
        addEventListener('pagehide', save); // the old page can still be used until the new one comes
        location.reload();
        return;
      }
    note.textContent = "Part of the channel didn't arrive. Check your connection, then reload the page.";
  };

  addEventListener(
    'click',
    e => {
      const at = started ? -1 : buttons().indexOf(e.target.closest?.('button'));
      if (at < 0) return;
      pressed = at;
      note.textContent = 'One moment.';
    },
    true,
  );
  addEventListener('submit', e => started || e.preventDefault(), true);
  addEventListener('started', () => {
    started = true;
    keep({ tries: kept().tries }); // what was typed and pressed is back in its place
    if (pressed < 0) return;
    note.textContent = '';
    buttons()[pressed].click();
  });
  addEventListener('load', () => (complete() ? keep(null) : startAgain())); // everything has come or failed by now
  setTimeout(startAgain, TOO_LONG);
})();
