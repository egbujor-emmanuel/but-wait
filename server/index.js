import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { randomUUID } from 'node:crypto';
import { makeShow, cleanTask } from './show.js';
import { writer, status, warmUp } from './connectors.js';
import { audio } from './voice.js';
import { parts, voiceFor, LINES } from './lines.js';
import * as store from './store.js';
import { nightShift, prepare } from './night.js';
import { choose } from './choose.js';

const PUBLIC = join(import.meta.dirname, '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.mp3': 'audio/mpeg' };
const HEAD = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'permissions-policy': 'camera=(), geolocation=(), microphone=()',
  'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'" };

// Shows live here only so their voice lines can be played back. Visitors' tasks are never written to disk.
const onAir = new Map();
function air(show, id = randomUUID()) { onAir.set(id, { lang: show.lang, lines: parts(show) }); if (onAir.size > 300) onAir.delete(onAir.keys().next().value); return { id, ...show }; }

const hits = new Map(); let today = { day: '', shows: 0, voice: 0, sound: 0 };
const LIMIT = { perMinute: 12, shows: Number(process.env.MAX_SHOWS || 400), voice: Number(process.env.MAX_VOICE || 1200), sound: 5000 };
const OUTCOMES = ['player', 'graph', 'blocked', 'nofile', 'muted'], DEVICES = ['iphone', 'android', 'windows', 'mac', 'other'];
function allow(req, kind) { // over the limit nobody is turned away: they get the house reel and the browser voice
  const day = new Date().toISOString().slice(0, 10); if (today.day !== day) today = { day, shows: 0, voice: 0, sound: 0 };
  if (today[kind] >= LIMIT[kind]) return false;
  const ip = String(req.headers['fly-client-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0] + kind, now = Date.now();
  const max = kind === 'voice' ? LIMIT.perMinute * 5 : LIMIT.perMinute, recent = (hits.get(ip) || []).filter(t => now - t < 60_000);
  if (hits.size > 5000) hits.clear();
  if (recent.length >= max) return false;
  hits.set(ip, [...recent, now]); today[kind]++; return true;
}
const send = (res, code, body, headers = {}) => { res.writeHead(code, { ...HEAD, 'cache-control': 'no-store', ...(Buffer.isBuffer(body) ? {} : { 'content-type': 'application/json; charset=utf-8' }), ...headers }); res.end(Buffer.isBuffer(body) ? body : body === null ? undefined : JSON.stringify(body)); };
async function body(req) { let s = ''; for await (const c of req) { s += c; if (s.length > 8000) throw Object.assign(new Error('too long'), { code: 413 }); } try { return s ? JSON.parse(s) : {}; } catch { throw Object.assign(new Error('not JSON'), { code: 400 }); } }
const cookie = req => /(?:^|;\s*)owner=([^;]+)/.exec(req.headers.cookie || '')?.[1];

// The visitor's half of the API can be called from the backup address. It uses no cookies; the owner's half stays same-site.
const OPEN = new Set(['/api/health', '/api/pitch', '/api/night', '/api/voice', '/api/log', '/api/sound']);
async function api(req, res, url) {
  const p = url.pathname, m = req.method;
  if (OPEN.has(p)) res.setHeader('access-control-allow-origin', '*');
  if (m === 'OPTIONS' && OPEN.has(p)) return send(res, 204, null, { 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' });
  if (p === '/api/health') return send(res, 200, { ok: true, ...(await status()) });
  if (p === '/api/pitch' && m === 'POST') { const b = await body(req); return send(res, 200, air(await makeShow(b.task, { skips: Math.min(9, Math.max(0, b.skips | 0)), writer: allow(req, 'shows') ? writer : null }))); }
  if (p === '/api/night' && m === 'POST') { // the night shift, on a visitor's own list
    const b = await body(req), now = Date.now();
    const tasks = (Array.isArray(b.tasks) ? b.tasks : []).slice(0, 8).map((t, i) => ({ id: i, text: cleanTask(t?.text), skips: Math.min(9, Math.max(0, t?.skips | 0)), added: now - Math.min(365, Math.max(0, Number(t?.days) || 0)) * 86_400_000, status: 'waiting', show: null })).filter(t => t.text);
    const pick = choose(tasks, now); if (!pick) return send(res, 400, { error: 'Put at least one thing on the list first.' });
    const ok = allow(req, 'shows'), { show, steps } = await prepare(pick.task.text, pick.task.skips, ok ? {} : { write: null });
    return send(res, 200, { picked: pick.task.id, why: pick.why, steps, show: air(show) });
  }
  if (p === '/api/voice') {
    const line = url.searchParams.get('line'), id = url.searchParams.get('id'), part = url.searchParams.get('part'), seg = onAir.get(id);
    const text = line ? Object.hasOwn(LINES, line) && LINES[line][url.searchParams.get('n') | 0] : seg && Object.hasOwn(seg.lines, part) && seg.lines[part], voice = voiceFor(line ? 'line' : part, seg?.lang);
    if (!text) return send(res, 404, { error: 'That line is off air.' });
    if (!voice || !allow(req, 'voice')) return send(res, 204, null);
    const t0 = Date.now(), note = r => console.log(`voice ${line || part} ${r} ${Date.now() - t0}ms`);
    try { const buf = await audio(text, { keep: Boolean(line), voice }); note('ok'); return send(res, 200, buf, { 'content-type': 'audio/mpeg', 'cache-control': 'private, max-age=3600' }); } catch (e) { note(e.message); return send(res, 204, null); }
  }
  if (p === '/api/sound' && m === 'POST') { // did her voice play, and on what kind of device: nothing else is noted
    const b = await body(req); if (OUTCOMES.includes(b.outcome) && DEVICES.includes(b.device) && allow(req, 'sound')) console.log(`sound ${b.outcome} ${b.device}`); return send(res, 200, { ok: true });
  }
  if (p === '/api/log') { const s = await store.read(); return send(res, 200, { nights: s.log.slice(-30).reverse(), waiting: s.tasks.filter(t => t.status === 'waiting').length, sold: s.tasks.filter(t => t.status !== 'waiting').length }); }
  if (p === '/api/owner/sign-in' && m === 'POST') { const { key } = await body(req); if (!(await store.isOwner(key))) return send(res, 401, { error: "That key doesn't open this channel." }); return send(res, 200, { ok: true }, { 'set-cookie': `owner=${encodeURIComponent(key)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=2592000` }); }
  if (p.startsWith('/api/owner')) {
    if (!(await store.isOwner(decodeURIComponent(cookie(req) || '')))) return send(res, 401, { error: 'Owner only.' });
    if (m === 'POST') { const b = await body(req), act = p.split('/')[3];
      if (act === 'add') { if (!cleanTask(b.text)) return send(res, 400, { error: 'Type a task first.' }); await store.add(b.text); }
      else if (act === 'night') await nightShift({ force: true });
      else if (['buy', 'skip', 'done', 'remove'].includes(act)) await store[act](String(b.id));
      else return send(res, 404, { error: 'No such button.' }); }
    const s = await store.read(); return send(res, 200, { tasks: s.tasks.map(t => ({ ...t, show: t.show ? air(t.show, t.id) : null })), log: s.log.slice(-10).reverse() });
  }
  return send(res, 404, { error: 'Nothing on this channel.' });
}
async function files(req, res, url) {
  let p; try { p = normalize(decodeURIComponent(url.pathname)).replace(/^[/\\]+/, ''); } catch { return send(res, 400, { error: 'Bad address.' }); }
  if (!p || p === 'my-channel') p = 'index.html'; else if (!extname(p)) p += '.html';
  // The house reel is also sent to the browser, so a show can start even if this server stops answering.
  const reel = /^house[\\/](house|safety|show|lines|choose)\.js$/.exec(p);
  const f = reel ? join(import.meta.dirname, reel[1] + '.js') : join(PUBLIC, p); if (!reel && !f.startsWith(PUBLIC)) return send(res, 404, { error: 'Not found.' });
  try { if (!(await stat(f)).isFile()) throw 0; const long = /[\\/]?(fonts|vendor|voice)[\\/]/.test(p); send(res, 200, req.method === 'HEAD' ? Buffer.alloc(0) : await readFile(f), { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': long ? 'public, max-age=604800' : 'no-cache' }); }
  catch { send(res, 404, { error: 'Nothing on this channel.' }); }
}
export const server = http.createServer(async (req, res) => {
  try { const url = new URL(req.url, 'http://x'); await (url.pathname.startsWith('/api/') ? api : files)(req, res, url); }
  catch (e) { if (!e.code || typeof e.code !== 'number') console.error(e); if (!res.headersSent) send(res, typeof e.code === 'number' ? e.code : 500, { error: 'Something fell off the set. Try again.' }); }
});
if (process.argv[1] === import.meta.filename) server.listen(Number(process.env.PORT || 8080), '0.0.0.0', () => { console.log('on air'); warmUp(); });
