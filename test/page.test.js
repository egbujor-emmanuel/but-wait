// The parts of the page that can be checked without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { eventFile } from '../public/calendar.js';
import { withoutPlace } from '../public/heic.js';

test('nothing in a gift can add a line of its own to the calendar file', () => {
  const file = eventFile(
    { title: 'a\rATTACH:http://x.example', text: 'one\r\ntwo\nthree\rURL:http://x.example', minutes: 9 },
    new Date(2026, 11, 28, 5),
  );
  for (const l of file.split(/\r\n|\r|\n/)) assert.doesNotMatch(l, /^(?:ATTACH|URL):/);
  assert.match(file, /DESCRIPTION:one\\ntwo\\nthree\\nURL:http/);
  assert.match(file, /DTSTART:20261229T090000/);
});

/* A phone photo in miniature: the same boxes in the same order as an iPhone writes them, with words where the picture would be. */
const u8 = (...n) => Buffer.from(n),
  u16 = n => u8(n >> 8, n & 255),
  u32 = n => Buffer.concat([u16(n >>> 16), u16(n & 65535)]);
const box = (type, ...inside) => {
  const b = Buffer.concat(inside);
  return Buffer.concat([u32(b.length + 8), Buffer.from(type), b]);
};
const full = (type, version, ...inside) => box(type, u8(version, 0, 0, 0), ...inside);
const item = (id, type, rest = '') => full('infe', 2, u16(id), u16(0), Buffer.from(`${type}photo\0${rest}`));
function photo({ version = 1, method = 0, place = 'GPS 51.5N 0.1W, 27 December 2026 at 14:33', extra = [] } = {}) {
  const picture = Buffer.from('the picture itself'),
    exif = Buffer.from(place),
    xmp = Buffer.from('<x:xmpmeta>taken at home</x:xmpmeta>'),
    list = [
      [1, picture],
      [2, exif],
      [3, xmp],
    ];
  const make = start => {
    let at = start;
    const where = list.map(([id, data]) => {
      const row = [u16(id), ...(version ? [u16(method)] : []), u16(0), u16(1), u32(at), u32(data.length)];
      at += data.length;
      return Buffer.concat(row);
    });
    return Buffer.concat([
      box('ftyp', Buffer.from('heic\0\0\0\0mif1heic')),
      full(
        'meta',
        0,
        full('hdlr', 0, Buffer.alloc(20)),
        full('pitm', 0, u16(1)),
        full('iloc', version, u8(0x44, 0), u16(3), ...where),
        full('iinf', 0, u16(3), item(1, 'hvc1'), item(2, 'Exif'), item(3, 'mime', 'application/rdf+xml\0')),
        ...(method === 1 ? [box('idat', picture, exif, xmp)] : []),
      ),
      ...(method === 1 ? [] : [box('mdat', picture, exif, xmp)]),
      ...extra,
    ]);
  };
  const size = make(0);
  return make(method === 1 ? 0 : size.indexOf('the picture itself'));
}
const text = bytes => Buffer.from(bytes).toString('latin1');

test('a phone photo that the browser cannot open loses its place and time before it is sent, and keeps its picture', () => {
  for (const how of [{}, { version: 0 }, { method: 1 }, { place: 'GPS' }]) {
    const before = photo(how),
      after = withoutPlace(new Uint8Array(before));
    assert.equal(after.length, before.length);
    assert.ok(text(after).includes('the picture itself'));
    assert.doesNotMatch(text(after), /GPS|December|taken at home|xmpmeta/);
    assert.match(text(before), /GPS/, 'the original is left alone');
  }
});
test('what a phone adds after the picture goes too, and a file she cannot follow is not sent at all', () => {
  const after = withoutPlace(
    new Uint8Array(photo({ extra: [box('sefd', Buffer.from('Image_UTC_Data1798432164')), box('mpvd', Buffer.from('a short film'))] })),
  );
  assert.doesNotMatch(text(after), /UTC|film/);
  assert.ok(text(after).includes('the picture itself'));
  for (const bad of [Buffer.from('not a photo'), photo().subarray(0, 90), photo({ method: 2 }), box('ftyp', Buffer.from('heic'))])
    assert.throws(() => withoutPlace(new Uint8Array(bad)));
});

/* The browser learns about a file only when it has read the one that asks for it, so the page names them all at the top. */
const source = path =>
  readFileSync(
    new URL(path.startsWith('/house/') ? `..${path.replace('/house/', '/server/')}` : `../public${path}`, import.meta.url),
    'utf8',
  );
/** Every file the page needs before it starts, found by following its imports. */
function needed(path, seen = new Set()) {
  if (seen.has(path)) return seen;
  seen.add(path);
  for (const [, to] of source(path).matchAll(/^import [^;]*? from '([^']+)'/gm)) needed(new URL(to, `http://x${path}`).pathname, seen);
  return seen;
}
test('every file the page needs is asked for at once, and nothing it does not need', () => {
  const files = [...needed('/app.js')].filter(f => f !== '/app.js').sort(),
    named = [...source('/index.html').matchAll(/rel="modulepreload" href="([^"]+)"/g)].map(m => m[1]).sort();
  assert.deepEqual(named, files);
});

/* The first seconds of the page, with just enough of a browser around them. */
function opening(kept = {}, { storage = true, connected = true, dressed = true } = {}) {
  const heard = {},
    later = [],
    seen = { reloads: 0, clicks: [], kept: { ...kept }, connected },
    task = { value: '' },
    note = { textContent: '' },
    buttons = ['go', 'idea'].map(id => ({ id, click: () => seen.clicks.push(id), closest: () => buttons.find(b => b.id === id) }));
  const blocked = () => {
    throw new Error('storage is blocked');
  };
  const sheet = {
    get cssRules() {
      if (!dressed) throw new Error('SecurityError'); // what Chrome says of a style sheet that never came
      return [{}];
    },
  };
  runInNewContext(readFileSync(new URL('../public/start.js', import.meta.url), 'utf8'), {
    addEventListener: (type, f) => (heard[type] = f),
    setTimeout: (f, ms) => ms < 30_000 && later.push(f),
    fetch: async () => {
      if (!seen.connected) throw new TypeError('Failed to fetch');
      return { ok: true };
    },
    AbortSignal,
    location: { reload: () => seen.reloads++ },
    document: {
      getElementById: id => ({ task, 'call-note': note })[id],
      querySelectorAll: () => buttons,
      querySelector: () => ({ sheet }),
    },
    sessionStorage: storage
      ? {
          getItem: k => seen.kept[k] ?? null,
          setItem: (k, v) => (seen.kept[k] = String(v)),
          removeItem: k => delete seen.kept[k],
        }
      : { getItem: blocked, setItem: blocked, removeItem: blocked },
  });
  const settled = () => new Promise(r => setImmediate(r));
  return {
    seen,
    task,
    note,
    buttons,
    async pause() {
      for (const f of later.splice(0)) f();
      await settled();
    },
    async happens(type, e = {}) {
      heard[type]({ preventDefault: () => (seen.stopped = true), ...e });
      await settled();
    },
  };
}
test('a page whose files did not all arrive is asked for again, three times at most, and keeps what was typed', async () => {
  let kept = {};
  for (let n = 0; n < 3; n++) {
    const page = opening(kept);
    if (n) assert.equal(page.task.value, 'cancel the gym', 'still in the box after a new start');
    await page.happens('load');
    assert.equal(page.seen.reloads, 0, 'after a moment, not at once');
    page.task.value = 'cancel the gym'; // typed in that moment, and kept all the same
    await page.pause();
    assert.equal(page.seen.reloads, 1);
    kept = page.seen.kept;
  }
  for (const last of [opening(kept), opening({}, { storage: false })]) {
    await last.happens('load');
    await last.pause();
    assert.equal(last.seen.reloads, 0, 'it does not go on for ever, and with nowhere to count it does not begin');
    assert.match(last.note.textContent, /reload/i);
  }
});
test('without a connection the page stays where it is, and starts again when there is one', async () => {
  const page = opening({}, { connected: false });
  await page.happens('load');
  for (let n = 0; n < 4; n++) await page.pause();
  assert.equal(page.seen.reloads, 0, "a new start would only bring up the browser's own error page");
  page.seen.connected = true;
  await page.pause();
  assert.equal(page.seen.reloads, 1);
});
test('a page that works but came without its style sheet is asked for again too, and not for ever', async () => {
  let kept = {},
    reloads = 0;
  for (let n = 0; n < 6; n++) {
    const page = opening(kept, { dressed: false });
    await page.happens('started');
    await page.happens('load');
    await page.pause();
    reloads += page.seen.reloads;
    kept = page.seen.kept;
  }
  assert.equal(reloads, 3);
});
test('a button pressed before the page is ready does its job once it is', async () => {
  const page = opening();
  await page.happens('click', { target: page.buttons[0] });
  await page.happens('submit');
  assert.ok(page.seen.stopped, 'the browser does not send the form away');
  assert.deepEqual(page.seen.clicks, []);
  await page.happens('started');
  assert.deepEqual(page.seen.clicks, ['go']);
  await page.happens('load');
  await page.pause();
  assert.equal(page.seen.reloads, 0, 'a page that has started is left alone');
  assert.deepEqual(page.seen.kept, {}, 'nothing is left behind');
  const slow = opening();
  await slow.happens('load');
  await slow.happens('started');
  await slow.pause();
  assert.equal(slow.seen.reloads, 0, 'and so is one that starts in the last moment');
  const early = opening();
  early.task.value = 'call my aunt';
  await early.happens('click', { target: early.buttons[1] });
  await early.happens('load');
  await early.pause();
  early.task.value = 'call my aunt back'; // the old page is still there until the new one comes
  await early.happens('pagehide');
  const again = opening(early.seen.kept);
  await again.happens('started');
  assert.deepEqual([again.task.value, again.seen.clicks], ['call my aunt back', ['idea']], 'even across a new start');
});
