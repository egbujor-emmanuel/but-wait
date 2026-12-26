// The free gift. Whatever she could not know is a small box to type in, and every copy, email and calendar entry uses what was typed.
const BLANK = /\[([^\[\]\n]*[^\s\[\]][^\[\]\n]*)\]/g; // "[ ]" is a tick box, not a blank
const clean = s => s.trim().toLowerCase();

/** The gift as plain text, with the filled boxes filled in. */
export const giftText = (body, filled = {}) => body.replace(BLANK, (all, hint) => filled[clean(hint)]?.trim() || all);

/** Draws the gift into a box. The same blank asked for twice is typed once. */
export function drawGift(box, body, filled, onChange) {
  const nodes = [];
  let at = 0;
  for (const m of body.matchAll(BLANK)) {
    nodes.push(body.slice(at, m.index));
    at = m.index + m[0].length;
    const hint = m[1].trim(),
      key = clean(hint),
      i = document.createElement('input');
    const fit = () => {
      i.size = Math.min(34, Math.max(4, i.value.length || hint.length));
    };
    i.type = 'text';
    i.className = 'blank';
    i.placeholder = hint;
    i.dataset.key = key;
    i.maxLength = 160;
    i.autocomplete = 'off';
    i.setAttribute('aria-label', hint);
    i.value = filled[key] || '';
    fit();
    i.oninput = () => {
      for (const twin of box.querySelectorAll('.blank'))
        if (twin !== i && twin.dataset.key === key) {
          twin.value = i.value;
          twin.size = i.size;
        }
      fit();
      onChange(key, i.value);
    };
    nodes.push(i);
  }
  box.replaceChildren(...nodes, body.slice(at));
}
