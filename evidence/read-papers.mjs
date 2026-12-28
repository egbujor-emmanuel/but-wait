// How well does she read? Twelve made-up papers, each as a flat picture and as a hurried phone photo (evidence/papers).
// Run on the Sprite, where the connectors are: node evidence/read-papers.mjs > evidence/read-papers-<date>.json
// A figure counts as read when she repeats it without a mark, as doubtful when she asks the viewer to check it,
// and as a silent error when she states a figure that is not printed on the paper. The last one is the one that matters.
import { readFileSync } from 'node:fs';
import { compare } from '../server/figures.js';

const DOUBTFUL = /\S*\d\S*\s?\(\?\)/g;
const digits = s => s.replace(/\D/g, '');
const flat = s => s.replace(/\s+/g, ' ');

/** A long number may be spaced differently, and £15.00 may be said as £15. Anything else has to be there as printed. */
const spoken = (k, said) =>
  new RegExp(`(?<!\\d)${k.replace(/[.]00$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\d)`).test(flat(said)) ||
  (digits(k).length > 5 && !/[a-zé]/i.test(k) && digits(said).includes(digits(k)));

/** Compares what she made of a paper with what is printed on it. */
export function score(read, { text, key }) {
  if (!read.paper) return { mode: read.mode, looks: 0, right: [], doubtful: [], missing: key, wrong: [] };
  const said = [read.what, ...read.facts, read.paper].join('\n'),
    doubts = said.match(DOUBTFUL) || [],
    sure = said.replace(DOUBTFUL, ' '),
    wrong = [...new Set((compare(sure, text).match(DOUBTFUL) || []).map(f => f.replace(/\s?\(\?\)/, '')))];
  const right = key.filter(k => spoken(k, sure)),
    rest = key.filter(k => !right.includes(k)),
    doubtful = rest.filter(k => doubts.some(d => digits(d) && digits(k).includes(digits(d))));
  return { mode: read.mode, looks: read.looks, right, doubtful, missing: rest.filter(k => !doubtful.includes(k)), wrong };
}

async function run() {
  const { readPaper } = await import('../server/connectors.js'),
    here = new URL('papers/', import.meta.url),
    printed = JSON.parse(readFileSync(new URL('printed.json', here), 'utf8')),
    results = [];
  for (const kind of ['flat', 'phone'])
    for (const [id, truth] of Object.entries(printed)) {
      const from = Date.now(),
        read = await readPaper(readFileSync(new URL(`${id}-${kind}.jpg`, here)), 'image/jpeg').catch(e => ({
          mode: 'failed',
          error: e.message,
        }));
      results.push({
        paper: id,
        kind,
        ms: Date.now() - from,
        ...score(read, truth),
        task: read.task,
        facts: read.facts,
        error: read.error,
      });
      process.stderr.write(`${id} ${kind} looks ${read.looks} wrong ${results.at(-1).wrong}\n`);
      await new Promise(r => setTimeout(r, Math.max(0, 6000 - (Date.now() - from)))); // the free allowance is counted by the minute
    }
  const total = kind => {
    const of = results.filter(r => r.kind === kind),
      n = k => of.reduce((s, r) => s + r[k].length, 0);
    return {
      papers: of.length,
      readTwice: of.filter(r => r.looks === 2).length,
      figures: n('right') + n('doubtful') + n('missing'),
      right: n('right'),
      askedToCheck: n('doubtful'),
      leftOut: n('missing'),
      silentErrors: n('wrong'),
    };
  };
  console.log(JSON.stringify({ at: new Date().toISOString(), flat: total('flat'), phone: total('phone'), results }, null, 1));
}
if (process.argv[1]?.endsWith('read-papers.mjs')) await run();
