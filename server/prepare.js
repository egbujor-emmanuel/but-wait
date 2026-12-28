// Writes one show, reads its gift back as a stranger would, and rewrites it once if something is wrong.
import { makeShow, validate, userPrompt, finish, quietShow, SYSTEM, SCHEMA } from './show.js';
import { patientWriter, ask } from './connectors.js';
import { cleanPaper } from './paper.js';
import { objectIn } from './json.js';

const CHECK = `You check a free gift before it goes on air: a draft, script or checklist meant to save someone time on their task. List problems only if they are real: an invented fact, name, number, price, link or law; a detail of the viewer's own situation that the task does not mention, including a count ("the three new tables") or something that supposedly happened; a safety step left out of a job with water, power, heat or height; something useless, obvious or off-task; missing brackets around an unknown. Each problem is one short plain sentence. JSON: {"ok":true|false,"problems":["..."]}`;
const CHECK_SCHEMA = {
  type: 'object',
  properties: { ok: { type: 'boolean' }, problems: { type: 'array', items: { type: 'string' } } },
  required: ['ok', 'problems'],
};
const MOST_PROBLEMS = 4;
export const BUSY = 'Every writer she can ask was busy';

const problemsIn = raw => {
  const { ok, problems = [] } = objectIn(raw);
  return ok ? [] : problems.slice(0, MOST_PROBLEMS).map(p => String(p).slice(0, 160));
};
/** What a stranger finds wrong with the gift, in short sentences. A garbled answer is put to the next one she can ask. */
async function secondLook({ gift }, task, paper, askAi) {
  const seen = paper ? `\nThe viewer showed this, so nothing on it is invented: """${paper}"""` : '',
    { raw } = await askAi(CHECK, `Task: """${task}"""${seen}\nGift: """${gift.title}\n${gift.body}"""`, CHECK_SCHEMA, {
      check: problemsIn,
    });
  return problemsIn(raw);
}
const some = problems => (problems.length === 1 ? 'a problem' : `${problems.length} problems`);

/**
 * @returns {Promise<{show: object, steps: string[], caught: string[], shelf?: boolean}>}
 * `shelf` means no writer answered, so the show is a prewritten one: something to watch now, but not work done for this task.
 */
export async function prepare(task, skips, { write = patientWriter, askAi = ask, last = '', paper: shown = '', soft = false } = {}) {
  const paper = cleanPaper(shown),
    show = await makeShow(task, { skips, last, paper, soft, writer: write });
  if (show.mode === 'stop') return { show, steps: ['Stopped, because this needs a person and not a show'], caught: [] };
  if (show.quiet) return { show, steps: ['Kept it quiet, with words fixed in advance'], caught: [] };
  if (show.source === 'house') return { show, shelf: true, steps: [show.busy ? BUSY : 'Used a show from the shelf'], caught: [] };
  const wrote = `${paper ? 'Read what you showed her, and wrote' : 'Wrote'} it with ${show.source}`;
  let caught = [];
  try {
    caught = await secondLook(show, task, paper, askAi);
    if (!caught.length) return { show, steps: [wrote, 'Checked the gift, and it was fine'], caught };
    const read = raw => validate(raw, show.mode, task, paper),
      again = await askAi(
        SYSTEM,
        `${userPrompt(task, skips, last, paper)}\nYour last gift had problems. Fix them: ${caught.join('; ')}`,
        SCHEMA,
        { check: read },
      ),
      s = read(again.raw);
    if (s.mode === 'stop' || s.mode === 'quiet')
      return { show: quietShow(show.task), steps: [wrote, 'Read it again and kept it quiet instead'], caught: [] };
    return {
      show: finish(show.task, s, again.by || show.source),
      steps: [wrote, `Found ${some(caught)} in the gift and rewrote it`],
      caught,
    };
  } catch (e) {
    console.warn(caught.length ? 'gift rewrite failed:' : 'gift check failed:', e.message);
    const left = caught.length
      ? `Found ${some(caught)} in the gift, and nobody was free to rewrite it`
      : 'Could not double-check the gift tonight';
    return { show, steps: [wrote, left], caught };
  }
}
