// ● VIDEO: records a clip of the performance, the code lighting up as it plays plus the sound,
// ready to post. 9:16 (stories, reels, shorts) or 16:9. Drawn on a canvas at 30 fps; the audio is
// tapped from the master output, so the music itself is untouched.
import { tokenLines } from './editor.js';

// looks: NIGHT is the instrument's own (dark, one signal colour); SIGNAL is all NOKT orange on black, the
// patterns lighter, the sounding step black on white, and the black warms a little with each hit; DAY is
// paper white with the orange playhead.
export const LOOKS = {
  NIGHT: { bg: '#101214', fg: '#ece9e2', str: '#c9c4b8', dim: '#6a7077', line: '#22262b', tick: '#3a3f45', sig: '#ff4a00', meter: '#ff4a00', logo: 'light', pulse: null },
  SIGNAL: { bg: '#000000', fg: '#ff4a00', str: '#ffa070', dim: '#a8400f', line: '#2a0e00', tick: '#5a1c00', sig: '#ffffff', ink: '#000000', meter: '#ff4a00', logo: 'light', pulse: '#3a1000' },
  DAY: { bg: '#f2f0eb', fg: '#15171a', str: '#3b3f45', dim: '#8a8f96', line: '#dcd8d0', tick: '#b9b5ad', sig: '#ff4a00', meter: '#ff4a00', logo: 'dark', pulse: null },
};
let PAL = LOOKS.NIGHT;
const MAX_SECS = 180;
// phones: fewer frames and a lighter encode, so the recorder never starves the music
export const PHONE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const FPS = PHONE ? 24 : 30;
// phones draw the clip at 720p (the same picture, 2/3 the size): 2.25x fewer pixels a frame, so it stays smooth
const SCALE = PHONE ? 2 / 3 : 1;
const LOGOS = { light: 'brand/nokt-logo-light.svg', dark: 'brand/nokt-logo-dark.svg' };

function pickMime() {
  // H.264 + AAC first: the one MP4 that plays everywhere (iPhone, QuickTime, every social app).
  // H.264 + Opus next, then whatever MP4 or WebM the browser can write.
  const opts = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4;codecs=avc1,opus', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return opts.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
}

export function createVideo({ engine, editor, info }) {
  const mono = (getComputedStyle(document.documentElement).getPropertyValue('--mono') || 'monospace').trim();
  const logos = {};
  const logoFor = (kind) => {
    if (logos[kind]) return logos[kind];
    const im = (logos[kind] = new Image());
    im.src = LOGOS[kind];
    return im;
  };
  Object.keys(LOGOS).forEach(logoFor);   // load them all up front, so the first frame has its logo
  let rec = null;

  function start(shape = '9:16', look = 'NIGHT') {
    if (rec) return rec;
    PAL = LOOKS[look] || LOOKS.NIGHT;
    const logo = logoFor(PAL.logo);
    const tall = shape === '9:16', W = tall ? 1080 : 1920, H = tall ? 1920 : 1080;
    const cv = document.createElement('canvas'); cv.width = Math.round(W * SCALE); cv.height = Math.round(H * SCALE);
    const g = cv.getContext('2d');
    const glows = [];   // { ln, col, len, t }
    editor.onGlow = (sp) => glows.push({ ...sp, t: performance.now() });
    const td = new Uint8Array(engine.analyser.fftSize);

    // code layout: soft-wrap long lines, pick the biggest font that fits the code area
    let layout = null, laidFor = '', layerKey = null;
    const codeBox = tall ? { x: 72, y: 290, w: W - 144, h: 1140 } : { x: 90, y: 110, w: 1180, h: 860 };
    // where each line breaks into rows: at the last space that fits, so words stay whole
    const breaksOf = (text, cols) => {
      const b = [0];
      for (let pos = 0; text.length - pos > cols; ) {
        const sp = text.lastIndexOf(' ', pos + cols);
        pos = sp > pos ? sp + 1 : pos + cols;
        b.push(pos);
      }
      return b;
    };
    function lay() {
      const src = editor.value;
      if (src === laidFor && layout) return layout;
      laidFor = src;
      const lines = tokenLines(src.replace(/\s+$/, '')), texts = lines.map((l) => l.map((t) => t.text).join(''));
      // a long song never shrinks past a size you can read on a phone: it scrolls instead (see the camera below)
      const least = tall ? 24 : 20;
      for (let fs = tall ? 40 : 30; fs >= least; fs -= 2) {
        g.font = `${fs}px ${mono}`;
        const cw = g.measureText('0').width, cols = Math.max(12, Math.floor(codeBox.w / cw)), lh = fs * 1.55;
        const brk = texts.map((t) => breaksOf(t, cols)), rowOf = [];
        let rows = 0; for (const b of brk) { rowOf.push(rows); rows += b.length; }
        if (rows * lh <= codeBox.h || fs <= least) return (layout = { lines, fs, cw, cols, lh, brk, rowOf, height: rows * lh });
      }
    }
    // the code text is drawn once into its own layer and only redrawn when the code changes:
    // the glows move every frame, the letters don't
    const layerCv = document.createElement('canvas'); layerCv.width = Math.round((codeBox.w + 24) * SCALE);
    const c = layerCv.getContext('2d');
    let layerFor = null;
    function codeLayer(L, at) {
      if (layerFor === L && layerKey === laidFor) return layerCv;
      layerFor = L; layerKey = laidFor;
      layerCv.height = Math.round((Math.max(codeBox.h, L.height) + 16) * SCALE);   // the whole score; the frame shows a window of it
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, layerCv.width, layerCv.height); c.setTransform(SCALE, 0, 0, SCALE, 0, 0); c.textBaseline = 'top';
      L.lines.forEach((toks, ln) => {
        let col = 0;
        for (const t of toks) {
          c.fillStyle = t.kind === 'com' ? PAL.dim : t.kind === 'str' || t.kind === 'num' ? PAL.str : PAL.fg;
          c.font = `${t.kind === 'verb' ? '600 ' : ''}${L.fs}px ${mono}`;
          const b = L.brk[ln];
          for (let i = 0; i < t.text.length; ) {   // chunk at the row breaks
            let r = b.length - 1; while (r > 0 && b[r] > col) r--;
            const end = r + 1 < b.length ? b[r + 1] : Infinity, piece = t.text.slice(i, i + (end - col)), p = at(ln, col);
            c.fillText(piece.replace(/ $/, ''), p.x - codeBox.x + 12, p.y - codeBox.y + 8 + L.lh * 0.18);
            i += piece.length; col += piece.length;
          }
        }
      });
      return layerCv;
    }
    // the camera: when the score is taller than the frame, it follows the lines that are sounding
    let scroll = 0;
    function follow(L, now) {
      const room = L.height - codeBox.h;
      if (room <= 0) return (scroll = 0);
      let sum = 0, n = 0;
      for (const gl of glows) if (now - gl.t < 420 && gl.ln < L.rowOf.length) { sum += L.rowOf[gl.ln] * L.lh; n++; }
      if (n) { const want = Math.max(0, Math.min(room, sum / n - codeBox.h * 0.4)); scroll += (want - scroll) * 0.08; }
      return scroll;
    }
    let envMax = 0;
    const env = [];   // rolling level, one value per frame (about 4 s on screen)

    // a frame, drawn from a clean state each time: if anything in it fails, the next frame starts fresh
    // (a failure halfway used to leave the canvas clipped to the code, and the rest of the picture stood still)
    function draw() {
      g.setTransform(SCALE, 0, 0, SCALE, 0, 0); g.globalAlpha = 1;
      g.save();
      try { frame(); } finally { g.restore(); }
    }
    const pill = (x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fill(); };
    function frame() {
      const now = performance.now(), L = lay();
      g.fillStyle = PAL.bg; g.fillRect(0, 0, W, H);
      if (PAL.pulse && env.length) { g.globalAlpha = Math.min(1, env[env.length - 1] * 0.9); g.fillStyle = PAL.pulse; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
      // header: the wordmark, what's playing, tempo
      const head = info();
      if (logo.complete && logo.naturalWidth) { const lw = tall ? 300 : 260; g.drawImage(logo, tall ? 72 : W - 90 - lw, tall ? 90 : 110, lw, lw * 116 / 507); }
      g.fillStyle = PAL.fg; g.font = `600 ${tall ? 40 : 34}px ${mono}`;
      g.textBaseline = 'alphabetic';
      if (tall) { g.fillText(head.name, 72, 205); g.fillStyle = PAL.dim; g.font = `${32}px ${mono}`; g.textAlign = 'right'; g.fillText(`${head.bpm} BPM`, W - 72, 205); g.textAlign = 'left'; if (head.by) g.fillText(head.by, 72, 248); }
      else { g.fillText(head.name, 1350, 250); g.fillStyle = PAL.dim; g.font = `30px ${mono}`; g.fillText(`${head.bpm} BPM · BAR ${head.bar}`, 1350, 300); if (head.by) g.fillText(head.by, 1350, 345); }
      // code, with the glows behind it
      g.save(); g.beginPath(); g.rect(codeBox.x - 12, codeBox.y - 8, codeBox.w + 24, codeBox.h + 16); g.clip();
      g.font = `${L.fs}px ${mono}`; g.textBaseline = 'top';
      const at = (ln, col) => {
        const b = L.brk[ln] || [0]; let r = b.length - 1; while (r > 0 && b[r] > col) r--;
        return { x: codeBox.x + (col - b[r]) * L.cw, y: codeBox.y + (L.rowOf[ln] + r) * L.lh };
      };
      const sy = follow(L, now);
      for (let i = glows.length - 1; i >= 0; i--) {
        const gl = glows[i], age = (now - gl.t) / 420;
        if (age >= 1 || gl.ln >= L.rowOf.length) { glows.splice(i, 1); continue; }
        const p = at(gl.ln, gl.col); p.y -= sy;
        g.globalAlpha = (PAL.ink ? 1 : 0.85) * (1 - age); g.fillStyle = PAL.sig;
        pill(p.x - 3, p.y + L.lh * 0.08, gl.len * L.cw + 6, L.lh * 0.84, 6);
      }
      g.globalAlpha = 1;
      g.drawImage(codeLayer(L, at), 0, sy * SCALE, layerCv.width, (codeBox.h + 16) * SCALE, codeBox.x - 12, codeBox.y - 8, codeBox.w + 24, codeBox.h + 16);
      if (PAL.ink) {   // SIGNAL: the sounding step is written in black on its white chip, so it reads at a glance
        const src = laidFor.split('\n');
        g.fillStyle = PAL.ink;
        for (const gl of glows) {
          const age = (now - gl.t) / 420, text = (src[gl.ln] || '').slice(gl.col, gl.col + gl.len), p = at(gl.ln, gl.col); p.y -= sy;
          if (!text.trim()) continue;
          g.globalAlpha = 1 - age; g.font = `600 ${L.fs}px ${mono}`;
          g.fillText(text, p.x, p.y + L.lh * 0.18);
        }
        g.globalAlpha = 1;
      }
      g.restore();
      // the sound: a rolling level meter, so the rhythm reads at a glance
      engine.analyser.getByteTimeDomainData(td);
      // the hits, not the bass: energy of the sample-to-sample change, against a slowly falling ceiling
      let e = 0; for (let i = 1; i < td.length; i++) { const d = (td[i] - td[i - 1]) / 128; e += d * d; }
      e = Math.sqrt(e / td.length); envMax = Math.max(e, envMax * 0.995, 1e-4);
      env.push(Math.pow(e / envMax, 1.6)); if (env.length > 120) env.shift();
      const band = tall ? { x: 72, y: 1500, w: W - 144, h: 220 } : { x: 1350, y: 380, w: 480, h: 300 };
      const bw = band.w / 120, mid = band.y + band.h / 2;
      env.forEach((v, i) => {
        const hgt = Math.max(3, v * band.h * 0.95), x = band.x + band.w - (env.length - i) * bw;
        g.globalAlpha = 0.25 + 0.75 * (i / env.length);
        g.fillStyle = i === env.length - 1 ? PAL.fg : PAL.meter;
        g.fillRect(x + 1, mid - hgt / 2, Math.max(1, bw - 2), hgt);
      });
      g.globalAlpha = 1;
      // the bar: 16 steps
      const st = head.step % 16, sb = tall ? { x: 72, y: 1790, w: W - 144 } : { x: 1350, y: 740, w: 480 }, sw = sb.w / 16;
      for (let i = 0; i < 16; i++) { g.fillStyle = i === st ? PAL.sig : i % 4 === 0 ? PAL.tick : PAL.line; g.fillRect(sb.x + i * sw + 3, sb.y, sw - 6, 10); }
      if (head.url) { g.fillStyle = PAL.dim; g.font = `${tall ? 28 : 24}px ${mono}`; g.textBaseline = 'alphabetic'; g.fillText(head.url, tall ? 72 : 1350, tall ? 1865 : 990); }
    }

    // audio: a tap on the master output (the speakers keep their own path)
    const dest = engine.ctx.createMediaStreamDestination();
    engine.out.connect(dest);
    // frames are pushed one by one (requestFrame) where the browser can, so the clip gets exactly the frames drawn
    const vs = cv.captureStream(0), vt = vs.getVideoTracks()[0];
    const push = vt && typeof vt.requestFrame === 'function' ? () => vt.requestFrame() : null;
    const stream = new MediaStream([...(push ? vs : cv.captureStream(FPS)).getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const mime = pickMime();
    const mr = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: PHONE ? 5e6 : tall ? 8e6 : 10e6, audioBitsPerSecond: 256e3 });
    const chunks = []; mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const t0 = performance.now();
    // the clock: a worker's timer, because the browser stops animation frames (and slows the page's own timers)
    // when the window is in the background or covered — the picture then froze while the sound went on
    let last = 0, failed = 0;
    const tick = () => {
      const t = performance.now();
      if (t - last < 1000 / FPS - 4) return;
      last = t;
      try { draw(); failed = 0; } catch (e) { if (++failed === 30) console.warn('video frame:', e); }
      if (push) push();
      if ((t - t0) / 1000 > MAX_SECS && rec) rec.stop();
    };
    let worker = null, iv = 0;
    try {
      worker = new Worker(URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${Math.floor(1000 / FPS / 2)})`], { type: 'text/javascript' })));
      worker.onmessage = tick;
    } catch (_) { iv = setInterval(tick, Math.floor(1000 / FPS / 2)); }   // no workers: the page's own timer
    const stopClock = () => { if (worker) worker.terminate(); clearInterval(iv); };
    draw(); if (push) push();
    mr.start(1000);
    let resolveStop;
    const done = new Promise((r) => (resolveStop = r));
    mr.onstop = () => {
      stopClock(); editor.onGlow = null;
      try { engine.out.disconnect(dest); } catch (_) {}
      const type = (mime || 'video/webm').split(';')[0];
      resolveStop({ blob: new Blob(chunks, { type }), ext: type.includes('mp4') ? 'mp4' : 'webm', secs: (performance.now() - t0) / 1000 });
    };
    rec = { shape, look, canvas: cv, secs: () => (performance.now() - t0) / 1000, stop: () => { if (mr.state !== 'inactive') mr.stop(); rec = null; return done; }, done };
    return rec;
  }
  return { start, get active() { return rec; }, supported: !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream) };
}
