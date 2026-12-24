// Shared DSP helpers. Noise buffers + drive curve are ported verbatim
// from the original DrisLab noise instrument engine.

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const midiToFreq = (n) => 440 * Math.pow(2, (n - 69) / 12);

// Deterministic PRNG so synthesized sources are reproducible from a seed.
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- colored noise buffers (from the original noise engine) ---
const noiseCache = new WeakMap();
export function noiseBuffers(ctx) {
  if (noiseCache.has(ctx)) return noiseCache.get(ctx);
  const len = Math.floor(ctx.sampleRate * 2);
  const make = (fill) => {
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    fill(buf.getChannelData(0), len);
    return buf;
  };
  const out = {
    white: make((d, n) => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }),
    pink: make((d, n) => { // Paul Kellet filter
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520; b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    }),
    brown: make((d, n) => {
      let last = 0;
      for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    }),
    crackle: make((d, n) => {
      for (let i = 0; i < n; i++) {
        d[i] = (Math.random() * 2 - 1) * 0.06;
        if (Math.random() < 0.0012) d[i] = Math.random() * 2 - 1;
      }
    }),
  };
  noiseCache.set(ctx, out);
  return out;
}

// Soft-clip waveshaper curve (original DRIVE macro)
const driveCache = {};
export function driveCurve(amount) {
  const key = amount.toFixed(2);
  if (driveCache[key]) return driveCache[key];
  const k = amount * 100, n = 1024, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i * 2) / n - 1; curve[i] = (1 + k) * x / (1 + k * Math.abs(x)); }
  return (driveCache[key] = curve);
}

export const HANN = (() => {
  const c = new Float32Array(64);
  for (let i = 0; i < 64; i++) c[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / 63);
  return c;
})();

// In-place radix-2 FFT
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k], ai = im[i + k];
        const br = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const bi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ar + br; im[i + k] = ai + bi;
        re[i + k + len / 2] = ar - br; im[i + k + len / 2] = ai - bi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

export function normalize(d, peak = 0.9) {
  let m = 0;
  for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i]));
  if (m > 0) { const g = peak / m; for (let i = 0; i < d.length; i++) d[i] *= g; }
  return d;
}

// Web Audio's biquad, run by hand (type 'highpass': q in dB · 'bandpass': plain Q), to hear a voice before it plays
function biquad(type, f, q, sr) {
  const w = (Math.PI * 2 * clamp(f, 10, sr * 0.49)) / sr, cw = Math.cos(w), sw = Math.sin(w), hp = type === 'highpass';
  const al = sw / (2 * (hp ? Math.pow(10, q / 20) : Math.max(1e-4, q))), A0 = 1 + al;
  const b0 = (hp ? (1 + cw) / 2 : al) / A0, b1 = (hp ? -(1 + cw) : 0) / A0, b2 = (hp ? (1 + cw) / 2 : -al) / A0, a1 = (-2 * cw) / A0, a2 = (1 - al) / A0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
// How loud a note will be: the loudest 30 ms (RMS) of d read from `off` seconds at `rate`, through the filters [[type, f, q], …]
// and the voice's envelope (atk, hold, len) with peak g. Mirrored in native voices.cpp (levelFor).
export function noteLevel(d, dsr, sr, { off, rate, filters, g, atk, hold, len }) {
  const fs = filters.map(([t, f, q]) => biquad(t, f, q, sr)), step = (rate * dsr) / sr;
  const h = atk + Math.max(0, hold * (len - atk) - 0.004), n = Math.floor(Math.min(len, atk + 0.35 + 0.25 * hold) * sr), w = Math.max(1, Math.floor(0.03 * sr));
  const kd = Math.pow(0.001 / g, 1 / Math.max(1, (len - h) * sr));
  let e = 1, sum = 0, best = 0, pos = off * dsr;
  for (let i = 0; i < n; i++, pos += step) {
    const k = Math.floor(pos), fr = pos - k;
    let s = (d[k] || 0) * (1 - fr) + (d[k + 1] || 0) * fr;
    for (const f of fs) s = f(s);
    const t = i / sr;
    if (t > h) e *= kd;
    const y = s * g * (t < atk ? t / atk : e);
    sum += y * y;
    if ((i + 1) % w === 0 || i === n - 1) { best = Math.max(best, sum); sum = 0; }
  }
  return Math.sqrt(best / w);
}

// 16-bit PCM WAV
export function encodeWav(channels, sampleRate) {
  const nch = channels.length, len = channels[0].length;
  const buf = new ArrayBuffer(44 + len * nch * 2), v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + len * nch * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nch, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * nch * 2, true);
  v.setUint16(32, nch * 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, len * nch * 2, true);
  let o = 44;
  for (let i = 0; i < len; i++) for (let c = 0; c < nch; c++) {
    const s = clamp(channels[c][i], -1, 1);
    v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2;
  }
  return new Blob([buf], { type: 'audio/wav' });
}

export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// The reverb: the plugin's own algorithm (native fx.cpp, Reverb: 8 delay lines fed back through a Hadamard matrix, after four
// diffusion allpasses), run once on a single click, so a ConvolverNode sounds as the plugin does: same level, same tone.
// sec = how long it takes to fall 60 dB, damp 0..1 = how dark the tail is, pre = seconds before it starts. Returns [left, right].
export function reverbIR(sr, sec = 3, damp = 0.5, pre = 0.018) {
  const ms = (v) => Math.floor((v * sr) / 1000);
  const len = [31.7, 37.9, 41.3, 47.9, 53.1, 61.7, 67.3, 73.9].map(ms), ap = [4.7, 6.1, 9.3, 12.7].map(ms);
  const line = len.map((n, q) => new Float32Array(q === 1 || q === 5 ? n + 64 : n)), all = ap.map((n) => new Float32Array(n)), li = new Int32Array(8), ai = new Int32Array(4);
  const g = len.map((n) => Math.pow(10, (-3 * n) / (Math.max(0.1, sec) * sr)));
  const k = 1 - Math.exp((-2 * Math.PI * 11000 * Math.pow(0.16, damp)) / sr), gain = 0.35 * (1 + damp * 0.5);
  const pd = Math.max(1, Math.round(pre * sr)), n = Math.floor(sec * sr) + pd, L = new Float32Array(n), R = new Float32Array(n);
  const lp = new Float64Array(8), y = new Float64Array(8), h = new Float64Array(8);
  // two of the lines drift by ±0.4 ms, as in the plugin: without it a held chord rings up on the room's own notes
  const back = (b, w, d) => { let p = w - d; if (p < 0) p += b.length; const j = Math.floor(p), f = p - j; return b[j] * (1 - f) + b[j + 1 === b.length ? 0 : j + 1] * f; };
  for (let i = pd; i < n; i++) {
    let x = i === pd ? 1 : 0;
    const m = Math.sin((2 * Math.PI * 0.7 * (i - pd)) / sr) * 0.0004 * sr;
    for (let a = 0; a < 4; a++) { const b = all[a], p = ai[a], d = b[p], v = x + 0.6 * d; b[p] = v; ai[a] = p + 1 === b.length ? 0 : p + 1; x = d - 0.6 * v; }
    for (let q = 0; q < 8; q++) { const v = q === 1 ? back(line[1], li[1], len[1] + m) : q === 5 ? back(line[5], li[5], len[5] - m) : line[q][li[q]]; lp[q] += k * (v - lp[q]); h[q] = y[q] = lp[q] * g[q]; }
    for (let s = 1; s < 8; s <<= 1) for (let a = 0; a < 8; a += s << 1) for (let b = a; b < a + s; b++) { const u = h[b], v = h[b + s]; h[b] = u + v; h[b + s] = u - v; }
    for (let q = 0; q < 8; q++) { const b = line[q]; b[li[q]] = h[q] * 0.35355339 + x * gain * (q & 1 ? -1 : 1); li[q] = li[q] + 1 === b.length ? 0 : li[q] + 1; }
    L[i] = (y[0] - y[2] + y[4] - y[6] + y[1] * 0.5 - y[7] * 0.5) * 0.9;
    R[i] = (y[1] - y[3] + y[5] - y[7] + y[2] * 0.5 - y[6] * 0.5) * 0.9;
  }
  return [L, R];
}
// a ConvolverNode for it: mono in (as the plugin), stereo out, at the level reverbIR gives (not the browser's own normalising)
export function reverbNode(ctx) { const v = ctx.createConvolver(); v.normalize = false; v.channelCount = 1; v.channelCountMode = 'explicit'; return v; }
export function setReverb(node, sec, damp, pre) {
  const c = node.context, [l, r] = reverbIR(c.sampleRate, sec, damp, pre), b = c.createBuffer(2, l.length, c.sampleRate);
  b.copyToChannel(l, 0); b.copyToChannel(r, 1); node.buffer = b;
}

// iPhone / iPad: opening the mic puts the phone in call mode (the music is turned down and processed), and
// iOS leaves it there after the mic closes. Say what we are doing, and once the mic is closed ask for plain
// playback again and restart the audio clock, so the music comes back at full volume. Elsewhere: nothing.
export async function audioSession(ctx, recording) {
  const s = typeof navigator !== 'undefined' && navigator.audioSession;
  if (!s) return;
  try { s.type = recording ? 'play-and-record' : 'playback'; } catch (_) { return; }
  if (!recording && ctx && ctx.state !== 'closed') { try { await ctx.suspend(); await ctx.resume(); } catch (_) { try { await ctx.resume(); } catch (__) {} } }
}
