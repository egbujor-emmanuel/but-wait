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
export const warmUp = () => Promise.all(['gemini', 'deepgram', 'box'].map(gateway));

const rest = new Map(); // provider -> time until which we leave it alone after a refusal
const resting = p => (rest.get(p) || 0) > Date.now();
async function call(provider, path, init, ms, key = provider) { // key: what to leave alone after a refusal (Google counts each model separately)
  if (resting(key)) throw new Error(`${key} is resting`);
  const base = await gateway(provider);
  if (!base) throw new Error(`${provider} not connected`);
  let r;
  try { r = await fetch(base.replace(/\/$/, '') + path, { ...init, signal: AbortSignal.timeout(ms) }); }
  catch (e) { rest.set(key, Date.now() + 20_000); throw e; } // slow or unreachable: the next viewers should not wait for it too
  if (!r.ok) {
    if ([401, 402, 403, 429, 503].includes(r.status)) rest.set(key, Date.now() + ([429, 503].includes(r.status) ? 20_000 : 300_000));
    throw new Error(`${key} answered ${r.status}`);
  }
  return r;
}
const json = { 'content-type': 'application/json' };

// Two writers, each with its own free allowance. If both are out, the house reel plays.
export const MODELS = (process.env.GEMINI_MODELS || 'gemini-3.1-flash-lite,gemini-3.5-flash-lite').split(',');
async function gemini(model, system, prompt, schema, ms) {
  const r = await call('gemini', `/v1beta/models/${model}:generateContent`, { method: 'POST', headers: json, body: JSON.stringify({
    systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 1, maxOutputTokens: 1400, responseMimeType: 'application/json', responseJsonSchema: schema } }) }, ms, model);
  return (await r.json()).candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
}

export async function ask(system, prompt, schema, ms = 4500) {
  let last = new Error('no writer connected');
  for (const model of MODELS) {
    try { const raw = await gemini(model, system, prompt, schema, ms); if (raw) return { raw, by: model }; } catch (e) { last = e; }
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
  const [g, d, b] = await Promise.all(['gemini', 'deepgram', 'box'].map(async p => Boolean(await gateway(p)) && !resting(p)));
  return { writer: g && MODELS.find(m => !resting(m)) || 'house reel', voice: d ? 'deepgram' : 'words on screen', box: b };
}
