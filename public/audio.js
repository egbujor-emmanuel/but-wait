// Every line has its words on screen, and a line with no recording still runs for its reading time.
// She plays through one ordinary media player: a phone's silent switch does not mute that, unlike the audio graph.
let ctx = null,
  el = null,
  current = null,
  muted = false,
  tell = () => {};
const wait = ms => new Promise(r => setTimeout(r, ms));
const within = (p, ms) => Promise.race([p, wait(ms).then(() => null)]).catch(() => null);
const LOUD = 0.15,
  STEP = 0.04,
  SLOW_START = 7000; // a busy phone can take seconds to start; only a refusal or this long counts as failure
let RATE = 24000; // her recordings' own rate; older phones only accept 44100
export const onOutcome = fn => {
  tell = fn;
};

export function unlock() {
  // must be called from a click or key press
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch {
    /* older phones */
  }
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume?.()?.catch?.(() => {});
  } catch {
    ctx = null;
  }
  if (!el) {
    el = new Audio();
    el.src = URL.createObjectURL(wav(new Float32Array(1200), 24000));
    el.play().catch(() => {});
  } // a moment of silence, so the browser lets her speak later
}
export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  if (m) stop();
}
export function stop() {
  try {
    current?.stop();
  } catch {
    /* already ended */
  }
  current = null;
}

// A recording is asked for early and kept. If it failed, it is asked for once more when its line comes up.
export function fetchVoice(url, after = null) {
  // after: wait for this first, so an earlier line gets the connection to itself
  const get = () =>
    Promise.resolve(after)
      .then(() => url)
      .then(u => fetch(u, { signal: AbortSignal.timeout(20000) }))
      .then(r => (r.status === 200 ? r.arrayBuffer() : null))
      .catch(() => null);
  let p = get(),
    again = false;
  return {
    ready: p,
    take: async () => {
      const buf = await p;
      if (buf || again) return buf;
      again = true;
      p = get();
      return p;
    },
  };
}
export const readingTime = text => Math.max(1.9, text.split(/\s+/).length * 0.3 + 0.7);

function wav(samples, rate) {
  const v = new DataView(new ArrayBuffer(44 + samples.length * 2)),
    text = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  v.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  text(36, 'data');
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, samples[i] * 32767, true);
  return new Blob([v.buffer], { type: 'audio/wav' });
}
const rms = d => {
  let s = 0;
  for (const x of d) s += x * x;
  return Math.sqrt(s / (d.length || 1));
};
// Brings a recording up to a steady, loud level, adds the phone line for the caller, and notes how open her mouth is.
async function polish(data, phone) {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let first;
  try {
    first = new Offline(1, 1, RATE);
  } catch {
    RATE = 44100;
    first = new Offline(1, 1, RATE);
  }
  let buf = await first.decodeAudioData(data.slice(0));
  if (phone) {
    const o = new Offline(1, buf.length, RATE),
      s = o.createBufferSource(),
      f = o.createBiquadFilter();
    s.buffer = buf;
    f.type = 'bandpass';
    f.frequency.value = 1500;
    f.Q.value = 1.1;
    s.connect(f).connect(o.destination);
    s.start();
    buf = await o.startRendering();
  }
  const d = buf.getChannelData(0),
    gain = Math.min(8, LOUD / (rms(d) || 1)),
    out = Float32Array.from(d, x => Math.tanh(x * gain)),
    n = Math.round(RATE * STEP);
  return {
    blob: wav(out, RATE),
    out,
    secs: buf.duration,
    mouth: Array.from({ length: Math.ceil(out.length / n) }, (_, i) => Math.min(1, rms(out.subarray(i * n, i * n + n)) / (LOUD * 1.6))),
  };
}
async function player(data, phone) {
  const p = await within(polish(data, phone), 5000),
    url = URL.createObjectURL(p?.blob || new Blob([data], { type: 'audio/mpeg' }));
  el ||= new Audio();
  stop();
  el.src = url;
  el.volume = 1;
  el.muted = false;
  const mine = () => el.src === url,
    played = await within(
      el.play().then(() => true),
      SLOW_START,
    );
  if (!played && mine()) el.pause(); // never let her start late, over the next line
  if (played)
    return {
      by: 'player',
      secs: p?.secs || (Number.isFinite(el.duration) ? el.duration : 0),
      mouth: p?.mouth,
      at: () => (mine() ? el.currentTime : Infinity),
      stop: () => {
        if (mine()) el.pause();
        URL.revokeObjectURL(url);
      },
    };
  if (!p || !ctx) return null;
  if (ctx.state !== 'running') await within(ctx.resume(), 600);
  if (ctx.state !== 'running') return null;
  const b = ctx.createBuffer(1, p.out.length, RATE);
  b.copyToChannel(p.out, 0);
  const s = ctx.createBufferSource();
  s.buffer = b;
  s.connect(ctx.destination);
  s.start();
  const t0 = ctx.currentTime;
  return { by: 'graph', secs: p.secs, mouth: p.mouth, at: () => ctx.currentTime - t0, stop: () => s.stop() };
}

// Plays one line. onProgress gets 0..1, onMouth gets 0..1. Resolves with whether it was heard.
export async function sayLine(text, voice, { onProgress, onMouth, alive, phone = false, patience = 6000 }) {
  const quiet = muted,
    data = quiet || !voice ? null : await within(voice.take(), patience);
  if (!alive()) return true;
  let src = data && !muted ? await player(data, phone).catch(() => null) : null;
  if (!alive()) {
    src?.stop();
    return true;
  }
  const secs = src?.secs || readingTime(text),
    t0 = performance.now();
  let heard = Boolean(src);
  current = src;
  await new Promise(done => {
    const id = setInterval(() => {
      const t = (performance.now() - t0) / 1000;
      if (src && t > 3.5 && src.at() < 0.05) {
        src.stop();
        src = null;
        heard = false;
      } // the player says yes but nothing moves
      const at = src ? Math.max(src.at(), t - 4) : t,
        k = Math.min(1, at / secs);
      onProgress(k);
      onMouth(
        k >= 0.98
          ? 0
          : src?.mouth && !muted
            ? src.mouth[Math.floor(at / STEP)] || 0
            : Math.abs(Math.sin(t * 11) * Math.sin(t * 4.3 + 1)) * 0.8,
      );
      if (k < 1 && alive()) return;
      clearInterval(id);
      if (current === src) {
        stop();
      }
      onMouth(0);
      done();
    }, 40);
  });
  tell(quiet ? 'muted' : heard ? src?.by || 'player' : data ? 'blocked' : 'nofile');
  return heard || quiet || muted || !voice;
}
export function ding(kind = 'bell') {
  if (muted || !ctx || ctx.state !== 'running') return;
  const notes = kind === 'jingle' ? [784, 988, 1175, 988, 1319, 1175, 1568] : kind === 'sold' ? [523, 659, 784, 1047] : [1319, 1760],
    t = ctx.currentTime;
  notes.forEach((f, i) => {
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t + i * 0.09);
    g.gain.linearRampToValueAtTime(0.13, t + i * 0.09 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.7);
    o.connect(g).connect(ctx.destination);
    o.start(t + i * 0.09);
    o.stop(t + i * 0.09 + 0.75);
  });
}

/* ---- the caller's end of the line: one sentence, stopped by silence, a press or ten seconds ---- */
const KINDS = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];
export const canListen = () => Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
export async function listen(button) {
  const session = navigator.audioSession;
  try {
    if (session) session.type = 'play-and-record';
  } catch {
    /* older phones */
  }
  let mic = null;
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const type = KINDS.find(k => MediaRecorder.isTypeSupported?.(k)),
      rec = new MediaRecorder(mic, type ? { mimeType: type } : undefined),
      pieces = [];
    rec.ondataavailable = e => {
      if (e.data.size) pieces.push(e.data);
    };
    const over = new Promise(done => {
        rec.onstop = done;
      }),
      stopNow = () => {
        if (rec.state !== 'inactive') rec.stop();
      },
      press = e => {
        e.stopImmediatePropagation();
        stopNow();
      };
    button.addEventListener('click', press, true);
    rec.start(250);
    let ear = null,
      node = null;
    try {
      ear = ctx.createAnalyser();
      ear.fftSize = 1024;
      node = ctx.createMediaStreamSource(mic);
      node.connect(ear);
    } catch {
      ear = null;
    }
    const d = new Float32Array(1024),
      t0 = performance.now();
    let spoke = 0,
      last = t0,
      floor = 0.01;
    const watch = setInterval(() => {
      const t = performance.now();
      if (ear) {
        ear.getFloatTimeDomainData(d);
        const v = rms(d);
        if (t - t0 < 300) floor = Math.max(floor, v * 1.8);
        if (v > Math.max(0.015, Math.min(floor, 0.06))) {
          spoke += 60;
          last = t;
        }
      }
      if (t - t0 > 10000 || (spoke > 300 && t - last > 1300)) stopNow();
    }, 60);
    await over;
    clearInterval(watch);
    node?.disconnect();
    button.removeEventListener('click', press, true);
    return pieces.length ? new Blob(pieces, { type: (rec.mimeType || type || 'audio/webm').split(';')[0] }) : null;
  } finally {
    mic?.getTracks().forEach(t => t.stop());
    try {
      if (session) session.type = 'playback';
    } catch {
      /* older phones */
    }
  }
}
