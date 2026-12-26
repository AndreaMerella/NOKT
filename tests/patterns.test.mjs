// Pattern language checks: node tests/patterns.test.mjs  (exits 1 on any failure)
import { compile, runCycle, parsePattern } from '../src/lang.js';
import { PRESETS, randomPatch } from '../src/presets.js'; import { KITS } from '../src/drumkits.js'; import { arpNote, parseChord } from '../src/pad.js';
const run = (code, bar = 1) => runCycle(compile(code), { bar, rot: {}, bpm: () => 120, setBpm() {}, log() {}, density: 0.5 }).events.filter((e) => e.target).map((e) => `${e.target}@${e.pos.toFixed(2)}${e.opts.slice != null ? ' s' + e.opts.slice : ''} p${e.opts.pitch}`);
let failed = 0;
const ok = (name, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) failed++; console.log((JSON.stringify(got) === JSON.stringify(want) ? 'ok  ' : 'FAIL') + ' ' + name + (JSON.stringify(got) === JSON.stringify(want) ? '' : '\n   got  ' + JSON.stringify(got) + '\n   want ' + JSON.stringify(want))); };
ok('plain', run("seq('HIT','x . x .')"), ['HIT@0.00 p0', 'HIT@8.00 p0']);
ok('euclid 3,8', run("seq('HIT','x(3,8)')"), ['HIT@0.00 p0', 'HIT@6.00 p0', 'HIT@12.00 p0']);
ok('euclid rot', run("seq('HIT','x(3,8,1)')").length, 3);
ok('group', run("seq('HIT','x [x x] . x')"), ['HIT@0.00 p0', 'HIT@4.00 p0', 'HIT@6.00 p0', 'HIT@12.00 p0']);
ok('alt bar1', run("seq('SUB','<0 7 -5> . . .')", 1), ['SUB@0.00 p0']);
ok('alt bar2', run("seq('SUB','<0 7 -5> . . .')", 2), ['SUB@0.00 p7']);
ok('alt bar3', run("seq('SUB','<0 7 -5> . . .')", 3), ['SUB@0.00 p-5']);
ok('alt bar4', run("seq('SUB','<0 7 -5> . . .')", 4), ['SUB@0.00 p0']);
ok('nested', run("seq('HIT','[x <x [x x]>] . . .')", 2), ['HIT@0.00 p0', 'HIT@2.00 p0', 'HIT@3.00 p0']);
ok('ratchet in group', run("seq('HIT','[x*2 .] . . .')"), ['HIT@0.00 p0', 'HIT@1.00 p0']);
ok('slices group', run("slices('[0 1] 2 . .')"), ['HIT@0.00 s0 p0', 'HIT@2.00 s1 p0', 'HIT@4.00 s2 p0']);
ok('old syntax 16', run("seq('HIT','x . . . | x . . . | x . . . | x . . .')").length, 4);
ok('euclid array', run("seq('HIT', euclidean(8,3))").length, 3);
ok('chords rhythm group', run("chords('Am', { rhythm: 'x [x x] . .' })").length, 2);
const cls = runCycle(compile("slices('k . S s3 | h2 . [k k] .')"), { bar: 1, rot: {}, bpm: () => 120, setBpm() {}, log() {} }).events.map((e) => `${e.opts.cls}${e.opts.ci}${e.opts.vel === 1 ? '!' : ''}${e.opts.slice ?? ''}`);
ok('slices by name', cls, ['k0', 's0!', 's2', 'h1', 'k0', 'k0']);
let thrown = ''; try { run("seq('HIT','k . s .')"); } catch (e) { thrown = e.message; }
ok('k s h only in slices', /slices/.test(thrown), true);
const kn = (c, bar = 1) => runCycle(compile(c), { bar, rot: {}, bpm: () => 120, setBpm() {}, log() {} }).events.filter((e) => e.kind === 'set').map((e) => `${e.key}@${e.pos}=${+e.val.toFixed(2)}`);
ok('knob pattern', kn("set('FILT.cut', '400 . 2k 800')"), ['FILT.cut@0=400', 'FILT.cut@8=2000', 'FILT.cut@12=800']);
ok('knob mix', kn("mix('BAND', { echo: '0 . . 0.7' })"), ['MIX.BAND.ECHO@0=0', 'MIX.BAND.ECHO@12=0.7']);
ok('tempo pattern', kn("bpm('<170 170 170 85>')", 4), ['TEMPO@0=85']);
ok('knob fills the cycle', kn("seq('HIT','x . . .', { bars: 2 })\nset('DLY.fb', '0 0.8')").length, 4);
ok('knob glide', kn("set('FILT.cut', '400 4000', { glide: true })").length, 32);
thrown = ''; try { kn("set('FILT.cut', 'x .')"); } catch (e) { thrown = e.message; }
ok('knob takes numbers', /numbers/.test(thrown), true);
const en = (c, energy) => runCycle(compile(c), { bar: 1, rot: {}, bpm: () => 120, setBpm() {}, log() {}, energy }).events.map((e) => `${e.target || e.key}${e.lo != null ? `[${e.lo},${e.hi}]` : ''}`);
ok('energy gate on seq', en("seq('HIT','x . . .', { energy: 0.6 })"), ['HIT[0.6,1]']);
ok('energy range on chords', en("chords('Am', { energy: [0, 0.3] })"), ['PAD[0,0.3]']);
ok('energy gate on knob', en("set('FILT.cut', '400 2k', { energy: 0.5 })"), ['FILT.cut[0.5,1]', 'FILT.cut[0.5,1]']);
ok('energy() reads it', runCycle(compile("set('FILT.cut', 1000 * energy())"), { bar: 1, rot: {}, bpm: () => 120, setBpm() {}, log() {}, energy: 0.25 }).events[0].val, 250);
ok('wob glide not mistaken for energy', runCycle(compile("wob('4 8', { energy: 0.5, glide: 0.1, notes: '0 3' })"), { bar: 1, rot: {}, bpm: () => 120, setBpm() {}, log() {} }).events[1].opts.from, 0);
const st = (c) => runCycle(compile(c), { bar: 1, rot: {}, bpm: () => 120, setBpm() {}, log() {} }).events.map((e) => `${e.target}@${e.pos} p${e.opts.pitch} x${e.opts.steps}`);
ok('mono: _ holds the note on', st("seq('MONO', '0 _ _ 3')"), ['MONO@0 p0 x12', 'MONO@12 p3 x4']);
ok('mono: _ after a rest is a rest', st("seq('MONO', '. _ 5 .')"), ['MONO@8 p5 x4']);
ok('mono: _ in a group', st("seq('MONO', '[0 _ 7] . . .')"), ['MONO@0 p0 x2.6666666666666665', 'MONO@2.6666666666666665 p7 x1.3333333333333333']);
ok('mono follows key()', runCycle(compile("key('A')\nseq('MONO', '0')"), { bar: 1, rot: {}, bpm: () => 120, setBpm() {}, log() {} }).events[0].opts.hz.toFixed(2), '55.00');
ok('_ in a knob keeps the value', kn("set('MONO.tone', '1 _ 2 .')"), ['MONO.tone@0=1', 'MONO.tone@8=2']);
const arp = (c) => runCycle(compile(c), { bar: 1, rot: {}, bpm: () => 120, setBpm() {}, log() {} }).events.map((e) => `${e.opts.chord}:${e.opts.one}`);
ok('arp: a note per hit, from the first note on each chord', arp("chords('Am C', { arp: 'up', rhythm: 'x . x x' })"), ['Am:0', 'Am:1', 'Am:2', 'C:0', 'C:1', 'C:2']);
ok('arp: eighths without a rhythm', arp("chords('Am', { arp: true })").length, 8);
ok('arp: the order', ['up', 'down', 'updown'].map((o) => [0, 1, 2, 3, 4, 5, 6].map((k) => arpNote(k, 4, o)).join('')), ['0123012', '3210321', '0123210']);
ok('mix EQ', runCycle(compile("mix('HIT', { body: -4, bite: 3, air: -2 })"), { bar: 1, rot: {}, bpm: () => 120, setBpm() {}, log() {} }).events.map((e) => `${e.key}=${e.val}`), ['MIX.HIT.BODY=-4', 'MIX.HIT.BITE=3', 'MIX.HIT.AIR=-2']);
ok('mix low', runCycle(compile("mix('PAD', { low: 300 })"), { bar: 1, rot: {}, bpm: () => 120, setBpm() {}, log() {} }).events.map((e) => `${e.key}=${e.val}`), ['MIX.PAD.LOW=300']);
for (const bad of ["mix('SUB', { low: 90 })", "chords('Am', { arp: 'sideways' })"]) { let m = null; try { run(bad); } catch (e) { m = e.message; } ok('refused: ' + bad, !!m, true); }
// the drum kits: two bars of 16ths, a kick on 0, a hat on 2 and the snare on 4 12 20 28, so slices() patterns work with all of them
ok('drum kits: every beat has its kick, hat and snare in place', Object.entries(KITS).flatMap(([k, K]) => K.beats.flatMap((b, i) => b.length === 4 && b.every((v) => /^[xo.-]{32}$/.test(v)) && b[0][0] === 'x' && b[2][2] !== '.' && [4, 12, 20, 28].every((q) => b[1][q] === 'x') ? [] : [`${k} ${i}`])), []);
ok('drum kits: four different beats each', Object.values(KITS).map((K) => new Set(K.beats.map(String)).size), Object.keys(KITS).map(() => 4));
const play1 = (code, bar = 1) => runCycle(compile(code), { bar, since: bar - 1, rot: {}, bpm: () => 130, setBpm() {}, log() {}, checkChord: parseChord, energy: 1 }).events;
{ const bad = []; for (const p of PRESETS) for (const bar of [1, 2, 5, 9]) try { play1(p.code, bar); } catch (e) { bad.push(`${p.name} bar ${bar}: ${e.message}`); } ok("every preset's and song's code runs", bad.slice(0, 4), []); }
{ const p = (c) => play1(c).filter((e) => e.target !== 'PAD').map((e) => e.opts.pitch).join(' ');
  const up = p("chords('Am7 Dm9'); seq('MONO', '0 1 2 3 4 -1 0.5 2.5', { chord: true, key: 'C' })"); ok('chord: true climbs the chord that is playing', up, '0 4 7 9 12 -3 2 7 0 2 5 9 12 -3 0 7');
  let said = ''; try { play1("seq('MONO', '0 1', { chord: true })"); } catch (e) { said = e.message; } ok('chord: true without chords() says what is missing', /chords\(\)/.test(said), true);
  const at = (c) => play1(c).filter((e) => e.target === 'MONO').map((e) => +e.pos.toFixed(2)).join(' ');
  const sw = at("bpm(130, { swing: 0.3 }); seq('MONO', '0 0 0 0 . . . . . . . . . . . .')"); ok('swing: every second 16th late', sw, '0 1.3 2 3.3');
  const g = KITS.garage.beats; ok('garage: the kick never lands on the third beat', g.every(([k]) => k[0] === 'x' && k[8] === '.' && k[24] === '.'), true); }
{ const bad = []; for (const id of ['GARAGE', 'AMBIENT', 'JUNGLE', 'DRILLNBASS', 'BREAKCORE', 'DUBSTEP', 'IDM', 'GLITCH', 'VAPORWAVE']) for (let i = 0; i < 60; i++) { const p = randomPatch(id); try { run(p.code); } catch (e) { bad.push(id + ' ' + p.name + ': ' + e.message); } } ok('RANDOM writes code that runs, with every kit', bad, []); }
// every bass note of the break presets is a note of the chord it plays under (it was tuned to the drum sample: a low Ab under F)
{
  const bad = [];
  for (const name of ['NIGHT BUS 170', 'SUGAR DRILL', 'BEDROOM MACHINE', 'LULLABY CORE', 'BREAK SURGERY', 'HYMN SHREDDER']) {
    const p = PRESETS.find((q) => q.name === name), ev = runCycle(compile(p.code), { bar: 1, rot: {}, bpm: () => 170, setBpm() {}, log() {} }).events, ch = ev.filter((e) => e.target === 'PAD');
    let n = 0;
    for (const e of ev) if (e.target === 'SUB') {
      const c = parseChord(ch.filter((x) => x.pos <= e.pos + 0.01).pop()?.opts.chord || ch[0].opts.chord), m = Math.round(69 + 12 * Math.log2((e.opts.hz || 1) / 440)) + e.opts.pitch, rel = (((m - c.root) % 12) + 12) % 12;
      n++; if (!e.opts.hz || !(rel === 7 || c.iv.some((i) => i % 12 === rel))) bad.push(`${name}@${e.pos}`);
    }
    if (!n) bad.push(name + ': no bass');
  }
  ok('the bass is in tune with the chords in the break presets', bad, []);
}
ok('_ in a chord rhythm is a rest', run("chords('Am', { rhythm: 'x _ x .' })").length, 2);
import('../src/ui/energy.js').then(({ gatesOf }) => ok('gates by name', gatesOf("const DRUMS = { energy: 0.45 }   // drums\nslices('k', { bars: 4, ...DRUMS })\nseq('SUB', kick, DRUMS)\nseq('HIT', 'x')").map((g) => `${g.line}:${g.lo}${g.def ? 'd' : ''}`), ['0:0.45d', '1:0.45', '2:0.45']));
import('../src/ui/energy.js').then(({ gatesOf }) => ok('gates in the code', gatesOf("seq('HIT','x', { energy: 0.4 })\nchords('Am', { energy: [0, 0.3] })   // pads\n// { energy: 0.9 } a comment"), [{ line: 0, lo: 0.4, hi: 1 }, { line: 1, lo: 0, hi: 0.3 }]));
import('../src/ui/steps.js').then(({ patternAt, cellsOf }) => {
  const v = "seq('SUB', 'x . [x x] <0 7> | x(3,8)')\nslices('k . s .', { bars: 1 })";
  ok('strip: pattern of seq', patternAt(v, 13)?.call, 'seq');
  ok('strip: not the voice', patternAt(v, 6), null);
  ok('strip: slices', patternAt(v, v.indexOf('k .') + 1)?.call, 'slices');
  ok('strip: knob set', patternAt("set('FILT.cut', '400 . 2k .')", 18)?.call, 'knob');
  ok('strip: knob mix', patternAt("mix('BAND', { echo: '0 . 0.7' })", 23)?.call, 'knob');
  ok('strip: knob bpm', patternAt("bpm('<170 85>')", 7)?.call, 'knob');
  ok('strip: not a param name', patternAt("set('FILT.cut', '400')", 7), null);
  ok('strip: cells', cellsOf('x . [x x] <0 7> | x(3,8)').map((c) => c.text + (c.bar ? '|' : '')), ['x', '.', '[x x]', '<0 7>', 'x(3,8)|']);
  if (failed) { console.log(failed + ' failed'); process.exit(1); }
});
for (const bad of ["x [x", "x ]", "x <>", "q"]) { try { parsePattern(bad); console.log('FAIL no error for', bad); failed++; } catch (e) { console.log('ok   error:', e.message); } }
const hl = runCycle(compile("seq('HIT','x [x X]')"), { bar: 1, rot: {}, bpm: () => 120, setBpm() {}, log() {} }).events.map((e) => e.hl);
ok('glow spans', hl, [['x [x X]', 0, 1], ['x [x X]', 3, 1], ['x [x X]', 5, 1]]);
if (failed) { console.log(failed + ' failed'); process.exit(1); } else console.log('all passed');
