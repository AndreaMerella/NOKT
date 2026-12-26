// Six synthesised drum kits (no samples), each with its own drums and four 2-bar beats: funk dusty machine garage hands steel.
// The variation number picks the beat and retunes the drums. Every beat keeps a kick on 0, a hat on 2 and the snare
// on 4 12 20 28, so any slices() pattern works with any kit.
// The plugin reads the same table: node native/scripts/bundle-js.mjs writes it to native/core/generated/drumkits.h,
// and drumKit() below is mirrored in native/core/sources.cpp.
//   kick  [Hz, sweep in cycles, sweep speed, decay, click]
//   snare [Hz, tone decay, tone, noise decay, noise, crack, clap (0 or 1)]
//   hat   [closed decay, open decay, metal 0..1, level]
//   perc  [kind, Hz, decay, level]   kinds: 0 hand drum · 1 cowbell · 2 shaker · 3 clang · 4 rim
//   beats [kick, snare, hat, perc]   x loud · o middle (hat: open; perc: low) · - soft
import { rng } from './dsp.js';

export const KITS = {
  funk: { bpm: 150, human: 0.35, wood: 0.6, swing: 0.05, room: 0.3, drive: 1.5, dust: 0, kick: [62, 1.6, 45, 20, 0.35], snare: [215, 28, 0.55, 17, 0.55, 1.1, 0], hat: [55, 13, 0.3, 0.42], perc: [2, 0, 45, 0.3],
    beats: [
      ['x.x...x...x..x..x.x...x...x..x..', '....x..-.-.-x..-....x..-.-.-x..-', 'x.x.x.x.x.x.x.o.x.x.x.x.x.x.x.o.', '................................'],
      ['x..x..x.x..x....x..x..x.x.x.....', '....x....-..x.......x....-..x..-', 'xxxxxxxoxxxxxxxxxxxxxxxoxxxxxxxx', '....x.......x.......x.......x...'],
      ['x......x..x.....x.x....x..x..x..', '.-..x.-..-..x-...-..x.-..-..x-oo', 'x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.', '..x...x...x...x...x...x...x...x.'],
      ['x.xx......xx....x.xx......xx..x.', '....x--.....x--.....x--.....x-x-', 'x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-o-', '................................']] },
  dusty: { bpm: 120, human: 0.35, wood: 0.7, swing: 0.17, room: 0.15, drive: 2.2, dust: 0.01, kick: [48, 2.6, 22, 8, 0.2], snare: [165, 20, 0.7, 13, 0.5, 1.35, 0], hat: [75, 16, 0.1, 0.3], perc: [4, 1500, 60, 0.35],
    beats: [
      ['x......x..x.....x......x..x..x..', '....x.......x.......x.......x...', 'x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.o.', '................................'],
      ['x.....x.x.......x..x....x.x.....', '....x.....-.x..-....x.....-.x...', 'x.x-x.x.x.x-x.x.x.x-x.x.x.x-x.x.', '.......x...............x........'],
      ['x..x......xx....x..x......x....x', '....x..-....x.......x..-....x..-', '..x...x...x...x...x...x...x...o.', '................................'],
      ['x.........x..x..x.x.......x.....', '....x.......x.......x.......x.-o', 'xxx.xxx.xxx.xxx.xxx.xxx.xxx.xxo.', '..x....x..........x....x........']] },
  machine: { bpm: 140, human: 0, wood: 0, swing: 0, room: 0.05, drive: 1.1, dust: 0, kick: [50, 1.9, 32, 5.5, 0.3], snare: [185, 24, 0.45, 15, 0.5, 0.9, 1], hat: [85, 10, 0.95, 0.42], perc: [1, 560, 14, 0.32],
    beats: [
      ['x.....x...x.....x.....x...x..x..', '....x.......x.......x.......x...', 'x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.o.', '..............................x.'],
      ['x..x..x...x.x...x..x..x...x...x.', '....x.......x.......x.......x..x', 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', 'x..x..x...x.x...x..x..x...x.x...'],
      ['x.......x.x.....x.......x.x...x.', '....x.......x.......x.......x...', '..o...o...o...o...o...o...o...o.', 'o.xo..x.o.xo..x.o.xo..x.o.xo..xx'],
      ['x..x......x..x..x..x......x.....', '....x.......x.......x.......x.xx', 'x-x-x-xxx-x-x-xxx-x-x-xxx-x-xxxx', '................................']] },
  garage: { bpm: 132, human: 0.15, wood: 0.25, swing: 0.3, room: 0.22, drive: 1.35, dust: 0, kick: [56, 2.1, 42, 14, 0.25], snare: [205, 26, 0.6, 19, 0.5, 1.05, 1], hat: [100, 15, 0.35, 0.4], perc: [4, 1750, 55, 0.38],
    beats: [   // two-step: the kick on 1 and just before 4, never on 3; the snare on 2 and 4; the sixteenths between them shuffled
      ['x.........x.....x......x..x.....', '....x..-....x.......x.-.....x..-', 'x-o-x-o-x-o-x-o-x-o-x-o-x-o-x-o-', '.......x.x.....x.......x.x....x.'],
      ['x......x..x.....x.........x..x..', '....x....-..x..-....x..-.-..x.--', '..xx..xx..xx..xo..xx..xx..xx..o-', '...x.....x....x....x.....x.x....'],
      ['x.........x..x..x..x......x.....', '....x.-.....x..-....x.......x-.-', 'x.o-x.o-x.o-x.oxx.o-x.o-x.o-xxo-', '.x.....x.x.....x.x.....x.x..x...'],
      ['x..x......x.....x..x......x...x.', '....x.......x..-....x..-....x...', '-xo--xo--xo--xo--xo--xo--xo--xox', '.......x......x........x..x..x..']] },
  hands: { bpm: 130, human: 0.4, wood: 0.5, swing: 0.06, room: 0.4, drive: 1.2, dust: 0, kick: [52, 1.2, 30, 10, 0.12], snare: [240, 20, 0.95, 30, 0.35, 0.6, 0], hat: [60, 25, 0, 0.22], perc: [0, 235, 13, 0.75],
    beats: [
      ['x.........x.....x.........x.....', '....x.......x.......x.......x...', 'x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-', '..xx..oo..x-..oo..xx..oo..x-.ooo'],
      ['x..x......x.....x..x......x.....', '....x.......x.......x.......x...', 'x.xxx.xxx.xxx.xxx.xxx.xxx.xxx.xx', 'x-.o.-x-o-.x.-o.x-.o.-x-o-.x.oxo'],
      ['x.....x.....x...x.....x.....x...', '....x.......x.......x.......x...', '..x...x...x...x...x...x...x...x.', 'x..x..x..o..x.o.x..x..x..o..x.oo'],
      ['x.......x.......x.......x.....x.', '....x..-....x..-....x..-....x...', 'x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.', '.xo..xo..xo..xoo.xo..xo..xxxooo.']] },
  steel: { bpm: 150, human: 0.12, wood: 0.35, swing: 0, room: 0.4, drive: 2.2, dust: 0.002, kick: [46, 3.2, 34, 12, 0.6], snare: [410, 16, 0.5, 10, 0.7, 0.9, 0], hat: [45, 9, 1, 0.34], perc: [3, 640, 9, 0.5],
    beats: [
      ['x..x..x...x..x..x..x..x...x..x..', '....x.......x.......x.......x...', 'x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.o.', '......x...............x.......o.'],
      ['x.x.......x.x...x.x.......x.x.xx', '....x.......x.......x.......x...', '..x...x...x...x...x...x...x...x.', '.o....o..x.....o.o....o..x.....x'],
      ['xx........xx....xx........xx....', '....x..x....x.......x..x....x.xx', 'x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-', '..............x...............o.'],
      ['x.....x.x.......x.....x.x...x...', '....x.....-.x.-.....x.....-.x.-.', '..o...x...o...x...o...x...o...x.', 'x..o.......o....x..o.......o..x.']] },
};
export const KIT_SEC = (k) => 60 / KITS[k].bpm / 4;   // seconds per 16th

// slices('k s h') on a kit: it knows where its drums are. null after REV or SHUF, which move them (then they are looked for).
// k: kicks alone first · s: the four snares · h: hats with nothing else on them first, else any without a kick or a snare
export function kitHits(kind, seed, fx = []) {
  if (!KITS[kind] || fx.includes('rev') || fx.includes('shuf')) return null;
  const [k, s, h, p] = KITS[kind].beats[Math.floor(rng(seed)() * 4) % 4], all = [...Array(32).keys()], sort = (l, w) => l.sort((a, b) => w(a) - w(b) || a - b);
  const kicks = sort(all.filter((i) => k[i] === 'x' && s[i] === '.'), (i) => (p[i] === '.' ? 0 : 1));
  const hats = sort(all.filter((i) => h[i] !== '.' && k[i] === '.' && s[i] === '.'), (i) => (p[i] === '.' ? 0 : 2) + (h[i] === 'x' ? 0 : 1));
  return { k: kicks, s: [4, 12, 20, 28], h: hats.length ? hats : [2], n: 32 };
}

const RF = [3120, 4307, 5280, 6421, 7533, 9017], TAU = Math.PI * 2, LV = { x: 1, o: 0.6, '-': 0.25 };
export function drumKit(kind, r, d, SR) {
  const K = KITS[kind], st = KIT_SEC(kind) * SR;
  const beat = K.beats[Math.floor(r() * 4) % 4], kt = 0.88 + 0.24 * r(), sn = 0.85 + 0.3 * r(), ht = 0.75 + 0.5 * r(), pt = 0.85 + 0.35 * r(), ghost = r() * 0.12;
  const hit = (at, len, fn) => { const n = Math.floor(len * SR); for (let j = 0; j < n && at + j < d.length; j++) d[at + j] += fn(j / SR); };
  const [kf, ka, kr, kd, kc] = K.kick, [sf, sd, sb, nd, nz, cr, clap] = K.snare, [hc, ho, hm, hg] = K.hat, [pk, pf, pd, pg] = K.perc;
  let sm = 0, sp = 0, hp = 0, pp = 0, kl = 0, tn = 1;   // tn: how this one hit is tuned
  const W = K.wood;   // wood: the beater, the shell and the wires of a drum someone hits; 0 is a machine
  const kick = (a, g) => hit(a, 0.4, (t) => { kl += 0.3 * (r() * 2 - 1 - kl);
    return (Math.sin(TAU * (kf * kt * tn * t + ka * (1 - Math.exp(-t * kr)))) * Math.exp(-t * kd) + W * 0.22 * Math.sin(TAU * kf * kt * tn * 2.3 * t) * Math.exp(-t * 26) + W * 2 * kl * Math.exp(-t * 170) + (t < 0.0015 ? kc * (1 - W) : 0)) * 0.95 * g; });
  const snare = (a, g) => hit(a, 0.32, (t) => {
    const n = r() * 2 - 1; sm += 0.32 * (n - sm); const y = (n - sp * 0.7) * nz + sm * cr; sp = n;
    const e = clap && t < 0.024 ? Math.exp(-(t % 0.008) * 260) : Math.exp(-(clap ? t - 0.024 : t) * nd);   // a clap: three quick hands, then the tail
    const f = sf * sn * tn, shell = W * (0.45 * Math.sin(TAU * f * 1.59 * t) + 0.3 * Math.sin(TAU * f * 2.14 * t + 1) + 0.2 * Math.sin(TAU * f * 2.65 * t + 2)) * Math.exp(-t * sd * 1.4);
    return (y * e + ((Math.sin(TAU * f * t) + 0.4 * Math.sin(TAU * f * 1.83 * t)) * Math.exp(-t * sd) + shell) * sb) * 0.8 * g; });
  const hat = (a, g, open) => hit(a, open ? 0.25 : 0.07, (t) => {
    let m = 0; for (const f of RF) m += Math.sin(TAU * f * ht * tn * t) > 0 ? 1 : -1;
    const x = (m / 6) * hm + (r() * 2 - 1) * (1 - hm * 0.6), y = x - hp; hp = x;
    return y * Math.exp(-t * (open ? ho : hc)) * hg * g; });
  const perc = (a, g, low) => hit(a, 0.3, (t) => {
    const f = pf * pt * tn * (low ? 0.67 : 1), n = r() * 2 - 1;
    if (pk === 0) return (Math.sin(TAU * (f * t + 0.35 * (1 - Math.exp(-t * 60)))) * Math.exp(-t * pd) + n * Math.exp(-t * 180) * 0.35) * pg * g;
    if (pk === 1) return ((Math.sin(TAU * f * t) > 0 ? 0.5 : -0.5) + (Math.sin(TAU * f * 1.48 * t) > 0 ? 0.5 : -0.5)) * Math.exp(-t * pd) * pg * g;
    if (pk === 2) { const y = n - pp; pp = n; return y * Math.min(1, t / 0.012) * Math.exp(-t * pd) * pg * g; }
    if (pk === 3) return Math.sin(TAU * f * t + 4 * Math.exp(-t * pd) * Math.sin(TAU * f * 2.76 * t)) * Math.exp(-t * pd) * pg * g;
    return (Math.sin(TAU * f * t) + 0.6 * Math.sin(TAU * f * 0.31 * t)) * Math.exp(-t * pd) * pg * g; });
  for (let i = 0; i * st < d.length; i++) {   // the two bars, then on into them again: no silence at the end
    const at = Math.floor(i * st + (i % 2 ? st * K.swing : 0)), [k, s, h, p] = beat.map((b) => b[i % 32]), gh = r() < ghost;
    // no two hits are the same when a hand plays them: a little late, a little louder or softer, a little off in pitch
    const by = (play, g, x) => { const v = 1 + K.human * (r() - 0.5), late = Math.floor(K.human * r() * 0.008 * SR); tn = 1 + K.human * (r() - 0.5) * 0.08; play(at + late, g * v, x); };
    if (LV[k]) by(kick, LV[k]);
    if (LV[s]) by(snare, LV[s]); else if (gh) by(snare, 0.2);
    if (LV[h]) by(hat, h === '-' ? 0.4 : i % 4 ? 0.75 : 1, h === 'o');
    if (LV[p]) by(perc, p === '-' ? 0.35 : 1, p === 'o');
  }
  if (K.room) {   // a small room: four echoes that feed themselves, each darker than the last
    const dry = Float32Array.from(d);
    for (const L of [1116, 1277, 1422, 1557]) {
      const b = new Float32Array(L); let lp = 0;
      for (let i = 0, k = 0; i < d.length; i++, k = (k + 1) % L) { const o = b[k]; lp += 0.55 * (o - lp); b[k] = dry[i] + lp * 0.68; d[i] += o * K.room * 0.3; }
    }
  }
  for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * K.drive) + (K.dust ? (r() * 2 - 1) * K.dust : 0);
}
