// The parts of the page that can be checked without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
