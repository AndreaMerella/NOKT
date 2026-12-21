// LEVELS: a pop-up meter (key L, or click it to close). Hidden by default, and its audio taps exist
// only while it is open, so a closed meter costs nothing.
//   a bar per channel (post-fader peak, -48..0 dB, with a 1.5 s peak tick), then MASTER (what you hear)
//   and the limiter's gain reduction. A channel whose drive stage is fed too hot (the SUB distortion
//   fixed in archaeology.js) shows DRV in the clip colour.
// check(), every frame, watches cheaply even while the meter is closed (the master, the limiter, and the
// drive inputs only): it says how hot the master is (for the scope's colour) and lights the warning spy
// (#hot): a dot that appears and blinks only when something runs hot, and opens the meter on click.
const ORDER = ['HIT', 'SUB', 'BAND', 'GRAIN', 'PAD', 'MONO', 'RADIO'];
const FLOOR = -48, HOLD = 1500, DRIVE_HOT = 1.8;   // drive input above 1.8x full scale: heavy saturation
const dB = (x) => (x > 1e-6 ? 20 * Math.log10(x) : -120);
const peakOf = (an, buf) => { an.getFloatTimeDomainData(buf); let p = 0; for (let i = 0; i < buf.length; i++) { const a = Math.abs(buf[i]); if (a > p) p = a; } return p; };

export function levelMeter({ ctx, mixer, master, limiter, spy }) {
  const el = document.createElement('div');
  el.id = 'meter'; el.hidden = true; el.title = 'levels (key L) · click to close';
  el.setAttribute('role', 'status'); el.setAttribute('aria-label', 'levels');
  document.body.appendChild(el);
  el.addEventListener('click', () => close());

  let rows = [], sig = '', raf = 0;
  const tap = (node) => { const an = ctx.createAnalyser(); an.fftSize = 512; an.smoothingTimeConstant = 0; node.connect(an); return { an, node, buf: new Float32Array(an.fftSize) }; };
  const untap = (t) => { if (t) try { t.node.disconnect(t.an); } catch (_) {} };
  const row = (name, post, pre) => {
    const r = document.createElement('div'); r.className = 'mrow';
    r.innerHTML = `<span class="ml">${name}</span><span class="mb"><i></i><b></b></span><span class="mv"></span>`;
    el.appendChild(r);
    return { name, r, fill: r.querySelector('i'), tick: r.querySelector('b'), val: r.querySelector('.mv'), post: post && tap(post), pre: pre && tap(pre), hold: FLOOR, holdT: 0 };
  };
  const unbuild = () => { for (const x of rows) { untap(x.post); untap(x.pre); } rows = []; el.textContent = ''; };
  const build = () => {
    unbuild();
    const ids = [...mixer.strips.keys()].sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
    for (const id of ids) {
      const s = mixer.strips.get(id);
      rows.push(row(id, s.pan_, s.half ? s.trim || s.hp || s.input : null));   // pre: what goes into the drive
    }
    rows.push(row('MSTR', master, null));
    const gr = document.createElement('div'); gr.className = 'mrow mgr'; el.appendChild(gr);
    rows.gr = gr;
  };
  const signature = () => [...mixer.strips.entries()].map(([k, s]) => k + (s.pan_ ? '' : '?')).join() + mixer.strips.size;

  function draw() {
    raf = requestAnimationFrame(draw);
    const now = performance.now();
    if (signature() !== sig) { sig = signature(); build(); }
    for (const x of rows) {
      const d = Math.max(FLOOR, dB(peakOf(x.post.an, x.post.buf)));
      if (d >= x.hold || now - x.holdT > HOLD) { x.hold = d; x.holdT = now; }
      const pct = (v) => `${((v - FLOOR) / -FLOOR) * 100}%`;
      x.fill.style.width = pct(d); x.tick.style.left = pct(x.hold);
      const lvl = x.hold >= -0.2 ? 'clip' : x.hold >= -3 ? 'warn' : '';
      if (x.r.dataset.lvl !== lvl) x.r.dataset.lvl = lvl;
      const drv = x.pre && peakOf(x.pre.an, x.pre.buf) > DRIVE_HOT;
      if (drv) x.drvT = now;
      const txt = x.drvT && now - x.drvT < HOLD ? 'DRV' : x.hold <= FLOOR ? '' : x.hold.toFixed(0);
      if (x.val.textContent !== txt) { x.val.textContent = txt; x.val.classList.toggle('drv', txt === 'DRV'); }
    }
    const gr = Math.min(0, limiter.reduction || 0), t = gr < -0.5 ? `LIMIT ${gr.toFixed(1)} dB` : 'LIMIT —';
    if (rows.gr.textContent !== t) { rows.gr.textContent = t; rows.gr.dataset.lvl = gr <= -8 ? 'clip' : gr <= -4 ? 'warn' : ''; }
  }
  // ── the always-on watch: drive inputs only (two or three analysers), cheap ──
  let watch = [], wSig = '', hot = '', hotT = 0, spyT = 0;
  const rewatch = () => {
    for (const w of watch) untap(w); watch = [];
    for (const s of mixer.strips.values()) if (s.half) watch.push(tap(s.trim || s.hp || s.input));
  };
  function check(peakByte) {
    const now = performance.now();
    if (signature() !== wSig) { wSig = signature(); rewatch(); }
    const gr = limiter.reduction || 0;
    let h = gr <= -8 || peakByte >= 126 ? 'clip' : gr <= -4 || peakByte >= 114 ? 'warn' : '';
    if (h && (h === 'clip' || hot !== 'clip' || now - hotT > 600)) { hot = h; hotT = now; } else if (now - hotT > 600) hot = '';
    // the spy: master at the edge, or a drive stage fed too hot; lit 5 s after the last time, not while the meter is open
    const drv = watch.some((w) => peakOf(w.an, w.buf) > DRIVE_HOT);
    if (h === 'clip' || drv) spyT = now;
    if (spy) {
      const lit = el.hidden && spyT && now - spyT < 5000;
      if (spy.hidden === !!lit) spy.hidden = !lit;
    }
    return hot;
  }
  if (spy) spy.addEventListener('click', () => { spyT = 0; spy.hidden = true; open(); });

  function open() { if (!el.hidden) return; el.hidden = false; sig = ''; draw(); }
  function close() { if (el.hidden) return; el.hidden = true; cancelAnimationFrame(raf); unbuild(); sig = ''; }
  return { el, open, close, check, toggle: () => (el.hidden ? open() : close()), get isOpen() { return !el.hidden; } };
}
