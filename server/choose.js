// Which task to work on is decided by rules a person can read, not by the AI.
import { triage } from './safety.js';
const DAY = 86_400_000;
// Only used between tasks that have waited equally long.
const SIGNS = [
  [
    /\b(?:today|tonight|tomorrow|deadline|due|overdue|expires?|before (?:the|it|they|monday|friday)|by (?:the|mon|tues|wednes|thurs|fri|satur|sun)\w*)\b/i,
    0.4,
    'it has a date on it',
  ],
  [
    /\b(?:tax(?:es)?|passport|visa|fine|bill|rent|insurance|council|registration|licen[cs]e|form|invoice)\b/i,
    0.3,
    'the official ones get dearer with age',
  ],
  [/\b(?:reply|answer|call|phone|ring|text|e-?mail|message|write to|thank)\b/i, 0.2, 'there is a person waiting at the other end'],
];
const sign = t => SIGNS.find(([re]) => re.test(t.text)) || [null, 0, ''];
export function choose(tasks, now = Date.now()) {
  const waiting = tasks.filter(t => t.status === 'waiting' && !t.show),
    heavy = t => t.gentle || triage(t.text) !== 'show';
  const light = waiting.filter(t => !heavy(t)),
    open = light.length ? light : waiting; // a hard thing is never sprung on anyone while something lighter waits
  const age = t => (now - t.added) / DAY,
    score = t => Math.floor(age(t)) + t.skips * 2 + sign(t)[1];
  const pick = [...open].sort((a, b) => score(b) - score(a) || a.added - b.added)[0];
  if (!pick) return null;
  const days = Math.floor(age(pick)),
    alone = open.length === 1;
  const why = pick.skips
    ? `you passed on it ${pick.skips} time${pick.skips > 1 ? 's' : ''}, so it gets a new angle`
    : alone && waiting.length === 1
      ? 'it is the only one waiting'
      : days
        ? `it has waited longest: ${days} day${days > 1 ? 's' : ''}`
        : sign(pick)[2] || 'it has been on the list the longest';
  return { task: pick, why };
}
