// SONGS: whole pieces, arranged in parts with song() — an intro, drops, a break, an outro — so they
// play like finished tracks and start again from the top. Packs are groups of songs; more packs can
// be opened from a file (see docs/PACKS.md). A song is a preset: everything in it can be changed live.
import { chains } from './chains.js';

const S = (o) => ({ format: 'dris', version: 2, autoMutate: false, drift: 0.1, space: 0.22, genre: 'SONGS', ...o, graph: chains(o.chains) });

// a pack file (docs/PACKS.md): { format: 'nokt-pack', name, tip?, songs: [{ name, bpm, source, code, chains?, params? }] }
// → its style row entry and its presets. Only name, bpm, source and code are needed; the rest has defaults.
const DEFAULT_CHAINS = { SUB: [], HIT: ['VERB'], GRAIN: ['FILT', 'VERB'], BAND: ['DLY', 'VERB'], PAD: ['DLY', 'VERB'] };
const SOURCES = ['rain', 'forest', 'waves', 'fan', 'hum', 'radio', 'chord', 'rhodes', 'choir', 'glass', 'break', 'jungle', 'glitch', 'metal'];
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
  { id: 'SONGS', label: 'SONGS', tip: 'whole pieces in parts (intro, drop, break, outro) that play like finished tracks — every line can still be changed live' },
];

export const SONGS = [
  S({
    name: 'LAST TRAIN', instrument: 'archaeology', inst: { source: { kind: 'jungle', seed: 3 } }, bpm: 170, drift: 0.05, space: 0.2,
    chains: { SUB: [], HIT: ['FILT', 'VERB'], GRAIN: ['STUT', 'VERB'], BAND: ['DLY', 'VERB'], PAD: ['DLY', 'VERB'] },
    params: { 'HIT.tone': 40, 'HIT.vol': 1, 'GRAIN.size': 0.07, 'GRAIN.spray': 0.12, 'GRAIN.dens': 2, 'STUT.len': 62,
      'SUB.len': 1.2, 'SUB.vol': 1.4, 'SUB.cut': 90, 'VERB.mix': 0.18, 'VERB.size': 2.8, 'DLY.div': 3, 'DLY.fb': 0.4, 'DLY.wet': 0.28,
      'FILT.mode': 0, 'FILT.res': 1.5, 'FILT.lfo': 0, 'FILT.cut': 16000, 'BAND.q': 26, 'BAND.len': 0.7,
      'PAD.style': 0, 'PAD.attack': 1.2, 'PAD.release': 2.8, 'PAD.cut': 1800, 'PAD.vol': 0.6, 'MIX.MASTER': -1 },
    code: `// LAST TRAIN — a jungle song in six parts (64 bars), then it starts again from the top.
// song() says which part is playing; left() how many bars it has left. The score repeats every 4 bars,
// so the parts change on those lines. Change anything while it plays.
bpm(170)
key('F')
const part = song({ intro: 8, build: 4, drop: 16, break: 8, drop2: 16, outro: 12 })

const straight = '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 | 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31'
const edit     = '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 | 16 17 18 19 20 21 22 23 8 9 12 13 12 12*2 12*3 12*4'
const roll     = '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 | 12 . 12 . 12 12 12 12 12*2 12*2 12*2 12*2 12*3 12*3 12*4 12*4'
const sub      = '0 . . . | . . . . | . . 0 . | . . -2 . | -4 . . . | . . . . | . . -4 . | . -2 . .'

// the harmony runs under everything (2 bars a chord); in the second drop it lifts at the end
chords(part === 'drop2' ? 'Fm9 - Dbmaj7 Ebsus4' : 'Fm9 - Dbmaj7 -', { style: 'pad', vel: part === 'break' || part === 'intro' ? 0.85 : 0.6 })
mix('SUB', { level: part === 'break' ? -6 : 0 })   // in the break the sub only hums

if (part === 'intro') {
  // the break comes in through a closed door that slowly opens
  set('FILT.cut', left() === 8 ? [250, 1200] : [1200, 9000], { over: 4 })
  slices(straight, { bars: 2, vel: 0.7 })
  if (left() === 8) radio('nightjar')
}
if (part === 'build') {
  set('FILT.cut', 16000)
  slices(straight + ' | ' + roll, { bars: 4 })      // two bars of break, then the snare rolls into the drop
  seq('BAND', '0 . . . | . . . . | 3 . . . | . . . . | 5 . . . | . . . . | 7 . . . | 7 . 12 .', { bars: 2 })
}
if (part === 'drop') {
  slices(choose([straight, straight, straight, edit]), { bars: 2 })
  seq('SUB', sub, { bars: 2 })
  seq('BAND', '. . . . | . . 7 . | . . . . | 3 . . . | . . . . | . . 0 . | . . . . | . . . .', { bars: 2 })
}
if (part === 'break') {
  // no drums: the pads breathe, a voice comes through, the melody echoes
  seq('BAND', '0 . . . | . . . . | 7 . . . | . . . . | 12 . . . | . . 10 . | 7 . . . | . . . .', { bars: 2, vel: 0.9 })
  wob('0 - - - | - - - - | - - - - | - - - - | 0 - - - | - - - - | - - - - | - - - -', { notes: '0 -4', glide: 0.2, bars: 2, vel: 0.3 })
  if (left() === 4) radio('nightjar', { stutter: 2 })
}
if (part === 'drop2') {
  slices(choose([straight, edit, edit]), { bars: 2 })
  seq('SUB', sub, { bars: 2 })
  chords('Fm9 - Dbmaj7 Ebsus4', { style: 'stab', rhythm: '. . x . | . . . . | . . x . | . . . .', vel: 0.5 })
  every(8, () => mix('HIT', { echo: [0.7, 0] }, { over: 1 }))   // every 8 bars the break goes into the echo
}
if (part === 'outro') {
  set('FILT.cut', [300 + left() * 700, 300 + (left() - 4) * 700], { over: 4 })   // and the door closes again
  slices(straight, { bars: 2, vel: 0.7 })
  if (left() === 8) radio('nightjar')
}
`,
  }),
  S({
    name: 'RIVER SOUND SYSTEM', instrument: 'archaeology', inst: { source: { kind: 'break', seed: 12 } }, bpm: 140, drift: 0.08, space: 0.3,
    chains: { SUB: [], HIT: ['VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['FILT', 'VERB'], PAD: ['FILT', 'VERB'] },
    params: { 'HIT.tone': 60, 'HIT.vol': 1.1, 'SUB.len': 0.5, 'SUB.vol': 1.1, 'VERB.mix': 0.42, 'VERB.size': 4.2, 'VERB.damp': 0.6, 'DLY.div': 4, 'DLY.fb': 0.55, 'DLY.wet': 0.35,
      'BAND.q': 22, 'BAND.len': 0.5, 'BAND.vol': 0.55, 'GRAIN.vol': 0.5, 'FILT.cut': 900, 'FILT.res': 2, 'FILT.lfo': 0.25, 'PAD.style': 0, 'PAD.cut': 900, 'PAD.attack': 2, 'PAD.release': 4, 'PAD.vol': 0.3,
      'MIX.ECHO.FB': 0.6, 'MIX.MASTER': -1.5 },
    code: `// RIVER SOUND SYSTEM — deep 140 in five parts (56 bars): the sub, a snare in a big room,
// a voice in the break, and a second drop where the bass starts to wobble. The score repeats every 4 bars.
bpm(140)
key('E')
const part = song({ intro: 8, drop: 16, break: 8, drop2: 16, outro: 8 })

const kick  = 'X . . . | . . . . | . . . . | . . x?0.3 .'
const snare = '. . . . | . . . . | 4 . . . | . . . .'      // slice 4 of the break: its snare, on 3
const hats  = '. . 2 . | . . . . | . . 2 . | . 2 . .'
const slide = '0 - - - | - - - . | . . 0 - | - - 0 - | 0 - - - | - - - - | . . . . | 0 - 0 -'
const hum   = '0 - - - | - - - - | - - - - | - - - - | 0 - - - | - - - - | - - - - | - - - -'

chords('Em Fmaj7', { style: 'pad', bars: 2, vel: part === 'break' ? 0.55 : 0.35 })
mix('SUB', { level: part === 'outro' ? (left() === 8 ? [0, -6] : [-6, -20]) : part === 'intro' || part === 'break' ? -8 : 0 }, { over: 4 })   // quieter in the intro and the break; it fades out at the end

if (part === 'intro') {
  slices(snare, { vel: 0.45 })
  wob(hum, { notes: '0 1', glide: 0.3, bars: 2, vel: 0.7 })
  if (left() === 8) radio('numbers', { vol: 0.6 })
}
if (part === 'drop' || part === 'drop2') {
  seq('SUB', kick)
  slices(snare)
  slices(hats, { vel: 0.4 })
  every(8, () => mix('HIT', { echo: [0.8, 0] }, { over: 1 }))   // every 8 bars the snare goes into the echo
}
if (part === 'drop') wob(slide, { notes: '0 0 -2 0 3', glide: 0.12, bars: 2 })
if (part === 'drop2') {
  // the same notes, now wobbling: round at first, then opening hard
  wob('2 - - - | - - - - | 4 - - - | 2 - 0 - | 2 - - - | - - - - | 4t - - - | - - 8 -', { notes: '0 0 -2 0 3 0', shape: left() > 8 ? 'sine' : 'down', depth: 0.55, cut: 95, res: 6, glide: 0.06, bars: 2 })
  seq('BAND', '. . . . | . . . . | . . . . | . . . . | . . . . | . . . . | 7 . . . | . . . .', { bars: 2 })
}
if (part === 'break') {
  slices(snare, { vel: 0.5 })
  wob(hum, { notes: '0 1', glide: 0.3, bars: 2, vel: 0.6 })
  seq('BAND', '0 . . . | . . . . | 7 . . . | . . . . | 5 . . . | . . 3 . | 1 . . . | . . . .', { bars: 2 })
  if (left() === 4) radio('numbers', { stutter: 3 })
}
if (part === 'outro') {
  slices(snare, { vel: 0.4 })
  wob(slide, { notes: '0 0 -2 0 3', glide: 0.12, bars: 2 })
}
`,
  }),
  S({
    name: 'GLASS HOURS', instrument: 'archaeology', inst: { source: { kind: 'rain', seed: 4 } }, bpm: 76, space: 0.3, drift: 0.25,
    chains: { SUB: [], HIT: ['VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['FILT', 'VERB'], PAD: ['DLY', 'VERB'] },
    params: { 'VERB.mix': 0.55, 'VERB.size': 6.5, 'VERB.damp': 0.7, 'DLY.div': 3, 'DLY.fb': 0.45, 'DLY.wet': 0.3, 'FILT.cut': 3200, 'FILT.lfo': 0.3,
      'GRAIN.size': 0.16, 'GRAIN.dens': 3, 'GRAIN.spray': 0.9, 'GRAIN.vol': 0.8, 'BAND.q': 34, 'BAND.len': 1.1, 'SUB.len': 1.8, 'SUB.vol': 0.7, 'HIT.len': 0.3, 'HIT.tone': 300,
      'PAD.cut': 1900, 'PAD.attack': 1.6, 'PAD.release': 3 },
    code: `// GLASS HOURS — slow, in four parts (48 bars): rain, then the chords, then a pulse, then only the rain again.
bpm(76)
key('C')
const part = song({ rain: 8, chords: 16, pulse: 16, fade: 8 })

seq('GRAIN', 'x x x x | x x x x | x x x x | x x x x', { vel: part === 'pulse' ? 0.5 : part === 'rain' ? 1 : 0.75 })   // the rain itself, always
if (part !== 'rain') chords(part === 'pulse' ? 'Am9 Fmaj9 Cmaj9 G6' : 'Cmaj9 Am9 Fmaj9 G6', { style: 'pad', bars: 2, vel: part === 'fade' ? 0.5 : 0.8 })

if (part === 'rain') {
  chords('Cmaj9 - - -', { style: 'pad', bars: 2, vel: 0.45 })
  seq('BAND', '. . . . | . . . . | . . . . | . . 12 .', { bars: 2, vel: 0.9 })
  if (left() === 8) set('PAD.cut', 1200)
}
if (part === 'chords') {
  seq('BAND', '. . . . | 7 . . . | . . . . | . . 12 . | . . . . | 4 . . . | . . 2 . | . . . .', { bars: 2 })
  seq('SUB', 'X . . . | . . . . | . . . . | . . . .', { bars: 2 })
  set('PAD.cut', 1200 + (16 - left()) * 120)          // the chords open slowly
}
if (part === 'pulse') {
  seq('SUB', 'X . . . | . . . . | . . X . | . . . .')
  seq('HIT', '. . . . | . . . . | X . . . | . . . .', { vel: 0.5 })
  seq('BAND', '0 . . 7 | . . 12 . | . . 7 . | . . . . | 4 . . 7 | . . 11 . | . . 7 . | . . . .', { bars: 2 })
}
if (part === 'fade') {
  seq('BAND', '. . . . | 7 . . . | . . . . | . . . .', { bars: 2, vel: 0.5 })
  set('PAD.cut', 900 + left() * 120)
}
`,
  }),
  S({
    name: 'MALL AT DAWN', instrument: 'archaeology', inst: { source: { kind: 'rhodes', seed: 3, fx: ['vapor'] } }, bpm: 78, space: 0.32, drift: 0.55,
    chains: { SUB: [], HIT: ['VERB'], BAND: ['DLY', 'VERB'], GRAIN: ['FILT', 'VERB'], PAD: ['FILT', 'DLY', 'VERB'] },
    params: { 'VERB.mix': 0.5, 'VERB.size': 5.5, 'VERB.damp': 0.75, 'DLY.div': 5, 'DLY.fb': 0.45, 'DLY.wet': 0.3, 'FILT.cut': 2800, 'FILT.lfo': 0.25,
      'HIT.len': 0.2, 'HIT.tone': 250, 'HIT.rev': 1, 'SUB.len': 0.9, 'GRAIN.size': 0.2, 'GRAIN.dens': 2, 'GRAIN.spray': 0.4, 'BAND.q': 18, 'BAND.len': 0.8,
      'PAD.style': 1, 'PAD.cut': 2600, 'PAD.release': 1.6, 'PAD.vol': 0.85 },
    code: `// MALL AT DAWN — slowed electric piano in five parts (48 bars): the shop opens, the beat, a pause, the beat again.
bpm(78)
source('rhodes', 3, ['vapor'])
key('F')
const part = song({ doors: 8, verse: 16, pause: 4, chorus: 12, close: 8 })

const keys = { style: 'keys', rhythm: 'x . . . | . . . x | . . x . | . . . .', bass: true }
chords(part === 'chorus' ? 'Bbmaj7 Am7 Gm7 Cmaj7' : 'Fmaj7 Em7 Dm7 Cmaj7', part === 'doors' || part === 'pause' ? { style: 'pad', vel: 0.7 } : keys)

if (part === 'verse' || part === 'chorus') {
  seq('SUB',   'X . . . | . . . . | . . X . | . . . .')
  seq('HIT',   '. . . . | . . . . | X . . . | . . . .')        // a reversed slice as the snare
  seq('GRAIN', 'x . . . | x . . . | x . . . | x . . .')
}
if (part === 'verse') seq('BAND', '. . . . | . . 7 . | . . . . | 12 . . . | . . . . | . . 9 . | . . 7 . | . . . .', { bars: 2 })
if (part === 'chorus') seq('BAND', '12 . . . | 10 . . . | 9 . . . | 7 . . . | 9 . . . | . . . . | 7 . 5 . | 4 . . .', { bars: 2 })
if (part === 'doors' && left() === 8) radio('tower', { vol: 0.5, pitch: -2 })
if (part === 'pause') seq('GRAIN', 'x . x . | x . x . | x . x . | x x x x', { vel: 0.5 })
if (part === 'close') {
  seq('GRAIN', 'x . . . | . . . . | x . . . | . . . .', { vel: 0.5 })
  mix('PAD', { level: -(8 - left()) * 1.5 })
} else mix('PAD', { level: 0 })
`,
  }),
];
