// SONGS: whole pieces, arranged in parts with song() — an intro, drops, a break, an outro — so they
// play like finished tracks and start again from the top. Packs are groups of songs; more packs can
// be opened from a file (see docs/PACKS.md); the SONGS button opens the library (src/ui/library.js). A song is a preset: everything in it can be changed live.
import { chains } from './chains.js';

const S = (o) => ({ format: 'dris', version: 2, autoMutate: false, drift: 0.1, space: 0.22, genre: 'SONGS', ...o, graph: chains(o.chains) });

// a pack file (docs/PACKS.md): { format: 'nokt-pack', name, tip?, songs: [{ name, bpm, source, code, chains?, params? }] }
// → its group in the SONGS library and its presets. Only name, bpm, source and code are needed; the rest has defaults.
const DEFAULT_CHAINS = { SUB: [], HIT: ['VERB'], GRAIN: ['FILT', 'VERB'], BAND: ['DLY', 'VERB'], PAD: ['DLY', 'VERB'] };
const SOURCES = ['rain', 'forest', 'waves', 'wind', 'night', 'city', 'drips', 'fan', 'hum', 'radio', 'chord', 'drone', 'rhodes', 'choir', 'glass', 'break', 'jungle', 'funk', 'dusty', 'machine', 'garage', 'hands', 'steel', 'glitch', 'metal'];
export function readPack(j) {
  if (!j || j.format !== 'nokt-pack') throw new Error('not a NOKT pack (format: "nokt-pack")');
  const name = String(j.name || '').trim().toUpperCase().slice(0, 24);
  if (!name) throw new Error('the pack needs a name');
  if (!Array.isArray(j.songs) || !j.songs.length) throw new Error('the pack has no songs');
  const id = 'PACK:' + name;
  const songs = j.songs.slice(0, 32).map((x, i) => {
    if (!x || typeof x.code !== 'string') throw new Error(`song ${i + 1} has no code`);
    const src = typeof x.source === 'string' ? { kind: x.source } : x.source || {};
    const kind = SOURCES.includes(src.kind) ? src.kind : 'break';
    return S({
      name: String(x.name || `SONG ${i + 1}`).toUpperCase().slice(0, 32), genre: id, instrument: 'archaeology',
      inst: { source: { kind, seed: Math.max(1, Math.round(+src.seed || 1)), fx: Array.isArray(src.fx) ? src.fx.map(String) : [] } },
      bpm: Math.min(300, Math.max(40, +x.bpm || 120)), drift: +x.drift || 0.1, space: +x.space || 0.22,
      chains: x.chains && typeof x.chains === 'object' ? x.chains : DEFAULT_CHAINS,
      params: x.params && typeof x.params === 'object' ? x.params : {}, code: x.code,
    });
  });
  return { pack: { id, label: name, tip: String(j.tip || `${songs.length} songs from a pack file`).slice(0, 200), songs: true, file: true }, songs };
}

export const PACKS = [
  { id: 'SONGS', label: 'BUILT IN', tip: 'four songs that come with NOKT' },
];

export const SONGS = [
  S({
    name: 'LAST TRAIN', instrument: 'archaeology', inst: { source: { kind: 'jungle', seed: 3 } }, bpm: 170, drift: 0.05, space: 0.2,
    chains: { SUB: [], HIT: ['FILT', 'VERB'], GRAIN: ['STUT', 'VERB'], BAND: ['DLY', 'VERB'], PAD: ['DLY', 'VERB'] },
    params: { 'MIX.PAD.BITE': 1.5, 'MIX.HIT.AIR': -3, 'MIX.HIT.BITE': 3, 'MIX.HIT.BODY': -2.5, 'MIX.HIT.LEVEL': 2, 'MIX.HIT.LOW': 110, 'MIX.BAND.LEVEL': 7, 'MIX.PAD.LOW': 260, 'MIX.PAD.LEVEL': 7, 'HIT.tone': 40, 'HIT.vol': 1, 'GRAIN.size': 0.07, 'GRAIN.spray': 0.12, 'GRAIN.dens': 2, 'GRAIN.vol': 0.6, 'STUT.len': 62,
      'SUB.len': 1.2, 'SUB.vol': 0.46, 'SUB.cut': 90, 'VERB.mix': 0.18, 'VERB.size': 2.8, 'DLY.div': 3, 'DLY.fb': 0.4, 'DLY.wet': 0.28,
      'FILT.mode': 0, 'FILT.res': 1.5, 'FILT.lfo': 0, 'FILT.cut': 16000, 'BAND.q': 26, 'BAND.len': 0.7,
      'PAD.style': 0, 'PAD.attack': 1.2, 'PAD.release': 2.8, 'PAD.cut': 3200, 'PAD.vol': 0.6, 'MIX.MASTER': -1.5 },
    code: `// LAST TRAIN — jungle: a filtered intro, a half-time switch, a break with bells, a rise and a last drop a tone higher.
// Everything below can be changed while it plays: edit a line and press RUN (Ctrl+Enter).
// The comments are only notes for you — delete them once you know what each line does.

// ---- CONTROLS: change these first ----
const EDITS  = 0.35    // how often the break gets chopped up (0 = never, 1 = every time)
const DOOR   = true    // true: the song opens and closes through a filter · false: the drums start open
const VOICES = true    // true: radio voices in the intro, the break and the rise · false: no voices
const LIFT   = true    // true: the last drop moves up a tone, like a key change in a pop song

// ---- ENERGY: the fader on the code pane plays this song by layers ----
// At 1 (full) everything plays as written. Pull it down and the layers leave from the top:
// the melody and the extras first, then the drums, then the bass; the pads and the voices stay.
const TOP   = { energy: 0.7 }     // melody, stabs, risers: from 0.7 up
const DRUMS = { energy: 0.45 }    // drums: from 0.45 up
const BASS  = { energy: 0.25 }    // bass: from 0.25 up

// ---- the song: parts and their length in bars (the score repeats every 4 bars) ----
bpm(170)                                   // tempo in beats per minute
const part = song({ intro: 8, build: 8, drop: 16, switch: 8, break: 12, rise: 4, drop2: 16, outro: 12 })   // which part is playing now
const up = LIFT && (part === 'drop2' || part === 'outro')   // after the lift the song stays up
key(up ? 'G' : 'F')                        // SUB, BAND and wob() follow this key, so the bass sits with the chords

// ---- the break: 32 slices across 2 bars, played in a new order ----
const groove = '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 | 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31'   // as it was played
const edit   = '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 | 16 17 18 19 20 21 22 23 8 9 12 13 12 12*2 12*3 12*4'  // ends in a snare fill
const swap   = '0 1 4 5 2 3 6 7 12 13 10 11 8 9 14 15 | 16 17 18 19 28 29 22 23 4 5 26 27 12 . 12 12'          // the same hits, shuffled
const half   = '0 . 2 . . . 0 . 12 . . . . . 2 3 | 0 . 2 . . . 0 1 12 . . . . 12 12*2 12*3'                 // half time: the snare on 3
const roll   = '12 . 12 . 12 . 12 . 12 12 12 12 12 12 12 12 | 12*2 12*2 12*2 12*2 12*2 12*2 12*2 12*2 12*3 12*3 12*3 12*3 12*4 12*4 12*4 12*4'
const chop   = () => (rand() < EDITS ? choose([edit, swap]) : groove)   // a plain beat, or now and then an edit

// ---- the bass and the melody ----
const sub    = '0 . . . | . . . . | . . 0 . | . . 0 . | 0 . . . | . . . . | . . 0 . | . 7 . .'     // 2 bars; follow moves it to the root of each chord
const tune   = '4 . . . | . . 5 . | 6 . . . | . . . . | 5 . . . | . . 4 . | 3 . . . | . . . . | 4 . . . | . . 5 . | 7 . . . | . . . . | 6 . . . | 5 . 4 . | 4.5 . 4 . | . . . .'   // the melody of the break, 4 bars: the numbers climb the chord that is playing (chord: true)
const answer = '. . . . | . . 4 . | . . 5 . | 4 . . . | . . . . | . . 3 . | . . . . | . . . . | . . . . | . . 4 . | . . 6 . | 5 . . . | . . . . | . . 3.5 . | 3 . . . | . . . .'   // replies over the drops

// ---- the harmony under everything: four chords, a bar each ----
const prog = up ? 'Gm9 Ebmaj9 Cm9 D7b9' : 'Fm9 Dbmaj9 Bbm9 C7b9'                                  // a tone higher after the lift
const soft = part === 'intro' || part === 'break' || part === 'outro'          // the pads come forward when the drums leave
chords(prog, { style: 'pad', vel: soft ? 0.85 : 0.75 })               // long pad chords
mix('SUB', { level: part === 'break' ? -7 : part === 'switch' ? -3 : 0 })      // the sub only hums in the break
set('FILT.cut', 16000)                                                          // the filter open (the intro, the rise and the outro close it below)

if (part === 'intro') {
  if (DOOR) set('FILT.cut', left() === 8 ? [250, 1400] : [1400, 9000], { over: 4 })   // the break comes in through a closed door that opens
  slices(groove + ' | ' + groove, { bars: 4, vel: 0.7, ...DRUMS })                       // just the break, plain
  if (VOICES && left() === 4) radio('nightjar', { vol: 0.8 })                        // a voice comes through halfway
}
if (part === 'build') {
  slices(groove + ' | ' + (left() === 4 ? roll : edit), { bars: 4, ...DRUMS })         // the break, then the snare rolls into the drop
  seq('BAND', '0 . . . | . . . . | 2 . . . | . . . . | 3 . . . | . . . . | 4 . . . | 5 . 6 .', { chord: true, bars: 2, ...TOP })   // a phrase climbing
  if (left() === 4) set('GRAIN.dens', [2, 12], { over: 4 })                          // the grains thicken into the drop
  if (left() === 4) seq('GRAIN', 'x . x . | x x x x | x*2 x*2 x*2 x*2 | x*4 x*4 x*4 x*4', { bars: 4, vel: 0.45, ...TOP })   // a riser
}
if (part === 'drop') {
  set('GRAIN.dens', 2)                                                               // back to normal after the riser
  slices(groove + ' | ' + chop(), { bars: 4, ...DRUMS })                               // two bars straight, then maybe an edit
  seq('SUB', sub, { bars: 2, follow: true, ...BASS })                                              // the bass line
  seq('BAND', answer, { chord: true, bars: 4, vel: left() > 8 ? 0.7 : 1, ...TOP })                // replies, louder in the second half
}
if (part === 'switch') {
  slices(half + ' | ' + half, { bars: 4, ...DRUMS })                                 // the drums fall into half time
  wob('2 - - - | 4 - 8 - | 2 - - - | 8t - - - | 2 - - - | 4 - 8 - | 2 - - - | 16 - - -', { notes: '0', follow: true, shape: 'down', depth: 0.5, cut: 90, res: 5, glide: 0.06, bars: 2, vel: 0.75, ...BASS })   // a bass that opens and closes
  chords(prog, { style: 'stab', rhythm: '. . x . | . . . . | . x . . | . . . .', vel: 0.45, ...TOP })   // short chords on the offbeat
}
if (part === 'break') {
  seq('BAND', tune, { chord: true, bars: 4, vel: 0.9, ...TOP })                                   // the melody, alone, into the echo
  wob('0 - - - | - - - - | - - - - | - - - - | 0 - - - | - - - - | - - - - | - - - -', { notes: '0', follow: true, glide: 0.2, bars: 2, vel: 0.3, ...BASS })   // a held low note
  chords(prog, { style: 'glass', arp: 'updown', rhythm: 'x . . x | . . x . | . . . . | . . . .', vel: 0.35, ...TOP })   // little bells answering the melody
  if (left() <= 4) slices('. . . . | . . . . | 4 . . . | . . . . | . . . . | . . . . | 12 . . . | . . 12 12', { bars: 2, vel: 0.5, ...DRUMS })   // the snare comes back quietly
  if (VOICES && left() === 8) radio()                                                // the next line of the conversation
}
if (part === 'rise') {
  set('FILT.cut', [16000, 1800], { over: 4 })                                        // the drums sink under water…
  slices(roll + ' | ' + roll, { bars: 4, ...DRUMS })                                     // …while the snare rolls faster
  set('GRAIN.dens', [2, 14], { over: 4 })                                            // and the grains rise
  seq('GRAIN', 'x x x x | x*2 x*2 x*2 x*2 | x*3 x*3 x*3 x*3 | x*4 x*4 x*4 x*4', { bars: 4, vel: 0.5, ...TOP })
  if (VOICES) radio('nightjar', { stutter: 4 })                                      // the voice stutters on the grid
}
if (part === 'drop2') {
  set('GRAIN.dens', 2)                                                               // the riser off
  slices(chop() + ' | ' + chop(), { bars: 4, ...DRUMS })                             // more edits in the last drop
  seq('SUB', sub, { bars: 2, follow: true, ...BASS })                                              // the bass line, now a tone up
  chords(prog, { style: 'stab', rhythm: '. . x . | . . . . | . . x . | . . . .', vel: 0.5, ...TOP })   // stabs on the offbeat
  seq('BAND', tune, { chord: true, bars: 4, vel: 0.6, ...TOP })                                   // the break's melody returns over the drums
}
if (part === 'outro') {
  if (DOOR) set('FILT.cut', [300 + left() * 700, 300 + (left() - 4) * 700], { over: 4 })   // the door closes again
  slices(groove + ' | ' + groove, { bars: 4, vel: 0.7, ...DRUMS })                       // plain break to the end
  if (VOICES && left() === 8) radio('nightjar', { vol: 0.7 })                        // the last line
}

// ---- echo throws: on the last bar of the phrase the drums fly into the echo ----
if (part === 'drop' || part === 'drop2') {
  beat(12)                                                                           // move to bar 4 (12 beats in)
  if (left() % 8 === 4) mix('HIT', { echo: [0.7, 0] }, { over: 1 })                  // every 8 bars, the break into the echo
}
`,
  }),
  S({
    name: 'RIVER SOUND SYSTEM', instrument: 'archaeology', inst: { source: { kind: 'break', seed: 12 } }, bpm: 140, drift: 0.08, space: 0.3,
    chains: { SUB: [], HIT: ['VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['FILT', 'VERB'], PAD: ['FILT', 'VERB'] },
    params: { 'MIX.HIT.LEVEL': 4, 'MIX.BAND.LEVEL': 8, 'MIX.PAD.LOW': 200, 'MIX.PAD.LEVEL': 7, 'MIX.SUB.LEVEL': -4, 'HIT.tone': 60, 'HIT.vol': 1.1, 'SUB.len': 0.5, 'SUB.vol': 0.7, 'VERB.mix': 0.42, 'VERB.size': 4.2, 'VERB.damp': 0.6, 'DLY.div': 4, 'DLY.fb': 0.55, 'DLY.wet': 0.35,
      'BAND.q': 22, 'BAND.len': 0.5, 'BAND.vol': 0.55, 'GRAIN.vol': 0.5, 'FILT.cut': 1800, 'FILT.res': 2, 'FILT.lfo': 0.25, 'PAD.style': 0, 'PAD.cut': 1800, 'PAD.attack': 2, 'PAD.release': 4, 'PAD.vol': 0.42,
      'MIX.ECHO.FB': 0.6, 'MIX.MASTER': 3 },
    code: `// RIVER SOUND SYSTEM — deep 140: sub weight, a snare in a big room, a dub section and a last drop whose wobble changes shape.
// Everything below can be changed while it plays: edit a line and press RUN (Ctrl+Enter).
// The comments are only notes for you — delete them once you know what each line does.

// ---- CONTROLS: change these first ----
const WEIGHT = -5      // the sub's level in the drops, in dB (-5 keeps the melody clear on any speaker; try 0 on a big system)
const DOOR   = true    // true: the pads open slowly through a filter in the intro · false: open from the start
const VOICES = true    // true: the numbers station talks in the intro, the break and the dub · false: no voices
const SHAPES = ['sine', 'down', 'up', 'square']   // the wobble shapes the last drop turns through, 4 bars each

// ---- ENERGY: the fader on the code pane plays this song by layers ----
// At 1 (full) everything plays as written. Pull it down and the layers leave from the top:
// the melody and the extras first, then the drums, then the bass; the pads and the voices stay.
const TOP   = { energy: 0.7 }     // melody, stabs, risers: from 0.7 up
const DRUMS = { energy: 0.45 }    // drums: from 0.45 up
const BASS  = { energy: 0.25 }    // bass: from 0.25 up

// ---- the song ----
bpm(140)                                   // tempo
key('E')                                   // the bass and the melody are in E
const part = song({ intro: 8, drop: 16, break: 8, build: 4, drop2: 16, dub: 8, outro: 8 })   // the parts, in bars

// ---- the drums: one bar each, half-time feel (kick on 1, snare on 3) ----
const kick  = 'X . . . | . . . . | . . . . | . . x?0.3 .'           // the kick is the SUB voice: a short low note
const kick2 = 'X . . . | . . . . | . . . x | . . x?0.3 .'           // a second kick before the snare, for the last drop
const snare = '. . . . | . . . . | 4 . . . | . . . .'               // slice 4 of the break is its snare, played on 3
const hats  = '. . 2 . | . . . . | . . 2 . | . 2 . .'               // slice 2, the hat, around it
const turn  = '. . . . | . . . . | 4 . . . | . 4 . 4*2'             // the snare stumbles at the end of a phrase

// ---- the bass ----
const slide = '0 - - - | - - - . | . . 0 - | - - 0 - | 0 - - - | - - - - | . . . . | 0 - 0 -'   // a held, sliding sub (2 bars)
const hum   = '0 - - - | - - - - | - - - - | - - - - | 0 - - - | - - - - | - - - - | - - - -'   // one long note for the quiet parts
const notes = '0 0 -2 0 3'                                           // the notes the slide moves through, in semitones

chords('Em9 Em11 Fmaj9 Fmaj7#11', { style: 'pad', vel: part === 'break' || part === 'dub' ? 0.55 : 0.35 })   // two dark chords, each changing colour halfway under everything
mix('SUB', { level: part === 'outro' ? (left() === 8 ? [WEIGHT, WEIGHT - 6] : [WEIGHT - 6, -20]) : part === 'intro' || part === 'break' ? -8 : part === 'build' ? WEIGHT - 4 : WEIGHT }, { over: 4 })   // quieter in the intro and break; fades out at the end
mix('HIT', { echo: 0 })                                              // no echo on the drums unless a part asks for it

if (part === 'intro') {
  if (DOOR) set('PAD.cut', left() === 8 ? [300, 700] : [700, 900], { over: 4 })   // the pads open slowly
  slices(snare, { vel: 0.45, ...DRUMS })                             // the snare alone, far away
  wob(hum, { notes: '0 1', glide: 0.3, bars: 2, vel: 0.7, ...BASS })   // a long low note that bends up a semitone
  if (VOICES && left() === 8) radio('numbers', { vol: 0.6 })         // the station comes on
}
if (part === 'drop') {
  seq('SUB', kick, DRUMS)                                            // kick
  slices(snare + ' | ' + snare + ' | ' + snare + ' | ' + turn, { bars: 4, ...DRUMS })   // snare, with a stumble on bar 4
  slices(hats, { vel: 0.4, ...DRUMS })                               // hats
  wob(slide, { notes, glide: 0.12, bars: 2, ...BASS })               // the sliding sub
  if (left() <= 8) seq('BAND', '. . . . | . . . . | . . . . | . . . . | . . . . | . . 4 . | 5 . . . | . . . . | . . . . | . . . . | . . . . | . . . . | . . . . | . . 6 . | 5 . . 4 | . . . .', { chord: true, bars: 4, ...TOP })   // a few notes into the echo
}
if (part === 'break') {
  slices(snare, { vel: 0.5, ...DRUMS })                              // only the snare
  wob(hum, { notes: '0 1', glide: 0.3, bars: 2, vel: 0.6, ...BASS })   // the long low note again
  seq('BAND', '4 . . . | . . . . | 6 . . . | . . 5 . | 5 . . . | . . 4 . | 3 . . . | . . . . | 4 . . . | . . . . | 7 . . . | . . 6 . | 5 . . 4 | . . 3 . | 2 . . . | . . . .', { chord: true, bars: 4, ...TOP })   // a falling melody
  if (VOICES && left() === 4) radio('numbers', { stutter: 3 })       // the voice, stuttering
}
if (part === 'build') {
  slices('. . . . | . . . . | 4 . . . | . . . . | 4 . . . | . . 4 . | 4 . 4 . | 4 4 4 4 | 4 4 4 4 | 4*2 4*2 4*2 4*2 | 4*3 4*3 4*3 4*3 | 4*4 4*4 4*4 4*4', { bars: 4, vel: 0.6, ...DRUMS })   // the snare rolls up
  set('PAD.cut', [900, 3000], { over: 4 })                           // the pads open wide…
  wob('4 - - - | 8 - - - | 8t - - - | 16 - - -', { notes: '0', shape: 'up', depth: 0.5, cut: 90, res: 6, bars: 4, vel: 0.4, ...BASS })   // …and the bass speeds up
}
if (part === 'drop2') {
  set('PAD.cut', 900)                                                // the pads back down
  seq('SUB', kick2, { vel: 0.9, ...DRUMS })                          // kick, now with a pickup
  slices(snare + ' | ' + snare + ' | ' + snare + ' | ' + turn, { bars: 4, ...DRUMS })   // snare
  slices(hats, { vel: 0.4, ...DRUMS })                               // hats
  const shape = SHAPES[Math.floor((16 - left()) / 4) % SHAPES.length]   // a new wobble shape every 4 bars
  wob('2 - - - | - - - - | 4 - - - | 2 - 0 - | 2 - - - | - - - - | 4t - - - | - - 8 -', { notes: '0 0 -2 0 3 0', shape, depth: 0.55, cut: 95, res: 6, glide: 0.06, bars: 2, ...BASS })   // the same notes, wobbling
  seq('BAND', '. . . . | . . . . | . . . . | . . . . | . . . . | . . 4 . | 5 . . . | . . . . | . . . . | . . . . | . . . . | . . . . | . . . . | . . 6 . | 5 . . 4 | . . . .', { chord: true, bars: 4, ...TOP })   // the phrase again
}
if (part === 'dub') {
  set('PAD.cut', 900)                                                // keep the pads dark
  seq('SUB', 'X . . . | . . . . | . . . . | . . . .', DRUMS)         // only the kick on 1
  slices(snare, { vel: 0.8, ...DRUMS })                              // the snare…
  mix('HIT', { echo: 0.75 })                                         // …thrown into the echo the whole time
  wob(hum, { notes: '0 -2', glide: 0.2, bars: 2, vel: 0.8, ...BASS })   // the sub holds
  if (VOICES && left() === 8) radio('numbers', { chop: 8 })          // the voice, gated in eighths
}
if (part === 'outro') {
  slices(snare, { vel: 0.4, ...DRUMS })                              // the snare, going
  wob(slide, { notes, glide: 0.12, bars: 2, ...BASS })               // the slide, fading with the SUB level above
}

// ---- an echo throw on the last bar of every 8 in the drops ----
if ((part === 'drop' || part === 'drop2') && left() % 8 === 4) {
  beat(12)                                                           // bar 4 of this phrase
  mix('HIT', { echo: [0.8, 0] }, { over: 1 })                        // the snare flies into the echo, then comes back dry
}
`,
  }),
  S({
    name: 'GLASS HOURS', instrument: 'archaeology', inst: { source: { kind: 'rain', seed: 4 } }, bpm: 76, space: 0.3, drift: 0.25,
    chains: { SUB: [], HIT: ['VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['FILT', 'VERB'], PAD: ['DLY', 'VERB'] },
    params: { 'MIX.MASTER': 1.0, 'VERB.mix': 0.55, 'VERB.size': 6.5, 'VERB.damp': 0.7, 'DLY.div': 3, 'DLY.fb': 0.45, 'DLY.wet': 0.3, 'FILT.cut': 3200, 'FILT.lfo': 0.3,
      'GRAIN.size': 0.16, 'GRAIN.dens': 3, 'GRAIN.spray': 0.9, 'GRAIN.vol': 0.8, 'BAND.q': 34, 'BAND.len': 1.1, 'SUB.len': 1.8, 'SUB.vol': 0.7, 'HIT.len': 0.3, 'HIT.tone': 300,
      'PAD.cut': 1900, 'PAD.attack': 1.6, 'PAD.release': 3 },
    code: `// GLASS HOURS — slow and wide: rain, then chords, a soft pulse, a bloom with voices and bells, then the rain alone.
// Everything below can be changed while it plays: edit a line and press RUN (Ctrl+Enter).
// The comments are only notes for you — delete them once you know what each line does.

// ---- CONTROLS: change these first ----
const RAIN   = 0.8     // how loud the rain is (0 to 1)
const PULSE  = true    // true: a soft kick and rim come in · false: no drums at all
const BELLS  = true    // true: glass bells answer the melody · false: only the pads and the melody
const BRIGHT = 1       // how far the chords open: 0.5 darker, 1.5 brighter

// ---- ENERGY: the fader on the code pane plays this song by layers ----
// At 1 (full) everything plays as written. Pull it down and the layers leave from the top:
// the melody and the extras first, then the drums, then the bass; the pads and the voices stay.
const TOP   = { energy: 0.7 }     // melody, stabs, risers: from 0.7 up
const DRUMS = { energy: 0.45 }    // drums: from 0.45 up
const BASS  = { energy: 0.25 }    // bass: from 0.25 up

// ---- the song ----
bpm(76)                                     // tempo
key('C')                                    // the melody and the sub in C
const part = song({ rain: 8, chords: 16, pulse: 16, bloom: 8, fade: 8 })   // the parts, in bars

// ---- the rain, always: the source's grains, four a bar ----
const wet = part === 'rain' || part === 'fade' ? 1 : part === 'pulse' ? 0.6 : 0.8   // softer when the beat plays
seq('GRAIN', 'x x x x', { vel: RAIN * wet })                        // the rain itself
set('FILT.cut', part === 'bloom' ? 5200 : 3200)                     // the rain gets brighter in the bloom

// ---- the chords: one a bar, four bars round ----
const prog = part === 'pulse' || part === 'bloom' ? 'Am9 Fmaj9 Cmaj9 G6' : 'Cmaj9 Am9 Fmaj9 G6'   // the pulse starts on the minor chord
if (part !== 'rain') chords(prog, { style: 'pad', vel: part === 'fade' ? 0.5 : 0.8 })            // long pads
set('PAD.cut', (part === 'chords' ? 1100 + (16 - left()) * 110 : part === 'fade' ? 800 + left() * 120 : 1900) * BRIGHT)   // open slowly in the chords, close in the fade

if (part === 'rain') {
  chords('Cmaj9', { style: 'pad', bars: 4, vel: 0.45 })              // one chord held under the rain
  seq('BAND', '. . . . | . . . . | . . . . | . . 4 . | . . . . | . . . . | . . . . | . . . .', { chord: true, bars: 2, vel: 0.9, ...TOP })   // a single high note
}
if (part === 'chords') {
  seq('BAND', '. . . . | 2 . . . | . . . . | . . 4 . | . . . . | 3 . . . | . . 2 . | . . . . | . . . . | 2 . . . | . . . . | . . 5 . | . . . . | 4 . . . | . . 3 . | . . . .', { chord: true, bars: 4, ...TOP })   // the melody, sparse
  seq('SUB', 'X . . . | . . . . | . . . . | . . . .', { bars: 2, vel: 0.8, ...BASS })   // a low note every two bars
  if (BELLS && left() <= 8) chords(prog, { style: 'glass', rhythm: '. . . . | . . x . | . . . . | x . . .', vel: 0.3, ...TOP })   // bells, from the second half
}
if (part === 'pulse') {
  if (PULSE) seq('SUB', 'X . . . | . . . . | . . X . | . . . .', DRUMS)   // the kick
  if (PULSE) seq('HIT', '. . . . | . . . . | X . . . | . . . x?0.4', { vel: 0.5, ...DRUMS })   // a rim on 3, sometimes a ghost
  seq('BAND', '0 . . 2 | . . 4 . | . . 3 . | . . . . | 1 . . 3 | . . 5 . | . . 4 . | . . . . | 0 . . 2 | . . 4 . | . . 6 . | . . . . | 5 . . 4 | . . 3 . | . . 2 . | . . . .', { chord: true, bars: 4, ...TOP })   // the melody, moving
  if (BELLS) chords(prog, { style: 'glass', rhythm: 'x . . x | . . x . | . . . . | . . . .', vel: 0.3, ...TOP })   // bells under it
}
if (part === 'bloom') {
  if (PULSE) seq('SUB', 'X . . . | . . X . | . . X . | . . . .', DRUMS)   // the kick, a little busier
  if (PULSE) seq('HIT', '. . . . | x?0.3 . . . | X . . . | . . x .', { vel: 0.55, ...DRUMS })   // the rim
  seq('BAND', '4 . . 5 | . . 4 . | 3 . . . | 2 . 3 . | 4 . . 6 | . . 5 . | 4 . . 3 | . . . . | 4 . . 5 | . . 4 . | 3 . . . | 2 . 3 . | 7 . . 6 | . . 5 . | 4.5 . 4 . | . . . .', { chord: true, bars: 4, ...TOP })   // the melody, higher
  chords(prog, { style: 'choir', vel: 0.35, ...TOP })                // voices over the pads
  if (BELLS) chords(prog, { style: 'glass', rhythm: 'x . x . | . x . . | x . . x | . . . .', vel: 0.35, ...TOP })   // more bells
}
if (part === 'fade') {
  seq('BAND', '. . . . | 2 . . . | . . . . | . . . .', { chord: true, bars: 2, vel: 0.5, ...TOP })   // one note left, every two bars
}
`,
  }),
  S({
    name: 'MALL AT DAWN', instrument: 'archaeology', inst: { source: { kind: 'rhodes', seed: 3, fx: ['vapor'] } }, bpm: 78, space: 0.32, drift: 0.55,
    chains: { SUB: [], HIT: ['VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['FILT', 'VERB'], PAD: ['FILT', 'DLY', 'VERB'] },
    params: { 'MIX.MASTER': -2.3, 'VERB.mix': 0.5, 'VERB.size': 5.5, 'VERB.damp': 0.75, 'DLY.div': 5, 'DLY.fb': 0.45, 'DLY.wet': 0.3, 'FILT.cut': 2800, 'FILT.lfo': 0.25,
      'HIT.len': 0.2, 'HIT.tone': 250, 'HIT.rev': 1, 'SUB.len': 0.9, 'GRAIN.size': 0.2, 'GRAIN.dens': 2, 'GRAIN.spray': 0.4, 'BAND.q': 18, 'BAND.len': 0.8,
      'PAD.style': 1, 'PAD.cut': 2600, 'PAD.release': 1.6, 'PAD.vol': 0.85 },
    code: `// MALL AT DAWN — slowed electric piano: the shop opens, a verse, a chorus, a pause, and the chorus again a tone higher.
// Everything below can be changed while it plays: edit a line and press RUN (Ctrl+Enter).
// The comments are only notes for you — delete them once you know what each line does.

// ---- CONTROLS: change these first ----
const DOOR   = true    // true: the piano starts muffled, as if behind a door, and opens · false: clear from the start
const SWING  = 0.4     // how often the snare plays an extra ghost note (0 to 1)
const VOICES = true    // true: an announcement in the empty shop · false: no voices
const LIFT   = true    // true: the last chorus moves up a tone

// ---- ENERGY: the fader on the code pane plays this song by layers ----
// At 1 (full) everything plays as written. Pull it down and the layers leave from the top:
// the melody and the extras first, then the drums, then the bass; the pads and the voices stay.
const TOP   = { energy: 0.7 }     // melody, stabs, risers: from 0.7 up
const DRUMS = { energy: 0.45 }    // drums: from 0.45 up
const BASS  = { energy: 0.25 }    // bass: from 0.25 up

// ---- the song ----
bpm(78)                                    // tempo
source('rhodes', 3, ['vapor'])             // the sample: electric piano, slowed and wobbly (applied when loaded)
const part = song({ doors: 8, verse: 16, chorus: 12, pause: 4, chorus2: 12, close: 8 })   // the parts, in bars
const up = LIFT && part === 'chorus2'      // the last chorus, a tone higher
key(up ? 'G' : 'F')                        // the bass and the melody follow

// ---- the chords: one a bar, four bars round ----
const verse  = 'Fmaj7 Em7 Dm7 Cmaj7'                                   // the verse
const chorus = up ? 'Cmaj7 Bm7 Am7 Dmaj7' : 'Bbmaj7 Am7 Gm7 Cmaj7'     // the chorus (a tone up in chorus2)
const keys   = { style: 'keys', rhythm: 'x . . . | . . . x | . . x . | . . . .', bass: true }   // played like a piano, with a bass note
const quiet  = part === 'doors' || part === 'pause' || part === 'close'
chords(part.startsWith('chorus') ? chorus : verse, quiet ? { style: 'pad', vel: 0.7 } : keys)   // held in the quiet parts, played in the others

// ---- the door: a filter on the piano ----
if (part === 'doors') set('FILT.cut', DOOR ? (left() === 8 ? [400, 1200] : [1200, 2800]) : 2800, { over: 4 })   // muffled, then open
else set('FILT.cut', 2800)                                             // open for the rest

// ---- the beat ----
if (!quiet) {
  seq('SUB',   'X . . . | . . . . | . . X . | . . . .', DRUMS)        // kick
  seq('HIT',   '. . . . | . . . . | X . . . | . . x?' + SWING + ' .', DRUMS) // a reversed slice as the snare, sometimes a ghost
  seq('GRAIN', 'x . . . | x . . . | x . . . | x . . .', { vel: 0.7, ...DRUMS }) // a soft shaker of piano grains
}
if (part === 'verse') seq('BAND', '. . . . | . . 2 . | . . . . | 4 . . . | . . . . | . . 3 . | . . 2 . | . . . . | . . . . | . . 2 . | . . . . | 5 . . . | . . 4 . | . . 3.5 . | 3 . . . | . . . .', { chord: true, bars: 4, ...TOP })   // the verse tune
if (part.startsWith('chorus')) seq('BAND', '5 . . . | 4 . . . | 3 . . . | 2 . . . | 3 . . . | . . . . | 4 . 3 . | 2 . . . | 5 . . . | 4 . . . | 6 . . . | 5 . . . | 4 . . . | . . . . | 3 . 2.5 . | 2 . . .', { chord: true, bars: 4, ...TOP })   // the chorus tune
if (part === 'chorus2') chords(chorus, { style: 'glass', rhythm: '. . x . | . . . . | . x . . | . . . .', vel: 0.3, ...TOP })   // bells, only the last time

if (part === 'doors' && VOICES && left() === 8) radio('tower', { vol: 0.5, pitch: -2 })   // the shop's announcement, slowed down
if (part === 'pause') {
  seq('GRAIN', 'x . x . | x . x . | x . x . | x x x x', { vel: 0.5 })  // the grains alone, speeding up
  if (VOICES) radio('tower', { vol: 0.4, pitch: -2, rev: true })       // the announcement backwards
}
mix('PAD', { level: part === 'close' ? [-(8 - left()) * 1.5, -(12 - left()) * 1.5] : 0 }, { over: 4 })   // the piano fades out at the end
if (part === 'close') seq('GRAIN', 'x . . . | . . . . | x . . . | . . . .', { vel: 0.5 })   // the last grains
`,
  }),
];
