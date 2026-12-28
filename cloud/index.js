// The stand-by copy of the channel, for when the Sprite is off the air. It is the same server and the same night shift. Only what a Sprite
// gives her for nothing is brought from elsewhere: a disk (blob.js), a gateway that holds the keys (ways.js) and an alarm clock (night.js).
import { timingSafeEqual, createHash } from 'node:crypto';
import * as blob from '@vercel/blob';
import { blobPlace } from './blob.js';
import { boxLogin } from './box-login.js';
import { bring } from './bring.js';
import { knock } from './night.js';
import { ways } from './ways.js';
import { shelf, keepIn } from '../server/place.js';
import { goDirect, ownersBox } from '../server/connectors.js';

const {
  CHANNEL_SECRET,
  CRON_SECRET,
  BOX_CLIENT_ID,
  BOX_CLIENT_SECRET,
  BOX_DOOR,
  ORIGINAL = 'https://but-wait-cakfq.sprites.app',
} = process.env;
if (!CHANNEL_SECRET || !CRON_SECRET) throw new Error('CHANNEL_SECRET and CRON_SECRET must be set');
keepIn(blobPlace(blob));
const box = boxLogin({ shelf, secret: CHANNEL_SECRET, id: BOX_CLIENT_ID, password: BOX_CLIENT_SECRET, door: BOX_DOOR });
goDirect(ways(box));
const { server, dressed } = await import('../server/index.js');
const { isOwner } = await import('../server/store.js');

const NOTE = `<p id="copy-note">You are on the stand-by copy of the channel, which works the same nights in case the Sprite is off the air. <a href="${ORIGINAL}">The original is on her Sprite</a>, and the first nights in this log were worked there.</p>`;
dressed(html => html.replace('<div id="episode"', () => `${NOTE}<div id="episode"`));

const hash = s => createHash('sha256').update(String(s)).digest();
const same = (a, b) => timingSafeEqual(hash(a), hash(b));
const say = (res, code, body, headers = {}) => {
  res.writeHead(code, { 'cache-control': 'no-store', 'content-type': 'text/plain; charset=utf-8', ...headers });
  res.end(body);
};
/** Is the Sprite on the air? Then the papers in the Box are hers tonight, so nobody answers a letter twice. */
const spriteIsUp = () =>
  fetch(`${ORIGINAL}/api/health`, { signal: AbortSignal.timeout(15_000) }).then(
    async r => r.ok && (await r.json()).ok === true,
    () => false,
  );
const theAlarm = req => same(req.headers.authorization, `Bearer ${CRON_SECRET}`);
async function night(req, res, url) {
  if (!theAlarm(req)) return say(res, 401, 'Only the alarm clock may do that.');
  const rehearsal = url.searchParams.get('rehearsal'), // 'box' opens the Box as well. A rehearsal is never shown as a night
    hers = rehearsal !== 'box' && (await spriteIsUp()),
    did = await knock({ trigger: rehearsal === null ? 'schedule' : 'hand', box: hers ? null : ownersBox() });
  console.log('knock', JSON.stringify(did));
  return say(res, 200, JSON.stringify(did), { 'content-type': 'application/json' });
}
/** Takes over what is on the Sprite's disk. It answers to the same secret as the alarm clock. */
async function moveIn(req, res) {
  if (!theAlarm(req)) return say(res, 401, 'Only its owner may do that.');
  const get = path => fetch(ORIGINAL + path, { signal: AbortSignal.timeout(20_000) }),
    parts = [];
  for await (const c of req) parts.push(c);
  const { episode } = await (await get('/api/episode')).json();
  const did = await bring(JSON.parse(Buffer.concat(parts)), {
    voices: Object.values(episode?.voices || {}),
    fetchVoice: async name => {
      const r = await get(`/voice/${name}`);
      if (!r.ok) throw new Error(`a recording is missing: ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    },
  });
  return say(res, 200, JSON.stringify(did), { 'content-type': 'application/json' });
}
const ownerKeyIn = req => {
  try {
    return decodeURIComponent(/(?:^|;\s*)owner=([^;]+)/.exec(req.headers.cookie || '')?.[1] || '');
  } catch {
    return '';
  }
};
async function boxDoor(req, res, url) {
  const host = req.headers.host;
  if (!box.ready) return say(res, 404, 'No Box is set up here.');
  if (url.pathname === '/api/box/connect') {
    if (!(await isOwner(ownerKeyIn(req)))) return say(res, 401, 'Sign in to your channel first, then open this again.');
    return say(res, 302, '', { location: box.ask(host) });
  }
  await box.answered(host, url.searchParams.get('code'), url.searchParams.get('state'));
  return say(res, 200, 'Your Box is connected. You can close this page.');
}

const SHARED = { '/api/log': 600, '/api/episode': 600 }; // seconds everybody may be given the same answer
/** Lets the host's own network answer for files and for the log, so she is not woken for each of them. Only good answers are kept. */
function mayKeep(res, seconds) {
  const { writeHead } = res;
  res.writeHead = (code, headers) =>
    writeHead.call(res, code, code === 200 ? { ...headers, 'vercel-cdn-cache-control': `max-age=${seconds}` } : headers);
}
export default async function handler(req, res) {
  const url = new URL(req.url, 'http://x');
  delete req.headers['fly-client-ip']; // here anybody could write that
  try {
    if (url.pathname === '/api/night-shift') return await night(req, res, url);
    if (url.pathname === '/api/move-in' && req.method === 'POST') return await moveIn(req, res);
    if (/^\/api\/box\/(?:connect|back)$/.test(url.pathname)) return await boxDoor(req, res, url);
  } catch (e) {
    console.error(url.pathname, e.message);
    return say(res, 500, 'That did not work. Try again in a moment.');
  }
  if (req.method === 'GET') {
    if (SHARED[url.pathname]) mayKeep(res, SHARED[url.pathname]);
    else if (!url.pathname.startsWith('/api/')) mayKeep(res, 3600);
  }
  // The answer has to be on its way before the host puts her back to sleep.
  await new Promise(done => {
    res.on('close', done);
    server.emit('request', req, res);
  });
}
