// SONGS: the library of finished pieces, apart from the instrument's styles. Each pack is a group of
// songs; each song shows its tempo, length and the shape of its parts (read from its song() line).
// Picking one loads it like a preset (on the next bar while playing).
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v != null && v !== false) el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null) el.append(k.nodeType ? k : document.createTextNode(String(k)));
  return el;
};

// the parts of a song, from its song({ intro: 8, … }) line: [[name, bars], …]
export function songParts(code) {
  const m = /song\(\s*\{([^}]*)\}\s*\)/.exec(code || '');
  if (!m) return [];
  return [...m[1].matchAll(/['"]?([\w-]+)['"]?\s*:\s*(\d+)/g)].map((x) => [x[1], +x[2]]);
}
// the line under the title: what the song is
const about = (code) => {
  const lines = String(code || '').split('\n').filter((l) => /^\s*\/\//.test(l)).map((l) => l.replace(/^\s*\/\/\s?/, ''));
  const first = (lines[0] || '').split(/\s+—\s+/).slice(1).join(' — ');
  return first || lines[1] || '';
};

export function songLibrary({ packs, current, onPlay, onOpenFile, onRemove }) {
  const close = () => { box.remove(); removeEventListener('keydown', esc, true); };
  const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const row = (song) => {
    const parts = songParts(song.code), bars = parts.reduce((a, [, n]) => a + n, 0);
    const strip = h('span', { class: 'parts', 'aria-hidden': 'true' },
      ...parts.map(([name, n]) => h('i', { style: `flex-grow:${n}`, title: `${name}: ${n} bars` }, h('span', {}, name))));
    const mins = bars ? (bars * 4 * 60) / song.bpm : 0;
    const meta = `${Math.round(song.bpm)} BPM${bars ? ` · ${bars} BARS · ${Math.floor(mins / 60)}:${String(Math.round(mins % 60)).padStart(2, '0')}` : ''}`;
    return h('button', { class: `song${song.name === current ? ' on' : ''}`, onclick: () => { close(); onPlay(song); } },
      h('span', { class: 'song-top' }, h('b', {}, song.name), h('span', { class: 'dim' }, meta)),
      h('span', { class: 'song-about' }, about(song.code)),
      parts.length ? strip : null);
  };
  const sections = packs.map((p) => h('section', { class: 'pack' },
    h('div', { class: 'pack-top' }, h('b', {}, p.label), h('span', { class: 'dim' }, p.tip || ''),
      p.file ? h('button', { class: 'btn mini ghost', title: `remove the pack ${p.label}`, onclick: () => { if (confirm(`Remove the pack ${p.label}?`)) { close(); onRemove(p.id); } } }, '✕ REMOVE') : null),
    h('div', { class: 'songs' }, ...p.songs.map(row))));
  const box = h('div', { class: 'overlay library', role: 'dialog', 'aria-label': 'Songs' },
    h('div', { class: 'card wide' },
      h('div', { class: 'row' }, h('div', { class: 'brand' }, 'SONGS'), h('span', { class: 'spacer' }),
        h('button', { class: 'btn', title: 'open a pack file (.json) of songs', onclick: () => { close(); onOpenFile(); } }, 'OPEN A PACK'),
        h('a', { class: 'btn', href: 'manual/#packs', target: '_blank', rel: 'noopener', title: 'how a pack is written, with a ready prompt for an AI assistant' }, 'WRITE ONE'),
        h('button', { class: 'btn ghost', 'aria-label': 'close', onclick: close }, '✕')),
      h('p', { class: 'lead' }, 'Finished pieces, written in code. Each one plays in parts and then starts again from the top. Load one, open FULL, and change anything while it plays: every line says what it does.'),
      ...sections));
  box.addEventListener('pointerdown', (e) => { if (e.target === box) close(); });
  addEventListener('keydown', esc, true);
  document.body.append(box);
  return { close };
}
