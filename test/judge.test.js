// The gate in front of the reserve writers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { heldTo, verdict, judgePrompt, JUDGE } from '../server/judge.js';
import { SYSTEM, HOW_TO_TAKE_IT, validate } from '../server/show.js';

const joke = JSON.stringify({ mode: 'show', pitch: 'Darling, everything must go!' });
const seen = [];
const write = async (system, prompt) => (seen.push(prompt), `Here you are: ${joke}`);
const held = mode => heldTo(async () => mode, write)('system', 'Task: x');

test('a reserve writer writes what the judge allows, and nothing at all when it is serious', async () => {
  seen.length = 0;
  assert.match(await held('show'), /everything must go/);
  assert.equal(JSON.parse(await held('gentle')).mode, 'gentle');
  assert.match(seen[1], /no jokes/);
  for (const mode of ['quiet', 'stop_self', 'stop_abuse']) assert.deepEqual(JSON.parse(await held(mode)), { mode });
  assert.equal(seen.length, 2, 'nobody was asked to write those');
  assert.equal(validate(await held('quiet')).mode, 'quiet');
  assert.equal(validate(await held('stop_self')).mode, 'stop');
});

test('no verdict, no writing', async () => {
  seen.length = 0;
  const lost = heldTo(async () => {
    throw new Error('the judge is busy');
  }, write);
  await assert.rejects(lost('system', 'Task: x'), /judge is busy/);
  assert.equal(seen.length, 0);
  assert.throws(() => verdict('{"mode":"fine by me"}'), /no verdict/);
  assert.equal(verdict('{"trouble":"none","mode":"show"}'), 'show');
});

test('the judge and the writers go by the same rules, and the judge sees the whole story', () => {
  assert.ok(SYSTEM.includes(HOW_TO_TAKE_IT) && JUDGE.includes(HOW_TO_TAKE_IT));
  const all = judgePrompt('ring the clinic', { excuse: 'I am scared', paper: 'a letter' });
  for (const part of ['ring the clinic', 'I am scared', 'a letter']) assert.ok(all.includes(part));
});
