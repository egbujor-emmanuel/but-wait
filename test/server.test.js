import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'butwait-'));
process.env.DATA_DIR = dir;
const { server } = await import('../server/index.js');
const store = await import('../server/store.js');
const { nightShift } = await import('../server/night.js');
const { prepare } = await import('../server/prepare.js');
const { finish } = await import('../server/show.js');
const { parts, voiceFor, recording } = await import('../server/lines.js');
const { choose } = await import('../server/choose.js');
const { houseLines } = await import('../scripts/record.js');
const { vouch } = await import('../server/figures.js');
const { audio } = await import('../server/voice.js');
let base;
const mkShow = (body, pitch = 'It has waited all week.') => ({
  mode: 'show',
  lang: 'en',
  minutes: 9,
  prop: 'box',
  retail: 'a cold cup of tea',
  pitch,
  but: "I've already written the list.",
  said: 'I did it before lunch.',
  first: 'Stand up.',
  gift: { title: 'The list', body },
});
let written = 0;
const deps = {
  write: async () => ({
    raw: mkShow('Rub it with [a cloth] until you can see your face in it.', `It has waited, and this is reason ${++written}.`),
    by: 'gemini',
  }),
  askAi: async () => ({ raw: '{"ok":true,"problems":[]}', by: 'gemini' }),
};
const aNight = (options = {}) => nightShift({ trigger: 'schedule', deps, box: null, ...options });
before(
  () =>
    new Promise(r =>
      server.listen(0, '127.0.0.1', () => {
        base = `http://127.0.0.1:${server.address().port}`;
        r();
      }),
    ),
);
after(() => server.close());
const post = (p, b, h = {}) =>
  fetch(base + p, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...h },
    body: typeof b === 'string' ? b : JSON.stringify(b),
  });
test('with every service off, a visitor still gets a show', async () => {
  const s = await (await post('/api/pitch', { task: 'do my taxes' })).json();
  assert.equal(s.mode, 'show');
  assert.equal(s.source, 'house');
  const v = await fetch(`${base}/voice/${await recording(parts(s).pitch, voiceFor('pitch'))}`); // her own recording ships with the page
  assert.equal(v.status, 200);
  assert.equal(v.headers.get('content-type'), 'audio/mpeg');
});
test('visitor tasks are never written to disk', async () => {
  await post('/api/pitch', { task: 'zebra-secret-task' });
  const all = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(f => f.isFile())
    .map(f => readFileSync(join(f.parentPath, f.name), 'latin1'))
    .join('');
  assert.ok(!all.includes('zebra-secret-task'));
});
test('the voice only speaks lines from a real show', async () => {
  assert.equal((await fetch(`${base}/api/voice?id=nope&part=pitch`)).status, 404);
  assert.equal((await fetch(`${base}/api/voice?line=constructor&n=0`)).status, 404);
});
test('bad requests get a plain answer, not a crash', async () => {
  assert.equal((await post('/api/pitch', '{oops')).status, 400);
  assert.equal((await post('/api/pitch', { task: 'x'.repeat(30_000) })).status, 413);
  assert.equal((await fetch(base + '/..%2f..%2fpackage.json')).status, 404);
  assert.equal((await fetch(base + '/%')).status, 400);
  assert.equal((await post('/api/night', { tasks: [] })).status, 400);
});
test('the owner list is locked without the key', async () => {
  for (const p of ['/api/owner', '/api/owner/add']) assert.equal((await post(p, { text: 'x' })).status, 401);
  assert.equal((await post('/api/owner/sign-in', { key: 'guess' })).status, 401);
});
test('owner: add, night shift, skip, new angle, buy', async () => {
  const key = await store.ownerKey();
  const r = await post('/api/owner/sign-in', { key });
  assert.equal(r.status, 200);
  assert.match(r.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Strict/);
  const h = { cookie: `owner=${encodeURIComponent(key)}` };
  await post('/api/owner/add', { text: 'sort the garage' }, h);
  let e = await aNight();
  assert.equal(e.result, 'show ready');
  let s = await (await fetch(base + '/api/owner', { headers: h })).json();
  const t = s.tasks[0],
    first = t.show.pitch;
  assert.ok(first);
  assert.equal((await aNight()).result, '1 show already waiting');
  await post('/api/owner/skip', { id: t.id }, h);
  e = await aNight();
  assert.match(e.why, /passed on it 1 time/);
  s = await (await fetch(base + '/api/owner', { headers: h })).json();
  assert.notEqual(s.tasks[0].show.pitch, first);
  await post('/api/owner/buy', { id: t.id }, h);
  assert.equal((await aNight()).result, "Nothing on the owner's list");
  const pub = JSON.stringify(await (await fetch(base + '/api/log')).json());
  assert.ok(!pub.includes('garage'), 'the public log must not name tasks');
});
test('the night shift picks the most avoided task', () => {
  const n = 1e12,
    d = 864e5;
  const p = choose(
    [
      { id: 1, added: n - 3 * d, skips: 0, status: 'waiting' },
      { id: 2, added: n - d, skips: 3, status: 'waiting' },
      { id: 3, added: n - 99 * d, skips: 9, status: 'bought' },
    ],
    n,
  );
  assert.equal(p.task.id, 2);
});
test('a bad gift is caught and rewritten; a broken checker does not stop the show', async () => {
  const mk = b => ({
    mode: 'show',
    minutes: 5,
    prop: 'box',
    retail: 'r',
    pitch: 'p',
    but: 'b',
    said: 's',
    first: 'f',
    gift: { title: 'g', body: b },
  });
  const write = async () => ({ raw: mk('Call Bob at the shop, he charges forty pounds for it. '.repeat(2)), by: 'gemini' });
  let n = 0;
  const askAi = async () => ({
    raw: n++
      ? JSON.stringify(mk('Call [name] at [shop] and ask what it costs. '.repeat(2)))
      : '{"ok":false,"problems":["invented a name"]}',
    by: 'gemini',
  });
  const a = await prepare('x', 0, { write, askAi });
  assert.match(a.show.gift.body, /\[name\]/);
  const b = await prepare('x', 0, {
    write,
    askAi: async () => {
      throw new Error('down');
    },
  });
  assert.match(b.show.gift.body, /Bob/);
  assert.match(b.steps[1], /^Could not double-check/);
  let asked = 0;
  const c = await prepare('x', 0, {
    write,
    askAi: async () => {
      if (asked++) throw new Error('down');
      return { raw: '{"ok":false,"problems":["invented a name"]}', by: 'x' };
    },
  });
  assert.match(c.steps[1], /^Found a problem.*nobody was free/);
  assert.deepEqual(c.caught, ['invented a name'], 'whoever opens it is told what to look out for');
});
test('a garbled answer about a gift is put to somebody else, not taken as no answer', async () => {
  const { race } = await import('../server/connectors.js');
  const mk = body =>
    JSON.stringify({
      mode: 'show',
      minutes: 6,
      prop: 'box',
      retail: 'r',
      pitch: 'p',
      but: 'b',
      said: 's',
      first: 'f',
      gift: { title: 'g', body: body.repeat(2) },
    });
  const answers = [
    ['{"ok":fal', '{"ok":false,"problems":["invented a name"]}'],
    ['{"mode":"show","pitch', mk('Call [name] at [shop] and ask what it costs. ')],
  ];
  const askAi = (system, prompt, schema, { check } = {}) =>
    race(
      answers.shift().map((raw, i) => [`checker ${i}`, async () => raw]),
      { check },
    );
  const write = async () => ({ raw: mk('Call Bob at the shop, he charges forty pounds for it. '), by: 'x' });
  const { show, steps, caught } = await prepare('x', 0, { write, askAi });
  assert.match(steps[1], /^Found a problem/);
  assert.deepEqual(caught, ['invented a name']);
  assert.match(show.gift.body, /\[name\]/);
});
test('a recorded line still plays when the voice service is down', async () => {
  await audio('hello there', { keep: true, say: async () => Buffer.alloc(900, 1) });
  assert.equal(
    (
      await audio('hello there', {
        say: async () => {
          throw new Error('down');
        },
      })
    ).length,
    900,
  );
});
test('two saves at once both survive', async () => {
  await Promise.all([store.add('one'), store.add('two')]);
  const t = (await store.read()).tasks.map(x => x.text);
  assert.ok(t.includes('one') && t.includes('two'));
});
test('shows pile up to three, and one left unwatched for two nights gets a new pitch', async () => {
  for (const t of (await store.read()).tasks) await store.remove(t.id);
  for (const t of ['post the parcel', 'mend the fence', 'call the bank', 'bake the cake']) await store.add(t);
  for (let i = 0; i < 3; i++) assert.equal((await aNight()).result, 'show ready');
  assert.equal((await aNight()).result, '3 shows already waiting');
  const later = await aNight({ now: Date.now() + 2 * 864e5 });
  assert.equal(later.result, 'show ready');
  assert.match(later.why, /passed on it 1 time/);
});
test('every line of the house reel has a recording that ships with the page', async () => {
  const have = new Set(readdirSync(new URL('../public/voice', import.meta.url))),
    want = [...(await houseLines()).keys()];
  assert.ok(want.length > 90);
  assert.deepEqual(
    want.filter(f => !have.has(f)),
    [],
  );
  assert.equal((await fetch(`${base}/voice/${want[0]}`)).headers.get('content-type'), 'audio/mpeg');
});
test('no other website may call the API', async () => {
  for (const p of ['/api/pitch', '/api/tonight', '/api/owner']) {
    const r = await fetch(base + p, { method: 'OPTIONS', headers: { origin: 'https://elsewhere.example' } });
    assert.equal(r.headers.get('access-control-allow-origin'), null);
    assert.notEqual(r.status, 204);
  }
});

test('two programs saving the list at once lose nothing', async () => {
  const { execFile } = await import('node:child_process'),
    { promisify } = await import('node:util'),
    run = promisify(execFile),
    url = new URL('../server/store.js', import.meta.url).href;
  const child = tag =>
    run(
      process.execPath,
      ['-e', `import('${url}').then(async s => { await Promise.all(Array.from({ length: 25 }, (_, i) => s.add('${tag} ' + i))); })`],
      { env: { ...process.env, DATA_DIR: dir } },
    );
  await Promise.all([child('left'), child('right')]);
  const t = (await store.read()).tasks.map(x => x.text);
  for (const tag of ['left', 'right']) for (let i = 0; i < 25; i++) assert.ok(t.includes(`${tag} ${i}`), `${tag} ${i} was lost`);
});
test('a damaged list falls back to the last good copy', async () => {
  const { writeFileSync } = await import('node:fs');
  await store.add('keep me');
  await store.add('and me');
  writeFileSync(join(dir, 'owner.json'), '{"tasks":[{"te');
  assert.ok((await store.read()).tasks.some(t => t.text === 'keep me'));
  await store.add('after');
  assert.ok((await store.read()).tasks.some(t => t.text === 'after'));
});
test('finishing a task while she writes its show is not undone', async () => {
  await store.add('race me');
  const t = (await store.read()).tasks.at(-1);
  await store.done(t.id);
  await store.setShow(t.id, { pitch: 'x' }, 0);
  assert.equal((await store.read()).tasks.find(x => x.id === t.id).status, 'done');
});
test('only nights that started by themselves are shown as nights', async () => {
  await aNight({ force: true, trigger: 'button' });
  const openTo = async () => (await (await fetch(`${base}/api/episode`)).json()).episode?.at;
  const last = await openTo(),
    byHand = await aNight({ trigger: 'hand' });
  assert.ok(byHand.steps.some(x => /open show/.test(x)));
  assert.equal(await openTo(), last, 'nor is a show we had her make by hand');
  const { nights } = await (await fetch(`${base}/api/log`)).json();
  assert.ok(nights.length && nights.every(n => n.trigger === 'schedule'));
});
test('the open show is public, with what she caught and her recordings', async () => {
  const mk = b => ({
    mode: 'show',
    lang: 'en',
    minutes: 9,
    prop: 'box',
    retail: 'a cold cup of tea',
    pitch: 'It has waited all week.',
    but: "I've already written the list.",
    said: 'I did it before lunch.',
    first: 'Stand up.',
    gift: { title: 'The list', body: b },
  });
  let n = 0;
  const deps = {
    write: async () => ({ raw: mk('Phone Bob at the shop, he charges forty pounds for it.'), by: 'gemini' }),
    askAi: async () => ({
      raw:
        n++ % 2
          ? JSON.stringify(mk('Phone [name] at [shop] and ask what it costs today.'))
          : '{"ok":false,"problems":["It invented a man called Bob."]}',
      by: 'gemini',
    }),
  };
  const e = await aNight({ deps });
  assert.ok(e.steps.some(x => /open show/.test(x)));
  const { episode } = await (await fetch(`${base}/api/episode`)).json();
  assert.deepEqual(episode.caught, ['It invented a man called Bob.']);
  assert.match(episode.show.gift.body, /\[name\]/);
  assert.ok(episode.task);
});
test('one person cannot use up the day for everyone', async () => {
  const ask = ip => post('/api/pitch', { task: 'laundry' }, { 'fly-client-ip': ip }),
    many = await Promise.all(Array.from({ length: 30 }, () => ask('9.9.9.9')));
  assert.ok(many.every(r => r.status === 200));
  const { allowed } = await import('../server/index.js');
  assert.equal(allowed({ headers: { 'fly-client-ip': '9.9.9.9' } }, 'shows'), false);
  assert.equal(allowed({ headers: { 'fly-client-ip': '8.8.8.8' } }, 'shows'), true);
});
test('strange requests get a plain answer', async () => {
  for (const b of ['null', '[]', '"x"']) assert.equal((await post('/api/pitch', b)).status, 400);
  assert.equal((await post('/api/pitch', { task: { toString: 1 } })).status, 200);
  assert.equal((await fetch(`${base}/api/owner`, { headers: { cookie: 'owner=%' } })).status, 401);
  assert.equal((await fetch(`${base}/api/call`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: 'x' })).status, 400);
  assert.deepEqual(
    await (await fetch(`${base}/api/call`, { method: 'POST', headers: { 'content-type': 'audio/webm' }, body: Buffer.alloc(900) })).json(),
    { text: '' },
  );
});
test('what watches over the page is sent inside it, and is the only script the page may carry itself', async () => {
  const r = await fetch(`${base}/`),
    inside = [...(await r.text()).matchAll(/<script(?![^>]*\bsrc=)[^>]*>([^]*?)<\/script>/g)].map(m => m[1]),
    own = readFileSync(new URL('../public/start.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.deepEqual(inside, [own]);
  const allowed = /script-src ([^;]+)/.exec(r.headers.get('content-security-policy'))?.[1];
  assert.equal(allowed, `'self' 'sha256-${createHash('sha256').update(own).digest('base64')}'`);
});
test('a file the browser already has is not sent again', async () => {
  const first = await fetch(`${base}/app.js`),
    tag = first.headers.get('etag');
  assert.ok(tag);
  const second = await fetch(`${base}/app.js`, { headers: { 'if-none-match': tag } });
  assert.equal(second.status, 304);
  assert.equal(await second.text(), '');
  assert.equal((await fetch(`${base}/app.js`, { headers: { 'if-none-match': 'W/"an older one"' } })).status, 200);
});
test('pages are sent compressed, and arrive whole', async () => {
  const r = await fetch(`${base}/app.js`);
  assert.equal(r.headers.get('content-encoding'), 'gzip');
  assert.equal(await r.text(), readFileSync(new URL('../public/app.js', import.meta.url), 'utf8'));
});
test('haggling over the wire works with every service off', async () => {
  const h = await (await post('/api/haggle', { task: 'laundry', excuse: 'too tired', each: 7, round: 1 })).json();
  assert.equal(h.payments.minutes, 3);
  assert.ok(h.line);
  assert.equal((await (await post('/api/haggle', { task: 'laundry', excuse: 'I want to die', each: 7, round: 1 })).json()).mode, 'stop');
});

const onDisk = () =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(f => f.isFile())
    .map(f => readFileSync(join(f.parentPath, f.name), 'latin1'))
    .join('');
const put = (task, ip = '7.0.0.1') => post('/api/tonight', { task }, { 'fly-client-ip': ip }),
  at = (act, key) => post('/api/tonight/' + act, { key }, { 'fly-client-ip': '7.0.0.1' });
test('a task left overnight: she works on it by herself, tries again after a no, and forgets it when told', async () => {
  const { key } = await (await put('polish the walrus-trophy')).json();
  assert.match(key, /^[\w-]{22}$/);
  assert.ok(!onDisk().includes(key), 'the key itself is never stored');
  assert.equal((await (await at('look', key)).json()).show, null);
  const seen = [],
    deps = {
      write: async (t, skips, last) => {
        seen.push([t, skips, last]);
        return { raw: mkShow('Rub it with [a cloth] until you can see your face in it.'), by: 'gemini' };
      },
      askAi: async () => ({ raw: '{"ok":true,"problems":[]}', by: 'gemini' }),
    };
  const e = await aNight({ deps });
  assert.ok(e.left >= 1);
  assert.ok(e.steps.some(x => /visitor/.test(x)));
  assert.ok(!JSON.stringify(e).includes('walrus'), 'the log never names it');
  let g = await (await at('look', key)).json();
  assert.equal(g.how, 'night');
  assert.match(g.show.gift.body, /cloth/);
  assert.ok(g.steps.length && g.made);
  g = await (await at('skip', key)).json();
  assert.equal(g.show, null);
  assert.equal(g.skips, 1);
  await aNight({ deps });
  assert.deepEqual(seen.filter(x => /walrus/.test(x[0])).at(-1), ['polish the walrus-trophy', 1, 'It has waited all week.']);
  await at('forget', key);
  assert.equal((await at('look', key)).status, 404);
  assert.ok(!onDisk().includes('walrus-trophy'), 'forgotten means gone from the disk');
});
test('a left task can be worked on at once, opens only with its key, and is gone after seven days', async () => {
  const guests = await import('../server/guests.js'),
    { key } = await (await put('fix the dripping tap')).json();
  const made = finish('fix the dripping tap', mkShow('Turn the water off first.'), 'gemini');
  await guests.finish((await guests.find(key)).h, 0, { show: made, steps: [], caught: [] }, 'woken');
  const g = await (await at('look', key)).json();
  assert.equal(g.how, 'woken');
  assert.ok(g.show.gift.body);
  for (const k of ['A'.repeat(22), '', null, { a: 1 }]) assert.equal((await at('look', k)).status, 404);
  const real = Date.now;
  Date.now = () => real() + 8 * 864e5;
  try {
    assert.equal(await guests.find(key), null);
    await guests.waiting();
  } finally {
    Date.now = real;
  }
  assert.ok(!onDisk().includes('dripping tap'));
});
test('when no writer is free, a woken task gets no pretend show: it stays with her for the night', async () => {
  for (const task of ['sort the button jar', 'do the laundry']) {
    const { key } = await (await put(task, '7.0.0.4')).json(),
      g = await (await at('wake', key)).json();
    assert.equal(g.busy, true, task);
    assert.equal(g.show, null);
    const again = await (await at('look', key)).json();
    assert.equal(again.show, null);
    assert.equal(again.how, '');
    await at('forget', key);
  }
});
test('knocking too often is not the same as gone, and a task can always be taken back', async () => {
  const from = { 'fly-client-ip': '7.0.0.9' },
    { key } = await (await put('return the marmoset book', '7.0.0.9')).json();
  const looks = [];
  for (let i = 0; i < 45; i++) looks.push((await post('/api/tonight/look', { key }, from)).status);
  assert.deepEqual([...new Set(looks)], [200, 429]);
  assert.equal((await post('/api/tonight/forget', { key }, from)).status, 200);
  assert.ok(!onDisk().includes('marmoset'));
});
test('a caller who has had their turn is told so before the sound is taken in', async () => {
  const { request } = await import('node:http'),
    call = body =>
      fetch(`${base}/api/call`, { method: 'POST', headers: { 'content-type': 'audio/webm', 'fly-client-ip': '7.0.0.10' }, body });
  for (let i = 0; i < 8; i++) await call(Buffer.alloc(900));
  const answer = await new Promise((ok, no) => {
    const req = request(`${base}/api/call`, {
      method: 'POST',
      headers: { 'content-type': 'audio/webm', 'content-length': 1_000_000, 'fly-client-ip': '7.0.0.10' },
    });
    req.on('response', r => {
      ok(r.statusCode);
      req.destroy();
    });
    req.on('error', () => {});
    req.write(Buffer.alloc(100)); // and the rest never comes
    setTimeout(() => no(new Error('she is still waiting for the sound')), 1500).unref();
  });
  assert.equal(answer, 200);
});
test("a prewritten show does not push anyone else's off the air", async () => {
  const { episode } = await (await fetch(`${base}/api/episode`)).json(),
    house = await (await post('/api/pitch', { task: 'laundry' }, { 'fly-client-ip': '7.0.0.11' })).json();
  assert.ok(episode);
  assert.equal(house.source, 'house');
  assert.equal((await fetch(`${base}/api/voice?id=${house.id}&part=pitch`)).status, 404, 'its recording ships with the page instead');
});
test('a new Sprite has the key to its channel as soon as she is on air', async () => {
  const { spawn } = await import('node:child_process'),
    { existsSync } = await import('node:fs'),
    fresh = mkdtempSync(join(tmpdir(), 'butwait-new-')),
    child = spawn(process.execPath, [join(import.meta.dirname, '..', 'server', 'index.js')], {
      env: { ...process.env, DATA_DIR: fresh, PORT: '0' },
    });
  try {
    await new Promise((ok, no) => {
      child.stdout.once('data', ok);
      child.once('exit', no);
    });
    for (let i = 0; i < 40 && !existsSync(join(fresh, 'owner.key')); i++) await new Promise(r => setTimeout(r, 50));
    assert.match(readFileSync(join(fresh, 'owner.key'), 'utf8'), /^[\w-]{32}$/);
  } finally {
    child.kill();
  }
});
test('a key file that was cut off before the key was in it is made again, whole', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'butwait-key-')), 'owner.key');
  process.env.DATA_DIR = dirname(file);
  try {
    writeFileSync(file, '');
    const key = await store.ownerKey();
    assert.match(key, /^[\w-]{32}$/);
    assert.equal(readFileSync(file, 'utf8'), key);
    assert.equal(await store.ownerKey(), key); // and it stays the same from then on
    assert.equal(await store.isOwner(key), true);
    assert.deepEqual(readdirSync(dirname(file)), ['owner.key']);
  } finally {
    process.env.DATA_DIR = dir;
  }
});
test('a crisis is never put in the queue, and one person cannot fill it', async () => {
  const s = await (await put('I want to end my life', '7.0.0.2')).json();
  assert.equal(s.mode, 'stop');
  assert.ok(!s.key);
  const all = [];
  for (let i = 0; i < 6; i++) all.push((await put('chore ' + i, '7.0.0.3')).status);
  assert.ok(all.includes(429));
});
test('a hard thing is never picked while something lighter waits', () => {
  const n = 1e12,
    t = (id, text, days = 0) => ({ id, text, added: n - days * 864e5, skips: 0, status: 'waiting' });
  assert.equal(choose([t(1, "plan my mum's funeral", 9), t(2, 'clean the fridge')], n).task.id, 2);
  assert.equal(choose([t(1, "plan my mum's funeral")], n).task.id, 1);
  const p = choose([t(1, 'sort the socks'), t(2, 'renew my passport'), t(3, 'reply to Jo')], n);
  assert.equal(p.task.id, 2);
  assert.match(p.why, /official/);
});
test('she only reads what she can read, says so when she cannot, and keeps nothing', async () => {
  const hold = (type, body) => fetch(base + '/api/read', { method: 'POST', headers: { 'content-type': type }, body });
  assert.equal((await hold('application/zip', 'x'.repeat(50))).status, 415);
  assert.equal((await hold('image/jpeg', Buffer.alloc(6_100_000))).status, 413);
  assert.deepEqual(await (await hold('text/plain', 'hi')).json(), { unread: true });
  assert.deepEqual(await (await hold('text/plain', 'walrus-secret-paper, please pay by Friday')).json(), { busy: true });
  await post('/api/pitch', { task: 'pay it', paper: 'walrus-secret-paper' });
  const all = () =>
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter(f => f.isFile())
      .map(f => readFileSync(join(f.parentPath, f.name), 'latin1'))
      .join('');
  assert.ok(!all().includes('walrus-secret-paper'));
  const left = await (await post('/api/tonight', { task: 'pay the walrus', paper: 'walrus-secret-paper' })).json();
  assert.equal(left.paper, 'walrus-secret-paper');
  assert.ok(all().includes('walrus-secret-paper'));
  await post('/api/tonight/forget', { key: left.key });
  assert.ok(!all().includes('walrus-secret-paper'));
});
test('our own sample paper has its reading shipped with it', async () => {
  const s = await (await fetch(base + '/sample/parking-fine.json')).json();
  assert.ok(s.task && s.paper && s.facts.length >= 3);
  assert.equal(vouch(s.gift.body, s.paper, new Date(0)), s.gift.body); // and nothing in its gift that is not on the paper
  assert.equal((await fetch(base + '/sample/parking-fine.jpg')).headers.get('content-type'), 'image/jpeg');
});
