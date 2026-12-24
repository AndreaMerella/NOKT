// HIT and BAND levels, BAND's tuning, the six MONO sounds and the reverb, measured on rendered notes in the real browser engine;
// then the app itself plays GLITCH CHOIR, whose sub goes through FILT. Serve the repo on :8767 first:
//   python3 -m http.server 8767 & node tests/levels.e2e.mjs [out.json]
import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const { chromium } = require('playwright'); const { writeFileSync } = require('fs');
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage();
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
p.on('pageerror', (e) => ok(false, 'page error: ' + e.message));
await p.goto('http://localhost:8767/manual/index.html');   // any page of the site: the modules are loaded by hand
const rows = await p.evaluate(async () => {
  const A = await import('/src/instruments/archaeology.js'), { Params } = await import('/src/params.js'), { keyHz } = await import('/src/lang.js'), { fft } = await import('/src/dsp.js');
  const KINDS = ['rain', 'forest', 'waves', 'wind', 'night', 'city', 'drips', 'fan', 'hum', 'radio', 'chord', 'drone', 'rhodes', 'choir', 'glass', 'break', 'jungle', 'glitch', 'metal'];
  const { PRESETS } = await import('/src/presets.js');
  const out = [], SR = 44100, GAP = 0.6;
  // every source with the default BAND, then every preset that has a melody, with its own source, settings and key
  const jobs = KINDS.map((kind) => ({ name: kind, kind, seed: 5 }));
  for (const q of PRESETS) {
    const m = /seq\('BAND',[^\n]*key: '([^']+)'/.exec(q.code) || (/seq\('BAND'/.test(q.code) && /key\((?:up \? 'G' : )?'([^']+)'/.exec(q.code));
    if (m) jobs.push({ name: q.name, preset: true, ...q.inst.source, key: m[1], params: q.params });
  }
  for (const { name, kind, seed, fx, preset, key: pkey, params = {} } of jobs) {
    const cases = [];
    if (preset) for (const pitch of [0, 7, 12]) cases.push({ voice: 'BAND', peak: params['BAND.peak'] || 0, key: pkey, pitch, preset }); else {
    for (const peak of [0, 1, 2, 3]) for (const key of ['A', 'E', 'F#']) cases.push({ voice: 'BAND', peak, key });
    cases.push({ voice: 'HIT', peak: 0, key: null }); }
    const c = new OfflineAudioContext(1, Math.ceil(SR * GAP * cases.length), SR);
    const inst = A.default.create({ engine: { ctx: c, driftCents: () => 0, at() {}, now: 0 }, params: new Params(), flash() {}, log() {} });
    inst.synth(kind, seed, fx || []);
    for (const k in params) if (/^BAND\.(?!vol)/.test(k)) inst.params.set(k, params[k]);
    for (const v of ['HIT', 'BAND']) inst.outputs[v].connect(c.destination);
    cases.forEach((k, i) => {
      inst.v.BAND.peak = k.peak;
      const o = { vel: 1, pitch: k.pitch || 0, note: true }; if (k.key) { o.hz = keyHz(k.key); k.want = A.bandRoot(o.hz, inst.an.peaks[k.peak].t); k.root = k.want; k.want *= 2 ** (o.pitch / 12); }
      inst.trigger(k.voice, i * GAP, o);
      k.gain = [...inst._lv.values()].pop();
    });
    const d = (await c.startRendering()).getChannelData(0);
    cases.forEach((k, i) => {
      const at = Math.round(i * GAP * SR), w = 1323, n = 16384; let best = 0;
      for (let j = 0; j < 18; j++) { let s = 0; for (let q = 0; q < w; q++) s += d[at + j * w + q] ** 2; best = Math.max(best, s / w); }
      const re = new Float32Array(n), im = new Float32Array(n); for (let j = 0; j < n; j++) re[j] = d[at + j] || 0;
      fft(re, im); let m = 0, mb = 0, num = 0, den = 0;
      for (let j = 20; j < n / 2; j++) { const a = re[j] ** 2 + im[j] ** 2, f = (j * SR) / n; if (a > m) { m = a; mb = j; } if (k.want && f > k.want / 1.5 && f < k.want * 1.5) { num += a * Math.log2(f / k.want); den += a; } }
      out.push({ kind: name, preset: !!k.preset, root: k.root, voice: k.voice, peak: k.peak, key: k.key, gain: k.gain, rms: 20 * Math.log10(Math.sqrt(best) + 1e-9), cents: k.want ? 1200 * Math.log2((mb * SR) / n / k.want) : null, centre: den ? (1200 * num) / den : null, want: k.want });
    });
  }
  // the synth: every sound makes a sound
  const { createMono } = await import('/src/mono.js'), mono = [];
  for (const sound of ['bass', 'lead', 'acid', 'brass', 'pluck', 'sub']) {
    const c = new OfflineAudioContext(1, SR, SR); let err = '';
    try { const m = createMono({ ctx: c, driftCents: () => 0 }, new Params()); m.output.connect(c.destination); m.trigger(0, { sound, dur: 0.4, vel: 1.15 }); } catch (e) { err = e.message; }
    const d = (await c.startRendering()).getChannelData(0); let s = 0; for (let i = 0; i < SR * 0.4; i++) s += d[i] ** 2;
    mono.push({ sound, err, rms: 10 * Math.log10(s / (SR * 0.4) + 1e-12) });
  }
  // the reverb against the plugin's (native Reverb, same noise bands, measured there): how much louder the tail is than what goes in
  const { reverbNode, setReverb } = await import('/src/dsp.js'), verb = [];
  for (const [f, want] of [[150, 6.1], [600, 5.7], [2400, 1.0], [5000, -3.8]]) {
    const N = SR * 10, c = new OfflineAudioContext(4, N, SR), n = c.createBuffer(1, N, SR), d = n.getChannelData(0), s = c.createBufferSource(), bp = c.createBiquadFilter(), v = reverbNode(c), m = c.createChannelMerger(4), sp = c.createChannelSplitter(2);
    let q = 1; for (let i = 0; i < N; i++) { q = (q * 16807) % 2147483647; d[i] = q / 2147483647 - 0.5; }
    s.buffer = n; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 2; setReverb(v, 5.5, 0.5, 0.012);
    s.connect(bp); bp.connect(m, 0, 0); bp.connect(v).connect(sp); sp.connect(m, 0, 1); sp.connect(m, 1, 2); m.connect(c.destination); s.start();
    const o = await c.startRendering(), e = (ch) => { const x = o.getChannelData(ch); let t = 0; for (let i = SR * 5; i < N; i++) t += x[i] ** 2; return t; };
    verb.push({ f, want, got: 10 * Math.log10((e(1) + e(2)) / 2 / e(0)) });
  }
  // a loud bass note must not turn the melody down (one compressor over the whole mix did): a quiet 1 kHz tone, then 50 Hz joins it
  const { Engine } = await import('/src/engine.js'), Real = window.AudioContext, off = new OfflineAudioContext(2, SR * 5, SR);
  window.AudioContext = window.webkitAudioContext = function () { return off; };
  const en = new Engine(); if (!en.bus) en.ensure?.(); window.AudioContext = Real;
  for (const [f, g, t] of [[1000, 0.05, 0], [50, 0.5, 2.5]]) { const o = off.createOscillator(), v = off.createGain(); o.frequency.value = f; v.gain.value = g; o.connect(v).connect(en.bus); o.start(t); }
  const mix = (await off.startRendering()).getChannelData(0), at = (t, f) => { let x = 0, y = 0; for (let i = 0; i < SR; i++) { const w = 2 * Math.PI * f * i / SR; x += mix[t * SR + i] * Math.cos(w); y += mix[t * SR + i] * Math.sin(w); } return 10 * Math.log10(x * x + y * y); };
  const duck = { mel: at(4, 1000) - at(1, 1000), bass: at(4, 50) - at(1, 1000) };
  return { rows: out, level: A.LEVEL, mono, verb, duck };
});
// the app: play GLITCH CHOIR and listen to what reaches the speakers
const a = await b.newPage({ viewport: { width: 1280, height: 900 } });
await a.addInitScript(() => {
  localStorage.setItem('dris:seen', '1'); localStorage.setItem('dris:view', 'FULL');
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...x) {
    if (to instanceof AudioDestinationNode && !(this.context instanceof OfflineAudioContext) && !window.tap) { window.tap = this.context.createAnalyser(); window.tap.fftSize = 8192; window.tap.smoothingTimeConstant = 0; connect.call(this, window.tap); }
    return connect.call(this, to, ...x);
  };
});
await a.goto('http://localhost:8767/'); await a.waitForTimeout(1500);
const sub = await a.evaluate(async () => {
  [...document.querySelectorAll('button')].find((q) => q.textContent.trim().toUpperCase() === 'GLITCH').click();
  [...document.querySelectorAll('#presets .btn')].find((q) => q.textContent.toUpperCase().includes('GLITCH CHOIR')).click();
  await new Promise((q) => setTimeout(q, 1500));
  const f = new Float32Array(4096); let low = 0, all = 0;
  for (let i = 0; i < 40; i++) { await new Promise((q) => setTimeout(q, 180)); window.tap.getFloatFrequencyData(f); f.forEach((v, k) => { const e = Number.isFinite(v) ? 10 ** (v / 10) : 0; all += e; if (k * window.tap.context.sampleRate / 8192 < 120) low += e; }); }
  return 10 * Math.log10(low / all);
});
await b.close();
const band = rows.rows.filter((r) => r.voice === 'BAND'), hit = rows.rows.filter((r) => r.voice === 'HIT'), db = (x) => 20 * Math.log10(x);
const tB = db(rows.level.BAND.target), tH = db(rows.level.HIT.target);
const show = (l) => l.slice(0, 6).map((r) => `${r.kind}/${r.peak}/${r.key} ${r.rms.toFixed(1)}dB x${r.gain.toFixed(1)} ${r.cents == null ? '' : r.cents.toFixed(0) + 'c'}`).join(' · ');
let bad = band.filter((r) => r.rms < tB - 1.5 && r.gain < rows.level.BAND.max - 0.01); ok(!bad.length, `no BAND note is quieter than its target, unless raised as far as it goes (${band.length} notes) ${show(bad)}`);
bad = band.filter((r) => r.gain > 1.001 && r.rms > tB + 1.5); ok(!bad.length, `no raised BAND note overshoots ${show(bad)}`);
const off = (l) => l.map((r) => Math.abs(r.centre)).sort((x, y) => x - y), gen = off(band.filter((r) => !r.preset));
// noise, birdsong and struck metal have no single pitch, so the sources are judged together and the presets one by one
ok(gen[gen.length >> 1] < 25 && gen[Math.floor(gen.length * 0.9)] < 60, `BAND in a key is in tune over all sources: median ${gen[gen.length >> 1].toFixed(0)} cents, 9 in 10 within ${gen[Math.floor(gen.length * 0.9)].toFixed(0)}`);
bad = band.filter((r) => r.preset && Math.abs(r.centre) > 60); ok(!bad.length, `every preset's melody is within 60 cents of its key (${band.filter((r) => r.preset).length / 3} presets) ${show(bad)}`);
bad = band.filter((r) => r.root < 160 || r.root >= 1280); ok(!bad.length, `BAND's root stays between 160 and 1280 Hz`);
bad = hit.filter((r) => r.rms < tH - 1.5 && r.gain < rows.level.HIT.max - 0.01); ok(!bad.length, `no HIT is quieter than its target, unless raised as far as it goes ${show(bad)}`);
ok(rows.mono.every((m) => !m.err && m.rms > -30), `every MONO sound plays: ${rows.mono.map((m) => `${m.sound} ${m.err || m.rms.toFixed(0) + 'dB'}`).join(' · ')}`);
ok(rows.verb.every((v) => Math.abs(v.got - v.want) < 1), `the reverb is within 1 dB of the plugin's: ${rows.verb.map((v) => `${v.f} Hz ${v.got.toFixed(1)} (${v.want})`).join(' · ')}`);
ok(rows.duck.mel > -0.5 && rows.duck.bass > 6, `a bass note ${rows.duck.bass.toFixed(0)} dB over the melody turns it down by ${(-rows.duck.mel).toFixed(1)} dB (1.0 with one compressor over everything)`);
ok(sub > -12, `GLITCH CHOIR's sub comes through FILT: ${sub.toFixed(1)} dB of the whole (it was -28 when FILT slept)`);
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(rows.rows));
console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
