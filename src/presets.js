// Styles, one-click presets and a style-aware randomizer that writes readable code.
// A preset is a partial .dris: instrument, source (+ sample tools), tempo, master,
// params, effect chains, code. Params not named fall back to defaults, so every
// preset starts clean.
//
// Index cheat-sheet for stepped params:
//   DLY.div   0 1/16 · 1 1/8T · 2 1/8 · 3 1/4T · 4 3/16 · 5 1/4 · 6 3/8 · 7 1/2
//   CHOP.div  0 1/8 · 1 1/8T · 2 1/16 · 3 1/16T · 4 1/32
//   FILT.mode 0 LP · 1 HP · 2 BP          PAD.style 0 pad · 1 keys · 2 stab · 3 glass · 4 choir
import { chains } from './chains.js';
import { KITS } from './drumkits.js';
import { SONGS, PACKS } from './songs.js';

const P = (o) => ({ format: 'dris', version: 2, autoMutate: true, drift: 0.15, space: 0.2, ...o, graph: chains(o.chains) });

export const GENRES = [
  { id: 'AMBIENT', tip: 'slow and wide: places, pads, long reverbs (70–85 bpm)' },
  { id: 'IDM', tip: 'Autechre-leaning: cold metallic grids, euclidean rhythms that rotate and rewire themselves (95–140 bpm)' },
  { id: 'JUNGLE', tip: 'jungle / drum & bass: a syncopated break re-cut every bar, ghost snares, rolls, deep sub (160–175 bpm)' },
  { id: 'GARAGE', tip: 'two-step: the kick skips the third beat, shuffled hats, warm chord stabs, a bass that answers the drums (130–136 bpm)' },
  { id: 'DUBSTEP', label: 'DEEP 140', tip: 'halftime at 140: sub pressure, space between the hits, the snare on 3 in a big room, dub echoes; the bass holds, slides or wobbles (138–142 bpm)' },
  { id: 'DRILLNBASS', label: "DRILL'N'BASS", tip: 'Aphex-style: hyper-edited breaks, machine-gun rolls and stutters under a sweet, naive melody (165–190 bpm)' },
  { id: 'BREAKCORE', tip: 'louder and messier than jungle: shuffled, shredded breaks under sad, huge chords (175–200 bpm)' },
  { id: 'GLITCH', tip: 'clicks and cuts: microsound stutters and broken machines, clean and never harsh' },
  { id: 'VAPORWAVE', tip: 'slowed, warm, wobbling electric piano in an empty mall (72–85 bpm)' },
];

export const PRESETS = [
  // ───────────── AMBIENT ─────────────
  P({
    name: 'RAIN ON GLASS', genre: 'AMBIENT', instrument: 'archaeology', inst: { source: { kind: 'rain', seed: 4 } }, bpm: 76, space: 0.3, drift: 0.25,
    chains: { SUB: [], HIT: ['VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['FILT', 'VERB'], PAD: ['DLY', 'VERB'] },
    params: { 'MIX.MASTER': -0.6, 'VERB.mix': 0.6, 'VERB.size': 6.5, 'VERB.damp': 0.7, 'DLY.div': 3, 'DLY.fb': 0.45, 'DLY.wet': 0.3, 'FILT.cut': 3200, 'FILT.lfo': 0.3,
      'GRAIN.size': 0.16, 'GRAIN.dens': 3, 'GRAIN.spray': 0.9, 'GRAIN.vol': 0.8, 'BAND.q': 34, 'BAND.len': 1.1, 'SUB.len': 1.8, 'SUB.vol': 0.7, 'PAD.cut': 1900, 'PAD.attack': 1.6, 'PAD.release': 3 },
    code: `// RAIN ON GLASS — a rain recording becomes the room, chords drift through it
bpm(76)

// the harmony: each chord lasts 2 bars, played by the soft 'pad' synth
chords('Cmaj9 Em9 Am9 Fmaj7#11 | Dm9 C/E Fmaj9 G7sus4', { style: 'pad', bars: 2 })

// GRAIN = a constant wash of tiny pieces of the rain
seq('GRAIN', 'x x x x | x x x x | x x x x | x x x x', { vel: 0.7 })

// BAND sings single notes it finds inside the rain (numbers = semitones)
seq('BAND',  '. . . . | 2 . . . | . . 3 . | . . . . | . . . . | 4 . . . | . . 2.5 . | 2 . . .', { chord: true, bars: 8, key: 'C' })   // chord: true = the numbers climb the chord that is playing

// SUB = a deep heartbeat once every two bars
seq('SUB',   'X . . . | . . . . | . . . . | . . . .', { bars: 2 })

rule('dig',   { every: 4, voice: 'GRAIN' })                       // move the grains somewhere new
rule('nudge', { every: 2, target: 'PAD.cut', range: [1200, 3200] }) // slowly open/close the chords
`,
  }),
  P({
    name: 'TIDE CHOIR', genre: 'AMBIENT', instrument: 'archaeology', inst: { source: { kind: 'waves', seed: 9 } }, bpm: 70, space: 0.35, drift: 0.3,
    chains: { SUB: [], HIT: ['VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['VERB'], PAD: ['CHOP', 'VERB'] },
    params: { 'MIX.MASTER': 0.8, 'VERB.mix': 0.55, 'VERB.size': 7.5, 'VERB.damp': 0.75, 'DLY.div': 6, 'DLY.fb': 0.5, 'DLY.wet': 0.35, 'CHOP.div': 1, 'CHOP.depth': 0.35, 'CHOP.drop': 0.1, 'CHOP.duty': 0.9,
      'GRAIN.size': 0.22, 'GRAIN.dens': 2, 'GRAIN.spray': 1, 'BAND.q': 40, 'BAND.len': 1.4, 'BAND.vol': 0.8, 'SUB.len': 2.2, 'SUB.vol': 0.6, 'PAD.style': 4, 'PAD.attack': 2.2, 'PAD.release': 4, 'PAD.cut': 2400 },
    code: `// TIDE CHOIR — surf breathing under a slow vowel choir
bpm(70)
chords('Dmaj9 F#m7 Bm9 Gmaj9 | Em9 D/F# Gmaj7#11 A7sus4', { style: 'choir', bars: 2 })
seq('GRAIN', 'x . x . | x . x . | x . x . | x . x .')
seq('BAND',  '. . . . | . . . . | 2 . . . | . . 3 . | . . . . | . . 4 . | . . . . | 3 . . .', { chord: true, bars: 8, key: 'D' })   // a call that answers each chord with its own notes
seq('SUB',   'X . . . | . . . . | . . . . | . . . .', { bars: 2 })
rule('dig',   { every: 4, voice: 'BAND' })
rule('nudge', { every: 4, target: 'CHOP.depth', range: [0.1, 0.5] })
`,
  }),
  P({
    name: 'DUST PLATE', genre: 'AMBIENT', instrument: 'archaeology', inst: { source: { kind: 'hum', seed: 7, fx: ['warm'] } }, bpm: 84, space: 0.3, drift: 0.3,
    chains: { SUB: [], HIT: ['FILT', 'VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['STUT', 'VERB'], PAD: ['VERB'] },
    params: { 'VERB.mix': 0.55, 'VERB.size': 4.8, 'VERB.damp': 0.65, 'DLY.div': 1, 'DLY.fb': 0.5, 'DLY.wet': 0.45, 'FILT.cut': 2400, 'FILT.lfo': 0.4, 'BAND.q': 24, 'GRAIN.spray': 0.5, 'SUB.len': 1.4,
      'PAD.style': 3, 'PAD.release': 2.5, 'PAD.vol': 0.6 },
    code: `// DUST PLATE — halftime hum, triplet echoes, glass bells, long plate
bpm(84)
const prog = 'Ebmaj9 Gm7 Cm9 Abmaj9 | Fm9 Abm6 Ebmaj9 Bbsus2'
chords(prog, { style: 'glass', arp: 'updown', rhythm: 'x . . . | . . x . | . . x . | . x . .' })   // the bells pick through the chord
seq('SUB',   'X . . . | . . . . | . . X . | . . . .')
seq('HIT',   '. . . . | . . . . | X . . . | . . . .')
seq('BAND',  '4 . . . . . | 3 . . . 2 . | . . . 3 . . | 2 . . . . .', { chord: true, bars: 2, key: 'C' })   // the tune, in triplets
seq('GRAIN', '. . x?0.4 . | . x*3?0.5 . . | . . . . | x?0.3 . . .')
every(4, () => set('BAND.peak', choose([0, 1, 2])))
rule('dig',   { every: 8, voice: 'GRAIN' })
rule('nudge', { every: 4, target: 'FILT.cut', range: [900, 5000] })
`,
  }),
  P({
    name: 'INTERCEPT', genre: 'AMBIENT', instrument: 'archaeology', inst: { source: { kind: 'radio', seed: 7 } }, bpm: 88, space: 0.3, drift: 0.3,
    chains: { SUB: ['FILT'], HIT: ['CRUSH', 'VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['DLY', 'VERB'], PAD: ['CHOP', 'VERB'] },
    params: { 'MIX.MASTER': 3.0, 'VERB.mix': 0.5, 'VERB.size': 5.5, 'VERB.damp': 0.7, 'DLY.div': 3, 'DLY.fb': 0.55, 'DLY.wet': 0.4, 'CRUSH.bits': 8, 'CRUSH.sr': 3, 'CRUSH.mix': 0.5,
      'FILT.cut': 420, 'CHOP.div': 2, 'CHOP.depth': 0.25, 'CHOP.drop': 0.15, 'CHOP.duty': 0.8,
      'GRAIN.size': 0.24, 'GRAIN.dens': 2, 'GRAIN.spray': 0.6, 'GRAIN.vol': 0.9, 'BAND.q': 30, 'BAND.len': 0.9, 'BAND.vol': 0.7, 'SUB.len': 1.6, 'SUB.vol': 0.6,
      'PAD.style': 4, 'PAD.cut': 1400, 'PAD.attack': 1.8, 'PAD.release': 3.5, 'PAD.vol': 0.45 },
    code: `// INTERCEPT — a scanner at night: two voices over the water, a numbers station, static
// radio() puts the next line of the conversation on air. radio('numbers') switches
// to the numbers station · radio(3) plays line 3 · radio('random') any line.
// Turn on AUDIO IN and you go out on the same radio (RADIO VOICE).
bpm(88)

// a slow, low choir far behind the static, chopped like a fading signal
chords('Dm9 Bbmaj9 Gm9 A7b9 | Dm9 Fmaj9 Em7b5 A7b13', { style: 'choir', bars: 2, vel: 0.55 })

// the SOURCE is RADIO too: GRAIN sprays fragments of words, echoed and lost again
seq('GRAIN', 'x . . . | . . x?0.5 . | . x . . | . . . x?0.4', { bars: 2 })
seq('HIT',   '. . . . | x . . . | . . . . | . . x?0.5 .')   // the squelch clicks, crushed
seq('BAND',  '. . . . | . . . . | 4 . . . | . . 3 . | . . . . | . . . . | 2 . . . | . . . .', { chord: true, bars: 8, key: 'D' })   // one far voice
seq('SUB',   'X . . . | . . . . | . . . . | . . . .', { bars: 2 })

rule('dig',   { every: 2, voice: 'GRAIN' })                       // tune into another word
rule('nudge', { every: 4, target: 'DLY.fb', range: [0.35, 0.65] })

// on air: a line every 2 bars (beat(8) = 2 bars on); the numbers station takes the last slot
loop(4, (i) => { radio(i === 3 ? 'numbers' : 'nightjar'); beat(8) })
`,
  }),
  // ───────────── IDM ─────────────
  P({
    name: 'BIRD MACHINE', genre: 'IDM', instrument: 'archaeology', inst: { source: { kind: 'forest', seed: 11 } }, bpm: 122, space: 0.2, drift: 0.12,
    chains: { SUB: [], HIT: ['CHOP', 'VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['FILT', 'DLY', 'VERB'], PAD: ['DLY', 'VERB'], MONO: ['DLY', 'VERB'] },
    params: { 'CHOP.div': 3, 'CHOP.depth': 0.8, 'CHOP.drop': 0.2, 'DLY.div': 4, 'DLY.fb': 0.4, 'DLY.wet': 0.3, 'VERB.mix': 0.35, 'VERB.size': 3, 'FILT.mode': 1, 'FILT.cut': 900, 'FILT.res': 3,
      'GRAIN.size': 0.03, 'GRAIN.dens': 4, 'HIT.len': 0.06, 'HIT.tone': 500, 'BAND.q': 30, 'PAD.style': 1, 'PAD.cut': 3200, 'PAD.release': 0.8 },
    code: `// BIRD MACHINE — birdsong cut into rotating triplet grids
bpm(122)

// keys: an electric piano that only plays on the off-beats
chords('Am9 Fmaj9 Bm7b5 E7#9 | Am9 C/G Fmaj7#11 E7sus4', { style: 'keys', arp: 'up', rhythm: '. x . x | x . . x | . x . x | . . x .' })

seq('SUB',   'X . . . | . . x? . | X . . . | . . . .')
seq('HIT',   '. . . . | X . . . | . . . . | X . x*3 .')     // x*3 = a quick triplet roll
seq('GRAIN', euclidean(12, 5))                               // 5 hits spread evenly over 12 triplet steps
seq('BAND',  '. . . . | . . . . | . . . . | . . . . | . . 7 . | 6 . . 5 | . 4 . . | . . . .', { chord: true, bars: 2, key: 'A' })   // the birds answer at the end of the phrase
seq('MONO',  '0 . 0 4 | . 0 . 3 | 0 . 5 . | 0 _ 2 .', { chord: true, sound: 'acid', key: 'A', vel: 0.6 })   // the synth: an acid line that climbs whatever chord is playing

rule('shift', { every: 4, voice: 'GRAIN' })   // rotate the grain pattern — it never sits still
rule('dig',   { every: 8, voice: 'BAND' })
`,
  }),
  P({
    name: 'TRIPLET MACHINE', genre: 'IDM', instrument: 'archaeology', inst: { source: { kind: 'glass', seed: 21 } }, bpm: 138,
    chains: { SUB: [], HIT: ['CRUSH', 'VERB'], GRAIN: ['CHOP', 'FILT', 'VERB'], BAND: ['DLY', 'VERB'], PAD: ['FILT', 'VERB'] },
    params: { 'MIX.PAD.LEVEL': 3, 'MIX.BAND.LEVEL': 3, 'MIX.SUB.LEVEL': -4, 'MIX.MASTER': 2.0, 'CHOP.div': 3, 'CHOP.depth': 0.9, 'CHOP.drop': 0.25, 'CHOP.duty': 0.55, 'DLY.div': 1, 'DLY.fb': 0.35, 'VERB.mix': 0.3, 'CRUSH.bits': 10, 'CRUSH.mix': 0.35, 'FILT.mode': 0, 'FILT.cut': 2600,
      'GRAIN.dens': 3, 'PAD.style': 2, 'PAD.cut': 2200, 'PAD.vol': 0.7 },
    code: `// TRIPLET MACHINE — 12-step grids, 1/16T chops, stabbed chords
bpm(138)
chords('Cm9 Abmaj9 Fm9 G7#9 | Cm9 Ebmaj9 Dbmaj7#11 Bbsus2', { style: 'stab', rhythm: 'x . . | x . . | . x . | . . x' })
seq('SUB',   'X . . | . . . | X . x? | . . .')
seq('HIT',   '. . . | X . . | . . . | X . x*3')
seq('GRAIN', 'x x x | x x x | x x x | x x*3 x')
seq('BAND',  '. . 2 | . 3 . | 4 . . | . . 3 | . . 5 | . 4 . | 3 . . | 2 . .', { chord: true, bars: 2, key: 'C' })   // up over one chord, back down over the next
seq('STUT',  '. . . | . . . | . . . | . x*3 .')
every(2, () => set('CHOP.drop', rand(0.1, 0.5)))
rule('shift', { every: 4, voice: 'GRAIN' })
rule('dig',   { every: 8, voice: 'HIT' })
`,
  }),
  P({
    name: 'CLOCKWORK GARDEN', genre: 'IDM', instrument: 'archaeology', inst: { source: { kind: 'metal', seed: 8, fx: ['warm'] } }, bpm: 110, space: 0.25,
    chains: { SUB: [], HIT: ['FILT', 'VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['STUT', 'CHOP', 'VERB'], PAD: ['VERB'] },
    params: { 'CHOP.div': 4, 'CHOP.depth': 0.6, 'CHOP.drop': 0.3, 'DLY.div': 4, 'DLY.fb': 0.5, 'DLY.wet': 0.4, 'VERB.mix': 0.4, 'VERB.size': 3.5, 'FILT.mode': 2, 'FILT.cut': 1800, 'FILT.res': 2,
      'BAND.q': 45, 'BAND.len': 0.5, 'GRAIN.size': 0.02, 'GRAIN.dens': 6, 'PAD.style': 3, 'PAD.vol': 0.55 },
    code: `// CLOCKWORK GARDEN — warm metal, polyrhythms, music-box chords
bpm(110)
chords('F#m9 Dmaj9 Bm9 C#7sus4 | F#m9 Amaj9 Gmaj7#11 C#7b9', { style: 'glass', arp: 'updown', rhythm: 'x . . x | . . x . | . x . . | x . x .' })
seq('SUB',   euclidean(16, 3))
seq('HIT',   euclidean(16, 5))
seq('GRAIN', euclidean(12, 7))
seq('BAND',  '0 . 2 . 3 | . 4 . 2.5 .', { chord: true, bars: 1, key: 'F#' })   // 10 steps against 16: a 5:8 polyrhythm, on the notes of each chord
rule('shift', { every: 2, voice: 'HIT' })
rule('shift', { every: 3, voice: 'GRAIN' })
`,
  }),
  P({
    name: 'ROTOR', genre: 'IDM', instrument: 'archaeology', inst: { source: { kind: 'metal', seed: 41 } }, bpm: 97, space: 0.16, drift: 0.05,
    chains: { SUB: ['FILT'], HIT: ['CRUSH', 'VERB'], BAND: ['FOLD', 'DLY', 'VERB'], GRAIN: ['CHOP', 'STUT', 'VERB'], PAD: ['FILT', 'VERB'], MONO: ['FILT', 'DLY'] },
    params: { 'MIX.MASTER': -2.7, 'CRUSH.bits': 11, 'CRUSH.sr': 2, 'CRUSH.mix': 0.3, 'FOLD.amt': 0.22, 'FOLD.mix': 0.35, 'CHOP.div': 4, 'CHOP.depth': 0.9, 'CHOP.drop': 0.3, 'CHOP.duty': 0.45, 'STUT.len': 45,
      'DLY.div': 4, 'DLY.fb': 0.35, 'DLY.wet': 0.25, 'VERB.mix': 0.22, 'VERB.size': 2.2, 'FILT.mode': 0, 'FILT.cut': 900, 'FILT.res': 3, 'FILT.lfo': 0.3,
      'HIT.len': 0.05, 'HIT.tone': 1200, 'GRAIN.size': 0.015, 'GRAIN.dens': 6, 'BAND.q': 45, 'BAND.vol': 0.7, 'BAND.len': 0.35, 'SUB.len': 0.35, 'PAD.style': 3, 'PAD.cut': 1800, 'PAD.vol': 0.45 },
    code: `// ROTOR — cold metal on grids that never line up; the machine rewires itself
bpm(97)
chords('Dm9 - Bbmaj7#11 - | Gm9 - A7b13 -', { style: 'glass', vel: 0.5, rhythm: 'x . . . | . . . . | . . . . | . . . .' })
seq('SUB',   euclidean(16, 5))          // 5 over 16
seq('HIT',   euclidean(13, 4))          // 13 steps against 16: drifts a step every bar
seq('GRAIN', euclidean(11, 7))          // and 11 against both
seq('BAND',  '4 . 5 . | . 6 . . | 7 . . 5 | . . . . | 6 .', { chord: true, bars: 1, key: 'D' })   // 18 steps: a melody that never repeats where you expect
seq('STUT',  '. . . . | . . . . | . . . x*3? | . . . .')
seq('MONO',  '0 0 4 0 | 0 2 0 0 | 0 0 5 0 | 3 0 2 0', { chord: true, sound: 'acid', key: 'D', vel: 0.38 })   // a 16-step acid line under the 5, 13 and 11
set('MONO.tone', '-1 0 1 0', { glide: true, bars: 4 })   // its filter opens and closes over 4 bars
every(2, () => set('FILT.cut', rand(500, 2400)))
rule('shift',  { every: 2, voice: 'HIT' })
rule('shift',  { every: 3, voice: 'GRAIN' })
rule('rewire', { every: 8, prob: 0.4 })
`,
  }),
  // ───────────── JUNGLE ─────────────
  P({
    name: 'NIGHT BUS 170', genre: 'JUNGLE', instrument: 'archaeology', inst: { source: { kind: 'jungle', seed: 3 } }, bpm: 170, drift: 0.05, space: 0.2,
    chains: { SUB: [], HIT: [], GRAIN: ['STUT', 'VERB'], BAND: ['DLY', 'VERB'], PAD: ['DLY', 'VERB'] },
    params: { 'MIX.BAND.LOW': 320, 'MIX.PAD.BITE': 2, 'MIX.PAD.BODY': -2, 'MIX.HIT.AIR': -3, 'MIX.HIT.BITE': 3, 'MIX.HIT.BODY': -2.5, 'MIX.SUB.LEVEL': -3.5, 'MIX.BAND.LEVEL': 1, 'MIX.PAD.LEVEL': 5.5, 'MIX.MASTER': -2.5, 'HIT.tone': 40, 'MIX.HIT.LEVEL': 3, 'MIX.HIT.LOW': 114, 'MIX.PAD.LOW': 290, 'HIT.vol': 1, 'GRAIN.size': 0.07, 'GRAIN.spray': 0.12, 'GRAIN.dens': 2, 'STUT.len': 62,
      'SUB.len': 0.7, 'SUB.vol': 0.8, 'SUB.cut': 90, 'VERB.mix': 0.16, 'VERB.size': 2.5, 'DLY.div': 3, 'DLY.fb': 0.35, 'DLY.wet': 0.25, 'PAD.style': 0, 'PAD.attack': 1, 'PAD.release': 2.5, 'PAD.cut': 3200, 'PAD.vol': 0.6 },
    code: `// NIGHT BUS 170 — the break at 170, a deep rolling sub
bpm(170)
source('jungle', 3)
key('G1')   // the bass plays between 37 and 69 Hz, on the root of each chord (follow)
chords('Fm9 Dbmaj9 Bbm9 C7b9 | Fm9 Abmaj7 Gbmaj7#11 C7#9', { style: 'pad' })

const straight = '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 | 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31'
const edit     = '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 | 16 17 18 19 20 21 22 23 8 9 12 13 12 12*2 12*3 12*4'
slices(choose([straight, straight, straight, edit]), { bars: 2 })   // 16ths of the break; 12 = snare

seq('SUB',   '0 . . . | . . . . | . . 0 . | . . 7 .', { follow: true })   // follow: the bass moves with the chords
seq('BAND',  '. . . . | . . 4 . | . . 5 . | 4 . 3 . | . . . . | . . 2 . | . . 2.5 . | 3 . . .', { chord: true, bars: 4, key: 'F', pitch: 12 })   // a slow tune over the fast break
`,
  }),
  P({
    name: 'DUB SIREN', genre: 'JUNGLE', instrument: 'archaeology', inst: { source: { kind: 'funk', seed: 12, fx: [] } }, bpm: 166, drift: 0.1, space: 0.28,
    chains: { SUB: [], HIT: [], GRAIN: ['FILT', 'VERB'], BAND: ['DLY', 'VERB'], PAD: ['CHOP', 'DLY', 'VERB'] },
    params: { 'MIX.BAND.LOW': 400, 'MIX.PAD.BITE': 4, 'MIX.HIT.AIR': -4, 'MIX.HIT.BITE': 6, 'MIX.HIT.BODY': -2, 'MIX.SUB.LEVEL': -5, 'MIX.BAND.LEVEL': 4, 'MIX.PAD.LEVEL': 6, 'MIX.MASTER': -1.8, 'HIT.tone': 40, 'MIX.HIT.LEVEL': 4, 'MIX.HIT.LOW': 130, 'MIX.PAD.LOW': 320, 'HIT.vol': 1, 'SUB.len': 0.6, 'SUB.vol': 0.8, 'SUB.cut': 90, 'GRAIN.size': 0.08, 'GRAIN.dens': 2, 'FILT.mode': 2, 'FILT.cut': 1400, 'FILT.res': 3, 'FILT.lfo': 0.4,
      'DLY.div': 2, 'DLY.fb': 0.6, 'DLY.wet': 0.4, 'VERB.mix': 0.3, 'VERB.size': 5, 'CHOP.div': 0, 'CHOP.depth': 0.5, 'BAND.q': 35, 'BAND.len': 0.5, 'PAD.style': 2, 'PAD.cut': 3000, 'PAD.vol': 1.2 },
    code: `// DUB SIREN — ragga-jungle: the break, stabs into long echoes, a walking sub
bpm(166)
source('funk', 12)
key('G1')   // the bass plays between 37 and 69 Hz, on the root of each chord (follow)
chords('Gm9 Ebmaj9 Cm9 D7#9 | Gm9 Bb13 Abmaj7#11 D7b9', { style: 'stab', rhythm: '. . x . | . . . . | . . x . | . . . .' })

const straight = '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 | 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31'
const gap      = '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 | 0 1 2 3 4 5 6 7 8 9 10 11 . . 12 13'
slices(choose([straight, straight, gap]), { bars: 2 })

seq('SUB',   '0 . . . | . . . 0 | . . 7 . | . . 0 .', { follow: true })   // follow: the bass moves with the chords
seq('BAND',  '4 . . . | . . 5 . | . . . . | . . . . | 6 . . 5 | . . 4 . | . . . . | . . . .', { chord: true, bars: 4, key: 'G' })   // the siren
every(4, () => set('DLY.fb', choose([0.45, 0.6, 0.72])))
rule('nudge', { every: 2, target: 'FILT.cut', range: [700, 2600] })
`,
  }),
  P({
    name: 'SUB PRESSURE', genre: 'JUNGLE', instrument: 'archaeology', inst: { source: { kind: 'rain', seed: 33 } }, bpm: 172, drift: 0.1,
    chains: { SUB: [], HIT: ['CHOP', 'VERB'], GRAIN: ['FILT', 'DLY'], BAND: ['VERB'], PAD: ['DLY', 'VERB'], MONO: [] },
    params: { 'MIX.BAND.LEVEL': 3, 'MIX.GRAIN.AIR': 2, 'MIX.HIT.BITE': 4, 'MIX.HIT.LEVEL': 5, 'MIX.PAD.BITE': 5, 'MIX.PAD.BODY': -5, 'MIX.PAD.LEVEL': -4, 'MIX.SUB.LEVEL': -2.5, 'CHOP.div': 2, 'CHOP.depth': 0.7, 'CHOP.drop': 0.2, 'FILT.mode': 1, 'FILT.cut': 3000, 'FILT.lfo': 0.5, 'DLY.div': 2, 'DLY.wet': 0.25, 'VERB.mix': 0.3, 'SUB.len': 0.6, 'HIT.len': 0.14, 'HIT.tone': 400, 'MIX.PAD.LOW': 350,
      'PAD.style': 1, 'PAD.vol': 0.7 },
    code: `// SUB PRESSURE — 172 rolls made from rain, clean sub, keys on top
bpm(172)
chords('Dm9 Bbmaj9 Gm9 A7#9 | Dm9 C/E Fmaj9 A7b9', { style: 'keys', rhythm: 'x . . . | . . x . | . . . . | x . . .' })
seq('SUB',   'X . . . | . . . . | . . X . | . . . .')
seq('HIT',   '. . . . | X . . x? | . . x . | X . x*3 .')
seq('GRAIN', 'x . x x | x . x x*2 | x . x x | x x*3 x x')
seq('SUB',   '. . . . | . . . . | . . . . | . . . 7?0.5', { key: 'D' })
seq('MONO',  '0 _ _ _ | . . . . | 0 _ 7 _ | . . 0 _', { sound: 'sub', follow: true, key: 'D', vel: 0.8 })   // the deep sub line, under the kick
rule('nudge', { every: 2, target: 'CHOP.drop', range: [0, 0.5] })
rule('shift', { every: 8, voice: 'GRAIN' })
seq('BAND',  '. . . . | . . . . | 4 . . 5 | . . 3 . | . . . . | . . . . | 6 . 5 . | 4 . . .', { chord: true, bars: 4, key: 'D' })   // a phrase between the bass notes
`,
  }),
  // ───────────── GARAGE ─────────────
  P({
    name: 'CORNER SHOP', genre: 'GARAGE', instrument: 'archaeology', inst: { source: { kind: 'garage', seed: 7 } }, bpm: 132, drift: 0.05, space: 0.2,
    chains: { SUB: [], HIT: [], GRAIN: ['VERB'], BAND: ['DLY', 'VERB'], PAD: ['DLY', 'VERB'], MONO: ['DLY', 'VERB'] },
    params: { 'MIX.MONO.LEVEL': -1, 'MIX.PAD.LEVEL': 3, 'MIX.SUB.LEVEL': -1, 'MIX.MASTER': -1, 'HIT.tone': 40, 'HIT.vol': 1, 'MIX.HIT.LEVEL': 4, 'MIX.HIT.LOW': 60, 'MIX.PAD.LOW': 220, 'MIX.MONO.LOW': 300, 'SUB.vol': 0.75, 'SUB.cut': 110, 'SUB.len': 0.42, 'VERB.mix': 0.2, 'VERB.size': 2.2,
      'DLY.div': 4, 'DLY.fb': 0.35, 'DLY.wet': 0.22, 'PAD.style': 1, 'PAD.cut': 3400, 'PAD.release': 0.5, 'PAD.vol': 0.8 },
    code: `// CORNER SHOP — two-step garage: the kick skips the third beat, the hats shuffle, the chords land in the gaps
bpm(132, { swing: 0.3 })   // swing: every second 16th comes late, as the hats of this kit do
source('garage', 7)
key('G1')   // the bass plays between 37 and 69 Hz, on the root of each chord (follow)

chords('Fm9 Bbm9 Eb13 Abmaj9 | Dbmaj9 C7#9 Fm9 C7b13', { style: 'keys', rhythm: '. . . x | . . x . | . . . x | . . . .' })

// the beat of the kit as it was played, with a small turn at the end of every four bars
const drums = '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 | 16 17 18 19 20 21 22 23 24 25 26 27'
slices(drums + ' | 28 29 30 31 | ' + drums + ' | 28 7 28 31*2', { bars: 4 })

seq('SUB',   '0 . . . | . . 0 . | . . 0 . | . . . . | 0 . . . | . . . 12 | . . 0 . | . 7 . .', { bars: 2, follow: true })   // the bass talks back to the kick
seq('MONO',  '. . . . | . . . . | . . 4 . | . 5 . 4 | . . . . | 3 . . 2 | . . . . | . . . . | . . . . | . . . . | . . 4 . | . 6 . 5 | . . . . | 4 . . 3 | . . 2.5 . | 2 . . .', { chord: true, sound: 'pluck', bars: 4, key: 'F', pitch: 12, vel: 0.6 })   // the hook
`,
  }),
  P({
    name: 'WET PAVEMENT', genre: 'GARAGE', instrument: 'archaeology', inst: { source: { kind: 'garage', seed: 12 } }, bpm: 134, drift: 0.08, space: 0.26,
    chains: { SUB: [], HIT: [], GRAIN: ['VERB'], BAND: ['DLY', 'VERB'], PAD: ['DLY', 'VERB'], MONO: ['DLY', 'VERB'] },
    params: { 'MIX.BAND.LEVEL': 5, 'MIX.PAD.LEVEL': 5, 'MIX.SUB.LEVEL': -4, 'MIX.MASTER': -1.8, 'HIT.tone': 40, 'HIT.vol': 1, 'MIX.HIT.LEVEL': 4, 'MIX.HIT.LOW': 60, 'MIX.PAD.LOW': 260, 'MIX.BAND.LOW': 350, 'MIX.MONO.LOW': 90, 'SUB.vol': 0.7, 'SUB.cut': 100, 'SUB.len': 0.6, 'VERB.mix': 0.3, 'VERB.size': 4,
      'DLY.div': 4, 'DLY.fb': 0.45, 'DLY.wet': 0.3, 'PAD.style': 0, 'PAD.attack': 0.5, 'PAD.release': 1.8, 'PAD.cut': 3000, 'PAD.vol': 0.6, 'BAND.q': 26, 'BAND.len': 0.6 },
    code: `// WET PAVEMENT — night-time two-step: pads and bells in the rain, a warm bass that slides under a skipping kick
bpm(134, { swing: 0.3 })
source('garage', 12)
key('G1')   // the bass plays between 37 and 69 Hz, on the root of each chord (follow)

const prog = 'Am9 Fmaj9 Dm9 E7#9 | Am9 Cmaj9 Bm7b5 E7b9'
chords(prog, { style: 'pad', vel: 0.6 })
chords(prog, { style: 'glass', arp: 'updown', rhythm: '. . x . | . x . . | x . . x | . . x .', vel: 0.55 })   // the same chords, a note at a time

const drums = '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 | 16 17 18 19 20 21 22 23 24 25 26 27'
slices(drums + ' | ' + choose(['28 29 30 31', '28 29 30 31', '28 25 28 28*2']), { bars: 2 })

seq('SUB',   '0 . . . | . . . . | . . 0 . | . . . . | 0 . . . | . . 0 . | . . 0 . | . . . .', { bars: 2, follow: true })
seq('BAND',  '. . . . | . . . . | . . . . | . . . . | . . 4 . | . . 5 . | . . . . | 3 . . . | . . . . | . . . . | . . . . | . . . . | . . 6 . | . . 5 . | . . 4 . | . . . .', { chord: true, bars: 4, key: 'A' })   // a voice across the street
`,
  }),
  // ───────────── DEEP 140 ─────────────
  P({
    name: 'SOUTH OF THE RIVER', genre: 'DUBSTEP', instrument: 'archaeology', inst: { source: { kind: 'break', seed: 12 } }, bpm: 140, drift: 0.08, space: 0.3,
    chains: { SUB: [], HIT: ['VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['FILT', 'VERB'], PAD: ['FILT', 'VERB'] },
    params: { 'MIX.PAD.LOW': 200, 'MIX.SUB.LEVEL': -6.5, 'MIX.HIT.LEVEL': 4, 'MIX.BAND.LEVEL': 8, 'MIX.PAD.LEVEL': 8, 'MIX.MASTER': 3.0, 'HIT.tone': 60, 'HIT.vol': 1.1, 'SUB.len': 0.5, 'SUB.vol': 1.1, 'VERB.mix': 0.42, 'VERB.size': 4.2, 'VERB.damp': 0.6, 'DLY.div': 4, 'DLY.fb': 0.55, 'DLY.wet': 0.35,
      'BAND.q': 22, 'BAND.len': 0.5, 'BAND.vol': 0.55, 'GRAIN.vol': 0.5, 'FILT.cut': 1800, 'FILT.res': 2, 'FILT.lfo': 0.25, 'PAD.style': 0, 'PAD.cut': 1800, 'PAD.attack': 2, 'PAD.release': 4, 'PAD.vol': 0.42,
      'MIX.ECHO.FB': 0.6 },
    code: `// SOUTH OF THE RIVER — 140, halftime, almost nothing: a kick, one snare in a big room, and the sub.
// The drums are slices of the break (0 = its kick, 4 = its snare, 2 = a hat). key() tunes the sub to the chords.
bpm(140)
key('E')

seq('SUB', 'X . . . | . . . . | . . . . | . . x?0.3 .')       // the kick (SUB, tuned to E)
slices('. . . . | . . . . | 4 . . . | . . . .')               // the snare on 3, in the room
slices('. . 2 . | . . . . | . . 2 . | . 2 . .', { vel: 0.4 })  // a few hats, far away

// the sub: plain held notes (0 = no wobble) that slide into each other
wob('0 - - - | - - - . | . . 0 - | - - 0 - | 0 - - - | - - - - | . . . . | 0 - 0 -', { notes: '0 0 -2 0 3', glide: 0.12, bars: 2, once: true })

// a dark pad, barely there: E minor to F (the flat second)
chords('Em9 Em11 Fmaj9 Fmaj7#11', { style: 'pad', bars: 2, vel: 0.35 })
seq('BAND',  '. . . . | . . . . | . . . . | . . 4 . | . . . . | . . . . | 5 . . 4 | . . . .', { chord: true, bars: 4, key: 'E' })   // a few notes into the echo

every(4, () => mix('HIT', { echo: [0.8, 0] }, { over: 1 }))   // every 4th bar the snare is thrown into the echo

// bar 5, under F: the sub answers, a semitone up, and slides back home
beat(16)
wob('0 - - - | - - - - | - - - . | . . . . | 0 - - - | - - . . | 0 - - - | - - - -', { notes: '1 -2 0', glide: 0.2, bars: 2, once: true })
`,
  }),
  P({
    name: 'TRIBAL FOG', genre: 'DUBSTEP', instrument: 'archaeology', inst: { source: { kind: 'hands', seed: 3 } }, bpm: 140, drift: 0.1, space: 0.28,
    chains: { SUB: [], HIT: ['VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['CHOP', 'VERB'], PAD: ['VERB'] },
    params: { 'MIX.PAD.LOW': 200, 'MIX.SUB.LEVEL': -6.5, 'MIX.HIT.LEVEL': 4, 'MIX.BAND.LEVEL': 6, 'MIX.PAD.LEVEL': 5, 'MIX.MASTER': 1.5, 'HIT.tone': 80, 'HIT.vol': 1.05, 'SUB.len': 0.45, 'SUB.vol': 1.1, 'VERB.mix': 0.36, 'VERB.size': 3.6, 'DLY.div': 2, 'DLY.fb': 0.4, 'DLY.wet': 0.22,
      'BAND.q': 18, 'BAND.len': 0.16, 'BAND.vol': 0.85, 'GRAIN.vol': 0.45, 'CHOP.div': 1, 'CHOP.depth': 0.5, 'PAD.style': 4, 'PAD.cut': 2200, 'PAD.attack': 2.5, 'PAD.release': 4, 'PAD.vol': 0.4 },
    code: `// TRIBAL FOG — hand drums in threes over a halftime beat, an eastern minor, a sub that bends.
bpm(140)
key('G')

seq('SUB', 'X . . . | . . . . | . . . . | . . . .')                // the kick
slices('. . . . | . . . . | 4 . . . | . . . .')                    // the snare on 3
slices('2 . 2 | . 2 . | 2 . 2 | 2 . 2', { vel: 0.35 })             // shaker in triplets

// hand drums: BAND, short and tuned, 12 steps = triplets (0 low, 7 mid, 12 high)
seq('BAND', '0 . . | 7 . 0 | . . 12 | 7 . . ', { vel: 0.8 })
seq('BAND', '. . . | . . . | . . . | . . 7*2', { vel: 0.5 })

// the sub: held notes with a flat second (1) for the eastern colour, sliding
wob('0 - - - | - - 0 - | . . 0 - | 0 - - - | 0 - - - | - - - - | . . 0 - | 0 - 0 -', { notes: '0 0 1 0 0 -2 1 0', glide: 0.08, bars: 2, once: true })

chords('Gm9 Gm11 Abmaj9 Abmaj7#11', { style: 'choir', bars: 2, vel: 0.4 })

// bar 5, under Ab: the sub plays with the hand drums, short notes in threes
beat(16)
wob('0 . . | 0 . 0 | . . 0 | . 0 . | 0 . . | 0 . 0 | . . 0 | 0 - -', { notes: '1 1 8 1 -4 1 8 1 -4 1', bars: 2, once: true })
`,
  }),
  P({
    name: 'DUBPLATE PRESSURE', genre: 'DUBSTEP', instrument: 'archaeology', inst: { source: { kind: 'garage', seed: 3 } }, bpm: 140, drift: 0.06, space: 0.24,
    chains: { SUB: [], HIT: ['VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['VERB'], PAD: ['DLY', 'VERB'], MONO: ['DLY', 'VERB'] },
    params: { 'MIX.MONO.LEVEL': 3, 'MIX.PAD.LOW': 200, 'MIX.SUB.LEVEL': -6.5, 'MIX.HIT.LEVEL': 3, 'MIX.PAD.LEVEL': 8, 'MIX.MASTER': 3.2, 'HIT.tone': 90, 'HIT.vol': 1.1, 'SUB.len': 0.5, 'SUB.vol': 1.05, 'VERB.mix': 0.32, 'VERB.size': 3.2, 'DLY.div': 5, 'DLY.fb': 0.5, 'DLY.wet': 0.3,
      'BAND.q': 26, 'BAND.len': 0.4, 'BAND.vol': 0.6, 'PAD.style': 2, 'PAD.cut': 2600, 'PAD.vol': 0.9, 'MIX.ECHO.FB': 0.55 },
    code: `// DUBPLATE PRESSURE — a slow rolling wobble (one or two per note), skanking hats, stabs into the echo.
bpm(140)
key('D')

seq('SUB', 'X . . . | . . . . | . . . . | . . . .')                // the kick
slices('. . . . | . . 2 . | 4 . . . | . . 2 .')                    // snare on 3, the skank around it
slices('2 . . . | 2 . . 2 | . . . . | 2 . . .', { vel: 0.3 })

// the roll: a gentle sine wobble, 1 or 2 per note, low and round
wob('2 - - - | - - - - | 4 - - - | 2 - 0 - | 2 - - - | - - - - | 1 - - - | - - 4 -', { notes: '0 0 5 3 0 -2', depth: 0.45, cut: 90, res: 5, glide: 0.06, bars: 2, once: true })

// stabs on the offbeat, thrown into the echo
chords('Dm9 Dm11 Bbmaj9 Bbmaj7#11', { style: 'stab', bars: 2, rhythm: '. . x . | . . . . | . x . . | . . x .', vel: 0.9 })
every(8, () => mix('PAD', { echo: [0.9, 0.2] }, { over: 2 }))

// bar 5, under Bb: a plain sub that jumps the octave, on the offbeat like the stabs
beat(16)
wob('0 - . . | . . 0 . | 0 - - . | . . 0 . | 0 - . . | . . 0 . | 0 - - - | - - - -', { notes: '-4 8 -4 -2 -4 8 3', glide: 0.03, bars: 2, once: true })
seq('MONO',  '. . . . | . . 4 . | . . . . | . . 3 . | . . . . | . . 5 . | . . 4 . | . . . .', { chord: true, sound: 'pluck', bars: 2, key: 'D', vel: 0.45 })   // plucks in the gaps of the wobble
`,
  }),
  P({
    name: 'WOBBLE DOCTRINE', genre: 'DUBSTEP', instrument: 'archaeology', inst: { source: { kind: 'machine', seed: 5 } }, bpm: 140, drift: 0.05, space: 0.2,
    chains: { SUB: [], HIT: ['VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['STUT', 'VERB'], PAD: ['FILT', 'VERB'], MONO: ['DLY', 'VERB'] },
    params: { 'MIX.PAD.LOW': 200, 'MIX.SUB.LEVEL': -6.5, 'MIX.HIT.LEVEL': 6, 'MIX.PAD.LEVEL': 7, 'MIX.MASTER': 3.0, 'HIT.tone': 100, 'HIT.vol': 1.1, 'SUB.len': 0.45, 'SUB.vol': 1, 'VERB.mix': 0.28, 'VERB.size': 2.8, 'DLY.div': 1, 'DLY.fb': 0.35, 'DLY.wet': 0.2,
      'FILT.mode': 0, 'FILT.cut': 2200, 'FILT.res': 4, 'FILT.lfo': 0.4, 'FILT.rate': 2, 'PAD.style': 4, 'PAD.cut': 2400, 'PAD.vol': 0.45 },
    code: `// WOBBLE DOCTRINE — four kinds of wobble, one per bar: sine (wub), down (opens hard, closes slow),
// up (yoy) and square (gated). Same notes, same key; only the movement changes.
bpm(140)
key('F')

seq('SUB', 'X . . . | . . . . | . . . . | . . x?0.3 .')
slices('. . . . | . . . . | 4 . . . | . . . .')
slices('. . 2 . | 2 . 2 . | . . 2 . | 2 2 . 2', { vel: 0.35 })

const shapes = ['sine', 'down', 'up', 'square']
wob('4 - 8 - | 8t - - - | 4 - 16 - | 2 - - -', { notes: '0 0 3 -2 0', shape: shapes[bar % 4], glide: 0.05, depth: 0.7, cut: 110, res: 7, once: true })   // once: one bar of wobble, then space until the chords come round

chords('Fm9 Fm11 Dbmaj9 Dbmaj7#11', { style: 'choir', bars: 2, vel: 0.35 })
seq('MONO',  '. . 0 . | 2 . 3 . | . . 4 . | . . 3 . | . . 0 . | 2 . 4 . | . . 6 . | 5 . 4 .', { chord: true, sound: 'pluck', bars: 2, key: 'F', vel: 0.4 })   // an arpeggio over the space the wobble leaves
`,
  }),
  // ───────────── DRILL'N'BASS ─────────────
  P({
    name: 'SUGAR DRILL', genre: 'DRILLNBASS', instrument: 'archaeology', inst: { source: { kind: 'funk', seed: 3 } }, bpm: 178, drift: 0.04, space: 0.18,
    chains: { SUB: [], HIT: [], GRAIN: ['CHOP', 'STUT', 'VERB'], BAND: ['DLY', 'VERB'], PAD: ['VERB'], MONO: ['DLY', 'VERB'] },
    params: { 'MIX.PAD.BITE': 3, 'MIX.HIT.AIR': -4, 'MIX.HIT.BITE': 4, 'MIX.HIT.BODY': -3, 'MIX.MASTER': -2.7, 'MIX.HIT.LEVEL': 5, 'MIX.HIT.LOW': 110, 'MIX.PAD.LOW': 300, 'MIX.BAND.LOW': 400, 'MIX.MONO.LOW': 220, 'HIT.tone': 40, 'HIT.vol': 1, 'STUT.len': 45, 'SUB.vol': 0.88, 'SUB.cut': 90, 'CHOP.div': 4, 'CHOP.depth': 0.85, 'CHOP.drop': 0.2, 'GRAIN.size': 0.04, 'GRAIN.dens': 3, 'GRAIN.spray': 0.1,
      'SUB.len': 0.7, 'VERB.mix': 0.18, 'VERB.size': 2.5, 'DLY.div': 1, 'DLY.fb': 0.3, 'DLY.wet': 0.2, 'BAND.q': 40, 'PAD.style': 3, 'PAD.cut': 3200, 'PAD.release': 1.2, 'PAD.vol': 0.42 },
    code: `// SUGAR DRILL — a music box picks its way through the chords; the break runs whole and only trips at the end of a phrase
bpm(178)
source('funk', 3)
key('G1')   // the bass plays between 37 and 69 Hz, on the root of each chord (follow)

// the tune: one note of each chord at a time (arp), with air between them
chords('Cmaj9 G/B Am9 Em7 | Fmaj9 Em7 Dm9 G7sus4', { style: 'glass', arp: 'updown', rhythm: 'x . . x | . . x . | x . x . | . x . .' })

const bar1 = '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15'
const fill = () => choose(['28 29 30 31', '28 29 30 31', '12 13 12*2 12*2', '12 12*2 12*3 12*4'])   // the last beat: as played, or a snare roll
slices(bar1 + ' | 16 17 18 19 20 21 22 23 24 25 26 27 ' + fill(), { bars: 2 })

seq('SUB',   '0 . . . | . . . . | . . 0 . | . . . .', { follow: true })
seq('MONO',  '. . . . | . . . . | 6 _ _ _ | _ _ 5 _ | 4 _ _ _ | _ _ _ . | . . . . | . . . .', { chord: true, sound: 'lead', bars: 4, key: 'C', vel: 0.32 })   // a long line that comes in every fourth bar
`,
  }),
  P({
    name: 'BEDROOM MACHINE', genre: 'DRILLNBASS', instrument: 'archaeology', inst: { source: { kind: 'machine', seed: 3 } }, bpm: 172, drift: 0.12, space: 0.24,
    chains: { SUB: [], HIT: [], GRAIN: ['STUT', 'FILT', 'VERB'], BAND: ['DLY', 'VERB'], PAD: ['FILT', 'VERB'] },
    params: { 'MIX.BAND.LEVEL': 4, 'MIX.PAD.LEVEL': 3, 'HIT.tone': 40, 'MIX.HIT.LEVEL': 1, 'MIX.HIT.LOW': 110, 'MIX.PAD.LOW': 300, 'MIX.BAND.LOW': 400,  'SUB.vol': 0.62, 'SUB.cut': 90, 'CRUSH.bits': 11, 'CRUSH.mix': 0.25, 'STUT.len': 62, 'FILT.mode': 1, 'FILT.cut': 1200, 'FILT.res': 2, 'GRAIN.size': 0.05, 'GRAIN.dens': 3,
      'SUB.len': 0.9, 'VERB.mix': 0.25, 'VERB.size': 4, 'DLY.div': 4, 'DLY.fb': 0.4, 'DLY.wet': 0.3, 'PAD.style': 0, 'PAD.attack': 0.8, 'PAD.release': 3, 'PAD.cut': 2800, 'PAD.vol': 0.7 },
    code: `// BEDROOM MACHINE — warm pads, a break left to run, one small tune on top
bpm(172)
source('machine', 3)
key('G1')   // the bass plays between 37 and 69 Hz, on the root of each chord (follow)

chords('Abmaj9 Gm7 Cm9 Bbsus2 | Abmaj9 Ebmaj7/G Fm9 Gm7', { style: 'pad', vel: 0.7 })

const bar1 = '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15'
const fill = () => choose(['28 29 30 31', '28 29 30 31', '12 13 12*2 12*2', '12 12*2 12*3 12*4'])   // the last beat: as played, or a snare roll
slices(bar1 + ' | 16 17 18 19 20 21 22 23 24 25 26 27 ' + fill(), { bars: 2 })

seq('SUB',   '0 . . . | . . . . | . . 0 . | . . . .', { follow: true })
seq('BAND',  '. . 2 . | 3 . . . | 4 . . . | . . . . | . . 4 . | 3 . 2.5 . | 2 . . . | . . . . | . . 3 . | 4 . . . | 5 . . . | . . 6 . | 5 . 4 . | 3 . . . | 4 . . . | . . . .', { chord: true, bars: 4, key: 'C' })   // the tune: a question, an answer, the question again higher, the way home
`,
  }),
  // ───────────── BREAKCORE ─────────────
  P({
    name: 'LULLABY CORE', genre: 'BREAKCORE', instrument: 'archaeology', inst: { source: { kind: 'dusty', seed: 3 } }, bpm: 174, drift: 0.08, space: 0.22,
    chains: { SUB: [], HIT: [], GRAIN: ['STUT', 'FILT', 'VERB'], BAND: ['DLY', 'VERB'], PAD: ['VERB'], MONO: ['DLY', 'VERB'] },
    params: { 'MIX.PAD.BITE': 3, 'MIX.HIT.AIR': -4, 'MIX.HIT.BITE': 4, 'MIX.HIT.BODY': -3, 'MIX.MASTER': -2.2, 'HIT.len': 0.16, 'HIT.tone': 40, 'HIT.vol': 1.1, 'MIX.HIT.LEVEL': 4, 'MIX.HIT.LOW': 90, 'MIX.PAD.LOW': 280, 'MIX.MONO.LOW': 300, 'MIX.MONO.LEVEL': -9, 'GRAIN.size': 0.09, 'GRAIN.spray': 0.15, 'GRAIN.dens': 2, 'VERB.mix': 0.28, 'VERB.size': 5, 'FILT.mode': 1, 'FILT.cut': 700,
      'SUB.len': 0.8, 'SUB.vol': 0.7, 'PAD.style': 0, 'PAD.attack': 0.4, 'PAD.release': 2, 'PAD.cut': 2400, 'PAD.vol': 0.75 },
    code: `// LULLABY CORE — a breakbeat dealt like cards at 174 under huge sad chords
bpm(174)
source('dusty', 3)
key('G1')   // the bass plays between 37 and 69 Hz, on the root of each chord (follow)

chords('Am9 Fmaj9 Cadd9 G/B | Am9 Dm9 E7sus4 E7b9', { style: 'pad' })

// the break: one bar as it was played, then a bar dealt again (the snare keeps 2 and 4), then a fill
const beat4 = (k) => [k, k + 1, k + 2, k + 3].join(' ')
const bar1 = '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15'
const fill = () => choose(['28 29 30 31', '28 29 30 31', '12 13 12*2 12*2', '12 12*2 12*3 12*4'])   // the last beat: as played, or a snare roll
slices([bar1, beat4(choose([16, 0, 8])), beat4(20), beat4(choose([24, 0, 8])), fill()].join(' | '), { bars: 2 })

seq('SUB',   '0 . . . | . . . . | . . 0 . | . . . .', { follow: true })
seq('MONO',  '4 _ _ _ | _ _ 5 _ | 6 _ _ _ | 5 _ 4 _ | 3 _ _ _ | _ _ 4 _ | 5 _ _ 4.5 | 4 _ _ _', { chord: true, key: 'C', sound: 'lead', bars: 4, vel: 0.45 })   // a slow lead over the chaos (_ holds)
`,
  }),
  P({
    name: 'BREAK SURGERY', genre: 'BREAKCORE', instrument: 'archaeology', inst: { source: { kind: 'steel', seed: 3, fx: [] } }, bpm: 180, drift: 0.06,
    chains: { SUB: [], HIT: [], GRAIN: ['STUT', 'FILT', 'VERB'], BAND: ['CRUSH', 'DLY', 'VERB'], PAD: ['VERB'], MONO: ['DLY', 'VERB'] },
    params: { 'MIX.PAD.BITE': 3, 'MIX.HIT.AIR': -4, 'MIX.HIT.BITE': 1, 'MIX.HIT.BODY': -3, 'MIX.MASTER': -1.4, 'HIT.len': 0.18, 'HIT.tone': 40, 'HIT.vol': 1.1, 'MIX.HIT.LEVEL': -1, 'MIX.HIT.LOW': 90, 'MIX.PAD.LOW': 300, 'SUB.len': 0.7, 'SUB.vol': 0.6, 'CHOP.div': 2, 'CHOP.depth': 0.3, 'CHOP.drop': 0.08, 'GRAIN.size': 0.09, 'GRAIN.spray': 0.2, 'VERB.mix': 0.25, 'DLY.div': 1, 'FILT.mode': 1, 'FILT.cut': 900,
      'CRUSH.bits': 9, 'CRUSH.mix': 0.4, 'PAD.style': 4, 'PAD.vol': 0.55 },
    code: `// BREAK SURGERY — a break cut open at 180 bpm, a choir holding on
bpm(180)
source('steel', 3)
key('G1')   // the bass plays between 37 and 69 Hz, on the root of each chord (follow)

chords('Em9 D/F# Gmaj7 Cmaj9 | Am9 Em/G F#m7b5 B7b9', { style: 'choir' })

// the break: one bar as it was played, then a bar dealt again (the snare keeps 2 and 4), then a fill
const beat4 = (k) => [k, k + 1, k + 2, k + 3].join(' ')
const bar1 = '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15'
const fill = () => choose(['28 29 30 31', '28 29 30 31', '12 13 12*2 12*2', '12 12*2 12*3 12*4'])   // the last beat: as played, or a snare roll
slices([bar1, beat4(choose([16, 0, 8])), beat4(20), beat4(choose([24, 0, 8])), fill()].join(' | '), { bars: 2 })

seq('SUB',   '0 . . . | . . . . | . . 0 . | . . . .', { follow: true })
seq('BAND',  '. . . . | . . . . | . . . . | . . 6 . | . . 5 . | . . 4 . | . . . . | . . . .', { chord: true, bars: 4, key: 'E' })   // two bars of silence, then a cry
rule('dig', { every: 4, voice: 'BAND' })
seq('MONO',  '0 . 2 . | 3 . 4 . | 6 . 4 . | 3 . 2 .', { chord: true, sound: 'pluck', bars: 1, key: 'E', pitch: 12, vel: 0.34 })   // the arpeggio: up and down each chord
`,
  }),
  P({
    name: 'HYMN SHREDDER', genre: 'BREAKCORE', instrument: 'archaeology', inst: { source: { kind: 'jungle', seed: 90 } }, bpm: 186, drift: 0.05, space: 0.26,
    chains: { SUB: [], HIT: [], GRAIN: ['STUT', 'FILT', 'VERB'], BAND: ['DLY', 'VERB'], PAD: ['VERB'], MONO: ['DLY', 'VERB'] },
    params: { 'MIX.PAD.BITE': 3, 'MIX.HIT.AIR': -4, 'MIX.HIT.BITE': 4, 'MIX.HIT.BODY': -3, 'HIT.tone': 40, 'HIT.vol': 1.05, 'MIX.HIT.LEVEL': 2, 'MIX.HIT.LOW': 110, 'MIX.PAD.LOW': 300, 'SUB.vol': 0.9, 'SUB.cut': 90, 'CHOP.div': 4, 'CHOP.depth': 0.3, 'CHOP.drop': 0.15, 'CRUSH.bits': 9, 'CRUSH.mix': 0.25, 'STUT.len': 30, 'FILT.mode': 1, 'FILT.cut': 1000,
      'GRAIN.size': 0.06, 'GRAIN.dens': 2, 'SUB.len': 0.7, 'VERB.mix': 0.3, 'VERB.size': 4, 'PAD.style': 4, 'PAD.attack': 0.6, 'PAD.release': 3, 'PAD.vol': 0.62 },
    code: `// HYMN SHREDDER — a choir holding still while the break comes apart at the end of the phrase
bpm(186)
source('jungle', 90)
key('G1')   // the bass plays between 37 and 69 Hz, on the root of each chord (follow)

chords('Am G/B Cmaj7 Dm9 | Fmaj7 C/E Bm7b5 E7b9', { style: 'choir' })   // the bass of the hymn climbs, then falls home

// the break: one bar as it was played, then a bar dealt again (the snare keeps 2 and 4), then a fill
const beat4 = (k) => [k, k + 1, k + 2, k + 3].join(' ')
const bar1 = '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15'
const fill = () => choose(['28 29 30 31', '28 29 30 31', '12 13 12*2 12*2', '12 12*2 12*3 12*4', '12*2 12*3 12*4 12*6'])   // the last beat: as played, or a snare roll
slices([bar1, beat4(choose([16, 0, 8])), beat4(20), beat4(choose([24, 0, 8])), fill()].join(' | '), { bars: 2 })

seq('SUB',   '0 . . . | . . . . | . . 0 . | . . . .', { follow: true })
seq('MONO',  '4 . 3 . | 2 . 4 . | 5 . 4 . | 2 . 3 .', { chord: true, sound: 'pluck', bars: 1, key: 'A', pitch: 12, vel: 0.36 })   // a broken harpsichord running under the choir
`,
  }),
  // ───────────── GLITCH ─────────────
  P({
    name: 'GLITCH CHOIR', genre: 'GLITCH', instrument: 'archaeology', inst: { source: { kind: 'glitch', seed: 5, fx: ['warm'] } }, bpm: 110, space: 0.3,
    chains: { SUB: ['FILT'], HIT: ['STUT', 'VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['FOLD', 'VERB'], PAD: ['VERB'] },
    params: { 'MIX.MASTER': 0.7, 'BAND.q': 40, 'BAND.vol': 0.6, 'BAND.len': 0.6, 'DLY.div': 3, 'DLY.fb': 0.55, 'DLY.wet': 0.5, 'VERB.mix': 0.6, 'VERB.size': 5.5, 'FOLD.amt': 0.3, 'FOLD.mix': 0.35, 'FILT.cut': 600, 'FILT.lfo': 0.1, 'STUT.len': 60,
      'HIT.tone': 700, 'PAD.style': 4, 'PAD.vol': 0.5 },
    code: `// GLITCH CHOIR — resonant peaks sung through long echoes
bpm(110)
chords('Cm9 Abmaj9 Fm9 G7b9 | Cm9 Ebmaj9 Dbmaj7#11 G7sus4', { style: 'choir', vel: 0.6 })
seq('BAND',  '2 . . 3 | . . 4 . | 6 . . . | 5 . 4 . | . . . . | 3 . . 2.5 | 2 . . . | . . . .', { chord: true, bars: 2, key: 'C' })   // the tune, broken up by the patch
seq('SUB',   'X . . . | . . . . | . . . . | . . . .')
seq('HIT',   '. . x . | . . . . | . . x*3 . | . . . .')
seq('GRAIN', '. . . . | x*4?0.5 . . . | . . . . | . . x*2? .')
seq('STUT',  '. . . . | . . . . | . . x . | . . . .')
every(2, () => set('BAND.peak', choose([0, 1, 2, 3, 4])))
rule('dig', { every: 4, voice: 'BAND' })
`,
  }),
  P({
    name: 'BROKEN TAPE', genre: 'GLITCH', instrument: 'archaeology', inst: { source: { kind: 'rhodes', seed: 6, fx: ['rev', 'warm'] } }, bpm: 96, space: 0.22, drift: 0.4,
    chains: { SUB: [], HIT: ['STUT', 'VERB'], BAND: ['CRUSH', 'DLY', 'VERB'], GRAIN: ['CHOP', 'VERB'], PAD: ['VERB'], MONO: ['CHOP', 'DLY', 'VERB'] },
    params: { 'MIX.MASTER': -1.2, 'STUT.len': 90, 'CHOP.div': 4, 'CHOP.depth': 1, 'CHOP.drop': 0.45, 'CHOP.duty': 0.5, 'CRUSH.bits': 9, 'CRUSH.sr': 3, 'CRUSH.mix': 0.4, 'DLY.div': 4, 'DLY.fb': 0.4,
      'VERB.mix': 0.35, 'GRAIN.size': 0.05, 'GRAIN.dens': 6, 'HIT.rev': 1, 'HIT.len': 0.12, 'HIT.tone': 300, 'BAND.q': 20 },
    code: `// BROKEN TAPE — a reversed piano chewed by the stutter buffer
bpm(96)
source('rhodes', 6, ['rev', 'warm'])
seq('SUB',   'X . . . | . . . . | X . . . | . . . .')
seq('HIT',   '. . . . | X . . x?0.3 | . . . . | X . . .')
seq('GRAIN', 'x x x x | x x x x | x x x x | x x x x')
seq('BAND',  '. 7 . . | . . 3 . | . . . 10 | . . . .', { key: 'C' })
seq('STUT',  '. . . . | . . . x?0.5 | . . . . | . . x*2 .')
seq('MONO',  '0 . 7 . | . 12 . 3 | 0 . . 7 | . 5 . .', { sound: 'pluck', vel: 0.55 })   // plucked notes, chopped up by the patch
every(2, () => set('STUT.len', choose([30, 60, 90, 125])))
rule('rewire', { every: 4, prob: 0.5 })   // move one cable in the patch
rule('dig',    { every: 2, voice: 'GRAIN' })
`,
  }),
  P({
    name: 'DATA RAIN', genre: 'GLITCH', instrument: 'bytes', bpm: 172, space: 0.25,
    chains: { READ: ['CRUSH', 'VERB'], SCAN: ['CHOP', 'DLY', 'VERB'], BIT: ['FILT', 'DLY', 'VERB'], PAD: ['VERB'] },
    params: { 'CHOP.div': 3, 'CHOP.depth': 0.85, 'DLY.div': 1, 'DLY.fb': 0.45, 'VERB.mix': 0.4, 'FILT.cut': 2200, 'FILT.res': 4, 'BIT.len': 0.09, 'CRUSH.bits': 10, 'CRUSH.mix': 0.4, 'PAD.style': 3, 'PAD.vol': 0.5 },
    code: `// DATA RAIN — this page's own bytes, triplet-chopped
bpm(172)
chords('Am9 - Fmaj9 - | Dm9 - E7b9 -', { style: 'glass', rhythm: 'x . . . | . . . . | x . . . | . . . .' })
seq('READ', 'X . . . | . . x . | . . X . | . x*3 . .')
seq('SCAN', 'x x x | x x x | x x x | x x x')
seq('BIT',  '0 . . 7 | . . 12 . | . 3 . . | 10 . . .')
every(2, () => set('READ.pos', rand()))
rule('dig', { every: 4, voice: 'BIT' })
`,
  }),
  P({
    name: 'STATIC GARDEN', genre: 'GLITCH', instrument: 'noise', bpm: 138,
    chains: { BROWN: ['FILT'], WHITE: ['VERB'], CRACK: ['STUT', 'VERB'], PINK: ['DLY', 'VERB'] },
    params: { 'NOISE.cutoff': 1200, 'NOISE.res': 7, 'NOISE.motion': 0.5, 'NOISE.release': 0.12, 'DLY.div': 3, 'DLY.fb': 0.5, 'FILT.cut': 400, 'VERB.mix': 0.35 },
    code: `// STATIC GARDEN — resonant noise plucks on dotted echoes
bpm(138)
seq('PINK',  'x . . x | . . x . | . x . . | x . x*3 .')
seq('BROWN', 'X . . . | . . . . | X . . . | . . x? .')
seq('WHITE', '. . . . | X . . . | . . . . | X . . .')
seq('CRACK', '. . . . | . . . . | . . . . | x*4 . . .')
every(2, () => set('NOISE.cutoff', choose([600, 900, 1400, 2200])))
`,
  }),
  // ───────────── VAPORWAVE ─────────────
  P({
    name: 'MALL AT 3AM', genre: 'VAPORWAVE', instrument: 'archaeology', inst: { source: { kind: 'rhodes', seed: 3, fx: ['vapor'] } }, bpm: 78, space: 0.32, drift: 0.55,
    chains: { SUB: [], HIT: ['VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['FILT', 'VERB'], PAD: ['FILT', 'DLY', 'VERB'], MONO: ['DLY', 'VERB'] },
    params: { 'MIX.MASTER': -3.0, 'VERB.mix': 0.5, 'VERB.size': 5.5, 'VERB.damp': 0.75, 'DLY.div': 5, 'DLY.fb': 0.45, 'DLY.wet': 0.3, 'FILT.cut': 2800, 'FILT.lfo': 0.25,
      'HIT.len': 0.2, 'HIT.tone': 250, 'HIT.rev': 1, 'SUB.len': 0.9, 'GRAIN.size': 0.2, 'GRAIN.dens': 2, 'GRAIN.spray': 0.4, 'BAND.q': 18, 'BAND.len': 0.8,
      'PAD.style': 1, 'PAD.cut': 2600, 'PAD.release': 1.6, 'PAD.vol': 0.85 },
    code: `// MALL AT 3AM — slowed electric piano, tape wobble (DRIFT), reversed hits
bpm(78)
source('rhodes', 3, ['vapor'])   // VAPOR = 80% speed + warm + wobbly tape

chords('Fmaj9 Em7 Am9 Dm9 | Bbmaj9 Am7 Gm9 C13', { style: 'keys', rhythm: 'x . . . | . . . x | . . x . | . . . .', bass: true })

seq('SUB',   'X . . . | . . . . | . . X . | . . . .')
seq('HIT',   '. . . . | . . . . | X . . . | . . . .')        // the snare: a reversed slice
seq('GRAIN', 'x . . . | x . . . | x . . . | x . . .')
seq('BAND',  '. . . . | . . 4 . | . . . . | 6 . . . | . . . . | 5 . 4 . | . . . . | 3 . . .', { chord: true, bars: 4, key: 'F' })   // a tune you half remember
seq('MONO',  '0 _ _ _ | . . . . | 0 _ . . | 7 _ . .', { sound: 'bass', follow: true, pitch: 5, vel: 0.55 })   // a round bass under the mall chords
rule('dig', { every: 4, voice: 'GRAIN' })
`,
  }),
  P({
    name: 'SUNSET.EXE', genre: 'VAPORWAVE', instrument: 'archaeology', inst: { source: { kind: 'chord', seed: 3, fx: ['vapor'] } }, bpm: 84, space: 0.3, drift: 0.45,
    chains: { SUB: [], BAND: ['DLY', 'VERB'], GRAIN: ['CHOP', 'VERB'], HIT: ['FILT', 'VERB'], PAD: ['CHOP', 'VERB'], MONO: ['DLY', 'VERB'] },
    params: { 'MIX.MASTER': -0.6, 'BAND.q': 30, 'BAND.len': 0.9, 'GRAIN.size': 0.12, 'GRAIN.dens': 4, 'GRAIN.spray': 0.6, 'CHOP.div': 1, 'CHOP.depth': 0.5, 'CHOP.duty': 0.6, 'CHOP.drop': 0.05, 'DLY.div': 3, 'DLY.fb': 0.5,
      'VERB.mix': 0.55, 'VERB.size': 5, 'SUB.len': 1.6, 'PAD.style': 0, 'PAD.cut': 1800, 'PAD.vol': 0.7 },
    code: `// SUNSET.EXE — a slowed chord sample, gated pads in 1/8 triplets
bpm(84)
source('chord', 3, ['vapor'])
chords('Ebmaj9 Dm7 Gm9 Fm9 | Abmaj9 Gm7 Cm9 Bb13', { style: 'pad' })
seq('BAND',  '4 . . . | 2 . . . | 3 . . 4 | . . 5 .', { chord: true, bars: 1, key: 'G' })   // the sample sings the notes of each chord
seq('GRAIN', 'x x x | x x x | x x x | x x x')
seq('SUB',   'X . . . | . . . . | . . . . | . . . .')
seq('HIT',   '. . . . | . . . . | x . . . | . . . .')
seq('MONO',  '4 _ _ _ | 2 _ _ _ | 7 _ _ _ | 5 _ _ _ | 4 _ _ _ | 2 _ _ _ | 0 _ _ _ | -1 _ _ _', { key: 'Eb', sound: 'brass', bars: 8, vel: 0.4 })   // slow brass, one note of each chord
every(1, () => set('BAND.peak', choose([0, 1, 2, 3, 4, 5])))
rule('dig', { every: 4, voice: 'GRAIN' })
`,
  }),
  P({
    name: 'POOL LOBBY', genre: 'VAPORWAVE', instrument: 'archaeology', inst: { source: { kind: 'waves', seed: 2, fx: ['slow', 'warm'] } }, bpm: 72, space: 0.35, drift: 0.5,
    chains: { SUB: [], HIT: ['VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['VERB'], PAD: ['DLY', 'VERB'] },
    params: { 'MIX.MASTER': -0.4, 'VERB.mix': 0.5, 'VERB.size': 6, 'DLY.div': 5, 'DLY.fb': 0.5, 'DLY.wet': 0.35, 'GRAIN.size': 0.25, 'GRAIN.dens': 2, 'GRAIN.spray': 1, 'SUB.len': 1.2, 'HIT.tone': 200, 'HIT.len': 0.25,
      'PAD.style': 1, 'PAD.vol': 0.9, 'PAD.cut': 2200 },
    code: `// POOL LOBBY — slowed surf, smooth jazz keys, nobody here
bpm(72)
chords('Abmaj9 Gm7 Cm9 Fm9 | Dbmaj9 Cm7 Bbm9 Eb13', { style: 'keys', rhythm: 'x . . . | . . . . | . x . . | . . . .', bass: true })
seq('GRAIN', 'x . x . | x . x . | x . x . | x . x .')
seq('SUB',   'X . . . | . . . x? | . . X . | . . . .')
seq('HIT',   '. . . . | . . . . | X . . . | . . . .')
seq('BAND',  '. . . . | . . 4 . | . 5 . . | 3 . . . | . . . . | . . 2.5 . | . . 2 . | . . . .', { chord: true, bars: 4, key: 'Eb' })   // lounge piano, far away
rule('nudge', { every: 4, target: 'PAD.cut', range: [1400, 3200] })
`,
  }),
];

// level matching: the louder presets are trimmed on the master fader so switching between them
// doesn't jump (measured with dris-render, RMS over 16 bars; the quiet ambient ones are left as they are)
const TRIM = {
  'INTERCEPT': 2,   // the one quiet preset with headroom to spare (peak 0.72)
  'BIRD MACHINE': -0.3,
  'TRIPLET MACHINE': -0.7,
  'ROTOR': -0.5,
  'NIGHT BUS 170': -2.6,
  'DUB SIREN': -3.0,
  'SUB PRESSURE': -0.5,
  'SUGAR DRILL': -1.5,
  'BEDROOM MACHINE': -2,
  'LULLABY CORE': -0.3,
  'BREAK SURGERY': -0.5,
  'HYMN SHREDDER': -1.9,
  'MALL AT 3AM': -0.6,
};
// whole songs live in the SONGS library, not the style row; they are in PRESETS so the native tools
// (dris-render --preset) can play them by name
PRESETS.push(...SONGS);
export { SONGS, PACKS };
export const hasRandom = (id) => !!G[id];
for (const p of PRESETS) if (TRIM[p.name] != null && p.params['MIX.MASTER'] == null) p.params['MIX.MASTER'] = TRIM[p.name];

// ───────── randomizer ─────────
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const r = (a, b) => +(a + Math.random() * (b - a)).toFixed(2);
const chance = (p) => Math.random() < p;
// the wobble styles: on bar 5 a plain sub answers the wobble, in the notes of the chord playing there
// (with chords at 2 bars each, the third chord of the line; a dash keeps the one before)
const NOTE_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pcOf = (c) => (NOTE_PC[c[0]] + (c[1] === '#' ? 1 : c[1] === 'b' ? -1 : 0) + 12) % 12;
const ANSWERS = [
  ['a slide into the root and home', '0 - - - | - - - - | - - - . | . . . . | 0 - - - | - - . . | 0 - - - | - - - -', 'R F R', 0.2],
  ['short notes in threes', '0 . . | 0 . 0 | . . 0 | . 0 . | 0 . . | 0 . 0 | . . 0 | 0 - -', 'R R O R F R O R F R', 0],
  ['an offbeat sub that jumps the octave', '0 - . . | . . 0 . | 0 - - . | . . 0 . | 0 - . . | . . 0 . | 0 - - - | - - - -', 'R O R T R O F', 0.03],
  ['one long note and a step back', '0 - - - | - - - - | - - - - | - - - - | . . . . | . . . . | 0 - - - | - - 0 -', 'R F R', 0.12],
];
function bassAnswer(prog) {
  const toks = String(prog).split(/\s+/).filter(Boolean);
  let at = toks[Math.min(2, toks.length - 1)];
  for (let i = Math.min(2, toks.length - 1); i >= 0 && at === '-'; i--) at = toks[i];
  if (!at || at === '-') at = toks[0];
  let r = (pcOf(at) - pcOf(toks[0]) + 12) % 12; if (r > 5) r -= 12;      // the chord's root from the key, nearest way
  const q = at.replace(/^[A-G][#b]?/, ''), third = /^sus4|^7sus4/.test(q) ? 5 : /^sus2/.test(q) ? 2 : /^m(?!aj)/.test(q) ? 3 : 4;
  const deg = { R: r, F: r - 5, O: r + 12, T: r + third };
  const [what, rhythm, shape, glide] = pick(ANSWERS);
  const notes = shape.split(' ').map((d) => deg[d]).join(' ');
  return [`// bar 5, under ${at}: the sub answers with ${what}`, 'beat(16)', `wob('${rhythm}', { notes: '${notes}', ${glide ? `glide: ${glide}, ` : ''}bars: 2, once: true })`];
}

const PROGS = {
  AMBIENT: ['Cmaj9 Em9 Am9 Fmaj7#11 | Dm9 C/E Fmaj9 G7sus4',
    'Dmaj9 F#m7 Bm9 Gmaj9 | Em9 D/F# Gmaj7#11 A7sus4',
    'Ebmaj9 Gm7 Cm9 Abmaj9 | Fm9 Abm6 Ebmaj9 Bbsus2',
    'Fmaj9 Dm9 Bbmaj7#11 C6',
    'Am9 Fmaj9 Cmaj9 Em7 | Dm9 Fmaj7#11 Am9 Gadd9',
    'Emaj9 G#m7 C#m9 Amaj9 | F#m9 Am6 Emaj9 Bsus4',
    'Gmaj9 Bm7 Em9 Cmaj9 | Am9 G/B Cmaj9 D7sus4',
    'Dbmaj9 Fm7 Bbm9 Gbmaj7#11'],
  IDM: ['Am9 Fmaj9 Bm7b5 E7#9 | Am9 C/G Fmaj7#11 E7sus4',
    'Cm9 Abmaj9 Fm9 G7#9 | Cm9 Ebmaj9 Dbmaj7#11 Bbsus2',
    'F#m9 Dmaj9 Bm9 C#7sus4 | F#m9 Amaj9 Gmaj7#11 C#7b9',
    'Gm9 Ebmaj9 Bbmaj9 F13',
    'Dm9 Am7 Bbmaj9 C13 | Dm9 Gm9 Ebmaj7#11 A7b9',
    'Em9 Cmaj7#11 Am11 B7b9'],
  GARAGE: ['Fm9 Bbm9 Eb13 Abmaj9 | Dbmaj9 C7#9 Fm9 C7b13',
    'Am9 Fmaj9 Dm9 E7#9 | Am9 Cmaj9 Bm7b5 E7b9',
    'Cm9 Fm9 Bb13 Ebmaj9 | Abmaj9 G7#9 Cm9 G7b13',
    'Gm9 Cm9 F13 Bbmaj9 | Ebmaj9 Am7b5 D7b9 Gm9',
    'Dm9 Gm9 C13 Fmaj9 | Bbmaj9 Em7b5 A7b9 Dm9'],
  DUBSTEP: ['Fm Dbmaj7 Ebsus4 Cm7', 'Gm Abmaj7 Ebmaj7 D7sus4', 'Em Fmaj7 Cmaj7 B7sus4', 'Dm Bbmaj7 Gm7 A7b9', 'Am - Bbmaj7 -',
    'Cm Abmaj7 Fm9 G7b9', 'Em C Am7 B7sus4', 'Fm - Gbmaj7 -'],
  JUNGLE: ['Fm9 Dbmaj9 Bbm9 C7b9 | Fm9 Abmaj7 Gbmaj7#11 C7#9',
    'Am9 Fmaj9 Dm9 E7b9 | Am9 G13 Fmaj9 E7#9',
    'Gm9 Ebmaj9 Cm9 D7#9 | Gm9 Bb13 Abmaj7#11 D7b9',
    'Cm9 Abmaj9 Fm9 G7#9',
    'Dm9 Bbmaj9 Gm9 A7b9 | Dm9 C13 Bbmaj9 A7#9',
    'Ebm9 Bmaj7 Abm9 Bb7sus4',
    'Bbm9 Gbmaj9 Ebm9 F7b9 | Bbm9 Dbmaj7 Bmaj7#11 F7#9'],
  DRILLNBASS: ['Cmaj9 G/B Am9 Em7 | Fmaj9 Em7 Dm9 G7sus4',
    'Ebmaj9 Bb/D Cm9 Gm7 | Abmaj9 Gm7 Fm9 Bb7sus4',
    'Fmaj9 Am7 Dm9 Bbmaj9 | Gm9 F/A Bbmaj9 C7sus4',
    'Gmaj9 Bm7 Em9 Cmaj9 | Am9 G/B Cmaj9 D7sus4',
    'Dmaj9 A/C# Bm9 F#m7 | Gmaj9 F#m7 Em9 A7sus4',
    'Abmaj9 Gm7 Cm9 Bbsus2 | Abmaj9 Ebmaj7/G Fm9 Gm7'],
  BREAKCORE: ['Am G/B Cmaj7 Dm9 | Fmaj7 C/E Bm7b5 E7b9',
    'Em9 D/F# Gmaj7 Cmaj9 | Am9 Em/G F#m7b5 B7b9',
    'Am9 Fmaj9 Cadd9 G/B | Am9 Dm9 E7sus4 E7b9',
    'Dm9 Bbmaj9 Fmaj9 C/E | Gm9 Dm/F Em7b5 A7b9',
    'Bm9 Gmaj9 Dadd9 A/C# | Em9 Bm/D C#m7b5 F#7b9',
    'Cm9 Abmaj9 Ebadd9 Bb/D | Fm9 Cm/Eb Dm7b5 G7b9'],
  GLITCH: ['Cm9 Abmaj9 Fm9 G7b9 | Cm9 Ebmaj9 Dbmaj7#11 G7sus4',
    'Dm9 Bbmaj9 Gm11 A7sus4',
    'Am9 Fmaj7#11 Dm9 E7b9',
    'Ebmaj9 Cm9 Abmaj13 Bb13',
    'Dm9 - - -'],
  VAPORWAVE: ['Fmaj9 Em7 Am9 Dm9 | Bbmaj9 Am7 Gm9 C13',
    'Ebmaj9 Dm7 Gm9 Fm9 | Abmaj9 Gm7 Cm9 Bb13',
    'Abmaj9 Gm7 Cm9 Fm9 | Dbmaj9 Cm7 Bbm9 Eb13',
    'Dbmaj9 Cm7 Fm9 Bb13',
    'Cmaj9 Bm7 Am9 Gmaj7',
    'Ebmaj9 Dm7b5 G7b9 Cm9'],
};
const ARP_RHYTHMS = ['x . x x | . x x . | x . x x | . x . x', '. . x . | x . . x | . . x . | x . x .', 'x . . x | . . x . | . x . . | x . x .', 'x . x . | x . x . | x . x . | x . x .'];
const SCALES = { minor: [0, 3, 5, 7, 10, 12], dorian: [0, 2, 3, 7, 9, 12], penta: [0, 3, 7, 10, 12, 15], maj: [0, 4, 7, 11, 12, 14] };

// style recipes — every range here was chosen to stay musical and never hiss or scream
const RECUT = "choose([0, 0.0625, 0.125, 0.1875, 0.25, 0.375, 0.5, 0.5625, 0.625, 0.75, 0.8125, 0.875])";
const G = {
  AMBIENT: {
    bpm: [70, 72, 76, 80, 84], sources: ['rain', 'waves', 'forest', 'chord', 'choir', 'glass', 'rain', 'waves', 'radio'], tools: [[], [], ['slow'], ['warm']],
    styles: [['pad', 0], ['choir', 4], ['glass', 3], ['pad', 0]], bars: [2, 2, 1], drift: [0.15, 0.4], space: [0.25, 0.38],
    kick: ['X . . . | . . . . | . . . . | . . . .', 'X . . . | . . . . | . . X? . | . . . .'], kickBars: 2,
    snare: [null, null, '. . . . | . . . . | . . . . | . . . x?0.3'],
    hats: ['x x x x | x x x x | x x x x | x x x x', 'x . x . | x . x . | x . x . | x . x .', 'x x x | x x x | x x x | x x x'],
    melBars: 2, melDens: [0.12, 0.25],
    chains: () => ({ SUB: [], HIT: ['VERB'], BAND: ['DLY', 'VERB'], GRAIN: [pick(['FILT', 'CHOP']), 'VERB'], PAD: [pick(['DLY', 'CHOP', 'FILT']), 'VERB'] }),
    params: () => ({ 'VERB.mix': r(0.5, 0.65), 'VERB.size': r(5, 8), 'VERB.damp': r(0.6, 0.8), 'DLY.div': pick([3, 5, 6]), 'DLY.fb': r(0.35, 0.55), 'DLY.wet': r(0.25, 0.4),
      'CHOP.div': pick([0, 1]), 'CHOP.depth': r(0.2, 0.5), 'CHOP.drop': r(0, 0.15), 'CHOP.duty': r(0.7, 0.95), 'FILT.mode': 0, 'FILT.cut': pick([1800, 2600, 3600]), 'FILT.res': r(0.7, 2), 'FILT.lfo': r(0.1, 0.4),
      'GRAIN.size': r(0.12, 0.24), 'GRAIN.dens': pick([2, 3, 4]), 'GRAIN.spray': r(0.6, 1), 'BAND.q': r(25, 45), 'BAND.len': r(0.8, 1.4), 'SUB.len': r(1.4, 2.2), 'SUB.vol': r(0.55, 0.75),
      'PAD.attack': r(1, 2.5), 'PAD.release': r(2.5, 4.5), 'PAD.cut': pick([1600, 2000, 2600]), 'PAD.vol': r(0.75, 0.95) }),
    nudges: [['PAD.cut', 1200, 3200], ['FILT.cut', 1200, 4000], ['VERB.mix', 0.45, 0.7], ['CHOP.depth', 0.1, 0.5]],
  },
  IDM: {
    bpm: [95, 104, 110, 118, 122, 128, 138], sources: ['forest', 'glass', 'metal', 'glitch', 'rhodes', 'chord', 'machine', 'steel', 'garage', 'hands'], tools: [[], [], ['warm'], ['oct']],
    styles: [['keys', 1], ['glass', 3], ['stab', 2]], rhythms: ['. . x . | . . . x | . x . . | . . . .', 'x . . | x . . | . x . | . . x', 'x . . . | . . x . | . . . . | x . . .', '. x . . | x . . . | . . x . | . . . x'],
    drift: [0.05, 0.2], space: [0.15, 0.25],
    kick: ['X . . . | . . x? . | X . . . | . . . .', 'X . . | . . . | X . x? | . . .', 'euclidean(16, 3)', 'X . . x | . . . . | X . . . | . x? . .'],
    snare: ['. . . . | X . . . | . . . . | X . x*3 .', '. . . | X . . | . . . | X . x*3', 'euclidean(16, 5)', '. . x . | X . . . | . . x? . | X . . x*2'],
    hats: ['euclidean(12, 5)', 'euclidean(12, 7)', 'euclidean(11, 7)', 'euclidean(13, 5)', 'x x x | x x x | x x x | x x*3 x', 'x*3 . x | . x*3 . | x . x*3 | . x . .', 'x?0.7 x?0.4 x x?0.4 | x?0.7 x?0.4 x x*3 | x?0.7 x?0.4 x x?0.4 | x x*2 x x*4?0.5'],
    melDens: [0.3, 0.5], shift: true, rewireChance: 0.5,
    chains: () => ({ SUB: [], HIT: [pick(['CHOP', 'FILT', 'CRUSH']), 'VERB'], BAND: ['DLY', 'VERB'], GRAIN: [pick(['CHOP', 'STUT']), pick(['FILT', 'DLY']), 'VERB'], PAD: [pick(['DLY', 'FILT']), 'VERB'] }),
    params: () => ({ 'VERB.mix': r(0.25, 0.4), 'VERB.size': r(2, 4), 'DLY.div': pick([1, 3, 4]), 'DLY.fb': r(0.3, 0.5), 'DLY.wet': r(0.2, 0.35), 'CHOP.div': pick([1, 3, 3, 2]), 'CHOP.depth': r(0.6, 0.95), 'CHOP.drop': r(0.1, 0.35),
      'FILT.mode': pick([0, 1, 2]), 'FILT.cut': pick([900, 1600, 2600]), 'FILT.res': r(1, 4), 'FILT.lfo': r(0.1, 0.5), 'CRUSH.bits': pick([10, 11, 12]), 'CRUSH.mix': r(0.2, 0.4),
      'GRAIN.size': r(0.02, 0.06), 'GRAIN.dens': pick([3, 4, 6]), 'HIT.len': r(0.05, 0.1), 'HIT.tone': pick([300, 500, 800]), 'BAND.q': r(20, 40), 'PAD.release': r(0.5, 1.2), 'PAD.cut': pick([2200, 3200]) }),
    nudges: [['FILT.cut', 700, 4000], ['CHOP.drop', 0.05, 0.4], ['DLY.fb', 0.25, 0.55]],
  },
  GARAGE: {
    bpm: [130, 132, 132, 134, 136], sources: ['garage'], tools: [[]], swing: 0.3, straight: true, editRate: 0.12, rolls: ['', '', '*2'], breakHits: true,
    styles: [['keys', 1], ['keys', 1], ['stab', 2], ['glass', 3]], rhythms: ['. . . x | . . x . | . . . x | . . . .', '. . x . | . . . x | . . . . | . x . .', 'x . . x | . . . . | . . x . | . . . .', '. . . x | . . . x | . . x . | . . . .'],
    drift: [0.03, 0.08], space: [0.16, 0.26],
    kick: ['0 . . . | . . 0 . | . . 0 . | . . . .', '0 . . . | . . . . | . . 0 . | . 7 . .', '0 . . . | . . . 12 | . . 0 . | . . . .', '0 . . . | . . . . | . . 0 . | . . 0 .'],
    hats: ['. . . . | . . . . | . . . . | . . x?0.3 .'], melDens: [0.3, 0.42],
    chains: () => ({ SUB: [], HIT: [], GRAIN: ['VERB'], BAND: ['DLY', 'VERB'], PAD: ['DLY', 'VERB'] }),
    params: () => ({ 'VERB.mix': r(0.16, 0.28), 'VERB.size': r(2, 3.5), 'DLY.div': pick([2, 4]), 'DLY.fb': r(0.3, 0.45), 'DLY.wet': r(0.18, 0.28), 'BAND.q': r(22, 34), 'BAND.len': r(0.4, 0.7), 'GRAIN.size': r(0.04, 0.07), 'GRAIN.dens': 2,
      'PAD.cut': pick([2600, 3200, 3800]), 'PAD.release': r(0.4, 0.8), 'PAD.vol': r(0.65, 0.8) }),
    nudges: [['PAD.cut', 2000, 4000], ['DLY.fb', 0.25, 0.5]],
  },
  DUBSTEP: {
    bpm: [138, 140, 140, 140, 142], sources: ['break', 'garage', 'machine', 'hands', 'dusty', 'steel', 'hum', 'radio'], tools: [[], [], ['warm']], deep: true,
    styles: [['choir', 4], ['stab', 2], ['pad', 0], ['pad', 0]], rhythms: ['. . . . | . . x . | . . . . | . . . .', '. . . . | . . . . | . . x . | . . . .'], bars: [2], chordChance: 0.7,
    drift: [0.04, 0.1], space: [0.24, 0.32],
    kick: ['X . . . | . . . . | . . . . | . . . .', 'X . . . | . . . . | . . . . | . . x?0.3 .', 'X . . . | . . . . | . . . . | . x?0.4 . .', 'X . . . | . . . x?0.3 | . . . . | . . . .'],
    // halftime from the break: 4 = its snare (on 3), 2 = a hat, 0 = its kick
    deepSnare: ['. . . . | . . . . | 4 . . . | . . . .', '. . . . | . . . . | 4 . . . | . . . 4?0.3', '. . . . | . . 2 . | 4 . . . | . . 2 .'],
    deepHats: ['. . 2 . | . . . . | . . 2 . | . 2 . .', '2 . . 2 | . . 2 . | . 2 . . | 2 . 2 .', '2 . 2 | . 2 . | 2 . 2 | 2 . 2', '. . 2 . | 2 . 2 . | . . 2 . | 2 2 . 2'],
    snare: ['. . . . | . . . . | X . . . | . . . .'],
    hats: ['. . x . | . . . . | . . x . | . x . .', 'x . . x | . . x . | . x . . | x . x .', 'x . x | . x . | x . x | x . x'],
    wob: [
      ["0 - - - | - - - . | . . 0 - | - - 0 - | 0 - - - | - - - - | . . . . | 0 - 0 -", "notes: '0 0 -2 0 3', glide: 0.12, bars: 2"],
      ["0 - - - | - - 0 - | . . 0 - | 0 - - - | 0 - - - | - - - - | . . 0 - | 0 - 0 -", "notes: '0 0 1 0 0 -2 1 0', glide: 0.08, bars: 2"],
      ["2 - - - | - - - - | 4 - - - | 2 - 0 - | 2 - - - | - - - - | 1 - - - | - - 4 -", "notes: '0 0 5 3 0 -2', depth: 0.45, cut: 90, res: 5, glide: 0.06, bars: 2"],
      ["1 - - - | - - - - | 2 - - - | - - - - | 1 - - - | - - - - | 4t - - - | - - 2 -", "notes: '0 0 -2 0 3', shape: 'down', depth: 0.6, cut: 100, bars: 2"],
      ["4 - 8 - | 8t - - - | 4 - 16 - | 2 - - -", "notes: '0 0 3 -2 0', shape: choose(['sine', 'down', 'up', 'square']), glide: 0.05, depth: 0.7, cut: 110, res: 7"],
      ["2 - - - | - - 4t - | - - - - | 8 - 0 -", "notes: '0 0 -2 0', shape: 'up', depth: 0.65, cut: 120, res: 8, glide: 0.04"],
    ],
    melBars: 2, melDens: [0.05, 0.12],
    chains: () => ({ SUB: [], HIT: ['VERB'], GRAIN: [pick(['CHOP', 'STUT', 'FILT']), 'VERB'], BAND: ['DLY', 'VERB'], PAD: [pick(['FILT', 'DLY']), 'VERB'] }),
    params: () => ({ 'HIT.len': r(0.2, 0.28), 'HIT.tone': pick([60, 80, 100]), 'HIT.vol': 1.1, 'SUB.len': r(0.45, 0.6), 'SUB.vol': 1.05,
      'FILT.mode': 0, 'FILT.cut': pick([1600, 2000, 2400]), 'FILT.res': r(2, 4), 'FILT.lfo': r(0.2, 0.4), 'FILT.rate': pick([0, 1, 2]),
      'GRAIN.size': r(0.03, 0.06), 'GRAIN.dens': 2, 'CHOP.div': 1, 'CHOP.depth': r(0.3, 0.5), 'STUT.len': pick([62, 90]),
      'VERB.mix': r(0.3, 0.42), 'VERB.size': r(3, 4.5), 'VERB.damp': r(0.5, 0.7), 'DLY.div': pick([2, 4, 5]), 'DLY.fb': r(0.4, 0.58), 'DLY.wet': r(0.22, 0.35), 'BAND.q': r(18, 30),
      'MIX.ECHO.FB': r(0.45, 0.6), 'MIX.MASTER': -1.0, 'PAD.cut': pick([1800, 2200, 2600]), 'PAD.vol': r(0.4, 0.5), 'MIX.SUB.LEVEL': -6.5, 'MIX.PAD.LEVEL': 7, 'MIX.PAD.LOW': 200, 'MIX.BAND.LEVEL': 6, 'MIX.HIT.LEVEL': 4 }),
    nudges: [['FILT.cut', 1200, 2800], ['DLY.fb', 0.35, 0.6]],
  },
  JUNGLE: {
    bpm: [160, 165, 168, 170, 172, 174], sources: ['jungle', 'jungle', 'funk', 'funk', 'break', 'dusty', 'hands'], tools: [[], [], [], ['shuf']],
    styles: [['pad', 0], ['stab', 2], ['keys', 1], ['pad', 0]], rhythms: ['. . x . | . . . . | . . x . | . . . .', 'x . . . | . . x . | . . . . | . . . .'],
    drift: [0.04, 0.12], space: [0.18, 0.28], recut: [1, 1, 2], editRate: 0.15, rolls: ['', '', '*2', '*3'],
    kick: ['0 . . . | . . . . | . . 0 . | . . 7 .', '0 . . . | . . . 0 | . . 7 . | . . 0 .', '0 . . . | . . . . | . . 0 . | . . . .', '0 . . . | . . 0 . | . . . . | . 0 . .'],
    breakHits: ['x . x . | x . . x | . x x . | x . x x', 'x . . x | . . x . | x . x . | . x . x', 'x . x . | x . . x | . x . x | x x*2 x x', 'x x . x | . x . x | x . x x | . x x*3 .'],
    hats: ['. . . . | . . . . | . . . . | . . x*4?0.4 .', '. . . . | . . . . | . . . . | x*3 . . .', '. . . . | . . x*2? . | . . . . | . . x*4 .'],
    melBars: 2, melDens: [0.1, 0.2],
    chains: () => ({ SUB: [], HIT: [], GRAIN: [pick(['STUT', 'FILT']), 'VERB'], BAND: ['DLY', 'VERB'], PAD: [pick(['DLY', 'CHOP']), 'VERB'] }),
    params: () => ({ 'HIT.len': r(0.16, 0.24), 'HIT.tone': pick([90, 100, 140]), 'HIT.vol': 1.12, 'FILT.mode': pick([1, 2]), 'FILT.cut': pick([140, 900, 1400]), 'FILT.res': r(0.8, 2.5), 'FILT.lfo': r(0.1, 0.4),
      'GRAIN.size': r(0.06, 0.09), 'GRAIN.dens': 2, 'GRAIN.spray': r(0.08, 0.2), 'STUT.len': pick([45, 62, 90]), 'SUB.len': r(0.8, 1.2), 'SUB.vol': 1,
      'VERB.mix': r(0.18, 0.32), 'VERB.size': r(2.5, 5), 'DLY.div': pick([2, 3, 5]), 'DLY.fb': r(0.35, 0.6), 'DLY.wet': r(0.2, 0.35), 'CHOP.div': 0, 'CHOP.depth': r(0.3, 0.6), 'BAND.q': r(25, 40),
      'PAD.attack': r(0.4, 1.2), 'PAD.release': r(1.5, 3), 'PAD.cut': pick([2600, 3000, 3600]), 'PAD.vol': r(0.55, 0.7) }),
    nudges: [['FILT.cut', 600, 2600], ['DLY.fb', 0.35, 0.7]],
  },
  DRILLNBASS: {
    bpm: [165, 172, 176, 182, 188], sources: ['jungle', 'funk', 'machine', 'garage', 'steel'], tools: [[], ['shuf'], []],
    styles: [['glass', 3], ['glass', 3], ['keys', 1], ['pad', 0]], rhythms: ['x . . x | . . x . | . x . . | x . . .', 'x . x . | . . x . | x . . . | . x . .'],
    drift: [0.03, 0.12], space: [0.16, 0.24], recut: [1], lenJump: true, liveCut: true, editRate: 0.6, rolls: ['*2', '*3', '*4'],
    kick: ['X . . . | . . . . | . . X . | . . . .', 'X . . X | . . . . | . . X . | . . . .', 'X . . . | . . x . | . . X . | x . . .'],
    breakHits: ['x x . x | x . x*2 x | . x x x*3 | x x*4 . x*2', 'x . x x | . x . x*3 | x x . x | x*2 . x*4 x', 'x*2 x . x | x x*3 . x | x . x*2 x | x*4 x*2 x x*3'],
    hats: ['. . . . | . . . . | . . . . | . . x*4?0.5 .', '. . . . | . . x . | . . . . | . . x*3?0.5 .'],
    melDens: [0.2, 0.32], sweet: true,
    chains: () => ({ SUB: [], HIT: [], GRAIN: [pick(['CHOP', 'STUT']), pick(['STUT', 'FILT']), 'VERB'], BAND: ['DLY', 'VERB'], PAD: [pick(['VERB', 'FILT']), 'VERB'] }),
    params: () => ({ 'HIT.len': r(0.09, 0.15), 'HIT.tone': pick([110, 150, 200]), 'HIT.vol': 1.1, 'STUT.len': pick([30, 45, 62]), 'CRUSH.bits': pick([10, 11, 12]), 'CRUSH.mix': r(0.2, 0.35),
      'CHOP.div': pick([3, 4]), 'CHOP.depth': r(0.7, 0.95), 'CHOP.drop': r(0.1, 0.3), 'FILT.mode': 1, 'FILT.cut': pick([800, 1200, 1800]), 'FILT.res': r(1, 3), 'GRAIN.size': r(0.03, 0.06), 'GRAIN.dens': 3,
      'SUB.len': r(0.35, 0.6), 'VERB.mix': r(0.2, 0.3), 'VERB.size': r(2, 4), 'DLY.div': pick([1, 4]), 'DLY.fb': r(0.25, 0.4), 'DLY.wet': r(0.15, 0.3), 'BAND.q': r(30, 45),
      'PAD.cut': pick([2600, 3200]), 'PAD.release': r(0.8, 2), 'PAD.vol': r(0.65, 0.8) }),
    nudges: [['STUT.len', 30, 90], ['CHOP.drop', 0.05, 0.35], ['FILT.cut', 700, 2600]],
  },
  BREAKCORE: {
    bpm: [175, 180, 186, 192, 200], sources: ['break', 'jungle', 'steel', 'steel', 'dusty', 'funk'], recut: [1, 2], liveCut: true, editRate: 0.75, rolls: ['', '*2', '*3', '*4'], tools: [[], ['shuf'], []],
    styles: [['pad', 0], ['choir', 4], ['pad', 0], ['keys', 1]], drift: [0.04, 0.1], space: [0.18, 0.25],
    kick: ['X . . . | . . . . | . . X . | . . . .', 'X . . . | . . . . | . . X . | . . x? .', 'X . . x | . . . . | . . X . | . . . .'],
    breakHits: ['x . x . | x . . x | . x x . | x x*3 . x', 'x . x x | . x . x | x . x . | x*4 . x x', 'x x . x | . x x . | x . x x | x x*3 x x*2'],
    hats: ['. . . . | . . . . | . . . . | . . x*4?0.5 .', '. . . . | . . x . | . . . . | . . x*3?0.5 .'],
    chains: () => ({ SUB: [], HIT: [], GRAIN: ['STUT', 'FILT', 'VERB'], BAND: ['DLY', 'VERB'], PAD: ['VERB'] }),
    params: () => ({ 'HIT.len': r(0.12, 0.2), 'HIT.tone': pick([80, 120, 200]), 'HIT.vol': 1.1, 'CRUSH.bits': 10, 'CRUSH.mix': r(0.15, 0.3), 'CHOP.div': pick([2, 3]), 'CHOP.depth': r(0.4, 0.7), 'CHOP.drop': r(0.05, 0.2), 'FILT.mode': 1, 'FILT.cut': pick([500, 800, 1200]), 'FILT.res': r(1, 3),
      'GRAIN.size': r(0.06, 0.1), 'GRAIN.spray': r(0.1, 0.3), 'GRAIN.dens': 2, 'VERB.mix': r(0.25, 0.38), 'VERB.size': r(3, 5.5), 'SUB.len': r(0.4, 0.7), 'STUT.len': pick([62, 90, 125]),
      'PAD.attack': r(0.2, 0.6), 'PAD.release': r(1.2, 2.4), 'PAD.cut': pick([2000, 2600, 3200]), 'PAD.vol': r(0.65, 0.8) }),
    nudges: [['FILT.cut', 400, 2400], ['CHOP.drop', 0, 0.3]],
  },
  GLITCH: {
    bpm: [96, 110, 120, 132, 140], sources: ['glitch', 'hum', 'fan', 'metal', 'rhodes', 'radio', 'machine', 'steel', 'garage'], tools: [['warm'], ['warm'], ['rev', 'warm'], ['shuf', 'warm']],
    styles: [['glass', 3], ['choir', 4], ['keys', 1]], chordChance: 0.6, drift: [0.1, 0.4], space: [0.15, 0.28],
    kick: ['X . . . | . . . . | X . . . | . . . .', 'X . . . | . . x? . | . . X . | . . . .', 'euclidean(16, 3)'],
    snare: ['. . x . | . . . . | . . x*3 . | . . . .', '. . . . | X . . x?0.3 | . . . . | X . . .', 'euclidean(16, 5)'],
    hats: ['x x x x | x x x x | x x x x | x x x x', '. . . . | x*4?0.5 . . . | . . . . | . . x*2? .', 'x*2 x x*3 x | x x*2 x x | x*4 x x x*2 | x x x*3 x'],
    stut: true, rewire: true, melDens: [0.25, 0.4],
    chains: () => ({ SUB: [pick(['FILT', 'VERB'])], HIT: ['STUT', 'VERB'], BAND: [pick(['CRUSH', 'FOLD']), 'DLY', 'VERB'], GRAIN: [pick(['CHOP', 'FOLD']), 'VERB'], PAD: ['VERB'] }),
    params: () => ({ 'STUT.len': pick([30, 45, 62, 90, 125]), 'CHOP.div': pick([2, 3, 4]), 'CHOP.depth': r(0.7, 1), 'CHOP.drop': r(0.2, 0.45), 'CHOP.duty': r(0.4, 0.7),
      'CRUSH.bits': pick([8, 9, 10, 12]), 'CRUSH.sr': pick([1, 2, 3]), 'CRUSH.mix': r(0.25, 0.45), 'FOLD.amt': r(0.1, 0.35), 'FOLD.mix': r(0.25, 0.45), 'DLY.div': pick([1, 3, 4]), 'DLY.fb': r(0.35, 0.55),
      'VERB.mix': r(0.3, 0.5), 'VERB.size': r(2, 5), 'FILT.cut': pick([500, 900, 1600]), 'FILT.res': r(1, 4), 'HIT.tone': pick([300, 600, 900]), 'GRAIN.size': r(0.015, 0.05), 'GRAIN.dens': pick([4, 6, 8]),
      'BAND.q': r(20, 45), 'PAD.vol': r(0.45, 0.6) }),
    nudges: [['STUT.len', 30, 140], ['CHOP.drop', 0.1, 0.5], ['FOLD.amt', 0.05, 0.35], ['CRUSH.mix', 0.15, 0.45]],
  },
  VAPORWAVE: {
    bpm: [72, 75, 78, 80, 84], sources: ['rhodes', 'chord', 'choir', 'waves', 'rhodes', 'dusty', 'dusty', 'machine'], tools: [['vapor'], ['vapor'], ['slow', 'warm'], ['vapor', 'rev']],
    styles: [['keys', 1], ['keys', 1], ['pad', 0]], rhythms: ['x . . . | . . . x | . . x . | . . . .', 'x . . . | . . . . | . x . . | . . . .', 'x . . . | . . x . | . . . . | x . . .'],
    bass: 0.7, drift: [0.4, 0.65], space: [0.28, 0.38],
    kick: ['X . . . | . . . . | . . X . | . . . .', 'X . . . | . . . x? | . . X . | . . . .'],
    snare: ['. . . . | . . . . | X . . . | . . . .'], snareRev: true,
    hats: ['x . . . | x . . . | x . . . | x . . .', 'x . x . | x . x . | x . x . | x . x .', 'x x x | x x x | x x x | x x x'],
    melBars: 2, melDens: [0.15, 0.3],
    chains: () => ({ SUB: [], HIT: ['VERB'], BAND: ['DLY', 'VERB'], GRAIN: [pick(['FILT', 'CHOP']), 'VERB'], PAD: [pick(['FILT', 'CHOP']), 'DLY', 'VERB'] }),
    params: () => ({ 'VERB.mix': r(0.45, 0.6), 'VERB.size': r(4, 6.5), 'VERB.damp': r(0.65, 0.8), 'DLY.div': pick([5, 6, 3]), 'DLY.fb': r(0.35, 0.5), 'DLY.wet': r(0.25, 0.35),
      'FILT.mode': 0, 'FILT.cut': pick([2200, 2800, 3400]), 'FILT.res': r(0.7, 2), 'FILT.lfo': r(0.1, 0.35), 'CHOP.div': 1, 'CHOP.depth': r(0.3, 0.6), 'CHOP.drop': r(0, 0.1), 'CHOP.duty': r(0.6, 0.85),
      'HIT.len': r(0.18, 0.28), 'HIT.tone': pick([200, 300]), 'SUB.len': r(0.8, 1.4), 'GRAIN.size': r(0.15, 0.25), 'GRAIN.dens': 2, 'BAND.q': r(15, 30), 'BAND.len': r(0.6, 1),
      'PAD.cut': pick([2200, 2600, 3000]), 'PAD.release': r(1.2, 2), 'PAD.vol': r(0.8, 0.95) }),
    nudges: [['PAD.cut', 1600, 3200], ['FILT.cut', 1600, 3600]],
  },
};

// the sources that are drums, a 16th to a slice (0 a kick, 2 a hat, 4 12 20 28 the snare in all of them)
const DRUMS = ['break', 'jungle', ...Object.keys(KITS)], isDrums = (k) => DRUMS.includes(k);
// the EQ of each kit in the break styles [body, bite, air], in dB: less boom next to the bass, more snare crack, less hiss
const KIT_EQ = { jungle: [-2.5, 3, -3], break: [-3, 6, -2], dusty: [-3, 6, -4], funk: [-3, 6, -5], hands: [-5, 9, 5] };
const KIT_LEVEL = { garage: 4, jungle: 2, break: 5, steel: -1, machine: 1, dusty: 2 };   // dB, so each kit sits as loud as the others
// the order the beats of a break are played in: the snare stays on 2 and 4, the kicks and what is between them move
const ORDERS = [[0, 1, 2, 3, 4, 5, 6, 7], [0, 1, 2, 3, 4, 5, 6, 7], [0, 1, 2, 3, 0, 1, 6, 3], [0, 1, 4, 3, 2, 5, 6, 7], [4, 5, 2, 1, 4, 5, 0, 7], [0, 3, 6, 1, 0, 5, 2, 7]];
// beats played by name (k s h: the kick, snare and hat of the kit), for the styles that are not built on a break
const NAMED = {
  IDM: ['k . h k | s . h . | . k h . | s h . s*3', 'k . . h | . k s . | h . k . | s . h*3 .', 'k h . h | s . k h | . h k . | s h*2 . k', 'k . h | s . h | k k . | s h*2 .'],
  GLITCH: ['k . . h | . . s . | k*2 . h . | s . . h*4', '. k . h | s . . k?0.6 | . h*3 k . | s . h .', 'k . s . | h . . k | . k s?0.7 . | h*2 . s .'],
  VAPORWAVE: ['k . h . | s . h . | k . k . | s . h .', 'k . h . | s . h k | . . k . | s . h .', 'k . . h | s . . h | . k k . | s . . h'],
};

// a melody in four parts that belong together: a phrase, the same rhythm going somewhere else, the phrase again, an ending.
// The numbers climb the chord that is playing (chord: true), so it fits any progression
function phrase(dens) {
  const spots = [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14], heavy = [0, 4, 6, 8, 12, 14];
  const rhythm = (n) => { const on = new Set(); while (on.size < n) on.add(chance(0.7) ? pick(heavy) : pick(spots)); return [...on].sort((a, b) => a - b); };
  const n = Math.max(2, Math.min(7, Math.round(dens * 13)));
  const walk = (k, from) => { let v = from, dir = chance(0.5) ? 1 : -1; return Array.from({ length: k }, (_, i) => { if (i) { if (chance(0.3) || v > 6 || v < 2) dir = v > 6 ? -1 : v < 2 ? 1 : -dir; v += dir * (chance(0.2) ? 2 : 1); } return v; }); };
  const bar = (on, notes) => Array.from({ length: 16 }, (_, i) => (i && i % 4 === 0 ? '| ' : '') + (on.includes(i) ? notes[on.indexOf(i)] : '.')).join(' ');
  const a = rhythm(n), tune = walk(n, pick([2, 3, 4])), end = rhythm(Math.max(2, n - 2));
  const away = tune.map((v, i) => (i >= n - 2 ? v + pick([1, 2, -1]) : v)), home = walk(end.length, 5).map((v, i, l) => (i === l.length - 1 ? pick([2, 4]) : v));
  if (home.length > 2 && chance(0.6)) home[home.length - 2] = home[home.length - 1] + 0.5;   // a passing note into the last one
  return [bar(a, tune), bar(a, away), bar(end, home)];
}

function melody(scale, dens, n = 16) {
  let last = null;
  const note = () => { let v; do v = pick(scale) - (chance(0.15) ? 12 : 0); while (v === last && scale.length > 1); return (last = v); };
  const toks = Array.from({ length: n }, (_, i) => (i === 0 ? (chance(0.6) ? '0' : '.') : chance(dens) ? String(note()) : '.'));
  const g = n % 4 === 0 ? 4 : 3;
  return toks.map((t, i) => (i && i % g === 0 ? '| ' : '') + t).join(' ');
}
const seqLine = (v, pat, opts) => {
  const arg = pat.startsWith('euclidean') ? pat : `'${pat}'`;
  return `seq('${v}', ${' '.repeat(Math.max(0, 6 - v.length))}${arg}${opts ? ', ' + opts : ''})`;
};

// keep (optional): what to carry over from the piece that is playing, so a change of style feels like the
// same track moving on — { source: { kind, seed, fx }, prog: 'Fm9 Dbmaj7 …' }. The source is kept when the
// style uses that kind of sound; the chords are always kept.
export function randomPatch(genre, keep = {}) {
  const id = G[genre] ? genre : pick(GENRES.filter((x) => G[x.id])).id;
  const g = G[id];
  const ks = keep.source && g.sources.includes(keep.source.kind) ? keep.source : null;
  const bpm = pick(g.bpm), seed = ks ? Math.max(1, Math.round(+ks.seed || 1)) : 1 + Math.floor(Math.random() * 9999);
  const src = ks ? ks.kind : pick(g.sources), fx = ks ? (ks.fx || []).slice() : pick(g.tools);
  const [style, styleIdx] = pick(g.styles);
  const prog = keep.prog && /^[A-G]/.test(keep.prog) ? keep.prog : pick(PROGS[id]);
  const scale = g.sweet && !/^[A-G][#b]?m(?!aj)/.test(prog) ? pick([SCALES.maj, [0, 2, 4, 7, 9, 12, 14, 16]]) : g.deep ? pick([SCALES.minor, SCALES.penta, [0, 1, 3, 7, 8, 12]]) : /^[A-G][#b]?m(?!aj)/.test(prog) ? pick([SCALES.minor, SCALES.dorian, SCALES.penta]) : SCALES.maj;   // the melody is heard: its scale goes with the first chord
  const params = { ...g.params(), 'PAD.style': styleIdx };
  // the busy break styles come out hotter than the presets: trim them so a switch never jumps in level
  const TRIM = { JUNGLE: -2, GARAGE: -2.5, DRILLNBASS: -2.5, BREAKCORE: -2.5 };
  if (TRIM[id] != null && params['MIX.MASTER'] == null) params['MIX.MASTER'] = TRIM[id];
  const withChords = !!keep.prog || !!g.wob || chance(g.chordChance ?? 1);   // carried-over chords always play; so do the wobble styles' (the bass answers them)
  const L = [];
  const add = (...x) => L.push(...x);
  add(`// RANDOM ${GENRES.find((x) => x.id === id).label || id} #${seed} — ${src}${fx.length ? ' (' + fx.join(' + ') + ')' : ''} · ${bpm} bpm`,
    `// press RANDOM again for another, or change a line and press ▶ RUN (Ctrl/Cmd+Enter)`, `bpm(${bpm}${g.swing ? `, { swing: ${g.swing} }` : ''})`,
    `source('${src}', ${seed}${fx.length ? `, [${fx.map((t) => `'${t}'`).join(', ')}]` : ''})`, '');
  if (g.deep) add(`key('${prog.match(/^[A-G][#b]?/)[0]}')  // the sub and the melody play in the key of the chords`, '');
  if (g.breakHits && isDrums(src)) add(`key('G1')   // the bass plays between 37 and 69 Hz, on the root of each chord (follow)`, '');
  let arp = 0;   // the chords play a tune of their own: no second one over it
  if (withChords) {
    const o = [`style: '${style}'`];
    if (g.bars) { const b = pick(g.bars); if (b !== 1) o.push(`bars: ${b}`); }
    if ((style === 'glass' || style === 'keys') && chance(0.5)) arp = o.push(`arp: '${pick(['up', 'updown', 'down'])}'`, `rhythm: '${pick(ARP_RHYTHMS)}'`);   // a note at a time
    else if (g.rhythms && style !== 'pad' && style !== 'choir') o.push(`rhythm: '${pick(g.rhythms)}'`);
    if (g.bass && chance(g.bass)) o.push('bass: true');
    add(`// the harmony`, `chords('${prog}', { ${o.join(', ')} })`, '');
  }
  add('// the beat');
  const broken = !!g.breakHits && isDrums(src);   // the break brings its own kick: SUB is the bass, on the chords' roots
  if (NAMED[id] && isDrums(src)) ;   // the kit's own kick plays (below)
  else if (broken) add(seqLine('SUB', pick(g.kick).replace(/X/g, '0').replace(/x/g, '0'), '{ follow: true }'));
  else add(seqLine('SUB', pick(g.kick), g.kickBars ? `{ bars: ${g.kickBars} }` : null));
  if (g.deep && isDrums(src)) {
    // halftime, cut from the break: its snare on 3, a few of its hats far away
    Object.assign(params, { 'HIT.tone': 60, 'HIT.vol': 1.1 });
    add(`slices('${pick(g.deepSnare)}')`, `slices('${pick(g.deepHats)}', { vel: 0.35 })`);
    if (chance(0.5)) add(`every(4, () => mix('HIT', { echo: [0.8, 0] }, { over: 1 }))   // the snare thrown into the echo`);
  } else if (g.breakHits && isDrums(src)) {
    // the break played slice by slice (16ths of the source), straight or edited
    const ST = (g.straight ? ORDERS[0] : pick(ORDERS)).flatMap((b) => [0, 1, 2, 3].map((i) => b * 4 + i));
    const fmt = (a) => a.slice(0, 16).join(' ') + ' | ' + a.slice(16).join(' ');
    const edit = () => { const a = ST.slice(); for (let i = 0; i < 32; i++) if (i % 16 >= 8 && chance((g.editRate || 0.15) * 2)) a[i] = pick([4, 12, 20, 0, 16]) + pick(g.rolls || ['', '*2']); return fmt(a); };
    Object.assign(params, { 'HIT.tone': 40, 'HIT.vol': 1.05, 'MIX.MONO.LOW': 300, 'MIX.SUB.LEVEL': -3, 'MIX.PAD.LEVEL': id === 'GARAGE' ? 4 : 3, 'SUB.vol': 0.78, 'SUB.cut': 90, 'SUB.len': r(0.6, 0.9), 'MIX.HIT.LEVEL': KIT_LEVEL[src] ?? 3, 'MIX.HIT.LOW': 105, 'MIX.PAD.LOW': 280, 'MIX.BAND.LOW': 350 });   // each in its own range
    if (KIT_EQ[src] && id !== 'GARAGE') { const [body, bite, air] = KIT_EQ[src]; Object.assign(params, { 'MIX.HIT.BODY': body, 'MIX.HIT.BITE': bite, 'MIX.HIT.AIR': air, 'MIX.HIT.LOW': src === 'jungle' ? 114 : 130, 'MIX.PAD.LOW': 320, 'MIX.PAD.BITE': 4, 'MIX.BAND.LOW': 400 }); }
    if (g.liveCut) {
      add(`// the break: it runs whole, and the last beat of every two bars is cut into rolls`,
        `const order = '${ST.join(' ')}'.split(' ')`,
        `const cut = () => order.map((k, i) =>`,
        `  i >= 28 && Math.random() < ${g.editRate} ? choose([4, 12, 20, 28]) + choose([${(g.rolls || ['']).map((x) => `'${x}'`).join(', ')}]) : k).join(' ')`,
        `slices(cut(), { bars: 2 })`);
    } else {
      add(`// the break, slice by slice (16ths): straight, or an edit at the end of the phrase`,
        `const straight = '${fmt(ST)}'`, `const edit     = '${edit()}'`,
        `slices(choose([straight, straight, edit]), { bars: 2 })`);
    }
  } else if (g.breakHits) {
    add(seqLine('HIT', pick(g.breakHits)));
    add(`every(${pick(g.recut)}, () => set('HIT.pos', ${src === 'jungle' ? RECUT : 'choose([0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875])'}))  // re-cut the break`);
    if (g.lenJump) add(`every(1, () => set('HIT.len', choose([0.06, 0.09, 0.12, 0.18])))  // and change the slice length`);
  } else if (NAMED[id] && isDrums(src)) {
    add(`slices('${pick(NAMED[id])}')   // k s h: the kick, the snare and the hat of the kit`);
    Object.assign(params, { 'HIT.tone': 60, 'MIX.HIT.LEVEL': (KIT_LEVEL[src] ?? 3) - 1 });
  } else {
    const sn = pick(g.snare || [null]);
    if (sn) { add(seqLine('HIT', sn)); if (g.snareRev) params['HIT.rev'] = chance(0.6) ? 1 : 0; }
  }
  if (!(g.deep && isDrums(src))) add(seqLine('GRAIN', pick(g.hats)));
  add('');
  if (g.wob) { const [w, o] = pick(g.wob); add('// the wobble: each number is a held note and how many times it wobbles per bar (0 = no wobble, just the sub)', '// once: it plays at the top of the 8 bars, then leaves space', `wob('${w}', { ${o}, once: true })`, ''); }
  const root = prog.match(/^[A-G][#b]?/)[0], extra = {};
  if (withChords) {
    if (!arp) {   // one tune at a time: when the chords are played a note at a time, they are the tune
      const synth = id !== 'AMBIENT' && !g.deep && chance(0.45), bars = 4 * (g.melBars || 1);
      const [tune, away, home] = phrase(r(...(g.melDens || [0.2, 0.4])));
      add('// the melody: a phrase, the phrase going somewhere else, the phrase again, an ending', '// (chord: true = the numbers climb the chord that is playing: 0 its lowest note, 1 the next …)',
        `const tune = '${tune}'`, `const away = '${away}'`, `const home = '${home}'`,
        synth ? `seq('MONO',  [tune, away, tune, home].join(' | '), { chord: true, key: '${root}', sound: '${pick(['pluck', 'pluck', 'lead'])}', bars: ${bars}, pitch: 12, vel: 0.5 })`
          : `seq('BAND',  [tune, away, tune, home].join(' | '), { chord: true, key: '${root}', bars: ${bars} })`);
      if (synth) extra.MONO = ['DLY', 'VERB'];
      else if (['pad', 'choir'].includes(style) && id !== 'AMBIENT' && !g.deep && chance(0.5)) {
        const p = pick(['0 . 2 . | 3 . 4 . | 6 . 4 . | 3 . 2 .', '0 . 1 . | 2 . 3 . | 4 . 3 . | 2 . 1 .', '4 . 2 . | . . 3 . | 5 . 3 . | . . 2 .', '0 . 4 . | 2 . 5 . | 3 . 4 . | 2 . 1 .']);
        add(`seq('MONO',  '${p}', { chord: true, key: '${root}', sound: 'pluck', pitch: 12, vel: 0.3 })   // an arpeggio behind it`); extra.MONO = ['DLY', 'VERB'];
      }
    }
  } else {
    add('// the melody (numbers = semitones above the key)');
    const n = pick([16, 16, 12]), melOpts = [];
    if (g.melBars) melOpts.push(`bars: ${g.melBars}`);
    if (!g.deep) melOpts.push(`key: '${root}'`);
    add(seqLine('BAND', melody(scale, r(...(g.melDens || [0.2, 0.4])), n), melOpts.length ? `{ ${melOpts.join(', ')} }` : null));
  }
  if (g.stut || (!broken && chance(0.4))) add(seqLine('STUT', `. . . . | . . . . | . . . . | . . ${pick(['x', 'x*3', 'x?', 'x*2'])} .`));
  add('', '// how it changes over time');
  add(`every(4, () => set('BAND.peak', choose([0, 1, 2, 3])))`);
  add((([k, lo, hi]) => `rule('nudge', { every: 2, target: '${k}', range: [${lo}, ${hi}] })`)(pick(g.nudges)));
  add(`rule('dig',   { every: ${pick([4, 8])}, voice: 'GRAIN' })`);
  if (g.shift) add(`rule('shift', { every: ${pick([2, 4])}, voice: 'GRAIN' })`);
  if (g.rewire || (g.rewireChance && chance(g.rewireChance))) add(`rule('rewire', { every: ${g.rewire ? 4 : 8}, prob: ${g.rewire ? 0.5 : 0.4} })`);
  if (g.wob) add('', ...bassAnswer(prog));
  return P({
    name: `${GENRES.find((x) => x.id === id).label || id} #${seed}`, genre: id, instrument: 'archaeology', bpm, drift: r(...g.drift), space: r(...g.space),
    inst: { source: { kind: src, seed, fx } }, chains: { ...g.chains(), ...extra }, params, code: L.join('\n') + '\n', random: true,
  });
}
