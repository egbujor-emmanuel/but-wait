import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { makeShow, makeHaggle, cleanTask, quietShow } from './show.js';
import { cleanPaper } from './paper.js';
import { writer, answer, hear, readPaper, ownersBox, status, warmUp } from './connectors.js';
import { audio, kept, recorded } from './voice.js';
import { parts, voiceFor, recording, script, LINES } from './lines.js';
import * as store from './store.js';
import { nightShift } from './night.js';
import { prepare } from './prepare.js';
import { choose } from './choose.js';
import * as guests from './guests.js';
import { triage, isStop, STOP } from './safety.js';
import { seal, unseal } from './seal.js';

const PUBLIC = join(import.meta.dirname, '..', 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg',
};
// What watches over the page's first seconds is sent inside the page, so it can't go missing. It is the only script the page may carry itself.
const START = (await readFile(join(PUBLIC, 'start.js'), 'utf8')).replace(/\r\n/g, '\n'),
  START_TAG = '<script src="/start.js"></script>';
const HEAD = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), geolocation=(), microphone=(self)',
  'content-security-policy': [
    "default-src 'self'",
    `script-src 'self' 'sha256-${createHash('sha256').update(START).digest('base64')}'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join('; '),
};

const zip = promisify(gzip),
  ZIPS = /^(text\/|application\/(json|manifest)|image\/svg)/;

// Shows live here only so their voice lines can be played back. A visitor's task is written to disk only if they leave it with her overnight.
const onAir = new Map(),
  MOST_ON_AIR = 2000; // more than a day's allowance of shows and haggles, so nobody can push somebody else's off the air
const SECRET = process.env.CHANNEL_SECRET; // set where several machines serve one channel
const hold = (id, lang, lines, stored = !SECRET) => {
  if (SECRET) return seal({ lang, lines, stored }, SECRET);
  onAir.set(id, { lang, lines, stored });
  if (onAir.size > MOST_ON_AIR) onAir.delete(onAir.keys().next().value);
  return id;
};
/** A show on its way to a page. The house reel plays from its own recordings, so its lines are not kept here. */
const air = (show, id = randomUUID(), stored) => ({ id: show.source === 'house' ? id : hold(id, show.lang, parts(show), stored), ...show });

// Each kind of call has an allowance: for everyone in a day, for one person in a day, and for one person in a minute.
const LIMIT = {
  shows: [Number(process.env.MAX_SHOWS || 500), 40, 10],
  haggles: [600, 60, 12],
  voice: [Number(process.env.MAX_VOICE || 3500), 400, 60],
  calls: [400, 40, 8],
  papers: [300, 30, 6],
  sound: [5000, 60, 20],
  left: [80, 4, 3],
  looks: [100_000, 300, 40],
};
const READABLE = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf', 'text/plain']);
const MOST_PAPER = 6_000_000;
const OUTCOMES = ['player', 'graph', 'blocked', 'nofile', 'muted'],
  DEVICES = ['iphone', 'android', 'windows', 'mac', 'other'];
let day = '',
  used = {},
  people = new Map();
const person = req =>
  String(
    req.headers['fly-client-ip'] ||
      String(req.headers['x-forwarded-for'] || '')
        .split(',')
        .pop()
        .trim() ||
      req.socket.remoteAddress,
  );
function left(kind) {
  const d = new Date().toISOString().slice(0, 10);
  if (d !== day) {
    day = d;
    used = {};
    people = new Map();
  }
  return LIMIT[kind][0] - (used[kind] || 0);
}
function allow(req, kind, cost = 1) {
  // over the limit nobody is turned away: they get the house reel, which has its own recorded voice
  const [, daily, minute] = LIMIT[kind],
    who = `${person(req)} ${kind}`,
    now = Date.now();
  if (left(kind) < cost) return false;
  const mine = people.get(who) || { total: 0, recent: [] },
    recent = mine.recent.filter(t => now - t < 60_000);
  if (mine.total + cost > daily || recent.length >= minute) return false;
  if (people.size > 20_000) people = new Map();
  people.set(who, { total: mine.total + cost, recent: [...recent, now] });
  used = { ...used, [kind]: (used[kind] || 0) + cost };
  return true;
}
export const allowed = allow;
const mayWrite = (req, cost) => left('voice') >= 6 && allow(req, 'shows', cost); // a new show she has no voice left for would be worse than a recorded one
const send = (res, code, body, headers = {}) => {
  if (res.headersSent) return;
  res.writeHead(code, {
    ...HEAD,
    'cache-control': 'no-store',
    ...(Buffer.isBuffer(body) ? {} : { 'content-type': 'application/json; charset=utf-8' }),
    ...headers,
  });
  res.end(Buffer.isBuffer(body) ? body : body === null ? undefined : JSON.stringify(body));
};
const oops = (code, text) => Object.assign(new Error(text), { code });
async function bytes(req, max) {
  if (Number(req.headers['content-length']) > max) throw oops(413, 'too long'); // said before it is sent, not half way through
  const all = [];
  let n = 0;
  for await (const c of req) {
    n += c.length;
    if (n > max) throw oops(413, 'too long');
    all.push(c);
  }
  return Buffer.concat(all);
}
async function body(req, max = 24_000) {
  const s = (await bytes(req, max)).toString('utf8');
  let j;
  try {
    j = s ? JSON.parse(s) : {};
  } catch {
    throw oops(400, 'not JSON');
  }
  if (!j || typeof j !== 'object' || Array.isArray(j)) throw oops(400, 'not an object');
  return j;
}
const cookie = req => {
  try {
    return decodeURIComponent(/(?:^|;\s*)owner=([^;]+)/.exec(req.headers.cookie || '')?.[1] || '');
  } catch {
    return '';
  }
};
const count = (n, max) => Math.min(max, Math.max(0, n | 0));
const shown = b => ({ paper: cleanPaper(b?.paper), soft: b?.soft === true, looks: count(b?.looks, 2) }); // looks: how many readers could read it

let dress = html => html;
/** A copy of the channel may say on its page that it is one. @param {(html: string) => string} how */
export const dressed = how => {
  dress = how;
};
const NEWS = 5000; // how long this machine may not have heard of a new night
let episode = { at: 0, files: new Set(), asked: 0 };
async function lastNight() {
  // the open show, with the names of its recordings
  episode = { ...episode, asked: Date.now() };
  const { episodes = [] } = await store.read(),
    e = episodes.filter(x => x.trigger === 'schedule').at(-1); // one we started ourselves is not last night's work
  if (!e) return null;
  const voices = {};
  for (const [part, text] of Object.entries(parts(e.show))) {
    const v = voiceFor(part, e.show.lang);
    if (v) {
      const f = await recording(text, v);
      if (await kept(f)) voices[part] = f;
    }
  }
  episode = { at: e.at, files: new Set(Object.values(voices)), asked: Date.now() };
  return { at: e.at, task: e.task, show: e.show, caught: e.caught || [], steps: e.steps || [], voices };
}

// One task left with her overnight. The key comes in the body, never in an address, so it can't end up in a log.
const KEY = /^[\w-]{22}$/;
const place = g => ({
  task: g.task,
  paper: g.paper || '',
  soft: Boolean(g.soft),
  looks: g.looks || 0,
  added: g.added,
  until: g.added + guests.KEPT_DAYS * 86_400_000,
  skips: g.skips,
  made: g.made && g.show ? g.made : 0,
  how: g.how || '',
  steps: g.steps,
  caught: g.caught,
  show: g.show ? air(g.show, `left-${g.h.slice(0, 32)}`) : null,
});
async function tonight(req, res, act) {
  const b = await body(req);
  if (!act) {
    const task = cleanTask(b.task),
      kind = triage(task);
    if (!task) return send(res, 400, { error: 'Type a task first.' });
    if (isStop(kind)) return send(res, 200, { mode: 'stop', task, ...STOP[kind] });
    const key =
      allow(req, 'left') && (await guests.leave({ task, skips: count(b.skips, 9), last: String(b.last || '').slice(0, 420), ...shown(b) }));
    return key
      ? send(res, 200, { key, ...place(await guests.find(key)) })
      : send(res, 429, { error: 'Her hands are full tonight. Your list is safe here, so try again tomorrow.' });
  }
  if (!KEY.test(b.key)) return send(res, 404, { error: 'gone' });
  // Too many knocks is not the same as gone, and a task can always be taken back.
  if (act !== 'forget' && !allow(req, 'looks')) return send(res, 429, { error: 'Give her a minute, then try again.' });
  let g = await guests.find(b.key);
  if (!g) return send(res, 404, { error: 'gone' });
  if (act === 'forget') {
    await guests.forget(b.key);
    return send(res, 200, { ok: true });
  }
  if (act === 'skip') await guests.skip(b.key);
  let busy = false;
  if (act === 'wake' && !g.show) {
    const did = await prepare(g.task, g.skips, {
      last: g.last,
      paper: g.paper,
      soft: g.soft,
      ...(mayWrite(req, 3) ? {} : { write: null }),
    });
    busy = Boolean(did.shelf); // nothing prewritten is passed off as her work on this one
    if (!busy) await guests.finish(g.h, g.skips, did, 'woken');
  }
  g = await guests.find(b.key);
  return g ? send(res, 200, { ...place(g), busy }) : send(res, 404, { error: 'gone' });
}

async function api(req, res, url) {
  const p = url.pathname,
    m = req.method;
  if (p === '/api/health') return send(res, 200, { ok: true, ...(await status()) });
  if (p === '/api/pitch' && m === 'POST') {
    const b = await body(req);
    return send(
      res,
      200,
      air(
        await makeShow(b.task, {
          skips: count(b.skips, 9),
          last: String(b.last || '').slice(0, 420),
          ...shown(b),
          writer: mayWrite(req) ? writer : null,
        }),
      ),
    );
  }
  if (p === '/api/haggle' && m === 'POST') {
    const b = await body(req),
      h = await makeHaggle(
        {
          task: b.task,
          excuse: b.excuse,
          each: count(b.each, 30),
          round: count(b.round, 9),
          lang: /^[a-z]{2}$/.test(b.lang) ? b.lang : 'en',
          first: cleanTask(b.first),
        },
        { answer: left('voice') >= 2 && allow(req, 'haggles') ? answer : null },
      );
    return send(
      res,
      200,
      h.mode === 'stop' || h.source === 'house'
        ? h
        : {
            id: hold(randomUUID(), h.lang, {
              haggle: h.line,
              first: h.mode === 'gentle' ? h.first : `${script(h.lang).first} ${h.first}`.trim(),
            }),
            ...h,
          },
    );
  }
  if (p === '/api/call' && m === 'POST') {
    // the caller's voice, turned into words and dropped
    const type = String(req.headers['content-type'] || '').split(';')[0];
    if (!/^audio\/[\w.+-]+$/.test(type)) return send(res, 400, { error: 'That was not a sound.' });
    if (!allow(req, 'calls')) return send(res, 200, { text: '' }); // before the sound is taken in, not after
    const sound = await bytes(req, 1_500_000);
    if (sound.length < 800) return send(res, 200, { text: '' });
    try {
      return send(res, 200, { text: cleanTask(await hear(sound, type)) });
    } catch (e) {
      console.warn('could not hear the caller:', e.message);
      return send(res, 200, { text: '' });
    }
  }
  if (p === '/api/read' && m === 'POST') {
    // a picture, a PDF or some text, read twice and dropped: only the words on it go back to the page
    const type = String(req.headers['content-type'] || '')
      .split(';')[0]
      .toLowerCase();
    if (!READABLE.has(type)) return send(res, 415, { error: 'She can read photos, PDFs and plain text.' });
    if (Number(req.headers['content-length']) > MOST_PAPER) return send(res, 413, { error: 'That file is too big for her.' });
    if (!allow(req, 'papers')) return send(res, 200, { busy: true }); // before a large file is taken in, not after
    const file = await bytes(req, MOST_PAPER);
    if (file.length < 20) return send(res, 200, { unread: true });
    try {
      const r = await readPaper(file, type),
        kind = triage(r.task || '');
      if (r.mode === 'stop' || isStop(kind)) return send(res, 200, { mode: 'stop', task: '', ...STOP[r.why || kind] });
      if (r.mode === 'unread') return send(res, 200, { unread: true, soft: r.soft });
      const quiet = r.mode === 'quiet' || kind === 'quiet';
      const { task, what, facts, paper, looks } = r;
      return send(res, 200, {
        task,
        what,
        facts,
        paper,
        looks,
        soft: quiet || r.mode === 'gentle',
        ...(quiet ? { show: air(quietShow(task || what)) } : {}),
      });
    } catch (e) {
      console.warn('could not read it:', e.message);
      return send(res, 200, { busy: true });
    }
  }
  if (p === '/api/night' && m === 'POST') {
    // the night shift, on a visitor's own list
    const b = await body(req, 120_000),
      now = Date.now();
    const tasks = (Array.isArray(b.tasks) ? b.tasks : [])
      .slice(0, 8)
      .map((t, i) => ({
        id: i,
        text: cleanTask(t?.text),
        last: String(t?.last || '').slice(0, 420),
        ...shown(t),
        skips: count(t?.skips, 9),
        added: now - Math.min(365, Math.max(0, Number(t?.days) || 0)) * 86_400_000,
        status: 'waiting',
        show: null,
      }))
      .filter(t => t.text);
    const pick = choose(tasks, now);
    if (!pick) return send(res, 400, { error: 'Put at least one thing on the list first.' });
    const { show, steps, caught } = await prepare(pick.task.text, pick.task.skips, {
      last: pick.task.last,
      paper: pick.task.paper,
      soft: pick.task.soft,
      ...(mayWrite(req, 3) ? {} : { write: null }),
    }); // it may ask the AI three times
    return send(res, 200, { picked: pick.task.id, why: pick.why, steps, caught, show: air(show) });
  }
  if (/^\/api\/tonight(?:\/(?:look|wake|skip|forget))?$/.test(p) && m === 'POST') return tonight(req, res, p.split('/')[3]);
  if (p === '/api/voice') {
    const line = url.searchParams.get('line'),
      id = url.searchParams.get('id'),
      part = url.searchParams.get('part'),
      seg = SECRET ? unseal(id, SECRET) : onAir.get(id);
    const text = line
        ? Object.hasOwn(LINES, line) && LINES[line][url.searchParams.get('n') | 0]
        : seg && Object.hasOwn(seg.lines, part) && seg.lines[part],
      voice = voiceFor(line ? 'line' : part, seg?.lang);
    if (!text) return send(res, 404, { error: 'That line is off air.' });
    if (!voice || !allow(req, 'voice')) return send(res, 204, null);
    const t0 = Date.now(),
      note = r => console.log(`voice ${line || part} ${r} ${Date.now() - t0}ms`);
    try {
      const buf = await audio(text, { keep: Boolean(line), stored: seg?.stored, voice });
      note('ok');
      return send(res, 200, buf, { 'content-type': 'audio/mpeg', 'cache-control': 'private, max-age=3600' });
    } catch (e) {
      note(e.message);
      return send(res, 204, null);
    }
  }
  if (p === '/api/sound' && m === 'POST') {
    // did her voice play, and on what kind of device: nothing else is noted
    const b = await body(req);
    if (OUTCOMES.includes(b.outcome) && DEVICES.includes(b.device) && allow(req, 'sound')) console.log(`sound ${b.outcome} ${b.device}`);
    return send(res, 200, { ok: true });
  }
  if (p === '/api/episode') return send(res, 200, { episode: await lastNight() });
  if (p === '/api/log') {
    const s = await store.read(); // only nights that started by themselves: pressing the button is not a night
    return send(res, 200, {
      nights: s.log
        .filter(n => n.trigger === 'schedule')
        .slice(-30)
        .reverse(),
      waiting: s.tasks.filter(t => t.status === 'waiting').length,
      sold: s.tasks.filter(t => t.status !== 'waiting').length,
    });
  }
  if (p === '/api/owner/sign-in' && m === 'POST') {
    const { key } = await body(req);
    if (!(await store.isOwner(key))) return send(res, 401, { error: "That key doesn't open this channel." });
    return send(
      res,
      200,
      { ok: true },
      { 'set-cookie': `owner=${encodeURIComponent(key)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=2592000` },
    );
  }
  if (p.startsWith('/api/owner')) {
    if (!(await store.isOwner(cookie(req)))) return send(res, 401, { error: 'Owner only.' });
    if (m === 'POST') {
      const b = await body(req),
        act = p.split('/')[3];
      if (act === 'add') {
        if (!cleanTask(b.text)) return send(res, 400, { error: 'Type a task first.' });
        await store.add(b.text, shown(b));
      } else if (act === 'night') await nightShift({ force: true, trigger: 'button' });
      else if (['buy', 'skip', 'done', 'remove'].includes(act)) await store[act](String(b.id));
      else return send(res, 404, { error: 'No such button.' });
    }
    const s = await store.read();
    return send(res, 200, {
      tasks: s.tasks.map(t => ({ ...t, show: t.show ? air(t.show, t.id, true) : null })),
      log: s.log.slice(-10).reverse(),
      box: { on: Boolean(await ownersBox()), aside: s.box?.aside || [] },
    });
  }
  return send(res, 404, { error: 'Nothing on this channel.' });
}
async function files(req, res, url) {
  let p;
  try {
    p = normalize(decodeURIComponent(url.pathname)).replace(/^[/\\]+/, '');
  } catch {
    return send(res, 400, { error: 'Bad address.' });
  }
  if (!p || p === 'my-channel') p = 'index.html';
  else if (!extname(p)) p += '.html';
  // The house reel is also sent to the browser, so a show can start even if this server stops answering.
  const reel = /^house[\\/](house|safety|show|lines|choose|chores|paper|figures|json)\.js$/.exec(p);
  const f = reel ? join(import.meta.dirname, reel[1] + '.js') : join(PUBLIC, p);
  if (!reel && !f.startsWith(PUBLIC)) return send(res, 404, { error: 'Not found.' });
  const name = /^voice[\\/]([0-9a-f]{32}\.mp3)$/.exec(p)?.[1];
  try {
    const shipped = await stat(f).then(
      s => s.isFile(),
      () => false,
    );
    if (name && !shipped && !episode.files.has(name) && Date.now() - episode.asked > NEWS) await lastNight();
    let out = episode.files.has(name) ? await recorded(name) : null;
    if (!out && !shipped) throw 0;
    const type = TYPES[extname(f)] || 'application/octet-stream',
      long = /[\\/]?(fonts|vendor|voice)[\\/]/.test(p);
    out ||= await readFile(f);
    if (p === 'index.html') out = Buffer.from(dress(String(out)).replace(START_TAG, () => `<script>${START}</script>`));
    const h = {
      'content-type': type,
      'cache-control': long ? 'public, max-age=604800' : 'no-cache',
      etag: `W/"${createHash('sha256').update(out).digest('base64url').slice(0, 20)}"`,
      vary: 'accept-encoding',
    };
    if (req.headers['if-none-match'] === h.etag) return send(res, 304, null, h);
    if (out.length > 900 && ZIPS.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      out = await zip(out);
      h['content-encoding'] = 'gzip';
    }
    send(res, 200, req.method === 'HEAD' ? Buffer.alloc(0) : out, h);
  } catch {
    send(res, 404, { error: 'Nothing on this channel.' });
  }
}
export const server = http.createServer(async (req, res) => {
  try {
    const url = URL.parse(req.url, 'http://x');
    if (!url) return send(res, 400, { error: 'Bad address.' });
    await (url.pathname.startsWith('/api/') ? api : files)(req, res, url);
  } catch (e) {
    if (!e.code || typeof e.code !== 'number') console.error(e);
    if (!res.headersSent) send(res, typeof e.code === 'number' ? e.code : 500, { error: 'Something fell off the set. Try again.' });
  }
});
if (process.argv[1] === import.meta.filename)
  server.listen(Number(process.env.PORT || 8080), '0.0.0.0', async () => {
    console.log(`on air, port ${server.address().port}`);
    warmUp();
    await store.ownerKey(); // so a new owner finds the key to their channel on the disk
  });
