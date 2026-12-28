// The stand-by copy: storage shared by machines that can't see each other, sealed voice ids, the alarm clock and the owner's Box.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'butwait-copy-'));
const { blobPlace } = await import('../cloud/blob.js');
const { boxLogin } = await import('../cloud/box-login.js');
const { knock } = await import('../cloud/night.js');
const { ways } = await import('../cloud/ways.js');
const { seal, unseal } = await import('../server/seal.js');
const { bring } = await import('../cloud/bring.js');
const store = await import('../server/store.js');
const guests = await import('../server/guests.js');

const named = (name, message) => Object.assign(new Error(message), { name });
/** The host's storage as it behaves: a write based on an old copy is refused. */
function cloud() {
  const files = new Map();
  let n = 0;
  const wait = () => new Promise(r => setTimeout(r, Math.random() * 4));
  return {
    files,
    get: async name => {
      await wait();
      const f = files.get(name);
      return f ? { stream: new Blob([f.bytes]).stream(), blob: { etag: f.bytes.length > 40 ? `W/${f.etag}` : f.etag } } : null;
    },
    head: async name => {
      if (!files.has(name)) throw named('BlobNotFoundError', 'The requested blob does not exist');
      return {};
    },
    put: async (name, bytes, { access, allowOverwrite, ifMatch }) => {
      assert.equal(access, 'private');
      await wait();
      const f = files.get(name);
      if (f && !allowOverwrite) throw named('BlobError', 'This blob already exists');
      if (ifMatch && f?.etag !== ifMatch) throw named('BlobPreconditionFailedError', 'Precondition failed: ETag mismatch.');
      files.set(name, { bytes: Buffer.from(bytes), etag: `"${++n}"` });
      return { etag: `"${n}"` };
    },
  };
}
const memory = () => blobPlace(cloud()).shelf;

test('two machines that change the same list at once both get their change in', async () => {
  const c = cloud(),
    [a, b] = [blobPlace(c).shelf('l.json', { n: [] }), blobPlace(c).shelf('l.json', { n: [] })];
  await Promise.all(Array.from({ length: 16 }, (_, i) => (i % 2 ? a : b).update(s => ({ n: [...s.n, i] }))));
  const { n } = JSON.parse(c.files.get('l.json').bytes);
  assert.deepEqual(
    [...n].sort((x, y) => x - y),
    Array.from({ length: 16 }, (_, i) => i),
  );
});
test('a change that changes nothing is not written, and a real fault is not tried again', async () => {
  const c = cloud(),
    l = blobPlace(c).shelf('l.json', { n: 1 });
  await l.update(s => s);
  assert.equal(c.files.size, 0);
  let tries = 0;
  const broken = blobPlace({
    ...c,
    put: async () => {
      tries++;
      throw new Error('storage is suspended');
    },
  }).shelf('x.json', { n: 1 });
  await assert.rejects(
    broken.update(() => ({ n: 2 })),
    /suspended/,
  );
  assert.equal(tries, 1);
});
test('a recording is there once it is written, and a missing one is only missing', async () => {
  const p = blobPlace(cloud());
  assert.equal(await p.has('voice/a.mp3'), false);
  assert.equal(await p.readBytes('voice/a.mp3'), null);
  await p.writeBytes('voice/a.mp3', Buffer.from('sound'));
  assert.equal(await p.has('voice/a.mp3'), true);
  assert.equal(String(await p.readBytes('voice/a.mp3')), 'sound');
});
test('a sealed id opens on any machine, and nobody can put other words in it', () => {
  const said = { lang: 'en', lines: { pitch: 'It is “only” a form.' }, stored: false },
    id = seal(said, 'secret');
  assert.deepEqual(unseal(id, 'secret'), said);
  assert.equal(unseal(id, 'another'), null);
  const [, sign] = id.split('.'),
    [other] = seal({ lang: 'en', lines: { pitch: 'Something else' } }, 'x').split('.');
  for (const bad of [`${other}.${sign}`, id.slice(1), '', null, 'abc', '.', 'left-123'])
    assert.equal(unseal(bad, 'secret'), null, String(bad));
});
test('each service gets its own key in its own way, and one without a key is not connected', async () => {
  const box = { linked: async () => true, token: async () => 'T' },
    way = ways(box, { GEMINI_API_KEY: 'g\n', DEEPGRAM_API_KEY: 'd' });
  assert.deepEqual(await way('gemini', '/v1beta/x'), {
    url: 'https://generativelanguage.googleapis.com/v1beta/x',
    headers: { 'x-goog-api-key': 'g' },
  });
  assert.equal((await way('deepgram', '/v1/speak')).headers.authorization, 'Token d');
  assert.equal(await way('groq', '/x'), null);
  assert.equal((await way('box', '/2.0/folders')).url, 'https://api.box.com/2.0/folders');
  assert.equal((await way('box', '/upload/files/content')).url, 'https://upload.box.com/api/2.0/files/content');
  assert.equal(await ways({ linked: async () => false }, {})('box', '/2.0/x'), null);
});

const HOUR = 3_600_000,
  night = Date.UTC(2026, 11, 29, 1, 4);
test('the first knock is the night, and the later ones only finish it', async () => {
  const did = [];
  const shift = async o => {
    did.push('night');
    await store.log({ at: o.at || night, trigger: 'schedule', result: 'show ready', steps: [], left: 0, ms: 1 });
    return { result: 'show ready' };
  };
  const rest = async n => (did.push('rest'), n);
  assert.equal((await knock({ now: night, shift, rest })).did, 'night');
  assert.equal((await knock({ now: night + HOUR / 3, shift, rest })).did, 'rest');
  assert.equal((await knock({ now: night + 24 * HOUR, shift: async () => (did.push('next'), { result: '' }), rest })).did, 'night');
  assert.deepEqual(did, ['night', 'rest', 'next']);
});
test('a night that was cut off is started again on its own line, but not while it is still running', async () => {
  const at = night + 48 * HOUR;
  await store.log({ at, trigger: 'schedule', result: 'Started, and not finished', steps: [], left: 0, ms: 0 });
  const never = async () => assert.fail('she is already at it');
  assert.equal((await knock({ now: at + 60_000, shift: never, rest: never })).did, 'nothing');
  let given;
  await knock({ now: at + HOUR / 3, shift: async o => ((given = o), { result: 'show ready' }), rest: never });
  assert.equal(given.at, at);
});
test('what is left of the night is worked on later and counted on the same line', async () => {
  const { restOfTheNight } = await import('../server/night.js'),
    key = await guests.leave({ task: 'do the laundry' }),
    line = {
      at: night,
      trigger: 'schedule',
      result: 'show ready',
      steps: ['Recorded 5 voice lines', 'Worked on one task a visitor left with her'],
      left: 1,
      ms: 5,
    };
  const gift = { title: 'The list', body: 'Empty one basket onto the bed and keep the socks apart.' },
    raw = JSON.stringify({
      mode: 'show',
      lang: 'en',
      minutes: 9,
      prop: 'box',
      retail: 'r',
      pitch: 'It has waited all week.',
      but: "I've written the list.",
      said: 's',
      first: 'Stand up.',
      gift,
    });
  const deps = { write: async () => ({ raw, by: 'gemini' }), askAi: async () => ({ raw: '{"ok":true,"problems":[]}', by: 'gemini' }) };
  const after = await restOfTheNight(line, { deps });
  assert.equal(after.left, 2);
  assert.deepEqual(after.steps, ['Recorded 5 voice lines', 'Worked on 2 tasks visitors left with her']);
  assert.equal((await guests.find(key)).show.source, 'gemini');
  assert.equal((await store.read()).log.filter(n => n.at === night).length, 1);
});

test("the owner's Box is renewed once an hour, and each new key is kept", async () => {
  let clock = 1_000_000,
    n = 0;
  const asked = [];
  const go = async (_, { body }) => {
    asked.push(Object.fromEntries(new URLSearchParams(body)));
    n++;
    return Response.json({ access_token: `a${n}`, refresh_token: `r${n}`, expires_in: 3600 });
  };
  const box = boxLogin({ shelf: memory(), secret: 's', id: 'i', password: 'p', go, now: () => clock });
  assert.equal(await box.linked(), false);
  const state = new URL(box.ask('x.app')).searchParams.get('state');
  await assert.rejects(box.answered('x.app', 'code', 'made-up'), /did not come from here/);
  await box.answered('x.app', 'code', state);
  assert.equal(asked[0].redirect_uri, 'https://x.app/api/box/back');
  const other = boxLogin({ shelf: memory(), secret: 's', id: 'i', password: 'p', door: 'https://app.box.com', go });
  assert.equal(new URL(other.ask('x.app')).searchParams.get('redirect_uri'), 'https://app.box.com');
  assert.equal(await box.linked(), true);
  assert.equal(await box.token(), 'a1');
  clock += HOUR;
  assert.deepEqual(await Promise.all([box.token(), box.token()]), ['a2', 'a2']);
  assert.equal(asked.at(-1).refresh_token, 'r1');
  assert.equal(asked.length, 2);
  clock += 24 * HOUR;
  await assert.rejects(box.answered('x.app', 'code', state), /did not come from here/); // too late by now
});
test('without a Box app nothing is asked for', async () => {
  const box = boxLogin({ shelf: memory(), secret: 's' });
  assert.equal(box.ready, false);
  assert.equal(await box.linked(), false);
});

test("moving in brings the owner's key, list and nights, and keeps the nights the copy worked itself", async () => {
  const DAY = 24 * HOUR,
    line = (at, result) => ({ at, trigger: 'schedule', result, steps: [], left: 0, ms: 1 }),
    key = 'k'.repeat(32),
    name = `${'a'.repeat(32)}.mp3`;
  const theirs = {
    tasks: [{ id: '1', text: 'post the parcel', status: 'waiting', skips: 0, added: 1, show: null }],
    log: [line(night - 5 * DAY, 'on the Sprite'), line(night + 60_000, 'the same night on the Sprite')],
  };
  const did = await bring({ owner: theirs, key }, { voices: [name, '../../etc/passwd'], fetchVoice: async () => Buffer.from('hello') });
  const { log, tasks } = await store.read();
  assert.deepEqual([did.tasks, did.voices], [1, 1]);
  assert.equal(tasks[0].text, 'post the parcel');
  assert.equal(await store.isOwner(key), true);
  assert.equal(log[0].result, 'on the Sprite');
  assert.ok(!log.some(n => n.result === 'the same night on the Sprite'));
  await assert.rejects(bring({ owner: {}, key }, { fetchVoice: null }), /not a channel/);
});
test('a rehearsal is the whole night, and is never called a scheduled one', async () => {
  let given;
  await knock({ now: night, trigger: 'hand', shift: async o => ((given = o), { result: 'show ready' }) });
  assert.equal(given.trigger, 'hand');
});

test('with no reserve writers, a quick one that refused or stalled is asked a second time before anything prewritten is played', async () => {
  const { race, withReserves } = await import('../server/connectors.js');
  let asked = 0;
  const writers = [
    ['quick', async () => (asked++ ? 'the show' : Promise.reject(new Error('answered 503')))],
    ['stalled', () => new Promise(() => {})],
  ];
  const { raw, by } = await race(withReserves(writers), { headStart: 15 });
  assert.deepEqual([raw, by, asked], ['the show', 'quick', 2]);
});

test('asking for the same small file over and over reaches the storage once', async () => {
  const c = cloud();
  let asked = 0;
  const p = blobPlace({ ...c, get: (...a) => (asked++, c.get(...a)) });
  await p.writeBytes('owner.key', 'first');
  for (let i = 0; i < 50; i++) assert.equal(String(await p.readBytes('owner.key')), 'first');
  assert.equal(asked, 0); // it was written here, so it is known here
  const elsewhere = blobPlace({ ...c, get: (...a) => (asked++, c.get(...a)) });
  await Promise.all(Array.from({ length: 50 }, () => elsewhere.readBytes('owner.key')));
  assert.equal(asked, 1);
  await p.writeBytes('owner.key', 'second');
  assert.equal(String(await p.readBytes('owner.key')), 'second');
});
test("a machine that has not heard of last night's show finds its recordings when asked for one", async () => {
  const { server } = await import('../server/index.js'),
    { writeBytes } = await import('../server/place.js'),
    { parts, voiceFor, recording } = await import('../server/lines.js');
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`,
    show = n => ({
      mode: 'show',
      lang: 'en',
      source: 'gemini',
      minutes: 9,
      pitch: `Night number ${n} of the show.`,
      retail: 'a cold tea',
      payments: { count: 3, minutes: 3 },
      but: 'I wrote it.',
      said: 'It worked.',
      first: 'Stand up.',
      gift: { title: 't', body: 'b' },
    });
  try {
    for (const n of [1, 2]) {
      const s = show(n),
        name = await recording(parts(s).pitch, voiceFor('pitch', 'en'));
      await writeBytes(`voice/${name}`, Buffer.alloc(900, n));
      await store.setEpisode({ at: night + (10 + n) * 24 * HOUR, trigger: 'schedule', task: 'x', show: s, caught: [], steps: [] });
      if (n === 2) await new Promise(r => setTimeout(r, 5100)); // the machine has just looked for the night before
      const r = await fetch(`${url}/voice/${name}`); // straight for the recording: another machine told the page its name
      assert.equal(r.status, 200, `night ${n}`);
      assert.equal((await r.arrayBuffer()).byteLength, 900);
    }
    assert.equal((await fetch(`${url}/voice/${'0'.repeat(32)}.mp3`)).status, 404);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
