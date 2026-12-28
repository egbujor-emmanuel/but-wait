// How heavy something is, as far as the screen is concerned. The jokes stay off a hard thing everywhere, the list included.
import { triage as decide } from '/house/safety.js';

/** The same rules her Sprite uses. "quiet" and "gentle" look the same on screen. */
export const triage = text => {
  const kind = decide(text);
  return kind === 'quiet' ? 'gentle' : kind;
};
export const heavy = task => task.gentle || task.soft || triage(task.text) === 'gentle';
/** A gentle show dims the studio. A plain one, for when her writers are busy, only drops the jokes. */
export const look = show => (show.busy ? 'plain' : show.mode === 'gentle' ? 'gentle' : '');
