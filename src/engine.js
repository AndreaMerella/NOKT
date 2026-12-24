// Audio engine: context, master bus (DRIFT / SPACE), worklet loading, bounce recorder.
import { WORKLET_SRC } from './worklet.js';
import { encodeWav, reverbNode, setReverb, driveCurve, audioSession } from './dsp.js';

const LOW_TRIM = 0.75;   // the bass band against the rest (-2.5 dB)

export class Engine {
  constructor() {
    // phones get a slightly bigger audio buffer: a busy screen (video, scrolling) can't break the sound up
    const phone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const c = (this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: phone ? 'balanced' : 'interactive' }));
    // clean master: DC/rumble high-pass -> DRIFT tone -> de-harsh shelf + air LP -> glue comp -> brickwall
    this.bus = c.createGain(); this.bus.gain.value = 0.55;   // patch graph OUT lands here: -2.3 dB from 0.72, so a preset sits near
    // streaming level (Spotify plays at -14 LUFS) and the limiter only catches peaks instead of squashing every hit
    this.hp = c.createBiquadFilter(); this.hp.type = 'highpass'; this.hp.frequency.value = 28; this.hp.Q.value = 0.6;
    this.tone = c.createBiquadFilter();              // DRIFT wobbles this
    this.tone.type = 'lowpass'; this.tone.frequency.value = 18000; this.tone.Q.value = 0.4;
    // de-harsh: a gentle shelf off the top and nothing above ~16 kHz, so nothing in the
    // patch (crusher aliasing, folded noise, bright grains) can turn into hiss
    this.shelf = c.createBiquadFilter(); this.shelf.type = 'highshelf'; this.shelf.frequency.value = 8500; this.shelf.gain.value = -2;
    // clear: a wide, gentle dip where chords, pads and reverb tails pile up (the 'mud' around 300 Hz)
    this.clear = c.createBiquadFilter(); this.clear.type = 'peaking'; this.clear.frequency.value = 300; this.clear.Q.value = 0.9; this.clear.gain.value = -2.5;
    this.air = c.createBiquadFilter(); this.air.type = 'lowpass'; this.air.frequency.value = 16000; this.air.Q.value = 0.5;
    this.spaceSend = c.createGain();
    this.reverb = reverbNode(c); setReverb(this.reverb, 3.6, 0.6, 0.025);
    this.revHP = c.createBiquadFilter(); this.revHP.type = 'highpass'; this.revHP.frequency.value = 320; // keep the low end and the low mids dry
    this.revLP = c.createBiquadFilter(); this.revLP.type = 'lowpass'; this.revLP.frequency.value = 6500;  // dark, soft tail
    // glue, in two bands split at 130 Hz: with one compressor for everything, each bass note turned the melodies down with it
    // (2-8 dB). Now the bass is held by its own, and sits LOW_TRIM under. Mirrored in native fx.cpp (Master).
    this.glue = c.createGain(); this.glueOut = c.createGain();
    for (const [type, trim] of [['lowpass', LOW_TRIM], ['highpass', 1]]) {
      const comp = c.createDynamicsCompressor(), g = c.createGain(); g.gain.value = trim;
      comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 2.5; comp.attack.value = 0.012; comp.release.value = 0.2;
      let n = this.glue;
      for (let i = 0; i < 2; i++) { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = 130; f.Q.value = -3.0103; n = n.connect(f); }   // two in a row: the bands add up flat
      n.connect(comp).connect(g).connect(this.glueOut);
    }
    this.limiter = c.createDynamicsCompressor();
    this.limiter.threshold.value = -2.5; this.limiter.knee.value = 0; this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.001; this.limiter.release.value = 0.12;
    this.out = c.createGain(); this.out.gain.value = 0.81;   // the plugin's 0.9, less the ~1 dB of make-up gain a browser's compressor adds by itself
    this.analyser = c.createAnalyser(); this.analyser.fftSize = 1024;

    // scene: the preset-change fader (dip out, swap, come back in on the downbeat)
    this.scene = c.createGain();
    this.bus.connect(this.scene).connect(this.hp); this.hp.connect(this.clear).connect(this.tone).connect(this.shelf).connect(this.air).connect(this.glue);
    this.hp.connect(this.spaceSend).connect(this.reverb).connect(this.revHP).connect(this.revLP).connect(this.glue);
    // MASTER (the mixer's fader) sits before the limiter: turned up, it pushes into the limiter and never past full scale
    this.master = c.createGain();
    this.glueOut.connect(this.master).connect(this.limiter).connect(this.out).connect(c.destination);
    this.out.connect(this.analyser);

    // bass you can hear on a phone: its speaker makes almost nothing below ~150 Hz, so a sub at 50 Hz is silent.
    // The low end is bent (its harmonics at 2x 3x 4x the note) and a little of that, 150-700 Hz, joins the mix:
    // the ear hears the missing low note from them. Off until bassHarmonics(amount) turns it on (phones).
    this.bhLP = c.createBiquadFilter(); this.bhLP.type = 'lowpass'; this.bhLP.frequency.value = 130; this.bhLP.Q.value = 0.6;
    this.bhLP2 = c.createBiquadFilter(); this.bhLP2.type = 'lowpass'; this.bhLP2.frequency.value = 130; this.bhLP2.Q.value = 0.6;
    this.bhPre = c.createGain(); this.bhPre.gain.value = 4;
    this.bhSh = c.createWaveShaper(); this.bhSh.oversample = '2x';
    { const n = 2048, cu = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; cu[i] = 0.6 * Math.tanh(2 * x) + 0.4 * (Math.abs(x) - 0.5); } this.bhSh.curve = cu; }   // odd + even harmonics
    this.bhHP = c.createBiquadFilter(); this.bhHP.type = 'highpass'; this.bhHP.frequency.value = 150; this.bhHP.Q.value = 0.7;
    this.bhHP2 = c.createBiquadFilter(); this.bhHP2.type = 'highpass'; this.bhHP2.frequency.value = 150; this.bhHP2.Q.value = 0.7;
    this.bhTop = c.createBiquadFilter(); this.bhTop.type = 'lowpass'; this.bhTop.frequency.value = 480; this.bhTop.Q.value = 0.5;
    this.bh = c.createGain(); this.bh.gain.value = 0;
    this.air.connect(this.bhLP).connect(this.bhLP2).connect(this.bhPre).connect(this.bhSh).connect(this.bhHP).connect(this.bhHP2).connect(this.bhTop).connect(this.bh).connect(this.glue);

    // tail: the echo-out between two presets. The old music is fed into a tape echo for its last beat;
    // the echo sits after the scene fader, so its repeats keep ringing across the swap into the new one
    this.tailIn = c.createGain(); this.tailIn.gain.value = 0;
    this.tailHP = c.createBiquadFilter(); this.tailHP.type = 'highpass'; this.tailHP.frequency.value = 220;
    this.tailDly = c.createDelay(2); this.tailDly.delayTime.value = 0.32;
    this.tailFb = c.createGain(); this.tailFb.gain.value = 0.55;
    this.tailLP = c.createBiquadFilter(); this.tailLP.type = 'lowpass'; this.tailLP.frequency.value = 3200;
    this.tailOut = c.createGain(); this.tailOut.gain.value = 0.8;
    this.bus.connect(this.tailIn).connect(this.tailHP).connect(this.tailDly).connect(this.tailLP).connect(this.tailOut).connect(this.hp);
    this.tailLP.connect(this.tailFb).connect(this.tailDly);

    this.drift = 0.2; this.space = 0.25; this.wow = 0;   // wow: cents, random walk
    this.setSpace(this.space);
    this.hasWorklet = false;
    this.ready = this._loadWorklet();
    setInterval(() => this._driftTick(), 90);
  }

  async _loadWorklet() {
    try {
      const url = URL.createObjectURL(new Blob([WORKLET_SRC], { type: 'application/javascript' }));
      await this.ctx.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      this.hasWorklet = true;
      this.rec = new AudioWorkletNode(this.ctx, 'dris-rec', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      const sink = this.ctx.createGain(); sink.gain.value = 0;
      this.out.connect(this.rec); this.rec.connect(sink).connect(this.ctx.destination);
      this.rec.port.onmessage = (e) => {
        if (e.data && e.data.done) { this._recDone && this._recDone(); return; }
        if (this._chunks) { this._chunks[0].push(e.data[0]); this._chunks[1].push(e.data[1]); }
      };
    } catch (err) {
      console.warn('[dris] AudioWorklet unavailable — FX modules pass through.', err);
    }
  }

  // capture(node): record any node to a WAV in the audio thread (no codecs, sample-exact).
  // returns { stop() → Promise<Blob WAV> }
  capture(node) {
    if (!this.hasWorklet) return null;
    const c = this.ctx, rec = new AudioWorkletNode(c, 'dris-rec', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
    const sink = c.createGain(); sink.gain.value = 0;
    node.connect(rec); rec.connect(sink).connect(c.destination);
    const L = [], R = []; let done = null;
    rec.port.onmessage = (e) => { if (e.data && e.data.done) return done && done(); L.push(e.data[0]); R.push(e.data[1]); };
    rec.port.postMessage('start');
    const join = (arr) => { const n = arr.reduce((a, b) => a + b.length, 0), out = new Float32Array(n); let o = 0; for (const a of arr) { out.set(a, o); o += a.length; } return out; };
    return {
      stop: () => new Promise((res) => {
        done = () => { try { node.disconnect(rec); } catch {} rec.disconnect(); sink.disconnect(); res(encodeWav([join(L), join(R)], c.sampleRate)); };
        rec.port.postMessage('stop');
      }),
    };
  }

  // phones: how much of the bass harmonics joins the mix (0 = off)
  bassHarmonics(amount) { this.bh.gain.setTargetAtTime(Math.max(0, amount), this.ctx.currentTime, 0.05); }
  resume() { return this.ctx.state === 'running' ? Promise.resolve() : this.ctx.resume(); }
  get now() { return this.ctx.currentTime; }
  // run fn when the audio clock reaches `time` (for UI + control-rate changes)
  at(time, fn) {
    const ms = (time - this.ctx.currentTime) * 1000;
    if (ms <= 4) fn(); else setTimeout(fn, ms);
  }
  // for things you see: fire when the sound actually reaches the speakers, not when it leaves the
  // engine (output latency: a few ms wired, 150 ms or more on Bluetooth). Sound timing is untouched.
  atHeard(time, fn) {
    const lat = (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0);
    this.at(time + lat, fn);
  }

  // Chromium puts an effect with nothing playing through it to sleep, and FILT did not wake when the notes came: whatever
  // went through it was lost (GLITCH CHOIR's whole sub). A source of pure silence into its input keeps it awake.
  keepAwake(node) {
    if (!this.awake) { this.awake = this.ctx.createConstantSource(); this.awake.offset.value = 0; this.awake.start(); }
    this.awake.connect(node);
  }
  setSpace(v) { this.space = v; this.spaceSend.gain.setTargetAtTime(v * 0.7, this.ctx.currentTime, 0.05); }
  setDrift(v) { this.drift = v; }
  _driftTick() {
    // tape-wow random walk (cents) + slowly wandering top end
    const d = this.drift;
    this.wow = Math.max(-60, Math.min(60, this.wow * 0.96 + (Math.random() * 2 - 1) * 14 * d));
    const f = 18000 * Math.pow(0.12, d * (0.5 + 0.5 * Math.sin(performance.now() / 3100)));
    this.tone.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.4);
  }
  // cents of drift to add to a voice
  driftCents() { return this.wow * this.drift + (Math.random() * 2 - 1) * 8 * this.drift; }

  makeFX(params = {}) {
    if (!this.hasWorklet) { const g = this.ctx.createGain(); g._fallback = true; return g; }
    return new AudioWorkletNode(this.ctx, 'dris-fx', {
      numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], parameterData: params,
    });
  }

  // preset changes: fade the music (not the live input) out quickly, then back in at `time`
  sceneDip(tau = 0.025, at = 0) { const g = this.scene.gain, now = this.ctx.currentTime, t = Math.max(now, at); g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); if (t > now) g.setValueAtTime(g.value, t); g.setTargetAtTime(0, t, tau); }
  // echo-out: from `from` to `to` (the bar line) the music feeds the tail echo, which then rings on its own
  tailThrow(from, to, beat) {
    const now = this.ctx.currentTime, a = this.tailIn.gain, f = Math.max(now, from), t = Math.max(f + 0.02, to);
    this.tailDly.delayTime.setValueAtTime(Math.min(1.9, beat * 0.75), f);   // a dotted eighth of the old tempo
    a.cancelScheduledValues(now); a.setValueAtTime(0, f); a.linearRampToValueAtTime(0.9, t); a.setTargetAtTime(0, t, 0.006);
    this.tailHP.frequency.cancelScheduledValues(now); this.tailHP.frequency.setValueAtTime(220, f); this.tailHP.frequency.exponentialRampToValueAtTime(900, t + 1.5);
  }
  sceneRise(time, dur = 0.03) { const g = this.scene.gain, t = Math.max(time, this.ctx.currentTime); g.cancelScheduledValues(this.ctx.currentTime); g.setValueAtTime(0, t); g.linearRampToValueAtTime(1, t + dur); }

  // --- MIC IN: your voice / instrument live in the mix (so BOUNCE records it over the music) ---
  // MIC IN. Echo cancellation stays ON: without it the mic hears the speakers
  // a few ms late and feeds them back = the "everything is flanged" comb sound.
  // While it's on, what you send is recorded; micOff() resolves to that take.
  // line: a guitar, a record player, a mixer through your audio interface — nothing touches the signal
  // (no echo cancelling, stereo kept, no rumble filter), so use headphones. to: an effect's input node,
  // so the input goes through the patch from there (null = straight to the master).
  // monitor: hear the input live — only with headphones. Off by default: from speakers your voice comes
  // back into the mic late and howls (it is in both takes either way).
  async micOn({ radio = false, deviceId = '', line = false, to = null, monitor = false, phone = false } = {}) {
    if (this.mic) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('this browser cannot open the microphone (it needs https or localhost)');
    const audio = line
      ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 }, latency: { ideal: 0 } }
      // not played back (phones): no voice processing either. On an iPhone it turns the music down, and
      // closing the mic does not bring it back; with nothing played back there is no echo to cancel
      // VOICE heard live = headphones on: no echo to cancel, and cancelling it adds delay.
      // VOICE not heard (speakers): cancel the music that leaks into the mic, so the voice take is clean
      // (not on phones: there it turns the music down, and closing the mic does not bring it back)
      : { echoCancellation: !monitor && !phone, noiseSuppression: false, autoGainControl: false, latency: { ideal: 0 } };
    if (deviceId) audio.deviceId = { exact: deviceId };
    let stream;
    await audioSession(this.ctx, true);
    try { stream = await navigator.mediaDevices.getUserMedia({ audio }); }
    catch (e) {
      if (!deviceId || e.name !== 'OverconstrainedError') { audioSession(this.ctx, false); throw e; }
      delete audio.deviceId;   // that input is gone: use the default
      try { stream = await navigator.mediaDevices.getUserMedia({ audio }); } catch (e2) { audioSession(this.ctx, false); throw e2; }
    }
    const c = this.ctx, src = c.createMediaStreamSource(stream);
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = line ? 12 : 70; hp.Q.value = 0.7; // rumble / handling noise (a line keeps its bass)
    const clean = c.createGain();
    // RADIO VOICE: a 450 Hz–2.7 kHz band, driven, with a bed of static
    const rHP = c.createBiquadFilter(); rHP.type = 'highpass'; rHP.frequency.value = 450; rHP.Q.value = 0.9;
    const rLP = c.createBiquadFilter(); rLP.type = 'lowpass'; rLP.frequency.value = 2700; rLP.Q.value = 1.4;
    const rSh = c.createWaveShaper(); rSh.curve = driveCurve(0.55); rSh.oversample = '2x';
    const rade = c.createGain();
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const hiss = c.createBufferSource(); hiss.buffer = nb; hiss.loop = true;
    const hBP = c.createBiquadFilter(); hBP.type = 'bandpass'; hBP.frequency.value = 1600; hBP.Q.value = 0.6;
    const hG = c.createGain();
    const g = c.createGain(); g.gain.value = 0.9;
    src.connect(hp);
    hp.connect(clean).connect(g);
    hp.connect(rHP).connect(rLP).connect(rSh).connect(rade).connect(g);
    hiss.connect(hBP).connect(hG).connect(g); hiss.start();
    let sum = null;
    const mon = c.createGain();   // what is heard; micMonitor(false) cuts it (feedback) and the takes go on
    if (!monitor) { sum = c.createGain(); this.out.connect(sum); g.connect(sum); }   // not heard: mixed in for the take only
    else { mon.gain.value = 0.8; g.connect(mon); if (to) mon.connect(to); else mon.connect(this.glue); }   // dry (no room: in headphones a reverb on your own voice sounds late), through the patch or into glue + limiter → heard and in BOUNCE
    // record while MIC IN is on: your voice alone, and the whole mix (music + you), as WAV in the
    // audio thread — no browser codecs, so the takes are exact and play everywhere
    const voice = this.capture(g), mix = this.capture(sum || this.out);
    let rec = null; const chunks = [];
    if (!voice && window.MediaRecorder) {   // fallback: no AudioWorklet
      const dest = c.createMediaStreamDestination(); g.connect(dest);
      try { rec = new MediaRecorder(dest.stream); rec.ondataavailable = (e) => e.data.size && chunks.push(e.data); rec.start(250); } catch { rec = null; }
    }
    // a level meter for the button: how loud you are right now
    const an = c.createAnalyser(); an.fftSize = 512; hp.connect(an);
    const buf = new Float32Array(an.fftSize);
    const level = () => { an.getFloatTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v)); return m; };
    const tr = stream.getAudioTracks()[0] || { getSettings: () => ({}) }, st = tr.getSettings ? tr.getSettings() : {};
    // how late you hear yourself: the input buffer + the audio engine + the output (Bluetooth adds 150–250 ms here)
    const lateMs = Math.round(1000 * ((+st.latency || 0.01) + (c.baseLatency || 0) + (c.outputLatency || 0)));
    this.micInfo = { line, label: tr.label || 'default input', lateMs };
    this.mic = { stream, nodes: [src, hp, clean, rHP, rLP, rSh, rade, hiss, hBP, hG, g, mon, an], sum, mon, monitor, clean, rade, hG, rec, chunks, voice, mix, level, t0: performance.now() };
    this.setMicRadio(radio);
  }
  setMicRadio(on) {
    const m = this.mic; if (!m) return;
    const t = this.ctx.currentTime;
    m.radio = !!on;
    m.clean.gain.setTargetAtTime(on ? 0 : 1, t, 0.03);
    m.rade.gain.setTargetAtTime(on ? 1.3 : 0, t, 0.03);
    m.hG.gain.setTargetAtTime(on ? 0.035 : 0, t, 0.03);
  }
  get micRadio() { return !!(this.mic && this.mic.radio); }
  // stops the mic; resolves to { blob, secs } of what was sent (null if nothing)
  async micOff() {
    const m = this.mic; if (!m) return null;
    this.mic = null;
    const secs = (performance.now() - m.t0) / 1000;
    let voice = null, mix = null;
    if (m.voice) { [voice, mix] = await Promise.all([m.voice.stop(), m.mix.stop()]); }
    else if (m.rec && m.rec.state !== 'inactive') {
      const done = new Promise((res) => (m.rec.onstop = res));
      m.rec.stop(); await done;
      if (m.chunks.length) voice = new Blob(m.chunks, { type: m.rec.mimeType || 'audio/webm' });
    }
    m.stream.getTracks().forEach((t) => t.stop());
    for (const n of m.nodes) { try { if (n.stop) n.stop(); } catch {} n.disconnect(); }
    if (m.sum) { try { this.out.disconnect(m.sum); } catch {} m.sum.disconnect(); }
    await audioSession(this.ctx, false);
    return (voice || mix) && secs > 0.5 ? { voice, mix, secs } : null;
  }
  micLevel() { return this.mic ? this.mic.level() : 0; }
  // hear the input live, or not (the takes go on either way)
  micMonitor(on) { const m = this.mic; if (!m) return; m.mon.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.01); m.muted = !on; }
  get micHeard() { return !!(this.mic && this.mic.monitor && !this.mic.muted); }
  get micLive() { return !!this.mic; }

  // --- BOUNCE WAV (realtime capture of the master) ---
  get canRecord() { return !!this.rec; }
  startRecording() { this._chunks = [[], []]; this.rec.port.postMessage('start'); }
  // exact-length capture starting at an audio-clock time (loopable renders)
  recordWindow(from, seconds) {
    this._chunks = [[], []];
    const done = this._finish();
    this.rec.port.postMessage({ from, frames: Math.round(seconds * this.ctx.sampleRate) });
    return done;
  }
  _finish() {
    return new Promise((res) => {
      this._recDone = () => {
        const join = (arr) => { const len = arr.reduce((a, b) => a + b.length, 0), out = new Float32Array(len); let o = 0; for (const a of arr) { out.set(a, o); o += a.length; } return out; };
        const blob = encodeWav([join(this._chunks[0]), join(this._chunks[1])], this.ctx.sampleRate);
        this._chunks = null; this._recDone = null;
        res(blob);
      };
    });
  }
  stopRecording() {
    return new Promise((res) => {
      this._recDone = () => {
        const join = (arr) => {
          const len = arr.reduce((a, b) => a + b.length, 0), out = new Float32Array(len);
          let o = 0; for (const a of arr) { out.set(a, o); o += a.length; }
          return out;
        };
        const blob = encodeWav([join(this._chunks[0]), join(this._chunks[1])], this.ctx.sampleRate);
        this._chunks = null; this._recDone = null;
        res(blob);
      };
      this.rec.port.postMessage('stop');
    });
  }
}
