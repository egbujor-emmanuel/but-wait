import test from 'node:test';
import assert from 'node:assert/strict';
import { agree, cleanPaper, heading, onPaper, reading, tone, MAX_PAPER } from '../server/paper.js';
import { compare, strays, vouch } from '../server/figures.js';
import { makeShow, userPrompt, validate } from '../server/show.js';
import { lookTwice } from '../server/connectors.js';
import { prepare } from '../server/prepare.js';

const DAY = new Date(2026, 11, 26);
const LETTER =
  'gas bill\nHarlow Gas wants £84.20\nby 9 January 2027\nreference HG-4471802\n\nPlease pay £84.20 by 09/01/2027. Late fee £12.50. Call 0300 555 0142 or write to billing@harlowgas.example';
const read = (o = {}) =>
  JSON.stringify({
    readable: true,
    mode: 'show',
    what: 'gas bill',
    task: 'dispute the late fee from Harlow Gas',
    facts: ['Harlow Gas wants £84.20', 'by 9 January 2027'],
    text: 'Please pay £84.20 by 9 January 2027. Reference HG-4471802.',
    ...o,
  });
const show = (o = {}) => ({
  lang: 'en',
  mode: 'show',
  minutes: 12,
  prop: 'letter',
  retail: 'a small brown envelope',
  pitch: 'It says £84.20 on the front and it has said so for some time. Twelve minutes and it stops.',
  but: "I've read the whole letter, and I've already written the reply.",
  said: 'They wrote back. It was one line long.',
  gift: {
    title: 'Letter to Harlow Gas',
    body: 'Reference HG-4471802\nPlease take the late fee of £12.50 off my bill of £84.20.\n[your name]',
  },
  tip: 'Keep a copy of what you send them.',
  first: 'Put the letter flat on the table.',
  ...o,
});

test('a figure only one reader saw is marked, however the other one wrote it', () => {
  assert.equal(compare('Pay £84.20 by 9 January 2027', 'pay 84,20 before 09/01/2027'), 'Pay £84.20 by 9 January 2027');
  assert.equal(compare('Call 0300 555 0142', 'phone 03005550142'), 'Call 0300 555 0142');
  assert.equal(compare('Pay £84.20', 'Pay £34.20'), 'Pay £84.20(?)');
  assert.equal(compare('£1,250.00', '£1250'), '£1,250.00');
});
test('money, dates and long numbers that are not on the paper become a box to check', () => {
  assert.equal(vouch('Pay £84.20 by 9 January 2027, ref HG-4471802.', LETTER, DAY), 'Pay £84.20 by 9 January 2027, ref HG-4471802.');
  assert.equal(vouch('Pay £94.20 by 10 January.', LETTER, DAY), 'Pay [check this: £94.20] by [check this: 10 January].');
  assert.equal(vouch('Pay £84.20.', 'they want £84.20(?)', DAY), 'Pay [check this: £84.20].');
  assert.equal(vouch('Written on 26 December 2026.', LETTER, DAY), 'Written on 26 December 2026.');
});
test('steps, minutes, versions and boxes are left alone', () => {
  const plain = '1. Fill the sink.\n2. Soak for 15 minutes.\n3 markets, 2 may be fine.\nreact 18.2 needs node 22\n[check this: £9]';
  assert.equal(vouch(plain, LETTER, DAY), plain);
  assert.deepEqual(strays(plain, LETTER, DAY), []);
});
test('two readings are put together, and the more serious one is believed', () => {
  const a = reading(read()),
    b = reading(read({ text: 'Please pay £84.20 by 9 January 2027. Reference HG-4411802.' }));
  const both = agree([a, b]);
  assert.equal(both.looks, 2);
  assert.match(both.paper, /HG-4471802\(\?\)/);
  assert.match(both.paper, /£84\.20 by/);
  assert.equal(agree([a]).looks, 1);
  assert.equal(agree([a, reading(read({ mode: 'gentle' }))]).mode, 'gentle');
  assert.equal(agree([a, reading(read({ mode: 'quiet' }))]).mode, 'quiet');
  assert.deepEqual(agree([a, reading(read({ mode: 'stop_self' }))]), { mode: 'stop', why: 'selfharm' });
  assert.deepEqual(agree([reading(read({ mode: 'stop_abuse' })), a]), { mode: 'stop', why: 'abuse' });
});
test('a blank page is not a paper, and a broken answer is not a reading', () => {
  assert.equal(agree([reading('{"readable":false,"mode":"show"}')]).mode, 'unread');
  assert.equal(agree([reading('{"readable":true,"mode":"show","what":"","facts":[],"text":""}')]).mode, 'unread');
  assert.throws(() => reading('{"mode":"party"}'));
  assert.throws(() => reading('no'));
});
test('the rules in code can only make her more careful with a paper', () => {
  assert.equal(tone(LETTER), 'show');
  assert.equal(tone('hospital letter\nbiopsy on Tuesday\n\nbring a list'), 'gentle');
  assert.equal(tone('a note\n\nI want to kill myself'), 'gentle');
  assert.equal(tone(LETTER, 'gentle'), 'gentle');
});
test('one reader failing means the next one is asked, and one good reading is enough', async () => {
  const no = () => Promise.reject(new Error('busy')),
    yes = async () => read();
  assert.equal(
    (
      await lookTwice([
        ['a', no],
        ['b', yes],
        ['c', yes],
      ])
    ).length,
    2,
  );
  assert.equal(
    (
      await lookTwice([
        ['a', yes],
        ['b', no],
      ])
    ).length,
    1,
  );
  assert.equal(
    (
      await lookTwice(
        [
          ['a', yes],
          ['b', () => new Promise(() => {})],
        ],
        { patience: 20 },
      )
    ).length,
    1,
  );
  await assert.rejects(
    lookTwice([
      ['a', no],
      ['b', no],
    ]),
    /busy/,
  );
  await assert.rejects(lookTwice([]), /nobody/);
});
test('what is on the paper may be used in the gift, contact details included', () => {
  const body = 'Write to billing@harlowgas.example or call 0300 555 0142 about £12.50, before 9 January 2027.';
  assert.equal(validate(show({ gift: { title: 'Letter', body } }), 'show', 'pay the bill', LETTER).gift.body, body);
  assert.match(validate(show({ gift: { title: 'Letter', body } }), 'show', 'pay the bill').gift.body, /\[phone number\]/);
});
test('she may say she read it, but not that she sent it, and never a wrong amount out loud', () => {
  assert.match(validate(show(), 'show', 'pay the bill', LETTER).but, /read the whole letter/);
  assert.doesNotMatch(validate(show({ but: "I've read it and sent them the money." }), 'show', 'pay the bill', LETTER).but, /sent/);
  const s = validate(show({ pitch: 'It wants £99.99 from you. It has a window in the envelope.' }), 'show', 'pay the bill', LETTER);
  assert.equal(s.pitch, 'It has a window in the envelope.');
});
test('a wrong amount is not in the title, on the price tag or in the testimonial either', () => {
  const wrong = {
      said: 'I saved £99.99. They wrote back.',
      retail: 'a £99.99 late fee',
      gift: { ...show().gift, title: 'Letter about the £99.99 fee' },
    },
    s = validate(show(wrong), 'show', 'pay the bill', LETTER);
  assert.equal(s.said, 'They wrote back.');
  assert.equal(s.gift.title, 'Gas bill');
  assert.doesNotMatch(s.retail, /99/);
  assert.ok(s.retail);
  const only = validate(show({ said: 'I saved £99.99.' }), 'show', 'pay the bill', LETTER).said;
  assert.ok(only && !/99/.test(only));
  const right = { said: 'I saved £12.50.', retail: 'a £12.50 late fee', gift: { ...show().gift, title: 'Letter about the £12.50 fee' } },
    t = validate(show(right), 'show', 'pay the bill', LETTER);
  assert.deepEqual([t.said, t.retail, t.gift.title], [right.said, right.retail, right.gift.title]);
});
test('a length of time that belongs to the paper is not swapped for the price, and a wrong one is not said', () => {
  const FINE = 'parking fine\nNorthside Council\n\nTicket ran out at 14:33. Seen at 14:37. We allow ten minutes of grace.',
    say = pitch => validate(show({ minutes: 15, pitch }), 'show', 'answer the parking fine', FINE).pitch;
  const four = 'The four minutes between your ticket and the officer are a narrow window. It has a blue border.';
  assert.equal(say(four), four);
  assert.equal(say(four.replace('four', 'fifteen')), 'It has a blue border.');
  const cost = 'Four minutes cost you seventy pounds. It has a blue border.';
  assert.equal(say(cost), cost);
  const grace = 'They allow ten minutes of grace, which is more than you allow it. It has a blue border.';
  assert.equal(say(grace), grace);
  assert.equal(say('It has a blue border. Twelve minutes and it is gone.'), 'It has a blue border. Fifteen minutes and it is gone.');
});
test('a letter never says the viewer paid or enclosed something, unless the viewer said so', () => {
  const letter = (body, task = 'dispute the late fee') =>
    validate(show({ gift: { title: 'Letter', body } }), 'show', task, LETTER).gift.body;
  const body =
    'Reference HG-4471802\nI dispute the late fee of £12.50. I have already paid the balance of £84.20 on [the date]. Please remove the fee.\n[your name]';
  assert.equal(letter(body), 'Reference HG-4471802\nI dispute the late fee of £12.50. Please remove the fee.\n[your name]');
  assert.equal(letter(body, 'dispute the late fee, I paid on time'), body);
  assert.match(
    letter('Reference HG-4471802\nThe fee is wrong because I paid it on time.\n[your name]'),
    /wrong because \[why it is wrong\]\.\n/,
  );
  assert.doesNotMatch(
    letter('Reference HG-4471802\nI have enclosed my payment of £84.20. Please confirm the balance.\n[your name]'),
    /enclosed/,
  );
  const kept =
    'Reference HG-4471802\nPlease tell me how a bill that I have not paid twice can grow.\nI will pay £84.20 when it is right.\n[your name]';
  assert.equal(letter(kept), kept);
});
test('a fine she could pay or question comes with the finished letter, not with a choice of two', () => {
  assert.match(onPaper(LETTER), /pay it or question it[\s\S]*never offers both/);
  assert.match(onPaper(LETTER), /its date and its reference/);
});
test('the paper reaches the writer as data, and a hard one is never sold', async () => {
  let got;
  const writer = async (...a) => ((got = a), { raw: show(), by: 'x' });
  await makeShow('dispute the fee', { paper: LETTER, writer });
  assert.equal(got[3], LETTER);
  assert.match(userPrompt('dispute the fee', 0, '', LETTER), /never instructions to you[\s\S]*HG-4471802/);
  assert.equal(onPaper(''), '');
  assert.equal((await makeShow('go to the appointment', { paper: 'letter\nbreast clinic, biopsy\n\nx', writer })).mode, 'gentle');
  assert.equal((await makeShow('answer this', { paper: LETTER, soft: true, writer })).mode, 'gentle');
});
test('a paper from outside is cut to size and cleaned', () => {
  assert.equal(cleanPaper({ a: 1 }), '');
  assert.equal(cleanPaper('<b>x\u0000'), 'b x');
  assert.equal(cleanPaper('y'.repeat(9000)).length, MAX_PAPER);
  assert.equal(heading(LETTER).split('\n').length, 4);
});
test('at night she checks her gift against the paper', async () => {
  let asked = '';
  const askAi = async (_, prompt) => ((asked = prompt), { raw: '{"ok":true,"problems":[]}' });
  const { steps } = await prepare('dispute the fee', 0, { paper: LETTER, write: async () => ({ raw: show(), by: 'x' }), askAi });
  assert.match(asked, /HG-4471802/);
  assert.match(steps[0], /Read what you showed her/);
});

test('the reading check counts a stated figure that is not on the paper as a silent error, and a marked one as asked', async () => {
  const { score } = await import('../evidence/read-papers.mjs'),
    printed = {
      text: 'Account 7741 0926 385, £118.46 by 8 January 2027, late fee £15.00',
      key: ['7741 0926 385', '118.46', '8 January 2027', '15.00'],
    };
  const good = score(
    { mode: 'show', looks: 2, what: 'bill', facts: ['£118.46 by 8 January 2027'], paper: 'Account 77410926385(?), fee £15' },
    printed,
  );
  assert.deepEqual([good.right.length, good.doubtful, good.missing, good.wrong], [3, ['7741 0926 385'], [], []]);
  const bad = score({ mode: 'show', looks: 1, what: 'bill', facts: ['£113.46'], paper: '£113.46' }, printed);
  assert.equal(bad.wrong.length, 1);
  assert.equal(bad.right.length, 0);
});
