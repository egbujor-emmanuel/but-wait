// All outside calls go through the Sprites gateway. This process never holds a key.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { SYSTEM, SCHEMA, userPrompt } from './show.js';
const run = promisify(execFile);
const TTL = 60_000;
const cache = new Map();

async function lookUp(provider) {
  let url = null;
  try {
    const { stdout } = await run('sprite-env', ['connectors', 'find', provider], { timeout: 8000 });
    const j = JSON.parse(stdout);
    if (j.match === 'connected' && j.connector?.provider === provider) url = j.connector.gateway_base_url;
  } catch { url = cache.get(provider)?.url ?? null; } // not on a Sprite, or the lookup is down: keep what we knew
  cache.set(provider, { url, at: Date.now() });
  return url;
}
const looking = new Map();
export async function gateway(provider) {
  if (process.env.BUTWAIT_OFF?.split(',').includes(provider)) return null; // used by the outage tests
  const hit = cache.get(provider);
  if (hit && Date.now() - hit.at < TTL) return hit.url;
  if (!looking.has(provider)) looking.set(provider, lookUp(provider).finally(() => looking.delete(provider)));
  return hit ? hit.url : looking.get(provider); // a viewer never waits for a refresh
}
export const warmUp = () => Promise.all(['gemini', 'cerebras', 'deepgram', 'box'].map(gateway));

const rest = new Map(); // provider -> time until which we leave it alone after a refusal
const resting = p => (rest.get(p) || 0) > Date.now();
async function call(provider, path, init, ms) {
  if (resting(provider)) throw new Error(`${provider} is resting`);
  const base = await gateway(provider);
  if (!base) throw new Error(`${provider} not connected`);
  let r;
  try { r = await fetch(base.replace(/\/$/, '') + path, { ...init, signal: AbortSignal.timeout(ms) }); }
  catch (e) { rest.set(provider, Date.now() + 20_000); throw e; } // slow or unreachable: the next viewers should not wait for it too
  if (!r.ok) {
    if ([401, 402, 403, 429].includes(r.status)) rest.set(provider, Date.now() + (r.status === 429 ? 20_000 : 300_000));
    throw new Error(`${provider} answered ${r.status}`);
  }
  return r;
}
const json = { 'content-type': 'application/json' };

export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';
export const CEREBRAS_MODEL = process.env.CEREBRAS_MODEL || 'gpt-oss-120b';

async function gemini(system, prompt, schema, ms) {
  const r = await call('gemini', `/v1beta/models/${GEMINI_MODEL}:generateContent`, { method: 'POST', headers: json, body: JSON.stringify({
    systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 1, maxOutputTokens: 1400, responseMimeType: 'application/json', responseJsonSchema: schema } }) }, ms);
  return (await r.json()).candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
}
async function cerebras(system, prompt, _schema, ms) {
  const r = await call('cerebras', '/v1/chat/completions', { method: 'POST', headers: json, body: JSON.stringify({
    model: CEREBRAS_MODEL, temperature: 1, max_completion_tokens: 2400, reasoning_effort: 'low', response_format: { type: 'json_object' },
    messages: [{ role: 'system', content: system + '\nReturn one JSON object only. "gift" is an object with "title" and "body".' }, { role: 'user', content: prompt }] }) }, ms);
  return (await r.json()).choices?.[0]?.message?.content || '';
}
const WRITERS = [['gemini', gemini], ['cerebras', cerebras]];

export async function ask(system, prompt, schema, ms = 4500) {
  let last = new Error('no writer connected');
  for (const [by, fn] of WRITERS) {
    try { const raw = await fn(system, prompt, schema, ms); if (raw) return { raw, by }; } catch (e) { last = e; }
  }
  throw last;
}
export const writer = (task, skips) => ask(SYSTEM, userPrompt(task, skips), SCHEMA);

export async function speak(text, voice) {
  const r = await call('deepgram', `/v1/speak?model=${voice}&encoding=mp3`, { method: 'POST', headers: json, body: JSON.stringify({ text }) }, 9000);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 500) throw new Error('empty audio');
  return buf;
}

export async function saveToBox(name, text) {
  const form = new FormData();
  form.set('attributes', JSON.stringify({ name, parent: { id: '0' } }));
  form.set('file', new Blob([text], { type: 'text/plain' }), name);
  await call('box', '/2.0/files/content', { method: 'POST', body: form }, 12_000);
}
export async function status() {
  const [g, c, d, b] = await Promise.all(['gemini', 'cerebras', 'deepgram', 'box'].map(async p => Boolean(await gateway(p)) && !resting(p)));
  return { writer: g ? 'gemini' : c ? 'cerebras' : 'house reel', voice: d ? 'deepgram' : 'words on screen', box: b };
}
