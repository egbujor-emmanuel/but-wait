// The night shift when things go wrong: no writer answers, a paper can't be read, the run is cut short.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'butwait-night-'));
const store = await import('../server/store.js');
const guests = await import('../server/guests.js');
const { nightShift } = await import('../server/night.js');

const show = body =>
  JSON.stringify({
    mode: 'show',
    lang: 'en',
    minutes: 9,
    prop: 'box',
    retail: 'a cold cup of tea',
    pitch: 'It has waited all week.',
    but: "I've already written the list.",
    said: 'I did it before lunch.',
    first: 'Stand up.',
    gift: { title: 'The list', body },
  });
const down = async () => {
  throw new Error('every writer is busy');
};
const nobody = { write: down, askAi: down },
  someone = {
    write: async () => ({ raw: show('Empty one drawer onto the table and keep half of it.'), by: 'gemini' }),
    askAi: async () => ({ raw: '{"ok":true,"problems":[]}', by: 'gemini' }),
  };
const quiet = { box: null, open: false };
const BUSY = 'Every writer she can ask was busy';

test('with every writer busy, an ordinary chore stays on the list, and the next night does it', async () => {
  await store.add('sort the garage');
  const night = await nightShift({ ...quiet, trigger: 'schedule', deps: nobody });
  assert.equal(night.result, 'no show tonight, so it stays on the list');
  assert.ok(night.steps.includes(BUSY));
  assert.equal((await store.read()).tasks[0].show, null);
  assert.equal((await nightShift({ ...quiet, trigger: 'schedule', deps: someone })).result, 'show ready');
  assert.match((await store.read()).tasks[0].show.gift.body, /drawer/);
});
test('the same goes for a task a visitor left with her', async () => {
  const key = await guests.leave({ task: 'do the laundry' });
  assert.equal((await nightShift({ ...quiet, trigger: 'schedule', deps: nobody })).left, 0);
  assert.equal((await guests.find(key)).show, null);
  assert.equal((await nightShift({ ...quiet, trigger: 'schedule', deps: someone })).left, 1);
  assert.equal((await guests.find(key)).show.source, 'gemini');
});
test('only the automation can call a night a scheduled one', async () => {
  assert.equal((await nightShift({ ...quiet, deps: someone })).trigger, 'hand');
  const file = join(import.meta.dirname, '..', 'server', 'night.js'),
    run = async (...args) => {
      const env = { ...process.env, DATA_DIR: mkdtempSync(join(tmpdir(), 'butwait-cli-')), BUTWAIT_OFF: 'gemini,groq,deepgram,box' };
      return JSON.parse((await promisify(execFile)(process.execPath, [file, ...args], { env })).stdout.trim().split('\n').at(-1));
    };
  const [byHand, scheduled] = await Promise.all([run(), run('scheduled')]);
  assert.deepEqual([byHand.trigger, scheduled.trigger], ['hand', 'schedule']);
});
test('a night that breaks off is in the log, with what she had done by then', async () => {
  const before = (await store.read()).log.length,
    broken = { incoming: async () => [], ship: down };
  await store.add('mend the gate');
  await assert.rejects(
    nightShift({
      box: broken,
      open: false,
      deps: {
        ...someone,
        get write() {
          throw new Error('the lights went out');
        },
      },
    }),
    /lights went out/,
  );
  const { log } = await store.read();
  assert.equal(log.length, before + 1);
  assert.match(log.at(-1).result, /broke off/i);
});
test('a night that is cut off without warning is still in the log', async () => {
  let seen;
  const peek = {
    ...someone,
    write: async (...a) => {
      seen = (await store.read()).log.at(-1);
      return someone.write(...a);
    },
  };
  await store.add('oil the hinges');
  const night = await nightShift({ ...quiet, force: true, trigger: 'schedule', deps: peek });
  assert.equal(seen.at, night.at);
  assert.match(seen.result, /not finished/);
  assert.equal((await store.read()).log.filter(n => n.at === night.at).length, 1, 'one line for each night');
});

const box = files => {
  const shipped = [];
  return {
    shipped,
    incoming: async (seen = {}) => files.filter(f => seen[f.id] !== f.sha1),
    take: async f => Buffer.from(f.name),
    ship: async (name, file) => shipped.push([name, file.toString('utf8')]),
  };
};
const file = (name, i) => ({ id: `f${i}`, name, sha1: `s${i}`, type: 'image/jpeg' });
const paper = looks => ({
  mode: 'show',
  task: 'answer the letter',
  what: 'letter',
  paper: 'letter\nReference 881\n\nPlease reply.',
  looks,
});

test('papers nobody can read do not block the ones behind them, and their owner is told', async () => {
  const mine = box([file('torn one.jpg', 1), file('torn two.jpg', 2), file('torn three.jpg', 3), file('good.jpg', 4)]),
    read = async bytes => (/torn/.test(String(bytes)) ? down() : paper(2)),
    night = () => nightShift({ force: true, open: false, deps: someone, box: mine, read });
  await night();
  assert.ok(!(await store.read()).tasks.some(t => t.from === 'good.jpg'), 'three a night, oldest first');
  await night();
  assert.ok((await store.read()).tasks.some(t => t.from === 'good.jpg'));
  assert.deepEqual((await store.read()).box.aside, []);
  await night();
  await night();
  assert.deepEqual((await store.read()).box.aside.sort(), ['torn one.jpg', 'torn three.jpg', 'torn two.jpg']);
});
test('a paper only one of her readers could read says so at the top of the Word file', async () => {
  const mine = box([file('once.jpg', 11), file('twice.jpg', 12)]),
    night = await nightShift({
      force: true,
      open: false,
      deps: someone,
      box: mine,
      read: async bytes => paper(/once/.test(String(bytes)) ? 1 : 2),
    });
  const of = name => mine.shipped.find(([n]) => n.startsWith(name))[1];
  assert.match(of('once'), /yellow"\/><\/w:rPr><w:t xml:space="preserve">\[Only one of my two readers could make out this paper/);
  assert.doesNotMatch(of('twice'), /two readers/);
  assert.ok(night.steps.some(s => /one of them only once/.test(s)));
  assert.equal((await store.read()).tasks.find(t => t.from === 'once.jpg').looks, 1);
});
test('a finished task gives its place to the next one', async () => {
  const keys = [];
  for (let key; (key = await guests.leave({ task: `chore ${keys.length}` }));) keys.push(key);
  assert.equal((await guests.all()).filter(g => !g.show).length, guests.MOST);
  await nightShift({ ...quiet, trigger: 'schedule', deps: someone });
  assert.ok(await guests.leave({ task: 'one more' }));
  assert.ok(readFileSync(join(process.env.DATA_DIR, 'guests.json'), 'utf8').includes('one more'));
});
