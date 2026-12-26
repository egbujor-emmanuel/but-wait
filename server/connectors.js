// All outside calls go through the Sprites gateway. This process never holds a key.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { SYSTEM, SCHEMA, userPrompt, validate, HAGGLE_SYSTEM, HAGGLE_SCHEMA, hagglePrompt, readAnswer } from './show.js';
import { triage } from './safety.js';
import { READ, READ_SCHEMA, reading, agree } from './paper.js';
const run = promisify(execFile);
const TTL = 60_000;
const cache = new Map();

// Groq has no connector of its own, so it comes through Fly's Custom API connector.
const FIND = { groq: 'api.groq.com' };
const fits = (c, provider) =>
  FIND[provider] ? c?.provider === 'custom_api' && JSON.stringify(c).includes(FIND[provider]) : c?.provider === provider;
async function lookUp(provider) {
  let url = null;
  try {
    const { stdout } = await run('sprite-env', ['connectors', 'find', FIND[provider] || provider], { timeout: 8000 });
    const j = JSON.parse(stdout);
    if (j.match === 'connected' && fits(j.connector, provider)) url = j.connector.gateway_base_url;
  } catch {
    url = cache.get(provider)?.url ?? null;
  } // not on a Sprite, or the lookup is down: keep what we knew
  cache.set(provider, { url, at: Date.now() });
  return url;
}
const looking = new Map();
export async function gateway(provider) {
  if (process.env.BUTWAIT_OFF?.split(',').includes(provider)) return null; // used by the outage tests
  const hit = cache.get(provider);
  if (hit && Date.now() - hit.at < TTL) return hit.url;
  if (!looking.has(provider))
    looking.set(
      provider,
      lookUp(provider).finally(() => looking.delete(provider)),
    );
  return hit ? hit.url : looking.get(provider); // a viewer never waits for a refresh
}
export const warmUp = () => Promise.all(['gemini', 'groq', 'deepgram', 'box'].map(gateway));

// A refusal often says when to ask again. Before then, asking is a waste of the viewer's time.
export function comeBack(text, now = Date.now()) {
  if (/PerDay/.test(text)) return Infinity;
  const s = Number(/"retryDelay":\s*"([\d.]+)s"/.exec(text)?.[1]);
  return s > 0 ? now + s * 1000 : 0;
}
const rest = new Map(); // provider -> time until which we leave it alone after a refusal
const resting = p => (rest.get(p) || 0) > Date.now();
async function call(provider, path, init, ms, key = provider) {
  // key: what to leave alone after a refusal (Google counts each model separately)
  if (provider !== 'gemini' && resting(key)) throw new Error(`${key} is resting`); // writers are put in order by ask() instead
  const base = await gateway(provider);
  if (!base) throw Object.assign(new Error(`${provider} not connected`), { until: Infinity });
  let r;
  try {
    r = await fetch(base.replace(/\/$/, '') + path, { ...init, signal: AbortSignal.timeout(ms) });
  } catch (e) {
    rest.set(key, Date.now() + 20_000);
    throw e;
  } // slow or unreachable: the next viewers should not wait for it too
  if (!r.ok) {
    const until = r.status === 429 ? comeBack(await r.text().catch(() => '')) : 0;
    if (until) {
      rest.set(key, Math.min(until, Date.now() + 1_800_000)); // ask the others first, and look again in half an hour at the latest
      throw Object.assign(new Error(until === Infinity ? `${key} has done its share for today` : `${key} wants a minute`), { until });
    }
    if ([401, 402, 403, 429, 503].includes(r.status)) rest.set(key, Date.now() + ([429, 503].includes(r.status) ? 20_000 : 300_000));
    throw new Error(`${key} answered ${r.status}`);
  }
  return r;
}
const json = { 'content-type': 'application/json' };

// Each model has its own free allowance, so more models means fewer nights without a writer. The quick ones are asked first while
// somebody is watching. At night nobody is waiting, so the bigger ones write, and they are given time to think.
export const MODELS = (process.env.GEMINI_MODELS || 'gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3-flash-preview').split(',');
const NIGHT_MODELS = (
  process.env.GEMINI_NIGHT_MODELS || 'gemini-3.6-flash,gemini-3.5-flash,gemini-3-flash-preview,gemini-3.5-flash-lite,gemini-3.1-flash-lite'
).split(',');
const thinking = (model, level) => (/lite/.test(model) ? {} : { thinkingConfig: { thinkingLevel: level } });
const REFUSED = new Set(['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII']);
async function gemini(
  model,
  system,
  prompt,
  schema,
  ms,
  think = 'minimal',
  { file, temperature = 1, tokens = think === 'minimal' ? 1400 : 5000 } = {},
) {
  const r = await call(
    'gemini',
    `/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: json,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [...(file ? [{ inlineData: file }] : []), { text: prompt }] }],
        generationConfig: {
          temperature,
          maxOutputTokens: tokens,
          ...thinking(model, think),
          responseMimeType: 'application/json',
          responseJsonSchema: schema,
        },
      }),
    },
    ms,
    model,
  );
  const j = await r.json(),
    c = j.candidates?.[0];
  // Google refuses to answer some messages. That is not an outage: treat it as someone who may need help, never as a cue for a joke.
  if (file && c?.finishReason === 'SPII') return '{"mode":"show","readable":false}'; // somebody's passport is not a cry for help
  if (j.promptFeedback?.blockReason || REFUSED.has(c?.finishReason)) return '{"mode":"stop_self"}';
  return (
    c?.content?.parts
      ?.filter(p => !p.thought)
      .map(p => p.text || '')
      .join('') || ''
  );
}

async function groq(system, prompt, _schema, ms) {
  const r = await call(
    'groq',
    '/openai/v1/chat/completions',
    {
      method: 'POST',
      headers: json,
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b',
        temperature: 1,
        max_completion_tokens: 2400,
        reasoning_effort: 'low',
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system + '\nReturn one JSON object only, with the fields described.' },
          { role: 'user', content: prompt },
        ],
      }),
    },
    ms,
  );
  return (await r.json()).choices?.[0]?.message?.content || '';
}
const WRITERS = [...MODELS.map(m => [m, (...a) => gemini(m, ...a)]), ['groq', groq]];
const NIGHT_WRITERS = NIGHT_MODELS.map(m => [m, (...a) => gemini(m, ...a, 'low')]);
const HEAD_START = 2300; // a slow writer gets company: the next one starts, and the first good answer wins

export function race(writers, { check = () => {}, headStart = HEAD_START } = {}) {
  return new Promise((resolve, reject) => {
    let next = 0,
      open = 0,
      timer,
      soft = false,
      until = Infinity; // the earliest moment any of them is worth asking again
    const failed = [];
    const start = () => {
      clearTimeout(timer);
      if (next >= writers.length) {
        if (!open) reject(Object.assign(new Error(failed.join('; ') || 'no writer connected'), { soft, until }));
        return;
      }
      const [by, fn] = writers[next++];
      open++;
      timer = setTimeout(start, headStart);
      Promise.resolve()
        .then(fn)
        .then(raw => {
          if (!raw) throw new Error(`${by} said nothing`);
          check(raw);
          clearTimeout(timer);
          resolve({ raw, by });
        })
        .catch(e => {
          failed.push(`${by}: ${e.message}`);
          soft ||= Boolean(e.soft);
          until = Math.min(until, e.until || 0);
          open--;
          start();
        });
    };
    start();
  });
}
// A writer that just refused or stalled goes to the back of the queue. It is still asked if the others fail, because a prewritten show is the last resort.
const inOrder = all => [...all.filter(([by]) => !resting(by)), ...all.filter(([by]) => resting(by))];
const wait = ms => new Promise(r => setTimeout(r, ms));
// "Busy" usually lasts a second or two. So a round of refusals is not the end: everyone is asked again for as long as the budget lasts.
// Writers who are done for the day, or want longer than the viewer has, are not waited for.
export async function persist(go, { budget, pause = 1000 }) {
  const end = Date.now() + budget;
  for (;;) {
    try {
      return await go(end - Date.now());
    } catch (e) {
      const again = Math.max(Date.now() + pause, e.until || 0);
      if (e.soft || again + 2500 > end) throw e;
      await wait(again - Date.now());
    }
  }
}
export const ask = (system, prompt, schema, { ms = 6000, budget = 11_000, check } = {}) =>
  persist(
    left =>
      race(
        inOrder(WRITERS).map(([by, fn]) => [by, () => fn(system, prompt, schema, Math.min(ms, left))]),
        { check },
      ),
    { budget },
  );
export const askAtNight = (system, prompt, schema, { check } = {}) =>
  persist(
    () =>
      race(
        inOrder(NIGHT_WRITERS).map(([by, fn]) => [by, () => fn(system, prompt, schema, 40_000)]),
        { check, headStart: 15_000 },
      ),
    { budget: 80_000, pause: 10_000 },
  );

// If one writer finds a task tender and stumbles, the next one doesn't get to joke about it.
const careful = (task, paper) => {
  let soft = false;
  return raw => {
    try {
      const s = validate(raw, triage(task), task, paper);
      if (soft && s.mode === 'show') throw Object.assign(new Error('the writers disagree'), { soft });
    } catch (e) {
      soft ||= Boolean(e.soft);
      throw e;
    }
  };
};
export const writer = (task, skips, last, paper) =>
  ask(SYSTEM, userPrompt(task, skips, last, paper), SCHEMA, { check: careful(task, paper) });
export const patientWriter = (task, skips, last, paper) =>
  ask(SYSTEM, userPrompt(task, skips, last, paper), SCHEMA, { check: careful(task, paper), budget: 20_000 });
export const nightWriter = (task, skips, last, paper) =>
  askAtNight(SYSTEM, userPrompt(task, skips, last, paper), SCHEMA, { check: careful(task, paper) });
export const answer = (task, excuse, each, held) =>
  ask(HAGGLE_SYSTEM, hagglePrompt(task, excuse, each, held), HAGGLE_SCHEMA, {
    ms: 5000,
    budget: 8000,
    check: raw => readAnswer(raw, task, excuse),
  });

/* ---- reading what a viewer holds up: two models look at it separately ---- */
const SECOND_LOOK = 7000; // how long the first reader waits for the second
export function lookTwice(readers, { patience = SECOND_LOOK } = {}) {
  return new Promise((resolve, reject) => {
    const queue = [...readers],
      good = [],
      failed = [];
    let open = 0,
      timer,
      until = Infinity;
    const done = () => {
      clearTimeout(timer);
      good.length ? resolve(good) : reject(Object.assign(new Error(failed.join('; ') || 'nobody could read it'), { until }));
    };
    const start = () => {
      const next = queue.shift();
      if (!next) return void (open || done());
      const [by, fn] = next;
      open++;
      Promise.resolve()
        .then(fn)
        .then(raw => {
          good.push(reading(raw));
          open--;
          if (good.length === 2 || !open) return done();
          timer = setTimeout(done, patience);
        })
        .catch(e => {
          failed.push(`${by}: ${e.message}`);
          until = Math.min(until, e.until || 0);
          open--;
          start();
        });
    };
    start();
    start();
  });
}
/** @param {Buffer} bytes @param {string} type a picture, a PDF or plain text. Nothing is kept here. */
export async function readPaper(bytes, type, { budget = 20_000 } = {}) {
  const text = type === 'text/plain',
    file = text ? undefined : { mimeType: type, data: bytes.toString('base64') },
    prompt = text ? `This is what they held up:\n"""${bytes.toString('utf8').slice(0, 12_000)}"""` : 'This is what they held up.',
    readers = left =>
      inOrder(
        MODELS.map(m => [
          m,
          () => gemini(m, READ, prompt, READ_SCHEMA, Math.min(12_000, left), 'minimal', { file, temperature: 0, tokens: 2600 }),
        ]),
      );
  return agree(await persist(left => lookTwice(readers(left)), { budget }));
}

// What the caller said, as words. The sound itself is passed on and dropped: nothing is kept here.
export async function hear(sound, type) {
  const r = await call(
    'deepgram',
    '/v1/listen?model=nova-3&smart_format=true&language=multi&mip_opt_out=true',
    { method: 'POST', headers: { 'content-type': type }, body: sound },
    9000,
    'deepgram-ears',
  );
  return (await r.json()).results?.channels?.[0]?.alternatives?.[0]?.transcript || '';
}

export async function speak(text, voice) {
  const r = await call(
    'deepgram',
    `/v1/speak?model=${voice}&encoding=mp3`,
    { method: 'POST', headers: json, body: JSON.stringify({ text }) },
    9000,
  );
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
  return { writer: (g && MODELS.find(m => !resting(m))) || 'house reel', voice: d ? 'deepgram' : 'words on screen', box: b };
}
