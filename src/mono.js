// MONO — a monophonic analog-style synth. One patchable source node ('MONO' in the graph).
//
//   seq('MONO', '0 . 0 3 | . 7 . 5', { sound: 'bass' })
//   seq('MONO', '0 _ _ 3 | 7 _ 5 .', { sound: 'lead', oct: 4 })      // _ holds the note on
//   set('MONO.tone', '-1 0 1 2', { glide: true })                      // sweep the filter of any sound
//
// The voice: two saws (the second detuned) and a square an octave down, driven into two resonant
// low-passes in a row (24 dB per octave), with a filter envelope that opens on each note and settles.
// One note at a time: a new note cuts the last one, and with glide it slides there from the last pitch.
// The numbers are semitones from the key (key('F') · { key: 'A' }), C when there is none; oct moves the octave.
// Mirrored in native voices.cpp (Mono).
import { clamp } from './dsp.js';

// the sounds: starting points; any value can be changed per line ({ sound: 'acid', res: 12 })
export const SOUNDS = {
  bass:  { oct: 2, cut: 260, res: 5, env: 2.6, decay: 0.22, sub: 0.7, drive: 0.35, det: 5, attack: 0.003, release: 0.06, glide: 0 },
  lead:  { oct: 4, cut: 900, res: 7, env: 2.2, decay: 0.5, sub: 0.2, drive: 0.4, det: 9, attack: 0.005, release: 0.12, glide: 0.06 },
  acid:  { oct: 2, cut: 220, res: 18, env: 4, decay: 0.16, sub: 0.1, drive: 0.7, det: 0, attack: 0.002, release: 0.04, glide: 0.04 },
  brass: { oct: 3, cut: 500, res: 2, env: 2.4, decay: 0.7, sub: 0.3, drive: 0.3, det: 14, attack: 0.05, release: 0.2, glide: 0 },
  pluck: { oct: 3, cut: 400, res: 10, env: 3.5, decay: 0.09, sub: 0.3, drive: 0.25, det: 6, attack: 0.002, release: 0.08, glide: 0 },
  sub:   { oct: 1, cut: 120, res: 0, env: 0.8, decay: 0.3, sub: 1, drive: 0.2, det: 0, attack: 0.004, release: 0.08, glide: 0 },
};
export const SOUND_NAMES = Object.keys(SOUNDS);
const C1 = 32.703;   // C at octave 1: the root when no key is set

// a soft saturation curve for the drive (tanh, normalised so a full input stays near full)
function satCurve(k) {
  const n = 1024, c = new Float32Array(n), g = 1 + k * 5, norm = Math.tanh(g);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * g) / norm; }
  return c;
}

export function createMono(engine, params) {
  const c = engine.ctx;
  const out = c.createGain();
  const S = { tone: 0, vol: 0.8, sound: 0, res: 0, env: 1, decay: 1, glide: 0, attack: 0, release: 1 };
  out.gain.value = S.vol;
  params.define('MONO.tone', { get: () => S.tone, set: (v) => { S.tone = v; }, min: -4, max: 4, def: 0 });   // octaves on the filter of any sound
  // the sound of lines that name none (the SYNTH card): 0 bass · 1 lead · 2 acid · 3 brass · 4 pluck · 5 sub
  params.define('MONO.sound', { get: () => S.sound, set: (v) => { S.sound = Math.round(v); }, min: 0, max: SOUND_NAMES.length - 1, def: 0, step: 1 });
  params.define('MONO.vol', { get: () => S.vol, set: (v) => { S.vol = v; out.gain.setTargetAtTime(v, c.currentTime, 0.03); }, min: 0, max: 1.5, def: 0.8 });
  // hands-on, on top of the sound (and of a line's own values): at their defaults every sound is exactly as designed
  params.define('MONO.res', { get: () => S.res, set: (v) => { S.res = v; }, min: -12, max: 18, def: 0 });           // resonance, added
  params.define('MONO.env', { get: () => S.env, set: (v) => { S.env = v; }, min: 0, max: 3, def: 1 });              // how far the filter opens, ×
  params.define('MONO.decay', { get: () => S.decay, set: (v) => { S.decay = v; }, min: 0.2, max: 5, def: 1, log: true });   // how fast it closes, ×
  params.define('MONO.glide', { get: () => S.glide, set: (v) => { S.glide = v; }, min: 0, max: 0.5, def: 0 });      // slide between notes (0 = the sound's own)
  params.define('MONO.attack', { get: () => S.attack, set: (v) => { S.attack = v; }, min: 0, max: 1, def: 0 });     // fade in, added (s)
  params.define('MONO.release', { get: () => S.release, set: (v) => { S.release = v; }, min: 0.2, max: 10, def: 1, log: true });   // tail, ×
  const curves = new Map();
  const curve = (d) => { const k = Math.round(d * 20) / 20; if (!curves.has(k)) curves.set(k, satCurve(k)); return curves.get(k); };
  let last = null;   // the note still sounding: { f, end, ck }

  function trigger(t, o = {}) {
    const name = o.sound == null ? SOUND_NAMES[S.sound] || 'bass' : String(o.sound).toLowerCase();
    const base = SOUNDS[name];
    if (!base) throw new Error(`MONO: no sound "${o.sound}" — try ${SOUND_NAMES.join(' ')}`);
    const P = {}; for (const k in base) P[k] = o[k] != null ? +o[k] : base[k];
    P.res = clamp(P.res + S.res, 0, 30); P.env *= S.env; P.decay *= S.decay; P.attack += S.attack; P.release *= S.release;
    if (S.glide > 0) P.glide = S.glide;
    const vel = clamp(o.vel ?? 0.85, 0, 1.5);
    const dur = Math.max(0.02, o.dur || 0.2);
    const f = (o.hz || C1) * Math.pow(2, Math.round(P.oct) - 1) * Math.pow(2, ((o.pitch || 0) + engine.driftCents() / 100) / 12);
    // one note at a time: the last one is cut (8 ms) where this one starts; with glide, this one slides in from its pitch
    const from = last && P.glide > 0 && t <= last.end + 0.25 ? last.f : null;
    if (last && last.end > t) { last.ck.gain.setValueAtTime(1, t); last.ck.gain.linearRampToValueAtTime(0, t + 0.008); }
    const ck = c.createGain(); ck.connect(out);
    last = { f, end: t + dur, ck };
    const stop = t + dur + P.release * 4 + 0.05;

    const pitchTo = (p, mul) => { if (from) { p.setValueAtTime(from * mul, t); p.exponentialRampToValueAtTime(f * mul, t + P.glide); } else p.setValueAtTime(f * mul, t); };
    const mix = c.createGain(); mix.gain.value = 0.42;
    const oscs = [];
    for (const [type, mul, det, g] of [['sawtooth', 1, 0, 1], ['sawtooth', 1, P.det, 0.8], ['square', 0.5, 0, P.sub * 0.9]]) {
      if (g <= 0) continue;
      const s = c.createOscillator(), sg = c.createGain();
      s.type = type; pitchTo(s.frequency, mul); s.detune.value = det; sg.gain.value = g;
      s.connect(sg).connect(mix); s.start(t); s.stop(stop); oscs.push(s);
    }
    const pre = c.createGain(); pre.gain.value = 1 + P.drive * 1.5;
    const ws = c.createWaveShaper(); ws.curve = curve(P.drive); ws.oversample = '2x';
    const lp1 = c.createBiquadFilter(), lp2 = c.createBiquadFilter();
    lp1.type = lp2.type = 'lowpass'; lp1.Q.value = 0; lp2.Q.value = P.res;
    // the filter envelope: from the cutoff up by env octaves in 4 ms, then down to a quarter of that over decay
    const cut = clamp(P.cut * Math.pow(2, S.tone + (vel - 0.85) * 0.8), 30, 16000);
    const peak = clamp(cut * Math.pow(2, P.env + Math.max(0, vel - 1) * 4), 30, 18000);   // an accent (7!) opens it further
    const sus = clamp(cut * Math.pow(2, P.env * 0.25), 30, 18000);
    for (const p of [lp1.frequency, lp2.frequency]) {
      p.setValueAtTime(cut, t); p.exponentialRampToValueAtTime(peak, t + 0.004);
      p.setTargetAtTime(sus, t + 0.004, Math.max(0.005, P.decay / 3));
      p.setTargetAtTime(cut, t + dur, Math.max(0.005, P.release / 3));
    }
    // the amp: up in attack, held while the note lasts, down in release; a little lower as the resonance rises
    const amp = c.createGain(), lvl = vel * 0.7 / (1 + P.res * 0.03);
    amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(lvl, t + Math.max(0.002, P.attack));
    amp.gain.setValueAtTime(lvl, Math.max(t + P.attack, t + dur)); amp.gain.setTargetAtTime(0, Math.max(t + P.attack, t + dur), Math.max(0.004, P.release / 3));
    mix.connect(pre).connect(ws).connect(lp1).connect(lp2).connect(amp).connect(ck);
  }
  return { output: out, trigger, hush() { last = null; } };
}
