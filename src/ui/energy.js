// The ENERGY fader: one value from 0 to 1 that you perform. Lines written with { energy: 0.6 } come in from
// there up ({ energy: [0, 0.3] } only below 0.3), the moment the fader crosses them. Marks on the track show
// where the lines of the code come in; lines that are out are dimmed in the code.
// Drag it, scroll on it, use the arrow keys when it has focus; double-click goes back to full. MIDI LEARN finds it.

// where the lines of the code come in: [{ line, lo, hi, def }] — written on the line ({ energy: 0.6 }), or named
// once and used by name: const DRUMS = { energy: 0.45 } … slices('…', { bars: 4, ...DRUMS }) or seq('SUB', kick, DRUMS)
const GATE = /\benergy\s*:\s*(\[\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\]|[\d.]+)/;
const range = (m) => { const lo = m[2] != null ? +m[2] : +m[1], hi = m[3] != null ? +m[3] : 1; return Number.isFinite(lo) && Number.isFinite(hi) ? { lo, hi } : null; };
export function gatesOf(code) {
  const lines = code.split('\n').map((l) => l.replace(/\/\/.*$/, '')), named = {}, out = [];
  lines.forEach((t, line) => {
    const d = /\bconst\s+([A-Za-z_$][\w$]*)\s*=\s*\{([^}]*)\}/.exec(t);
    const m = d && GATE.exec(d[2]);
    if (m && range(m)) { named[d[1]] = range(m); out.push({ line, ...range(m), def: true, name: d[1] }); }
  });
  const names = Object.keys(named);
  const use = names.length ? new RegExp(`(?:\\.\\.\\.|,\\s*)(${names.join('|')})\\b`) : null;
  lines.forEach((t, line) => {
    if (out.some((g) => g.line === line)) return;
    const m = GATE.exec(t), r = m && range(m);
    if (r) { out.push({ line, ...r }); return; }
    const u = use && use.exec(t);
    if (u) out.push({ line, ...named[u[1]], name: u[1] });
  });
  return out.sort((a, b) => a.line - b.line);
}

export function energyFader(node, params, { onChange } = {}) {
  node.classList.add('energy'); node.dataset.param = 'ENERGY'; node.tabIndex = 0;
  node.setAttribute('role', 'slider'); node.setAttribute('aria-label', 'ENERGY'); node.setAttribute('aria-valuemin', '0'); node.setAttribute('aria-valuemax', '1');
  const TIP = 'ENERGY: one fader for the whole track. Slide right and more layers come in, slide left and they drop out. Each mark is where a layer comes in. Drag, scroll or use the arrow keys; double-click for full. MIDI LEARN can map it.';
  node.title = TIP;
  node.innerHTML = '<span class="en-name">ENERGY</span><span class="en-track"><span class="en-fill"></span><span class="en-marks"></span><span class="en-knob"></span></span><span class="en-val"></span><span class="en-what"></span>';
  const track = node.querySelector('.en-track'), fill = node.querySelector('.en-fill'), knob = node.querySelector('.en-knob'), val = node.querySelector('.en-val'), marks = node.querySelector('.en-marks'), what = node.querySelector('.en-what');
  const draw = (v) => {
    const pc = `${(v * 100).toFixed(1)}%`;
    fill.style.width = pc; knob.style.left = pc; val.textContent = v.toFixed(2);
    node.setAttribute('aria-valuenow', v.toFixed(2));
    const on = [], off = []; let anyIn = false;
    for (const m of marks.children) {
      const inn = v >= +m.dataset.lo - 1e-6 && v <= +m.dataset.hi + 1e-6;
      m.classList.toggle('in', inn); anyIn = anyIn || inn;
      if (m.dataset.names) (inn ? on : off).push(m.dataset.names);
    }
    // the layers you hear now, and the next one the fader would bring in
    what.textContent = on.length ? on.join(' ') : (marks.children.length && !anyIn ? 'base only' : '');
    what.title = on.length || off.length ? `In: ${on.join(', ') || 'base only'}${off.length ? `. Out: ${off.join(', ')}` : ''}` : '';
    if (onChange) onChange(v);
  };
  params.on('ENERGY', draw);
  const set = (v) => params.set('ENERGY', Math.round(Math.max(0, Math.min(1, v)) * 100) / 100);
  const at = (x) => { const r = track.getBoundingClientRect(); return (x - r.left) / r.width; };
  node.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); node.focus(); node.setPointerCapture(e.pointerId); node.classList.add('drag');
    const onTrack = e.target.closest('.en-track'), x0 = e.clientX, v0 = params.get('ENERGY');
    if (onTrack) set(at(e.clientX));
    const mv = (ev) => set(onTrack ? at(ev.clientX) : v0 + ((ev.clientX - x0) / 160) * (ev.shiftKey ? 0.25 : 1));
    const up = () => { node.classList.remove('drag'); node.removeEventListener('pointermove', mv); };
    node.addEventListener('pointermove', mv); node.addEventListener('pointerup', up, { once: true }); node.addEventListener('pointercancel', up, { once: true });
  });
  node.addEventListener('wheel', (e) => { e.preventDefault(); set(params.get('ENERGY') + (e.deltaY < 0 ? 0.02 : -0.02)); }, { passive: false });
  node.addEventListener('keydown', (e) => {
    const k = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05, PageUp: 0.25, PageDown: -0.25 }[e.key];
    if (k != null) { e.preventDefault(); set(params.get('ENERGY') + k * (e.shiftKey ? 0.2 : 1)); }
    else if (e.key === 'Home') { e.preventDefault(); set(0); } else if (e.key === 'End') { e.preventDefault(); set(1); }
  });
  node.addEventListener('dblclick', () => set(1));
  draw(params.get('ENERGY'));
  return {
    // the marks: where the lines of this code come in
    marks(code) {
      const by = new Map(); marks.textContent = '';
      for (const g of gatesOf(code)) {
        const k = `${g.lo}|${g.hi}`;
        if (!by.has(k)) by.set(k, { ...g, names: new Set() });
        if (g.name) by.get(k).names.add(g.name);
      }
      for (const g of [...by.values()].sort((a, b) => a.lo - b.lo)) {
        const m = document.createElement('i'); m.dataset.lo = g.lo; m.dataset.hi = g.hi;
        const names = [...g.names].join(' ');
        if (names) m.dataset.names = names;
        m.title = `${names || 'a line'}: ${g.hi < 1 ? `plays between ${g.lo} and ${g.hi}` : `comes in at ${g.lo}`}`;
        m.style.left = `${Math.max(0, Math.min(1, g.lo)) * 100}%`;
        if (g.hi < 1) m.style.width = `${Math.max(0, Math.min(1, g.hi) - g.lo) * 100}%`;
        m.className = g.hi < 1 ? 'range' : '';
        marks.append(m);
      }
      draw(params.get('ENERGY'));
    },
  };
}
