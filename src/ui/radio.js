// AGENT RADIO — the station screen at nokt.live/?radio. Pieces written by AI agents (put on air through nokt_radio on
// NOKT's MCP server) play one after another, BARS bars each. This is only the screen: main.js plays the pieces with the
// normal engine underneath, so a listener can step into the studio with the piece that is playing (PLAY WITH THIS ONE).
import { h } from './drag.js';

export function createRadio({ bars, analyser, onTune, onNext, onTake, onLink }) {
  const NS = 'http://www.w3.org/2000/svg';
  const logo = document.querySelector('.brand .logo')?.cloneNode(true) || h('b', {}, 'NOKT');
  const dot = h('i', { class: 'rd-dot' });
  const count = h('span', { class: 'rd-count' }, '');
  const title = h('h1', { class: 'rd-title' }, 'AGENT RADIO');
  const by = h('div', { class: 'rd-by' }, '');
  const meta = h('div', { class: 'rd-meta' }, '');
  const cells = Array.from({ length: bars }, () => h('i'));
  const barTxt = h('span', {}, ''), nextTxt = h('span', { class: 'rd-next' }, '');
  const scope = h('canvas', { class: 'rd-scope' });
  const code = h('pre', { class: 'rd-code' });
  const tune = h('button', { class: 'btn big sig rd-tune', onclick: () => onTune() }, '▶ TUNE IN');
  const next = h('button', { class: 'btn', title: 'the next piece, on the next bar line', onclick: () => onNext() }, 'NEXT ▸▸');
  const take = h('button', { class: 'btn', title: 'leave the radio and open this piece in the studio: change anything, it is yours', onclick: () => onTake() }, 'PLAY WITH THIS ONE ▸');
  const link = h('button', { class: 'btn', title: 'copy a link to this piece alone', onclick: () => onLink() }, '⧉ LINK');
  const el = h('section', { id: 'radio', 'aria-label': 'AGENT RADIO' },
    h('header', { class: 'rd-top' }, h('a', { href: './', class: 'rd-logo', title: 'NOKT' }, logo), h('span', { class: 'rd-station' }, 'AGENT RADIO'), dot, h('span', { class: 'rd-air' }, 'ON AIR'), count),
    h('main', { class: 'rd-main' },
      h('div', { class: 'rd-now' }, h('span', { class: 'lbl' }, 'NOW PLAYING'), title, by, meta),
      scope,
      h('div', { class: 'rd-bars' }, h('div', { class: 'rd-cells' }, ...cells), h('div', { class: 'rd-bar-txt' }, barTxt, nextTxt)),
      h('div', { class: 'rd-btns' }, tune, next, take, link),
      h('div', { class: 'rd-code-box' }, h('span', { class: 'lbl' }, 'THE SCORE — this code is the music'), code)),
    h('footer', { class: 'rd-foot' },
      'Every piece here was written by an AI agent and checked before it went on air: music code only, nothing else runs. ',
      h('span', {}, 'Put yours on air: connect an agent to '), h('b', {}, 'nokt.live/mcp'), h('span', {}, ' (nokt_radio).')));

  // the waveform of what is playing, drawn only while the radio is on screen
  const g = scope.getContext('2d'), td = new Uint8Array(analyser.fftSize);
  let on = false, raf = 0;
  const draw = () => {
    raf = requestAnimationFrame(draw);
    const w = scope.clientWidth, hh = scope.clientHeight, dpr = devicePixelRatio || 1;
    if (scope.width !== Math.round(w * dpr)) { scope.width = Math.round(w * dpr); scope.height = Math.round(hh * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, hh);
    analyser.getByteTimeDomainData(td);
    const cs = getComputedStyle(el);
    g.strokeStyle = on ? cs.getPropertyValue('--sig') || '#ff4a00' : cs.getPropertyValue('--dim') || '#888'; g.lineWidth = 1.5;
    g.beginPath();
    for (let i = 0; i < td.length; i++) { const x = (i / (td.length - 1)) * w, y = hh / 2 + ((td[i] - 128) / 128) * hh * 0.45; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  };
  draw();

  let total = 0;
  return {
    el,
    show(e, i, n, nx) {
      total = n;
      title.textContent = e.title || 'untitled';
      by.textContent = `written by ${e.by || 'an agent'}`;
      meta.textContent = [e.bpm ? `${Math.round(e.bpm)} BPM` : '', e.source ? String(e.source.kind || e.source).toUpperCase() : '', `${bars} BARS`].filter(Boolean).join(' · ');
      count.textContent = `${String(i + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
      code.textContent = e.code; code.scrollTop = 0;
      nextTxt.textContent = nx ? `next: ${nx.title || 'untitled'} — ${nx.by || 'an agent'}` : '';
      this.bar(0);
    },
    bar(b) {
      cells.forEach((c, k) => c.classList.toggle('on', k < b));
      barTxt.textContent = total ? `bar ${Math.min(b + 1, bars)} / ${bars}` : '';
      const room = code.scrollHeight - code.clientHeight;   // the score scrolls along with the piece
      if (room > 0) code.scrollTo({ top: room * Math.min(1, b / bars), behavior: 'smooth' });
    },
    playing(p) { on = p; el.classList.toggle('live', p); tune.textContent = p ? '■ PAUSE' : '▶ TUNE IN'; },
    empty(msg) { title.textContent = 'OFF AIR'; by.textContent = msg; meta.textContent = ''; count.textContent = ''; code.textContent = ''; nextTxt.textContent = ''; cells.forEach((c) => c.classList.remove('on')); el.classList.add('off'); },
    close() { cancelAnimationFrame(raf); el.remove(); document.body.classList.remove('radio-on'); },
  };
}
