import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'butwait-')); process.env.DATA_DIR = dir;
const { server } = await import('../server/index.js'); const store = await import('../server/store.js'); const { nightShift, prepare } = await import('../server/night.js'); const { choose } = await import('../server/choose.js'); const { houseLines } = await import('../scripts/record.js'); const { audio } = await import('../server/voice.js');
let base; before(() => new Promise(r => server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; r(); }))); after(() => server.close());
const post = (p, b, h = {}) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: typeof b === 'string' ? b : JSON.stringify(b) });
test('with every service off, a visitor still gets a show', async () => { const s = await (await post('/api/pitch', { task: 'do my taxes' })).json(); assert.equal(s.mode, 'show'); assert.equal(s.source, 'house'); const v = await fetch(`${base}/api/voice?id=${s.id}&part=pitch`); assert.equal(v.status, 200); assert.equal(v.headers.get('content-type'), 'audio/mpeg'); });
test('visitor tasks are never written to disk', async () => { await post('/api/pitch', { task: 'zebra-secret-task' }); const all = readdirSync(dir, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => readFileSync(join(f.parentPath, f.name), 'latin1')).join(''); assert.ok(!all.includes('zebra-secret-task')); });
test('the voice only speaks lines from a real show', async () => { assert.equal((await fetch(`${base}/api/voice?id=nope&part=pitch`)).status, 404); assert.equal((await fetch(`${base}/api/voice?line=constructor&n=0`)).status, 404); });
test('bad requests get a plain answer, not a crash', async () => { assert.equal((await post('/api/pitch', '{oops')).status, 400); assert.equal((await post('/api/pitch', { task: 'x'.repeat(9000) })).status, 413); assert.equal((await fetch(base + '/..%2f..%2fpackage.json')).status, 404); assert.equal((await fetch(base + '/%')).status, 400); assert.equal((await post('/api/night', { tasks: [] })).status, 400); });
test('the owner list is locked without the key', async () => { for (const p of ['/api/owner', '/api/owner/add']) assert.equal((await post(p, { text: 'x' })).status, 401); assert.equal((await post('/api/owner/sign-in', { key: 'guess' })).status, 401); });
test('owner: add, night shift, skip, new angle, buy', async () => {
  const key = await store.ownerKey(); const r = await post('/api/owner/sign-in', { key }); assert.equal(r.status, 200); assert.match(r.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Strict/); const h = { cookie: `owner=${encodeURIComponent(key)}` };
  await post('/api/owner/add', { text: 'sort the garage' }, h); let e = await nightShift(); assert.equal(e.result, 'show ready'); let s = await (await fetch(base + '/api/owner', { headers: h })).json(); const t = s.tasks[0], first = t.show.pitch; assert.ok(first);
  assert.equal((await nightShift()).result, '1 show already waiting'); await post('/api/owner/skip', { id: t.id }, h); e = await nightShift(); assert.match(e.why, /passed on 1 time/); s = await (await fetch(base + '/api/owner', { headers: h })).json(); assert.notEqual(s.tasks[0].show.pitch, first);
  await post('/api/owner/buy', { id: t.id }, h); assert.equal((await nightShift()).result, 'nothing on the list'); const pub = JSON.stringify(await (await fetch(base + '/api/log')).json()); assert.ok(!pub.includes('garage'), 'the public log must not name tasks'); });
test('the night shift picks the most avoided task', () => { const n = 1e12, d = 864e5; const p = choose([{ id: 1, added: n - 3 * d, skips: 0, status: 'waiting' }, { id: 2, added: n - d, skips: 3, status: 'waiting' }, { id: 3, added: n - 99 * d, skips: 9, status: 'bought' }], n); assert.equal(p.task.id, 2); });
test('a bad gift is caught and rewritten; a broken checker does not stop the show', async () => {
  const mk = b => ({ mode: 'show', minutes: 5, prop: 'box', retail: 'r', pitch: 'p', but: 'b', said: 's', first: 'f', gift: { title: 'g', body: b } }); const write = async () => ({ raw: mk('Call Bob at the shop, he charges forty pounds for it. '.repeat(2)), by: 'gemini' });
  let n = 0; const askAi = async () => ({ raw: n++ ? JSON.stringify(mk('Call [name] at [shop] and ask what it costs. '.repeat(2))) : '{"ok":false,"problems":["invented a name"]}', by: 'gemini' }); const a = await prepare('x', 0, { write, askAi }); assert.match(a.show.gift.body, /\[name\]/); const b = await prepare('x', 0, { write, askAi: async () => { throw new Error('down'); } }); assert.match(b.show.gift.body, /Bob/); });
test('a recorded line still plays when the voice service is down', async () => { await audio('hello there', { keep: true, say: async () => Buffer.alloc(900, 1) }); assert.equal((await audio('hello there', { say: async () => { throw new Error('down'); } })).length, 900); });
test('two saves at once both survive', async () => { await Promise.all([store.add('one'), store.add('two')]); const t = (await store.read()).tasks.map(x => x.text); assert.ok(t.includes('one') && t.includes('two')); });
test('shows pile up to three, and one left unwatched for two nights gets a new pitch', async () => {
  for (const t of (await store.read()).tasks) await store.remove(t.id);
  for (const t of ['post the parcel', 'mend the fence', 'call the bank', 'bake the cake']) await store.add(t);
  for (let i = 0; i < 3; i++) assert.equal((await nightShift()).result, 'show ready');
  assert.equal((await nightShift()).result, '3 shows already waiting');
  const later = await nightShift({ now: Date.now() + 2 * 864e5 }); assert.equal(later.result, 'show ready'); assert.match(later.why, /passed on 1 time/);
});
test('every line of the house reel has a recording that ships with the page', async () => {
  const have = new Set(readdirSync(new URL('../public/voice', import.meta.url))), want = [...(await houseLines()).keys()];
  assert.ok(want.length > 90); assert.deepEqual(want.filter(f => !have.has(f)), []);
  assert.equal((await fetch(`${base}/voice/${want[0]}`)).headers.get('content-type'), 'audio/mpeg');
});
test('the backup address may call the visitor half of the API, never the owner half', async () => {
  const pre = p => fetch(base + p, { method: 'OPTIONS', headers: { origin: 'https://elsewhere.example' } });
  const ok = await pre('/api/pitch'); assert.equal(ok.status, 204); assert.equal(ok.headers.get('access-control-allow-origin'), '*'); assert.equal(ok.headers.get('access-control-allow-credentials'), null);
  for (const p of ['/api/owner', '/api/owner/sign-in', '/api/owner/add']) assert.equal((await pre(p)).headers.get('access-control-allow-origin'), null);
});
