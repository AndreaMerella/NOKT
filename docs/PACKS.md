# Song packs

A pack is a JSON file with a few NOKT songs in it. Open it with **OPEN** in NOKT, or with **OPEN A PACK** in the
**SONGS** library: its songs get their own group in the library. NOKT keeps it until you press **✕ REMOVE** next to it.

`packs/late-channel.json` is a working example to copy.

## The file

```json
{
  "format": "nokt-pack",
  "name": "LATE CHANNEL",
  "tip": "one line about the pack",
  "songs": [
    {
      "name": "SWEET RIOT",
      "bpm": 174,
      "source": { "kind": "break", "seed": 12 },
      "code": "bpm(174)\nsource('break', 12)\n..."
    }
  ]
}
```

Each song needs `name`, `bpm`, `source` and `code`. Two fields are optional:

- `chains`: which effects each voice runs through, in order. For example,
  `{ "SUB": [], "HIT": ["VERB"], "GRAIN": ["FILT", "VERB"], "BAND": ["DLY", "VERB"], "PAD": ["DLY", "VERB"] }`
  is what you get when you leave it out. The effects are FOLD, CRUSH, CHOP, STUT, FILT, DLY and VERB.
- `params`: starting values for the knobs, such as `{ "VERB.mix": 0.4, "DLY.fb": 0.5, "MIX.MASTER": -1 }`.

**Sources** (`kind`): rain, forest, waves, wind, night, city, drips, fan, hum, radio, chord, drone, rhodes, choir, glass, break, jungle, funk, dusty, machine, garage, hands, steel, glitch
and metal. `seed` picks a variation. `fx` is optional; it takes `vapor`, `warm`, `slow`, `rev`, `shuf` and `oct`.

## Writing a song

A song is ordinary NOKT code that knows which part of the song it is in:

```js
bpm(140)
key('E')
const part = song({ intro: 8, drop: 16, break: 8, drop2: 16, outro: 8 })

chords('Em Fmaj7', { style: 'pad', bars: 2 })
if (part === 'drop' || part === 'drop2') {
  seq('SUB', 'X . . . | . . . . | . . . . | . . . .')
  slices('. . . . | . . . . | 4 . . . | . . . .')
}
if (part === 'break' && left() === 4) radio('numbers', { stutter: 3 })
```

- `song({...})` gives the name of the part that is playing. Bars are counted from when the song was loaded,
  and after the last part the song starts again from the top.
- `left()` gives the number of bars left in the current part.
- **The score repeats as a whole.** The longest line decides how long one pass is: a chord line of 4 chords
  at 1 bar each is a 4-bar pass. Parts can only change where a pass ends, so:
  - keep every line to 4 bars or less;
  - make every part a multiple of 4 bars.
- To move something smoothly across a pass, glide it:
  `set('FILT.cut', [300, 4000], { over: 4 })` or `mix('SUB', { level: [0, -12] }, { over: 4 })`.
- `key()` keeps the bass and the melody in the key of the chords.

All the verbs are listed in NOKT under **? HELP → HOW TO CODE**, and in the manual.

## A prompt for writing packs with an AI

Paste this into Claude, Gemini or another assistant. Replace the last line with what you want.

```text
Write a song pack for NOKT, a live-coding music instrument. Output only one JSON object:
{ "format": "nokt-pack", "name": "...", "tip": "...", "songs": [ { "name", "bpm", "source": { "kind", "seed" }, "chains"?, "params"?, "code" } ] }

The code is JavaScript run once per pass, with these verbs:
- bpm(n) · key('E') · source(kind, seed, [fx])
- seq(voice, pattern, { bars, vel, key }): voices are SUB (kick or sub bass; X = kick, numbers = bass notes in semitones),
  HIT (a drum hit cut from the source), GRAIN (texture or hats), BAND (a melody; numbers = semitones above the key), STUT (a stutter)
- slices(pattern, { bars, vel }): the source as a chopped break; k s h play the kick, snare and hat NOKT finds in the source
  (K S H accented, k2 the second one); a number plays that 16th slice of the source instead
- chords('Am9 Fmaj7 - G', { style: 'pad'|'keys'|'stab'|'glass'|'choir', bars, rhythm, bass: true, vel }): '-' holds the chord
- wob(pattern, { notes, shape: 'sine'|'down'|'up'|'square', glide, cut, res, depth, grit, bars }): a wobble bass;
  each number is wobbles per bar (0 = a plain held sub), '-' holds, '.' is silence
- seq('MONO', pattern, { sound: 'bass'|'lead'|'acid'|'brass'|'pluck'|'sub', oct, cut, res, env, decay, glide, sub, drive, det }):
  an analog-style synth, one note at a time; numbers are semitones from the key, '_' holds the note on
- radio(scene, { stutter, chop, rev, pitch, vol }): an intercepted voice; scenes are 'nightjar', 'numbers' and 'tower'
- set('PARAM', value) or set('PARAM', [from, to], { over: bars}) or set('PARAM', '400 . 2k 800', { glide }) (a value per step) · mix(voice, { level (dB), echo, room }, { over })
- every(n, () => ...) · choose([...]) · euclidean(steps, hits) · rule('shift'|'dig'|'nudge', {...})
- song({ part: bars, ... }) returns the current part's name; left() returns the bars left in it
- { energy: 0.6 } on any line: it plays only when the ENERGY fader is at 0.6 or above ({ energy: [0, 0.3] } only below 0.3)
Patterns: one string = one bar of 16 steps, '|' separates beats, '.' is a rest, 'x' a hit, 'x*3' a roll, 'x?0.5' a 50% chance.
Rules: every line is 4 bars or shorter; every part is a multiple of 4 bars; songs are 48–96 bars long, with an intro,
at least two contrasting main parts, a break without drums and an outro; set the key with key() to match the chords.
Start the code with a comment line "// NAME — one line about the song", then a CONTROLS block of named constants
(for example const VOICES = true, const DOOR = true for a filtered intro) that the code uses, and end every line
with a short comment saying what it does, so a player can learn from it and change it.
Sources: rain forest waves wind night city drips fan hum radio chord drone rhodes choir glass break jungle funk dusty machine garage hands steel glitch metal.

The pack I want: [describe the mood, the tempo, the style and the number of songs]
```

Open the file NOKT gets back with **OPEN**. If a song shows an error, paste the error and the song into the assistant
and ask it to fix that song.
