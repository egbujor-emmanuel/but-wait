// Small things every part of the page uses: finding an element, showing and hiding it, and where the keyboard goes.
export const $ = id => document.getElementById(id);
export const gsap = window.gsap;
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const OWNER = location.pathname === '/my-channel';

export const show = (...ids) =>
  ids.forEach(i => {
    $(i).hidden = false;
  });
export const hide = (...ids) =>
  ids.forEach(i => {
    $(i).hidden = true;
  });
/** An element with some words in it. */
export const make = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
export const bullets = texts => texts.map(t => make('li', t));

/** One column, so the buttons and the stage are not on screen together. */
export const phone = () => matchMedia('(max-width:820px),(max-aspect-ratio:1/1)').matches;
export const toTop = () => scrollTo({ top: 0, behavior: 'instant' });
export const bringUp = id => $(id).scrollIntoView({ block: 'center', behavior: still ? 'instant' : 'smooth' });

/** When a button that was just pressed disappears, the keyboard goes to the next sensible place, not back to the top of the page. */
export const lost = () => {
  const a = document.activeElement;
  return !a || a === document.body || !a.getClientRects().length;
};
export const settle = el => {
  if (lost()) el.focus({ preventScroll: true });
};

/** A button says what it just did, then takes its own name back. */
export const flash = (button, text) => {
  const name = (button.dataset.label ||= button.textContent);
  button.textContent = text;
  setTimeout(() => {
    button.textContent = name;
  }, 1800);
};
export const copy = async (button, text) => {
  try {
    await navigator.clipboard.writeText(text);
    flash(button, 'Copied');
  } catch {
    flash(button, 'Select and copy it');
  }
};

export const wait = ms => new Promise(r => setTimeout(r, ms));
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const clockTime = d => new Date(d).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
