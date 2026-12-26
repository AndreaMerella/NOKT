// DRIS code-to-music runtime.
//
// Evolved from the original live coder: same verbs (noise, play, synth, tone,
// beat, wait, loop, bpm, rand, choose, prob, euclidean) compiled with new Function,
// but instead of firing setTimeouts once, the whole program is a *cycle* that the
// clock re-runs on every bar line. Ctrl/Cmd+Enter compiles + dry-runs the new
// code and hot-swaps it on the next bar — playback never stops.
//
// Mini-notation for seq(target, 'pattern'):
//   x  hit       X  accent      .  -  ~  _  rest      7!  x!  accent any step (acid: louder, the filter opens further)
//   x*4         ratchet (4 hits inside the step)
//   x?0.75      probability   (bare ? = 0.5)
//   7  -12      pitched hit, semitone offset
//   x(3,8)      euclidean: 3 hits over 8 steps (x(3,8,2) rotated)
//   [x x]       several steps squeezed into one       <0 7 -5>  one of them per bar, in turn
//   combine: X*2?0.3   7*3   [x <x x*2>]   |  is a visual separator
//
// slices('0 1 2 3 4 5 6 7 | …', { bars: 2 }) — a breakbeat sequencer: numbers are 16th slices of
//   the source (break, jungle, or your own 1- or 2-bar loop from FILE), re-pitched to the tempo.
//   '0 1 2 … 31' plays it straight; repeat, reorder or ratchet slices (12*4) to edit it.
//   k s h play the kick, snare and hat NOKT finds in the source (any source, your own SAMPLE too):
//   slices('k . h . s . h k | . k h . s . h .') · K S H accented · k2 s3 the 2nd, 3rd strongest.
//   opts: bars, of (number of slices in the sample, default 32), fit (false = no re-pitch), voice.
//
// chords('Am9 Fmaj7 - G', { style: 'pad', bars: 1, rhythm: 'x . . x | ...' })
//   one chord per bar (or per `bars`), '-' holds the previous chord one more slot.
//   Without rhythm each chord is held; with rhythm it is re-struck on each hit.
//   arp: 'up' | 'down' | 'updown' | 'random' plays its notes one at a time, on the rhythm (eighths if there is none).
//
// mix(channel, { level, pan, mute, solo, room, echo }, { over: bars })
//   the mixing desk, from the score. channel: HIT SUB BAND GRAIN PAD · ROOM ECHO · MASTER
//   body · bite · air: a three-band EQ in dB, -12 to 12 (warmth or mud at 200 Hz · the crack at 2.2 kHz · the top from 8 kHz):
//     mix('HIT', { body: -4, bite: 3 })
//   low: a cut in Hz, what lies below it goes: mix('PAD', { low: 250 }) leaves the low end to the bass (not on SUB).
//   level in dB (0 = as designed, -60 = off) · pan -1..1 · room/echo = send amounts 0..1
//   ROOM also takes size (seconds), ECHO takes fb (0..0.85), MASTER takes level.
//   A value written [from, to] glides across `over` bars (default 1):
//     mix('BAND', { echo: [0, 0.7] }, { over: 4 })     // the melody slowly melts into echoes
//     every(8, () => mix('HIT', { mute: true }))        // drums drop out every 8th bar
// radio(line?, { vol, pitch, clean }) — a spoken line from an intercepted radio conversation:
//     radio() next line · radio(3) line 3 · radio('numbers') a scene (nightjar numbers tower all)
//     radio('Bravo six, hold position', { as: 'bravo' }) — any words, spoken live (browser)
//     played like an instrument: { rev: true } · { stutter: 3 } its first 16th three times first ·
//     { chop: 8 } gated in eighths · { thru: 'DLY' } into a patch effect (browser) · { robot: true }
// say('any words', { as: 'name', vol, pitch, radio: false }) — a live voice, clean by default
//
// wob('8 8 16 4t | 2 . 16t 32', { notes: '0 0 3 -2', cut, res, depth, grit, bars }) — a wobble bass on SUB.
//   Each number is a held note whose filter wobbles that many times per bar (t = triplets: 4t, 8t, 16t);
//   every note restarts its wobble on the grid.  .  is silence,  -  holds the note before (and its wobble).
//   notes: semitones, one per note, in turn.  cut (Hz, closed) · res · depth 0..1 (how far it opens) · grit 0..1 (drive).
//   0 = a plain held note (no wobble: deep sub).  shape: sine (wub) · down (opens hard, closes slowly) · up (yoy) · square (gated).
//   glide: seconds to slide from the note before.  key: 'F' (else the song's key(), else the source's own low note).
// Knobs as patterns: set('FILT.cut', '400 . 2k 800') · mix('BAND', { echo: '0 . . 0.7' }) · bpm('<170 170 170 85>')
//   each number sets the knob on its step and it stays there; . keeps it; [ ] < > work as in any pattern; 2k = 2000.
//   { glide: true } slides from one value to the next; { bars: 2 } spreads the pattern over 2 bars.
// ENERGY: one value from 0 to 1 that you play (the ENERGY fader, a MIDI knob, a plugin parameter).
//   Any line can say when it plays: { energy: 0.6 } from 0.6 up · { energy: [0, 0.3] } only between 0 and 0.3.
//   It is checked on every step, so lines come in and drop out the moment the fader crosses them.
//   energy() reads the value (at the start of each pass), e.g. set('FILT.cut', 300 + energy() * 6000).
// seq('MONO', '0 _ 3 . | 7 _ 5 .', { sound: 'acid' }) — the analog-style synth (src/mono.js); _ holds the note on.
// key('E') — SUB, BAND, MONO and wob() are tuned to this key from here on, so they sit with chords().
// { chord: true } on seq(): the numbers climb the chord that is sounding, instead of counting semitones: 0 is its lowest note
//   from the key note up, 1 the next … then the octave above; -1 the one below; 2.5 the note of the scale between 2 and 3.
//   seq('MONO', '0 1 2 3 | 4 3 2 1', { chord: true, key: 'C' }) is an arpeggio that is never out of tune with chords().
// bpm(132, { swing: 0.3 }) — every second 16th comes late by 0.3 of a step (garage), except in slices(): a break has its own.
// { follow: true } on seq() or wob(): the notes move with the chords (by the distance from the key to each chord's root).

import { parseChord } from './pad.js';

export const VERBS = [
  'seq', 'p', 'hit', 'chords', 'slices', 'wob', 'set', 'mix', 'source', 'rule', 'mutate', 'every', 'bar', 'song', 'left',
  'noise', 'play', 'synth', 'tone', 'radio', 'say',
  'bpm', 'tempo', 'key', 'beat', 'wait', 'loop',
  'rand', 'choose', 'prob', 'euclidean', 'sine', 'log', 'energy',
];

// key('F') · key('C#') · key('Bb') · key('E2'): the root in Hz at octave 1 (F1 = 43.65 Hz) unless an octave is given
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function keyHz(name) {
  const m = /^\s*([A-Ga-g])([#b]?)(-?\d)?\s*$/.exec(String(name));
  if (!m) throw new Error(`key: can't read "${name}" — use a note like 'F', 'C#', 'Bb' or 'E2'`);
  const semi = NOTE[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), oct = m[3] != null ? +m[3] : 1;
  return 440 * Math.pow(2, (semi + (oct + 1) * 12 - 69) / 12);
}
const TUNED = new Set(['SUB', 'BAND', 'MONO']);
const rootPc = (name) => { const m = /^\s*([A-Ga-g])([#b]?)/.exec(String(name)); return m ? (NOTE[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12 : 0; };
const ARPS = ['up', 'down', 'updown', 'random'];
export const WOB_SHAPES = ['sine', 'down', 'up', 'square'];

export function compile(code) {
  // SyntaxError surfaces here, before anything is swapped in
  return new Function(...VERBS, '"use strict";\n' + code);
}

// mix() → MIX.* params (the same keys the MIXER shows)
const MIX_KEYS = { level: 'LEVEL', pan: 'PAN', mute: 'MUTE', solo: 'SOLO', room: 'ROOM', echo: 'ECHO', low: 'LOW', body: 'BODY', bite: 'BITE', air: 'AIR', size: 'SIZE', fb: 'FB' };
export function mixKey(channel, field) {
  const ch = String(channel).toUpperCase(), f = MIX_KEYS[String(field).toLowerCase()];
  if (!f) throw new Error(`mix: unknown setting "${field}" — use ${Object.keys(MIX_KEYS).join(' ')}`);
  if (ch === 'MASTER') { if (f !== 'LEVEL') throw new Error('mix: MASTER only takes level'); return 'MIX.MASTER'; }
  if ((ch === 'ROOM' || ch === 'ECHO') && !['LEVEL', 'SIZE', 'FB'].includes(f)) throw new Error(`mix: ${ch} takes level${ch === 'ROOM' ? ' and size' : ' and fb'}`);
  if (f === 'LOW' && ch === 'SUB') throw new Error('mix: SUB has no low cut, it owns the low end');
  return `MIX.${ch}.${f}`;
}

const GHOST = new Set(['GRAIN', 'HIT', 'CRACK', 'PINK', 'SCAN']);
const TOKEN = /^([+-]?\d*\.?\d+k?|[xXo]|[kshKSH]\d?|[.\-~_])(?:\*(\d+))?(?:\?(\d*\.?\d+)?)?(?:\((\d+),(\d+)(?:,(-?\d+))?\))?$/;
const patCache = new Map();
// Pattern grammar (one string = one bar, or `bars` bars):
//   step   x X . 7 -12, with *N ratchet, ?P probability, (k,n[,r]) euclidean: x(3,8) = 8 steps, 3 hits
//   [a b]  several steps squeezed into one          <a b c>  one of them per bar, in turn
// A step is null (rest), an atom { vel, pitch, ratchet, prob, at:[start,len] }, { sub: [...] } or { alt: [...] }.
const TIE = Object.freeze({ tie: true });
export function parsePattern(src) {
  if (Array.isArray(src)) src = src.map((v) => (v ? 'x' : '.')).join(' ');   // euclidean() arrays
  src = String(src);
  if (patCache.has(src)) return patCache.get(src);
  let i = 0;
  const fail = (msg) => { throw new Error(`${msg} in pattern '${src}'`); };
  const atom = (t0, at) => {
    const acc = t0.includes('!'), t = acc ? t0.replace(/!/g, '') : t0;   // 7! x! 7!*2: an accent, anywhere in the step
    const m = TOKEN.exec(t);
    if (!m) fail(`bad step "${t}"`);
    const head = m[1], cls = /^[kshKSH]/.test(head) ? head[0].toLowerCase() : null;
    if (head === '_') return [TIE];   // _ holds the note before it on (a rest everywhere a note has no length)
    const one = '.-~'.includes(head) ? null : {
      num: !cls && /\d/.test(head),   // a note number (follow: true moves it with the chords), not a plain hit
      vel: acc ? 1.15 : /^[XKSH]/.test(head) ? 1 : 0.75,   // 7! x! an accent (on the SYNTH the filter opens further, as on a 303)
      pitch: !cls && /\d/.test(head) ? parseFloat(head) * (head.endsWith('k') ? 1000 : 1) : 0,   // 2k = 2000 (for knobs)
      cls, ci: cls ? Math.max(0, (parseInt(head.slice(1), 10) || 1) - 1) : 0,   // k s h: a kick, snare or hat found in the source (k2 = the second strongest)
      ratchet: m[2] ? Math.max(1, Math.min(16, +m[2])) : 1,
      prob: t.includes('?') ? (m[3] != null ? +m[3] : 0.5) : 1,
      at,
    };
    if (!m[5]) return [one];
    const k = +m[4], n = Math.max(1, Math.min(64, +m[5])), r = +(m[6] || 0);   // x(3,8) → 8 steps
    const hit = (q) => (q * Math.min(k, n)) % n < Math.min(k, n);   // the Tidal / Bjorklund spread: x(3,8) = x . . x . . x .
    return Array.from({ length: n }, (_, q) => (hit((((q - r) % n) + n) % n) && one ? one : null));
  };
  const seq = (close) => {
    const out = [];
    while (i < src.length) {
      const c = src[i];
      if (/\s|\|/.test(c)) { i++; continue; }
      if (c === close) { i++; return out; }
      if (c === ']' || c === '>') fail(`unexpected "${c}"`);
      if (c === '[' || c === '<') {
        i++;
        const inner = seq(c === '[' ? ']' : '>');
        if (!inner.length) fail(`empty ${c}${c === '[' ? ']' : '>'}`);
        out.push(c === '[' ? { sub: inner } : { alt: inner });
        continue;
      }
      const start = i;
      while (i < src.length && !/[\s|[\]<>]/.test(src[i])) { if (src[i] === '(') { while (i < src.length && src[i] !== ')') i++; } i++; }
      out.push(...atom(src.slice(start, i), [start, i - start]));
    }
    if (close) fail(`missing "${close}"`);
    return out;
  };
  const steps = seq(null);
  patCache.set(src, steps);
  return steps;
}

function euclidean(steps, pulses) {
  const out = []; let bucket = 0;
  for (let i = 0; i < steps; i++) { bucket += pulses; if (bucket >= steps) { bucket -= steps; out.push(1); } else out.push(0); }
  return out;
}

// Run one cycle of a compiled program.
// env: { bar, since (bars since the piece was loaded), bpm(), setBpm(n), log(msg), rot: {TARGET: n} }
// returns { events, steps, rules }   (event.pos is in 16th steps from the cycle start)
export function runCycle(fn, env) {
  const events = [], seqs = [], rules = [];
  let swing = 0;
  let cur = 0, chordEnd = 0, rampEnd = 0, songHz = 0, songLeft = 0, songRoot = null, songPart = null;
  const spans = [];   // where each chord sounds, for { follow: true }
  const loops = [];   // chord and wob lines: repeated to fill the cycle, as seq lines are
  const up = (s) => String(s).toUpperCase();
  // a knob played as a pattern: set('FILT.cut', '400 . 2k 800') — each number is that knob's value from that step
  const knob = (key, pattern, opts = {}) => seqs.push({ knob: String(key), steps: parsePattern(pattern), src: String(pattern), opts });
  const api = {
    seq(target, pattern, opts = {}) { const t = up(target), o = { ...opts }; if (o.key != null) { o.hz = keyHz(o.key); delete o.key; } else if (songHz && TUNED.has(t)) o.hz = songHz; seqs.push({ target: t, steps: parsePattern(pattern), src: String(pattern), opts: o }); },
    // key('E'): SUB, BAND and wob() play in this key from here on (as the chords do), instead of the source's own pitch
    key(name) { songHz = name == null || name === false ? 0 : keyHz(name); songRoot = songHz ? rootPc(name) : null; },
    // slices('0 1 2 3 …', { bars, of, fit, voice }) — play the source as a chopped break: each number
    // is a 16th slice of the sample, played on that step (re-pitched to the tempo unless fit: false)
    slices(pattern, opts = {}) { const { voice = 'HIT', ...o } = opts; seqs.push({ target: up(voice), steps: parsePattern(pattern), src: String(pattern), opts: { ...o, sliced: true } }); },
    chords(prog, opts = {}) {
      const list = [], psrc = String(prog);
      for (const m of psrc.matchAll(/[^\s|]+/g)) {
        const t = m[0];
        if ('-_~'.includes(t)) { if (list.length) list[list.length - 1].n++; }
        else { if (env.checkChord) env.checkChord(t); list.push({ name: t, n: 1, hl: [psrc, m.index, t.length] }); }
      }
      const per = Math.max(0.25, opts.bars || 1), arp = opts.arp ? String(opts.arp === true ? 'up' : opts.arp).toLowerCase() : null;
      if (arp && !ARPS.includes(arp)) throw new Error(`chords: arp is one of ${ARPS.join(' ')}`);
      const rhythm = opts.rhythm || arp ? parsePattern(opts.rhythm || 'x x x x x x x x') : null;
      const { rhythm: _r, bars: _b, once: _o, arp: _a, gate = rhythm ? 0.8 : 1, ...rest } = opts;
      let pos = cur;
      const first = events.length;
      for (const c of list) {
        const span = c.n * per * 16;
        if (rhythm && rhythm.length) {
          let k = 0;   // the arp starts again from its first note on every chord
          const len = 16 / rhythm.length;
          for (let b = 0; b < span; b += 16) rhythm.forEach((tk, i) => { const tok = tk && (tk.alt ? tk.alt[0] : tk.sub ? tk.sub[0] : tk);
            if (!tok || tok.tie || b + i * len >= span || Math.random() >= tok.prob) return;
            events.push({ pos: pos + b + i * len, target: 'PAD', hl: c.hl, opts: { ...rest, chord: c.name, vel: tok.vel * (rest.vel ?? 1), pitch: tok.pitch + (rest.pitch || 0), steps: len * tok.ratchet ** -1 * gate * (rest.hold || 1), ...(arp ? { arp: arp === 'random' ? 'up' : arp, one: arp === 'random' ? Math.floor(Math.random() * 60) : k++ } : {}) } });
          });
        } else events.push({ pos, target: 'PAD', hl: c.hl, opts: { vel: 0.8, ...rest, chord: c.name, steps: span * gate } });
        spans.push({ from: pos, to: pos + span, root: rootPc(c.name), name: c.name });
        pos += span;
      }
      if (pos > cur && !opts.once) loops.push({ evs: events.slice(first), start: cur, period: pos - cur, spans: spans.slice(-list.length) });
      chordEnd = Math.max(chordEnd, pos);
    },
    wob(pattern, opts = {}) {
      const src = String(pattern), toks = [], notes = opts.notes != null ? String(opts.notes).split(/[\s|]+/).filter(Boolean).map(Number) : [0];
      if (notes.some((n) => !Number.isFinite(n))) throw new Error(`wob: notes are semitones, like '0 0 3 -2'`);
      for (const m of src.matchAll(/[^\s|]+/g)) {
        const t = m[0], hl = [src, m.index, t.length];
        if ('.~_'.includes(t)) toks.push({ rest: true });
        else if (t === '-') toks.push({ hold: true });
        else {
          const r = /^(\d+)(t?)$/i.exec(t);
          if (!r || ![0, 1, 2, 4, 8, 16, 32].includes(+r[1])) throw new Error(`wob: can't read "${t}" — use 1 2 4 8 16 32 (wobbles per bar), add t for triplets (8t), 0 for a plain held note, . for silence, - to hold`);
          toks.push({ cpb: +r[1] * (r[2] ? 1.5 : 1), hl });
        }
      }
      if (!toks.length) return;
      const bars = Math.max(0.25, opts.bars || 1), len = (bars * 16) / toks.length;
      const { notes: _n, bars: _b, key: kk, glide = 0, shape = 'sine', once: _o, ...rest } = opts;
      const hz = kk != null ? keyHz(kk) : songHz;
      const sh = WOB_SHAPES.indexOf(String(shape).toLowerCase());
      if (sh < 0) throw new Error(`wob: shape is one of ${WOB_SHAPES.join(' ')}`);
      let k = 0, last = null;
      const first = events.length;
      toks.forEach((tk, i) => {
        if (tk.hold) { if (last) last.opts.steps += len; return; }
        if (tk.rest) { last = null; return; }
        const pitch = notes[k++ % notes.length] + (rest.pitch || 0);
        const o = { vel: 0.85, ...rest, wob: tk.cpb, shape: sh, pitch, steps: len };
        if (hz) o.hz = hz;
        if (opts.follow) o.follow = true;
        if (glide > 0 && last && last.opts.pitch !== pitch) { o.from = last.opts.pitch; o.glide = Math.min(1, +glide); }   // slide in from the note before
        last = { pos: cur + i * len, target: 'SUB', hl: tk.hl, opts: o };
        events.push(last);
      });
      if (!opts.once) loops.push({ evs: events.slice(first), start: cur, period: bars * 16 });   // once: true plays it a single time per pass
      chordEnd = Math.max(chordEnd, cur + bars * 16);
    },
    hit(target, opts = {}) { events.push({ pos: cur, target: up(target), opts }); },
    // set('FILT.cut', 800) · set('FILT.cut', [300, 4000], { over: 4 }) glides there across 4 bars
    set(key, val, opts = {}) {
      if (typeof val === 'string') return knob(key, val, opts);
      if (Array.isArray(val) && val.length === 2) {
        const over = Math.max(1 / 16, opts.over || 1) * 16, a = +val[0], b = +val[1], n = Math.max(1, Math.round(over));
        for (let i = 0; i <= n; i++) events.push({ pos: cur + Math.min(over - 0.01, (i * over) / n), kind: 'set', key: String(key), val: a + (b - a) * (i / n) });
        rampEnd = Math.max(rampEnd, cur + over);
      } else events.push({ pos: cur, kind: 'set', key: String(key), val: +val });
    },
    mix(channel, settings = {}, opts = {}) {
      const over = Math.max(1 / 16, opts.over || 1) * 16;   // in steps
      for (const [field, raw] of Object.entries(settings)) {
        const key = mixKey(channel, field);
        if (typeof raw === 'string') { knob(key, raw, opts); continue; }
        const num = (v) => (typeof v === 'boolean' ? (v ? 1 : 0) : +v);
        if (Array.isArray(raw) && raw.length === 2) {         // glide [from, to] across `over`
          const a = num(raw[0]), b = num(raw[1]), n = Math.max(1, Math.round(over));
          for (let i = 0; i <= n; i++) events.push({ pos: cur + Math.min(over - 0.01, (i * over) / n), kind: 'set', key, val: a + (b - a) * (i / n) });
          rampEnd = Math.max(rampEnd, cur + over);
        } else events.push({ pos: cur, kind: 'set', key, val: num(raw) });
      }
    },
    // applies when the program is (re)evaluated, so the SOURCE buttons still work afterwards
    // source('rain', 3) · source('rhodes', 2, ['vapor']) — sample tools as a list
    source(kind, seed = 1, fx = []) { if (env.fresh) events.push({ pos: cur, kind: 'source', src: kind, seed, fx }); },
    rule(kind, opts = {}) { rules.push(typeof kind === 'function' ? { kind: 'fn', fn: kind, ...opts } : { kind, ...opts }); },
    mutate(kind = 'rewire', opts = {}) { events.push({ pos: cur, kind: 'mutate', rule: { kind, ...opts } }); },
    every(n, f) { if (env.bar % n === 0) f(); },
    // song({ intro: 8, drop: 16, break: 8, drop2: 16 }) → the name of the part playing now, counted in bars
    // from when the piece was loaded; it starts again from the top after the last part. left() = bars left in it.
    // Parts change where the score repeats: keep each line to 4 bars or less and the parts to multiples of it.
    song(parts = {}) {
      const list = Array.isArray(parts) ? parts : Object.entries(parts);
      const total = list.reduce((a, [, n]) => a + Math.max(1, Math.round(+n) || 1), 0);
      if (!total) throw new Error("song: give its parts and their lengths in bars — song({ intro: 8, drop: 16 })");
      let b = ((env.since ?? env.bar) % total + total) % total;
      for (const [name, n0] of list) { const n = Math.max(1, Math.round(+n0) || 1); if (b < n) { songLeft = n - b; songPart = String(name); return songPart; } b -= n; }
      songPart = String(list[list.length - 1][0]); return songPart;
    },
    left() { return songLeft; },
    // --- original verbs (KIT voices + cursor timing) ---
    noise(type, opts) {
      const o = typeof type === 'object' ? { ...type } : { type: type || 'pink' };
      Object.assign(o, opts || {});
      events.push({ pos: cur, target: 'KIT', opts: { kind: 'noise', ...o } });
    },
    // radio() next line · radio(3) a line · radio('numbers') a scene · radio(x, { vol, clean, pitch })
    radio(line, opts = {}) {
      if (line && typeof line === 'object') { opts = line; line = undefined; }
      events.push({ pos: cur, target: 'RADIO', opts: { ...opts, line } });
    },
    // say('any words', { as: 'nightjar', vol, pitch, radio: true }) — a live voice (browser)
    say(text, opts = {}) {
      const { radio: onAir = false, ...rest } = opts;
      events.push({ pos: cur, target: 'RADIO', opts: { clean: !onAir, ...rest, text: String(text) } });
    },
    play(name) { events.push({ pos: cur, target: 'KIT', opts: { kind: 'drum', name } }); },
    synth(type, note, vel = 1) { events.push({ pos: cur, target: 'KIT', opts: { kind: 'synth', type, note, vel } }); },
    tone(freq, dur = 0.3) { events.push({ pos: cur, target: 'KIT', opts: { kind: 'tone', freq, dur } }); },
    bpm(n, opts = {}) { if (typeof n === 'string') knob('TEMPO', n, opts); else env.setBpm(n); if (opts.swing != null) swing = Math.max(0, Math.min(0.6, +opts.swing || 0)); },   // bpm('<170 170 170 85>'): the tempo as a pattern
    beat(b) { cur += b * 4; },
    wait(s) { cur += s * (env.bpm() / 60) * 4; },
    loop(n, f) { for (let i = 0; i < n; i++) f(i); },
    rand(a, b) { if (b === undefined) { b = a == null ? 1 : a; a = 0; } return a + Math.random() * (b - a); },
    choose(arr) { return arr[Math.floor(Math.random() * arr.length)]; },
    prob(p, f) { if (Math.random() < p) f(); },
    euclidean,
    sine(period = 8, lo = 0, hi = 1) { return lo + (hi - lo) * (0.5 + 0.5 * Math.sin((env.bar / period) * Math.PI * 2)); },
    log(...a) { env.log(a.join(' ')); },
  };
  api.energy = () => (env.energy == null ? 1 : +env.energy);
  // { energy: 0.6 } or { energy: [lo, hi] } on any line: its events carry the range, and the player skips them
  // while the ENERGY value is outside it (checked on every step, so a line comes in the moment the fader crosses)
  const gateOf = (g) => {
    const r = Array.isArray(g) ? [+g[0], g.length > 1 ? +g[1] : 1] : [+g, 1];
    if (!r.every(Number.isFinite)) throw new Error('energy: give where the line comes in, 0 to 1 — { energy: 0.6 } or { energy: [0, 0.3] }');
    return r;
  };
  for (const v of ['seq', 'slices', 'chords', 'wob', 'hit', 'set', 'mix', 'radio', 'say', 'noise']) {
    const f = api[v];
    api[v] = (...args) => {
      let at = -1; args.forEach((a, i) => { if (a && typeof a === 'object' && !Array.isArray(a) && 'energy' in a) at = i; });
      if (at < 0) return f(...args);
      const { energy: g, ...rest } = args[at], [lo, hi] = gateOf(g);
      args[at] = rest;
      const e0 = events.length, s0 = seqs.length, l0 = loops.length;
      const out = f(...args);
      for (let i = e0; i < events.length; i++) { events[i].lo = lo; events[i].hi = hi; }
      for (let i = s0; i < seqs.length; i++) seqs[i].gate = [lo, hi];
      for (let i = l0; i < loops.length; i++) for (const e of loops[i].evs) { e.lo = lo; e.hi = hi; }
      return out;
    };
  }
  api.p = api.seq; api.tempo = api.bpm;
  fn(...VERBS.map((v) => (v === 'bar' ? env.bar : api[v])));

  // cycle length: whole bars covering the cursor and the longest seq
  let bars = Math.max(1, Math.ceil(Math.max(cur, chordEnd, rampEnd - 1e-6) / 16 - 1e-9));
  for (const s of seqs) bars = Math.max(bars, s.opts.bars || 1);
  for (const e of events) if (e.kind !== 'set') bars = Math.max(bars, Math.floor(e.pos / 16 + 1e-9) + 1); // a line placed right at the end still sounds
  // a knob line: each number sets the knob on its step and it stays there; . keeps the value before
  // { glide: true } slides from each value to the next instead (in even steps; by ratio for wide ranges such as a cutoff)
  const knobLine = (s) => {
    const per = s.opts.bars || 1, span = per * 16, len = span / s.steps.length, pts = [];
    const put = (tok, pos, w, round) => {
      if (!tok) return;
      if (tok.alt) return put(tok.alt[((round % tok.alt.length) + tok.alt.length) % tok.alt.length], pos, w, Math.floor(round / tok.alt.length));
      if (tok.sub) { tok.sub.forEach((t, k) => put(t, pos + (k * w) / tok.sub.length, w / tok.sub.length, round)); return; }
      if (tok.tie) return;   // _ keeps the value, like .
      if (!tok.num) throw new Error(`a knob pattern takes numbers (400 2k 0.5), . to keep the value — not "${s.src.substr(tok.at[0], tok.at[1])}"`);
      if (Math.random() >= tok.prob) return;
      for (let r = 0; r < tok.ratchet; r++) pts.push({ pos: pos + (r * w) / tok.ratchet, val: tok.pitch, hl: [s.src, tok.at[0], tok.at[1]] });
    };
    for (let b = 0; b < bars; b += per) {
      const round = Math.floor(((env.bar || 1) - 1 + b) / per);
      s.steps.forEach((tok, i) => put(tok, b * 16 + i * len, len, round));
    }
    pts.sort((a, b) => a.pos - b.pos);
    pts.forEach((p, i) => {
      const gate = s.gate ? { lo: s.gate[0], hi: s.gate[1] } : {};
      events.push({ pos: p.pos, kind: 'set', key: s.knob, val: p.val, hl: p.hl, ...gate });
      if (!s.opts.glide) return;
      const q = pts[i + 1] || (pts.length > 1 ? { pos: pts[0].pos + bars * 16, val: pts[0].val } : null);
      if (!q || q.val === p.val) return;
      const ratio = p.val > 0 && q.val > 0 && Math.max(p.val, q.val) / Math.min(p.val, q.val) > 4, n = Math.max(1, Math.round((q.pos - p.pos) * 2));
      for (let k = 1; k < n; k++) {
        const f = k / n, at = p.pos + (q.pos - p.pos) * f;
        if (at >= bars * 16 - 1e-6) break;
        events.push({ pos: at, kind: 'set', key: s.knob, val: ratio ? p.val * Math.pow(q.val / p.val, f) : p.val + (q.val - p.val) * f, ...gate });
      }
    });
  };
  for (const s of seqs) {
    const n = s.steps.length; if (!n) continue;
    if (s.knob) { knobLine(s); continue; }
    const span = (s.opts.bars || 1) * 16, len = span / n;
    const rot = ((env.rot[s.target] || 0) % n + n) % n;
    const dens = env.density ?? 0.5, ghost = GHOST.has(s.target), sl = s.opts.sliced;
    let held = null;   // the last note of this line, which a _ lengthens
    // one step (atom, [group] or <alternation>) over [pos, pos+w)
    // a roll builds into the next beat, as a drummer plays it: x*4 = 0.7 0.8 0.9 1, x*2 = 0.8 1 (all the same was a machine gun)
    const roll = (r, n) => (n > 1 ? 1 - 0.4 * (1 - (r + 1) / n) : 1);
    const emit = (tok, pos, w, round) => {
      if (!tok) return;
      if (tok.alt) return emit(tok.alt[((round % tok.alt.length) + tok.alt.length) % tok.alt.length], pos, w, Math.floor(round / tok.alt.length));
      if (tok.sub) { const m = tok.sub.length; tok.sub.forEach((t, k) => emit(t, pos + (k * w) / m, w / m, round)); return; }
      if (tok.tie) { if (held && held.pos + held.opts.steps >= pos - 1e-6) held.opts.steps += w; return; }   // _ : the note before goes on
      if (tok.cls && !sl) throw new Error(`"${tok.cls}" plays a ${({ k: 'kick', s: 'snare', h: 'hat' })[tok.cls]} found in the source: use it in slices('k . s .'), or x for a plain hit`);
      if (Math.random() >= tok.prob) return;
      if (dens < 0.45 && tok.vel < 1 && Math.random() < (0.5 - dens) * 2) return;
      const hl = tok.at ? [s.src, tok.at[0], tok.at[1]] : undefined;
      for (let r = 0; r < tok.ratchet; r++) {
        events.push(held = {
          pos: pos + (r * w) / tok.ratchet,
          target: s.target, hl, ...(s.gate ? { lo: s.gate[0], hi: s.gate[1] } : {}),
          opts: sl
            ? { ...s.opts, ...(tok.cls ? { cls: tok.cls, ci: tok.ci } : { slice: tok.pitch }), vel: (tok.vel === 1 ? 1 : 0.9) * (s.opts.vel ?? 1) * roll(r, tok.ratchet), pitch: s.opts.pitch || 0, steps: w / tok.ratchet }
            : { ...s.opts, follow: !!(s.opts.follow && tok.num), ...(s.opts.chord === true ? { chord: true, deg: tok.num ? tok.pitch : 0 } : {}), note: tok.num, vel: tok.vel * (s.opts.vel ?? 1) * roll(r, tok.ratchet), pitch: tok.pitch + (s.opts.pitch || 0), steps: w / tok.ratchet },
        });
      }
    };
    for (let b = 0; b < bars; b += s.opts.bars || 1) {
      const round = Math.floor(((env.bar || 1) - 1 + b) / (s.opts.bars || 1));   // which turn of <a b>
      for (let i = 0; i < n; i++) {
        const tok = s.steps[(i + rot) % n];
        // DENSITY macro: above the middle adds soft ghost hits to texture voices, below it thins unaccented hits
        if (!tok) {
          if (sl) continue;
          if (ghost && dens > 0.55 && Math.random() < (dens - 0.5) * 0.7) events.push({ pos: b * 16 + i * len, target: s.target, ...(s.gate ? { lo: s.gate[0], hi: s.gate[1] } : {}), opts: { ...s.opts, ...(s.opts.chord === true ? { deg: 0 } : {}), vel: 0.4 * (s.opts.vel ?? 1), pitch: s.opts.pitch || 0, steps: len } });
          continue;
        }
        emit(tok, b * 16 + i * len, len, round);
      }
    }
  }
  // a chord or wob line shorter than the cycle plays again until the cycle ends (knob lines are done above)
  for (const L of loops) {
    for (let k = 1; L.start + k * L.period < bars * 16 - 1e-6; k++) {
      const sh = k * L.period;
      for (const e of L.evs) if (e.pos + sh < bars * 16 - 1e-6) events.push({ ...e, pos: e.pos + sh, opts: { ...e.opts } });
      if (L.spans) for (const x of L.spans) spans.push({ from: x.from + sh, to: x.to + sh, root: x.root, name: x.name });
    }
  }
  // follow: true — notes move with the chords: each is raised by the distance from the key (or the first
  // chord) to the root of the chord sounding at that moment, taking the nearer way (down past a tritone)
  if (spans.length) {
    const ref = songRoot ?? spans[0].root, loop = spans[spans.length - 1].to - spans[0].from;
    let prev = null;
    for (const e of events.filter((x) => x.opts && x.opts.follow).sort((x, y) => x.pos - y.pos)) {
      const at = spans[0].from + ((((e.pos - spans[0].from) % loop) + loop) % loop);
      const sp = spans.find((x) => at >= x.from - 1e-6 && at < x.to - 1e-6) || spans[0];
      let off = (((sp.root - ref) % 12) + 12) % 12; if (off > 6) off -= 12;
      e.opts.pitch += off;
      if (e.opts.wob != null) { if (e.opts.from != null && prev) e.opts.from = prev.opts.pitch; prev = e; }   // a glide starts from the note before, as moved
    }
  }
  // chord: true — the numbers climb the chord sounding at that moment, from the key note up
  const climb = events.filter((x) => x.opts && x.opts.chord === true);
  if (climb.length) {
    const loop = spans.length ? spans[spans.length - 1].to - spans[0].from : 0, pcs = (c, below = 99) => c.iv.filter((i) => i < below).map((i) => (c.root + i) % 12);
    const all = new Set(spans.flatMap((x) => pcs(parseChord(x.name))));
    for (const e of climb) {
      if (!loop) throw new Error('chord: true needs chords() in the piece: its numbers climb the chord that is playing');
      const at = spans[0].from + ((((e.pos - spans[0].from) % loop) + loop) % loop);
      const c = parseChord((spans.find((x) => at >= x.from - 1e-6 && at < x.to - 1e-6) || spans[0]).name);
      if (!e.opts.hz && TUNED.has(e.target)) e.opts.hz = keyHz('C');
      const k = e.opts.hz ? Math.round(12 * Math.log2(e.opts.hz / 440)) + 69 : 0, up12 = (pc) => (((pc - k) % 12) + 12) % 12;
      const rung = [...new Set(pcs(c, 12).map(up12))].sort((x, y) => x - y), L = rung.length;
      const step = (n) => rung[((n % L) + L) % L] + 12 * Math.floor(n / L);
      const d = e.opts.deg, lo = step(Math.floor(d));
      let p = lo;
      if (d % 1) {   // between two notes of the chord: a passing note, from the chord's own colours or the piece's scale
        const hi = step(Math.floor(d) + 1), own = new Set(pcs(c).map(up12)), scale = new Set([...all].map(up12)), mod = (x) => ((x % 12) + 12) % 12;
        let best = 99;
        for (let q = lo + 1; q < hi; q++) {
          const cost = (own.has(mod(q)) ? 0 : scale.has(mod(q)) ? 2 : 50) + (rung.includes(mod(q - 1)) ? 4 : 0) + Math.abs(q - (lo + hi) / 2) * 0.1;
          if (cost < Math.min(best, 50)) { best = cost; p = q; }
        }
      }
      e.opts.pitch = p + (e.opts.pitch - e.opts.deg);
      delete e.opts.deg; delete e.opts.chord;
    }
  }
  if (swing) for (const e of events) if (e.target && e.opts?.slice == null && !e.opts?.cls) {   // every second 16th late; what lies between moves with it
    const p = e.pos % 2; e.pos += p <= 1 ? p * swing : (2 - p) * swing;
  }
  for (const e of events) if (e.opts && 'follow' in e.opts) delete e.opts.follow;
  events.sort((a, b) => a.pos - b.pos);
  return { events, steps: bars * 16, rules, part: songPart && { name: songPart, left: songLeft } };
}
