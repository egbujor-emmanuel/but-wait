// Sound is a bonus. Every line has its words on screen, and a line with no recording still runs for its reading time.
let ctx = null, analyser = null, current = null, muted = localStorage.getItem('butwait.muted') === '1';
const wait = ms => new Promise(r => setTimeout(r, ms));
const within = (p, ms) => Promise.race([p, wait(ms).then(() => null)]).catch(() => null);

export function unlock() { // must be called from a click or key press
  try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.(); if (!analyser) { analyser = ctx.createAnalyser(); analyser.fftSize = 512; const loud = ctx.createGain(), even = ctx.createDynamicsCompressor(); loud.gain.value = 2.2; analyser.connect(loud).connect(even).connect(ctx.destination); } } catch { ctx = null; }
}
export const isMuted = () => muted;
export function setMuted(m) { muted = m; localStorage.setItem('butwait.muted', m ? '1' : '0'); if (m) stop(); }
export function stop() { try { current?.stop(); } catch { /* already ended */ } current = null; }

// A recording is asked for early and kept. If it failed, it is asked for once more when its line comes up.
export function fetchVoice(url) {
  const get = () => Promise.resolve(url).then(u => fetch(u, { signal: AbortSignal.timeout(20000) }).then(r => r.status === 200 ? r.arrayBuffer() : null)).catch(() => null);
  let p = get(), again = false;
  return { take: async () => { const buf = await p; if (buf || again) return buf; again = true; p = get(); return p; } };
}
export const readingTime = text => Math.max(1.9, text.split(/\s+/).length * .3 + .7);

// Two ways to make sound: through the audio graph (which also moves her mouth), or a plain player if the browser keeps the graph asleep.
async function player(data, phone) {
  if (ctx && ctx.state !== 'running') await within(ctx.resume(), 600);
  if (ctx?.state === 'running') {
    const buf = await ctx.decodeAudioData(data.slice(0)).catch(() => null);
    if (buf) {
      const src = ctx.createBufferSource(); src.buffer = buf;
      if (phone) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 1.1; const g = ctx.createGain(); g.gain.value = 1.7; src.connect(f).connect(g).connect(analyser); } else src.connect(analyser);
      return { secs: buf.duration, graph: true, start: () => src.start(), stop: () => { try { src.stop(); } catch { /* skipped before it began */ } } };
    }
  }
  const el = new Audio(URL.createObjectURL(new Blob([data], { type: 'audio/mpeg' })));
  const ok = await within(new Promise((yes, no) => { el.onloadedmetadata = () => yes(true); el.onerror = no; }), 1500);
  if (!ok) return null;
  const played = await within(el.play().then(() => true), 1000); if (!played) return null;
  return { secs: el.duration, graph: false, start: () => {}, stop: () => el.pause() };
}

// Plays one line. onProgress gets 0..1, onMouth gets 0..1. Resolves with whether it was heard.
export async function sayLine(text, voice, { onProgress, onMouth, alive, phone = false, patience = 6000 }) {
  const data = muted || !voice ? null : await within(voice.take(), patience);
  if (!alive()) return true;
  const src = data && !muted ? await within(player(data, phone), 3000) : null;
  if (!alive()) { src?.stop(); return true; }
  const secs = src?.secs || readingTime(text);
  if (src) { stop(); current = src; src.start(); }
  const wave = new Uint8Array(analyser?.fftSize || 512), t0 = performance.now();
  await new Promise(done => {
    const tick = () => {
      const t = (performance.now() - t0) / 1000, k = Math.min(1, t / secs);
      onProgress(k);
      if (src?.graph && !muted) { analyser.getByteTimeDomainData(wave); let sum = 0; for (const v of wave) sum += (v - 128) ** 2; onMouth(Math.sqrt(sum / wave.length) / 22); }
      else onMouth(k < .97 ? Math.abs(Math.sin(t * 11) * Math.sin(t * 4.3 + 1)) * .8 : 0);
      if (k >= 1 || !alive()) { clearInterval(id); if (!alive()) stop(); onMouth(0); done(); }
    };
    const id = setInterval(tick, 40);
  });
  return Boolean(src) || muted || !voice;
}
export function ding(kind = 'bell') {
  if (muted || !ctx || ctx.state !== 'running') return;
  const notes = kind === 'sold' ? [523, 659, 784, 1047] : [1319, 1760], t = ctx.currentTime;
  notes.forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t + i * .09); g.gain.linearRampToValueAtTime(.13, t + i * .09 + .01); g.gain.exponentialRampToValueAtTime(.001, t + i * .09 + .7); o.connect(g).connect(ctx.destination); o.start(t + i * .09); o.stop(t + i * .09 + .75); });
}
