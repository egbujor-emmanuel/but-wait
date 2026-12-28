// The owner's in-tray at night: papers from their Box go on the list, and finished gifts go back into it.
import * as store from './store.js';
import { giftName } from './box.js';
import { wordFile } from './word.js';

const PAPERS = 3, // a night
  READING = 40_000;
const ONCE =
  '[Only one of my two readers could make out this paper. Check the names, dates and amounts against it, then delete this line.]';
const some = (n, all) => (n === all ? (n === 1 ? 'it' : 'them') : n === 1 ? 'one of them' : `${n} of them`);

// Box's login lasts an hour. The first knock after that has Fly's gateway renew it, and it can answer 500 for a minute or two while it does.
const worthWaiting = e => !e.status || e.status >= 500;
async function patiently(job, { patience, every }) {
  for (const until = Date.now() + patience; ;) {
    try {
      return await job();
    } catch (e) {
      if (!worthWaiting(e) || Date.now() + every > until) throw e;
      await new Promise(r => setTimeout(r, every));
    }
  }
}

/** One paper: read, and put on the list if it is something she can help with. */
async function takeIn(box, paper, read) {
  const r = await read(await box.take(paper), paper.type, { budget: READING }),
    task = r.task || (r.what && `deal with ${r.what}`);
  if (!task || ['stop', 'unread'].includes(r.mode)) {
    await store.sawPaper(paper, { aside: true }); // this one needs its owner's own eyes
    return null;
  }
  const { tasks } = await store.add(task, { paper: r.paper, soft: r.mode !== 'show', from: paper.name, looks: r.looks });
  await store.sawPaper(paper);
  return tasks.at(-1);
}

/** Papers the owner dropped into their Box since last time. Each one goes on the list with what she read on it. */
export async function openTray(box, read, wait) {
  const { box: known } = await store.read(),
    tries = known?.tries || {},
    all = await patiently(() => box.incoming(known?.seen), wait),
    papers = [...all].sort((a, b) => (tries[a.id] || 0) - (tries[b.id] || 0)).slice(0, PAPERS), // the ones that failed before wait behind the rest
    fresh = [];
  let aside = 0,
    waiting = 0;
  for (const p of papers)
    try {
      const task = await takeIn(box, p, read);
      if (task) fresh.push(task);
      else aside++;
    } catch (e) {
      console.warn('a paper from the Box has to wait:', e.message); // it is still in there tomorrow
      waiting++;
      await store.missedPaper(p);
    }
  const n = papers.length,
    once = fresh.filter(t => t.looks === 1).length;
  return {
    fresh,
    steps: [
      n && `Opened the owner's Box and took out ${n === 1 ? 'one paper' : `${n} papers`}`,
      once && `Could read ${some(once, n)} only once, and said so at the top of the file`,
      aside && `Left ${some(aside, n)} for the owner to look at`,
      waiting && `Could not read ${some(waiting, n)} tonight, so she will try again`,
    ].filter(Boolean),
  };
}

/** Puts a finished gift in the Box, as a Word file. */
export async function sendBack(box, { gift }, { from, looks }, wait) {
  try {
    await patiently(() => box.ship(giftName(gift.title, from), wordFile(looks === 1 ? `${ONCE}\n\n${gift.body}` : gift.body)), wait);
    return 'Put the gift in the Box as a Word file';
  } catch (e) {
    console.warn('the Box would not take it:', e.message);
    return 'Could not get the gift into the Box tonight';
  }
}
