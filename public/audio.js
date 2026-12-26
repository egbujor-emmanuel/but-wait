// Sound is a bonus. Every line has its words on screen, and a line with no recording still runs for its reading time.
let ctx = null, analyser = null, current = null, muted = localStorage.getItem('butwait.muted') === '1';
const wait = ms => new Promise(r => setTimeout(r, ms));
const within = (p, ms) => Promise.race([p, wait(ms).then(() => null)]).catch(() => null);

export function unlock() { // must be called from a click or key press
  try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.(); if (!analyser) { analyser = ctx.createAnalyser(); analyser.fftSize = 512; analyser.connect(ctx.destination); } } catch { ctx = null; }
}
export const isMuted = () => muted;
export function setMuted(m) { muted = m; localStorage.setItem('butwait.muted', m ? '1' : '0'); if (m) stop(); }
export function stop() { try { current?.stop(); } catch { /* already ended */ } current = null; }

export function fetchVoice(url) {
  if (!url || muted || !ctx) return Promise.resolve(null);
  return fetch(url, { signal: AbortSignal.timeout(9000) }).then(async r => r.status === 200 ? ctx.decodeAudioData(await r.arrayBuffer()) : null).catch(() => null);
}
export const readingTime = text => Math.max(1.9, text.split(/\s+/).length * .3 + .7);

// Plays one line. onProgress gets 0..1, onMouth gets 0..1. Resolves when the line is over or `alive()` turns false.
export async function sayLine(text, voice, { onProgress, onMouth, alive, phone = false, patience = 3200 }) {
  const buf = muted ? null : await within(voice, patience);
  if (!alive()) return;
  let secs = readingTime(text), src = null;
  if (buf && ctx?.state === 'running' && !muted) {
    secs = buf.duration; src = ctx.createBufferSource(); src.buffer = buf;
    if (phone) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 1.1; const g = ctx.createGain(); g.gain.value = 1.7; src.connect(f).connect(g).connect(analyser); } else src.connect(analyser);
    stop(); current = src; src.start();
  }
  const data = new Uint8Array(analyser?.fftSize || 512), t0 = performance.now();
  await new Promise(done => {
    const tick = () => {
      const t = (performance.now() - t0) / 1000, k = Math.min(1, t / secs);
      onProgress(k);
      if (src && !muted) { analyser.getByteTimeDomainData(data); let s = 0; for (const v of data) s += (v - 128) ** 2; onMouth(Math.sqrt(s / data.length) / 22); }
      else onMouth(k < .97 ? Math.abs(Math.sin(t * 11) * Math.sin(t * 4.3 + 1)) * .8 : 0);
      if (k >= 1 || !alive()) { clearInterval(id); if (!alive()) stop(); onMouth(0); done(); }
    };
    const id = setInterval(tick, 40);
  });
}
export function ding(kind = 'bell') {
  if (muted || !ctx || ctx.state !== 'running') return;
  const notes = kind === 'sold' ? [523, 659, 784, 1047] : [1319, 1760], t = ctx.currentTime;
  notes.forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t + i * .09); g.gain.linearRampToValueAtTime(.13, t + i * .09 + .01); g.gain.exponentialRampToValueAtTime(.001, t + i * .09 + .7); o.connect(g).connect(ctx.destination); o.start(t + i * .09); o.stop(t + i * .09 + .75); });
}
