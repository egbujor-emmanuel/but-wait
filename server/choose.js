// Which task to work on is decided by rules a person can read, not by the AI.
const DAY = 86_400_000;
export function choose(tasks, now = Date.now()) {
  const open = tasks.filter(t => t.status === 'waiting' && !t.show);
  const score = t => (now - t.added) / DAY + t.skips * 2;
  const pick = [...open].sort((a, b) => score(b) - score(a))[0];
  if (!pick) return null;
  const days = Math.floor((now - pick.added) / DAY);
  const why = pick.skips ? `you passed on it ${pick.skips} time${pick.skips > 1 ? 's' : ''}, so it gets a new angle` : days ? `it has waited longest: ${days} day${days > 1 ? 's' : ''}` : 'it was next on the list';
  return { task: pick, why };
}
