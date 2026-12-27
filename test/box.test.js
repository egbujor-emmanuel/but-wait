// The owner's Box: a stand-in that answers the way Box and Fly's connector for it do, down to the refusals.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'butwait-box-'));
const { openBox, giftName, FOLDER, FINISHED } = await import('../server/box.js');
const { wordFile } = await import('../server/word.js');
const { nightShift } = await import('../server/night.js');
const store = await import('../server/store.js');

let items, base, asked;
const add = (name, parent, bytes = null, id = String(items.length + 100)) => {
  items.push({ id, type: bytes ? 'file' : 'folder', name, parent, ...(bytes ? { bytes, size: bytes.length, sha1: `sha-${bytes}` } : {}) });
  return id;
};
const fake = createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks),
    { pathname: p } = new URL(req.url, 'http://box'),
    say = (code, j) => res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(j));
  asked.push(`${req.method} ${p}`);
  const inside = /^\/2\.0\/folders\/(\d+)\/items$/.exec(p)?.[1],
    file = /^\/2\.0\/files\/(\d+)\/content$/.exec(p)?.[1];
  if (inside && req.method === 'GET')
    return say(200, { entries: items.filter(i => i.parent === inside).map(({ bytes, parent, ...i }) => i) });
  if (file && req.method === 'GET') return res.writeHead(200).end(items.find(i => i.id === file).bytes);
  const taken = (name, parent) => items.some(i => i.name === name && i.parent === parent);
  if (p === '/2.0/folders' && req.method === 'POST') {
    const { name, parent } = JSON.parse(raw);
    return taken(name, parent.id) ? say(409, {}) : say(201, { id: add(name, parent.id) });
  }
  if (p === '/upload/2.0/files/content' && req.method === 'POST') {
    const form = await new Response(raw, { headers: { 'content-type': req.headers['content-type'] } }).formData();
    if ([...form.keys()][0] !== 'attributes') return say(400, { code: 'metadata_after_file_contents' });
    const { name, parent } = JSON.parse(form.get('attributes'));
    if (/[\\/]|^\s|\s$/.test(name)) return say(400, { code: 'item_name_invalid' });
    if (taken(name, parent.id)) return say(409, { code: 'item_name_in_use' });
    return say(201, { entries: [{ id: add(name, parent.id, Buffer.from(await form.get('file').arrayBuffer())) }] });
  }
  return say(404, {});
});
const api = async (path, init) => {
  const r = await fetch(base + path, init);
  if (!r.ok) throw Object.assign(new Error(`box answered ${r.status}`), { status: r.status });
  return r;
};
before(() => new Promise(r => fake.listen(0, '127.0.0.1', () => r((base = `http://127.0.0.1:${fake.address().port}`)))));
after(() => fake.close());
test.beforeEach(() => ([items, asked] = [[], []]));
const names = parent => items.filter(i => i.parent === parent).map(i => i.name);
const idOf = name => items.find(i => i.name === name)?.id;

test('she makes her folder once, reads what she can read, and only what is new', async () => {
  const box = openBox(api);
  assert.deepEqual(await box.incoming(), []);
  assert.deepEqual(names('0'), [FOLDER]);
  const mine = idOf(FOLDER);
  add('private diary.txt', '0', Buffer.from('not hers'));
  add('fine.JPG', mine, Buffer.from('a fine'));
  add('song.mp3', mine, Buffer.from('noise'));
  add('empty.pdf', mine, Buffer.from(''));
  const [fine, ...others] = await box.incoming();
  assert.deepEqual([fine.name, fine.type, others.length], ['fine.JPG', 'image/jpeg', 0]);
  assert.equal(String(await box.take(fine)), 'a fine');
  assert.deepEqual(await box.incoming({ [fine.id]: fine.sha1 }), []);
  assert.equal((await box.incoming({ [fine.id]: 'an older scan' })).length, 1);
  assert.equal(asked.filter(a => a === 'POST /2.0/folders').length, 1);
});

test('a finished gift goes on the shelf, never over another one, by the upload road that works', async () => {
  const box = openBox(api);
  await box.ship('fine - Letter', Buffer.from('one'));
  await box.ship('fine - Letter', Buffer.from('two'), new Date('2026-12-27T01:05:00Z'));
  assert.deepEqual(names(idOf(FINISHED)), ['fine - Letter.docx', 'fine - Letter 2026-12-27 01.05.docx']);
  assert.equal(asked.filter(a => a === 'POST /upload/files/content').length, 1, 'the road that failed is tried once');
  assert.deepEqual(await box.incoming(), [], 'her own work is not a new paper');
  assert.ok(!asked.some(a => /DELETE|shared|collab/.test(a)));
});

test('names are safe for Box, whatever the writer called it', () => {
  assert.equal(giftName('Letter to A/B <Council>: "now"', 'scan 1.jpg'), 'scan 1 - Letter to A B Council now');
  assert.equal(giftName('...', ''), 'Gift');
  assert.ok(giftName('é'.repeat(300), 'x'.repeat(300) + '.pdf').length < 200);
});

test('the Word file is a sound zip with the text in it and the blanks marked', () => {
  const f = wordFile('Dear [name],\nI owe £5 & <nothing> else.\u0007'),
    text = f.toString('utf8');
  assert.equal(f.readUInt32LE(0), 0x04034b50);
  assert.equal(f.readUInt32LE(f.length - 22), 0x06054b50);
  assert.equal(f.readUInt16LE(f.length - 12), 3);
  assert.match(text, /highlight w:val="yellow"\/><\/w:rPr><w:t xml:space="preserve">\[name\]/);
  assert.match(text, /£5 &amp; &lt;nothing&gt; else\.</);
});

const gift = title =>
  JSON.stringify({
    mode: 'show',
    minutes: 9,
    prop: 'letter',
    retail: 'a cold cup of tea',
    pitch: 'It has waited all week.',
    but: "I've already written the letter.",
    said: 'I did it before lunch.',
    first: 'Open it.',
    gift: { title, body: 'Dear [name],\nPlease look at notice NS 77310425 again.\nThank you' },
  });
const deps = { write: async () => ({ raw: gift('Letter to the council'), by: 'gemini' }), askAi: async () => ({ raw: '{"ok":true}' }) };
const paper = (task, mode = 'show') => ({ mode, task, what: 'letter', paper: 'letter\nNotice NS 77310425\n\nYou owe us.', looks: 2 });

test('overnight: papers in, answers out, and the odd ones left for their owner', async () => {
  const box = openBox(api);
  await box.incoming();
  const mine = idOf(FOLDER);
  add('fine.jpg', mine, Buffer.from('fine'));
  add('blur.jpg', mine, Buffer.from('blur'));
  add('later.jpg', mine, Buffer.from('later'));
  const read = async bytes => {
    if (String(bytes) === 'later') throw new Error('every reader is busy');
    return String(bytes) === 'blur' ? { mode: 'unread' } : paper('challenge the parking fine');
  };
  const night = await nightShift({ deps, read, box, open: false });
  assert.equal(night.result, 'show ready');
  assert.ok(night.steps.some(s => /took out 3 papers/.test(s)) && night.steps.some(s => /Left one of them/.test(s)));
  assert.ok(night.steps.includes('Put the gift in the Box as a Word file'));
  assert.ok(!/fine\.jpg|blur|parking/.test(JSON.stringify(night.steps)), 'the public log names nothing');
  assert.deepEqual(names(idOf(FINISHED)), ['fine - Letter to the council.docx']);
  let s = await store.read();
  assert.deepEqual(s.box.aside, ['blur.jpg']);
  assert.match(s.tasks[0].show.gift.body, /NS 77310425/);
  // the next night only the one that could not be read is new
  const next = await nightShift({ deps, read: async () => paper('renew the permit'), box, open: false });
  assert.ok(next.steps.some(x => /took out one paper/.test(x)));
  s = await store.read();
  assert.deepEqual(
    s.tasks.map(t => t.from),
    ['fine.jpg', 'later.jpg'],
  );
});

test('a Box that will not open does not cost her the night', async () => {
  await store.add('defrost the freezer');
  const broken = {
    incoming: async () => {
      throw Object.assign(new Error('box answered 401'), { status: 401 });
    },
    ship: async () => {
      throw Object.assign(new Error('box answered 401'), { status: 401 });
    },
  };
  const night = await nightShift({ force: true, deps, box: broken, open: false });
  assert.equal(night.result, 'show ready');
  assert.ok(night.steps.some(s => /Could not open/.test(s)) && night.steps.some(s => /Could not get the gift/.test(s)));
});

test('a Box whose login is being renewed gets the time it needs', async () => {
  const real = openBox(api);
  await real.incoming();
  add('gas.jpg', idOf(FOLDER), Buffer.from('gas'));
  let knocks = 0,
    posts = 0;
  const slow = {
    ...real,
    incoming: async seen => {
      if (++knocks === 1) throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
      if (knocks < 4) throw Object.assign(new Error('box answered 500'), { status: 500 });
      return real.incoming(seen);
    },
    ship: async (...a) => {
      if (++posts === 1) throw Object.assign(new Error('box answered 500'), { status: 500 });
      return real.ship(...a);
    },
  };
  const read = async () => paper('pay the gas bill');
  const night = await nightShift({ deps, read, box: slow, open: false, patience: 2000, every: 5 });
  assert.equal(knocks, 4);
  assert.ok(night.steps.some(s => /took out one paper/.test(s)) && night.steps.includes('Put the gift in the Box as a Word file'));
  assert.ok(names(idOf(FINISHED)).includes('gas - Letter to the council.docx'));
});

test('a Box that stays shut is given up on in time for the rest of the night', async () => {
  await store.add('water the ficus');
  const shut = async () => {
    throw Object.assign(new Error('box answered 500'), { status: 500 });
  };
  const night = await nightShift({ force: true, deps, box: { incoming: shut, ship: shut }, open: false, patience: 60, every: 5 });
  assert.equal(night.result, 'show ready');
  assert.ok(night.steps.some(s => /Could not open/.test(s)));
});
