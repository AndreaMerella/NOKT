// The step strip: put the cursor inside a pattern (seq, p, slices) and its steps appear under the line as cells.
// Click a cell to put a hit there or take it away; drag across cells to paint; Shift+click accents.
// The pens on the left choose what a click writes (x X for seq · k s h # for slices, # = that step's own slice).
// ×2 splits every step in two (a finer grid, same groove); ½ joins them back when every second step is empty.
// Every change rewrites the code itself, so the text stays the truth and ▶ RUN / LIVE TYPING work as always.
const CALLS = { seq: 1, p: 1, slices: 0 };   // which argument is the pattern
const REST = /^[.\-~_]$/;
const PENS = { seq: ['x', 'X'], slices: ['k', 's', 'h', '#'] };
const PEN_TIPS = { x: 'a hit', X: 'an accented hit', k: 'the kick NOKT found in the source', s: 'the snare it found', h: 'the hat it found', '#': "the step's own slice of the break (0 1 2 …)" };

// the pattern string the cursor is in, if it is one: { from, to (the content, without quotes), src, call }
export function patternAt(v, at) {
  const ls = v.lastIndexOf('\n', at - 1) + 1, le = v.indexOf('\n', at) < 0 ? v.length : v.indexOf('\n', at), line = v.slice(ls, le);
  let lit = null;
  for (const m of line.matchAll(/(['"`])((?:(?!\1)[^\\\n]|\\.)*)\1/g)) {
    const from = ls + m.index + 1, to = from + m[2].length;
    if (at >= from && at <= to) { lit = { from, to, src: m[2] }; break; }
  }
  if (!lit) return null;
  // the call it belongs to, and which argument it is
  let depth = 0, q = null, commas = 0, name = '';
  for (let i = lit.from - 2; i >= 0 && i > lit.from - 800; i--) {
    const c = v[i];
    if (q) { if (c === q && v[i - 1] !== '\\') q = null; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === ')' || c === ']' || c === '}') depth++;
    else if (c === '[' || c === '{') { if (depth === 0) return null; depth--; }
    else if (c === '(') { if (depth === 0) { name = (/([A-Za-z_]\w*)\s*$/.exec(v.slice(Math.max(0, i - 30), i)) || [])[1] || ''; break; } depth--; }
    else if (c === ',' && depth === 0) commas++;
  }
  const call = name === 'p' ? 'seq' : name;
  if (CALLS[name] == null || CALLS[name] !== commas) return null;
  return { ...lit, call };
}

// the top-level steps of a pattern: [{ text, start, len, bar (a | before it) }]
export function cellsOf(src) {
  const out = []; let i = 0, bar = false;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '|') { bar = true; i++; continue; }
    const start = i;
    if (c === '[' || c === '<') {
      let d = 0;
      for (; i < src.length; i++) { if (src[i] === '[' || src[i] === '<') d++; else if (src[i] === ']' || src[i] === '>') { d--; if (!d) { i++; break; } } }
    } else {
      while (i < src.length && !/[\s|[\]<>]/.test(src[i])) { if (src[i] === '(') { while (i < src.length && src[i] !== ')') i++; } i++; }
    }
    out.push({ text: src.slice(start, i), start, len: i - start, bar });
    bar = false;
  }
  return out;
}

const kindOf = (t) => (REST.test(t) ? 'rest' : /^[\[<]/.test(t) ? 'group' : /^X|^[KSH]/.test(t) ? 'acc' : 'hit');
const label = (t) => (REST.test(t) ? '' : /^[xXo]$/.test(t) ? '●' : t.length > 3 ? t.slice(0, 2) + '…' : t);
const ACC = { x: 'X', X: 'x', k: 'K', K: 'k', s: 'S', S: 's', h: 'H', H: 'h' };

export class StepStrip {
  constructor(editor) {
    this.ed = editor;
    this.pen = { seq: 'x', slices: 'k' };
    this.el = document.createElement('div'); this.el.className = 'step-strip'; this.el.hidden = true;
    this.el.setAttribute('role', 'group'); this.el.setAttribute('aria-label', 'pattern steps');
    editor.ta.after(this.el);
    this.el.addEventListener('pointerdown', (e) => e.preventDefault());   // the cursor stays in the code
    this.cur = null; this.paint = null;
    window.addEventListener('pointerup', () => { if (this.paint) { this.paint = null; this._commit(); } });
  }
  // the cursor moved or the code changed
  update() {
    const ta = this.ed.ta;
    if (this.paint) return;
    const at = ta.selectionStart;
    const pat = document.activeElement === ta && ta.selectionEnd === at ? patternAt(ta.value, at) : null;
    if (!pat) { this.hide(); return; }
    this.cur = pat; this.cells = cellsOf(pat.src);
    this._render(); this._place();
  }
  hide() { this.el.hidden = true; this.cur = null; this.ed.root.classList.remove('stepping'); }
  get visible() { return !this.el.hidden; }
  // the playhead: light the cell whose step is sounding
  pulse(src, start) {
    if (!this.cur || this.el.hidden || src !== this.cur.src) return;
    const i = this.cells.findIndex((c) => start >= c.start && start < c.start + c.len);
    const el = this.cellEls && this.cellEls[i]; if (!el) return;
    el.classList.remove('now'); void el.offsetWidth; el.classList.add('now');
  }
  _render() {
    const { call } = this.cur, el = this.el;
    el.textContent = '';
    const pens = document.createElement('div'); pens.className = 'pens';
    for (const p of PENS[call]) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = p; b.title = `click a step to write ${PEN_TIPS[p]}`;
      b.className = p === this.pen[call] ? 'on' : '';
      b.addEventListener('click', () => { this.pen[call] = p; this._render(); });
      pens.append(b);
    }
    const row = document.createElement('div'); row.className = 'cells';
    const n = this.cells.length, beat = n % 16 === 0 ? 4 : n % 4 === 0 ? n / 4 : 0;
    this.cellEls = this.cells.map((c, i) => {
      const b = document.createElement('span');
      b.className = `cell ${kindOf(c.text)}${c.bar ? ' bar' : ''}${beat && i % beat === 0 ? ' beat' : ''}`;
      b.textContent = label(c.text); b.title = c.text;
      b.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; this._down(i, e); });
      b.addEventListener('pointerenter', () => { if (this.paint) this._set(i, this.paint.to); });
      row.append(b);
      return b;
    });
    const tools = document.createElement('div'); tools.className = 'pens tools';
    const half = n > 1 && n % 2 === 0 && this.cells.every((c, i) => i % 2 === 0 || REST.test(c.text));
    for (const [t, tip, fn, on] of [['×2', 'split every step in two: a finer grid, the same groove', () => this._double(), n <= 64], ['½', 'join the steps back in pairs (every second step is empty)', () => this._half(), half]]) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.title = tip; b.disabled = !on;
      b.addEventListener('click', fn); tools.append(b);
    }
    el.append(pens, row, tools);
    el.hidden = false; this.ed.root.classList.add('stepping');
  }
  _place() {
    const ed = this.ed, ta = ed.ta, v = ta.value, cs = getComputedStyle(ta);
    const lh = parseFloat(cs.lineHeight) || 19, ch = ed.charW();
    const ls = v.lastIndexOf('\n', this.cur.from - 1) + 1, ln = v.slice(0, this.cur.from).split('\n').length - 1;
    const col = this.cur.from - ls;
    const top = parseFloat(cs.paddingTop) + (ln + 1) * lh - ta.scrollTop + 3;
    const w = this.el.offsetWidth, room = ed.root.clientWidth - 8;
    const left = Math.max(4, Math.min(parseFloat(cs.paddingLeft) + ta.offsetLeft + col * ch - ta.scrollLeft - 4, room - w));
    this.el.style.top = `${top}px`; this.el.style.left = `${left}px`;
  }
  _down(i, e) {
    const c = this.cells[i], call = this.cur.call, pen = this.pen[call];
    let to;
    if (e.shiftKey) to = REST.test(c.text) ? (pen === '#' ? 'X' : (ACC[pen] || pen)) : c.text.replace(/^[xXkKsShH]/, (m) => ACC[m]);
    else {
      const same = pen === '#' ? /^-?\d/.test(c.text) : c.text[0] && c.text[0].toLowerCase() === pen.toLowerCase();
      to = REST.test(c.text) || !same ? null : '.';
    }
    this.paint = { to, pen };
    this._set(i, to);
  }
  // write one cell (to: text, or null = the pen)
  _set(i, to) {
    const c = this.cells[i]; if (!c) return;
    const pen = this.paint ? this.paint.pen : this.pen[this.cur.call];
    const txt = to ?? (pen === '#' ? String(i) : pen);
    if (c.text === txt) return;
    this.cells[i] = { ...c, text: txt };
    const el = this.cellEls[i]; el.textContent = label(txt); el.title = txt;
    el.className = el.className.replace(/\b(rest|hit|acc|group)\b/, kindOf(txt));
    this.dirty = true;
    if (!this.paint) this._commit();
  }
  _rebuild(cells) {
    // keep the spacing and the | of the original: replace each step in place, from the end
    let s = this.cur.src;
    if (cells.length === this.cells.length && cells === this.cells) {
      const orig = cellsOf(s);
      for (let i = orig.length - 1; i >= 0; i--) s = s.slice(0, orig[i].start) + cells[i].text + s.slice(orig[i].start + orig[i].len);
      return s;
    }
    return cells.map((c) => (c.bar ? '| ' : '') + c.text).join(' ');
  }
  _commit(src) {
    if (!this.cur || (!this.dirty && src == null)) return;
    this.dirty = false;
    const next = src ?? this._rebuild(this.cells);
    const { from, to } = this.cur, ta = this.ed.ta;
    if (next === ta.value.slice(from, to)) return;
    ta.focus(); ta.setSelectionRange(from, to);
    if (!document.execCommand || !document.execCommand('insertText', false, next)) { ta.setRangeText(next, from, to, 'end'); ta.dispatchEvent(new Event('input')); }
    ta.setSelectionRange(from + Math.min(1, next.length), from + Math.min(1, next.length));
    this.update();
    if (this.ed.onStep) this.ed.onStep(ta.value);
  }
  _double() {
    const out = [];
    this.cells.forEach((c) => { out.push({ ...c }, { text: '.', bar: false }); });
    this._commit(this._spaced(out));
  }
  _half() { this._commit(this._spaced(this.cells.filter((c, i) => i % 2 === 0))); }
  // a fresh layout: | every 4 steps when the steps fill bars of 16, else as it was
  _spaced(cells) {
    const n = cells.length;
    if (n % 16 === 0) return cells.map((c, i) => (i && i % 4 === 0 ? '| ' : '') + c.text).join(' ');
    return cells.map((c) => (c.bar ? '| ' : '') + c.text).join(' ');
  }
}
