// All outside calls go through the Sprites gateway. This process never holds a key.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { SYSTEM, SCHEMA, userPrompt, validate, HAGGLE_SYSTEM, HAGGLE_SCHEMA, hagglePrompt } from './show.js';
import { triage } from './safety.js';
const run = promisify(execFile);
const TTL = 60_000;
const cache = new Map();

// Groq has no connector of its own, so it comes through Fly's Custom API connector.
const FIND = { groq: 'api.groq.com' };
const fits = (c, provider) => FIND[provider] ? c?.provider === 'custom_api' && JSON.stringify(c).includes(FIND[provider]) : c?.provider === provider;
async function lookUp(provider) {
  let url = null;
  try {
    const { stdout } = await run('sprite-env', ['connectors', 'find', FIND[provider] || provider], { timeout: 8000 });
    const j = JSON.parse(stdout);
    if (j.match === 'connected' && fits(j.connector, provider)) url = j.connector.gateway_base_url;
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
export const warmUp = () => Promise.all(['gemini', 'groq', 'deepgram', 'box'].map(gateway));

const rest = new Map(); // provider -> time until which we leave it alone after a refusal
const resting = p => (rest.get(p) || 0) > Date.now();
async function call(provider, path, init, ms, key = provider) { // key: what to leave alone after a refusal (Google counts each model separately)
  if (provider !== 'gemini' && resting(key)) throw new Error(`${key} is resting`); // writers are put in order by ask() instead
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
export const MODELS = (process.env.GEMINI_MODELS || 'gemini-3.5-flash-lite,gemini-3.1-flash-lite').split(',');
const REFUSED = new Set(['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII']);
async function gemini(model, system, prompt, schema, ms) {
  const r = await call('gemini', `/v1beta/models/${model}:generateContent`, { method: 'POST', headers: json, body: JSON.stringify({
    systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 1, maxOutputTokens: 1400, responseMimeType: 'application/json', responseJsonSchema: schema } }) }, ms, model);
  const j = await r.json(), c = j.candidates?.[0];
  // Google refuses to answer some messages. That is not an outage: treat it as someone who may need help, never as a cue for a joke.
  if (j.promptFeedback?.blockReason || REFUSED.has(c?.finishReason)) return '{"mode":"stop_self"}';
  return c?.content?.parts?.map(p => p.text || '').join('') || '';
}

async function groq(system, prompt, _schema, ms) {
  const r = await call('groq', '/openai/v1/chat/completions', { method: 'POST', headers: json, body: JSON.stringify({
    model: 'openai/gpt-oss-120b', temperature: 1, max_completion_tokens: 2400, reasoning_effort: 'low', response_format: { type: 'json_object' },
    messages: [{ role: 'system', content: system + '\nReturn one JSON object only, with the fields described.' }, { role: 'user', content: prompt }] }) }, ms);
  return (await r.json()).choices?.[0]?.message?.content || '';
}
const WRITERS = [...MODELS.map(m => [m, (...a) => gemini(m, ...a)]), ['groq', groq]];
const HEAD_START = 2300; // a slow writer gets company: the next one starts, and the first good answer wins

export function race(writers, { check = () => {}, headStart = HEAD_START } = {}) {
  return new Promise((resolve, reject) => {
    let next = 0, open = 0, timer; const failed = [];
    const start = () => {
      clearTimeout(timer);
      if (next >= writers.length) { if (!open) reject(new Error(failed.join('; ') || 'no writer connected')); return; }
      const [by, fn] = writers[next++]; open++;
      timer = setTimeout(start, headStart);
      Promise.resolve().then(fn).then(raw => { if (!raw) throw new Error(`${by} said nothing`); check(raw); clearTimeout(timer); resolve({ raw, by }); })
        .catch(e => { failed.push(`${by}: ${e.message}`); open--; start(); });
    };
    start();
  });
}
// A writer that just refused or stalled goes to the back of the queue. It is still asked if the others fail, because a prewritten show is the last resort.
const inOrder = all => [...all.filter(([by]) => !resting(by)), ...all.filter(([by]) => resting(by))];
export const ask = (system, prompt, schema, { ms = 6000, check } = {}) => race(inOrder(WRITERS).map(([by, fn]) => [by, () => fn(system, prompt, schema, ms)]), { check });
export const writer = (task, skips, last) => ask(SYSTEM, userPrompt(task, skips, last), SCHEMA, { check: raw => validate(raw, triage(task), task) });
export const answer = (task, excuse, each, held) => ask(HAGGLE_SYSTEM, hagglePrompt(task, excuse, each, held), HAGGLE_SCHEMA, { ms: 5000 });

// What the caller said, as words. The sound itself is passed on and dropped: nothing is kept here.
export async function hear(sound, type) {
  const r = await call('deepgram', '/v1/listen?model=nova-3&smart_format=true&language=multi&mip_opt_out=true', { method: 'POST', headers: { 'content-type': type }, body: sound }, 9000, 'deepgram-ears');
  return (await r.json()).results?.channels?.[0]?.alternatives?.[0]?.transcript || '';
}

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
