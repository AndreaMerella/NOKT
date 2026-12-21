// NOKT links: a piece travels in the address itself, after the #, so no server is involved and nothing is uploaded.
//
//   https://nokt.live/#c=<code>&bpm=174&v=1     just the code (base64url of its UTF-8 text). Anyone can make one,
//                                               a chatbot included: write the code, base64url it, add it after #c=
//   https://nokt.live/#p=<patch>&v=1            a whole .dris patch (sound, patch cables, code, tempo), deflated, then
//                                               base64url. ⧉ LINK in the top bar makes these.
//
// v is the version of the language the code was written for. When the language changes in a way old code cannot
// follow, raise LANG_VERSION here, and openLink() can tell a link written for an older version from a current one.
// Pure module (no DOM), so Node can test it: node tests/link.test.mjs

export const LANG_VERSION = 1;
export const ORIGIN = 'https://nokt.live/';
const MAX_HASH = 64 * 1024;   // a link longer than this is not something to paste anywhere

const toB64u = (u8) => {
  let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64u = (s) => {
  const b = atob(String(s).replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '') + '==='.slice((String(s).length + 3) % 4));
  const u8 = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i); return u8;
};
async function pipe(u8, stream) {
  const out = new Response(new Blob([u8]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

/** A link that opens NOKT with this code (and tempo). Synchronous: no compression, so anyone can build the same. */
export function codeLink(code, { bpm, origin = ORIGIN } = {}) {
  let h = 'c=' + toB64u(new TextEncoder().encode(String(code)));
  if (bpm) h += '&bpm=' + Math.round(+bpm);
  return origin + '#' + h + '&v=' + LANG_VERSION;
}

/** A link that opens NOKT with this whole .dris patch. The uploaded audio of a FILE source is left out (too big). */
export async function patchLink(patch, { origin = ORIGIN } = {}) {
  const p = { ...patch }; if (p.inst && p.inst.sample) p.inst = {};
  const z = await pipe(new TextEncoder().encode(JSON.stringify(p)), new CompressionStream('deflate-raw'));
  return origin + '#p=' + toB64u(z) + '&v=' + LANG_VERSION;
}

/**
 * What a location.hash holds: null (no piece), or
 *   { kind: 'code', code, bpm, v, newer }  ·  { kind: 'patch', patch, v, newer }
 * newer: the link was written for a later version of the language than this NOKT reads.
 * Throws with a message a person can read when the link is damaged.
 */
export async function openLink(hash) {
  const h = String(hash || '').replace(/^#/, '');
  if (!/^(c|p)=/.test(h)) return null;
  if (h.length > MAX_HASH) throw new Error('this link is too long to be a NOKT piece');
  const q = new URLSearchParams(h), v = Math.max(1, Math.round(+q.get('v') || 1)), newer = v > LANG_VERSION;
  try {
    if (q.has('c')) {
      const code = new TextDecoder('utf-8', { fatal: true }).decode(fromB64u(q.get('c')));
      const bpm = +q.get('bpm');
      return { kind: 'code', code, bpm: bpm >= 40 && bpm <= 300 ? bpm : null, v, newer };
    }
    const json = new TextDecoder('utf-8', { fatal: true }).decode(await pipe(fromB64u(q.get('p')), new DecompressionStream('deflate-raw')));
    const patch = JSON.parse(json);
    if (!patch || patch.format !== 'dris') throw new Error('not a patch');
    return { kind: 'patch', patch, v, newer };
  } catch (e) {
    console.warn('NOKT link: ' + (e && e.message || e));
    throw new Error('this link is damaged: part of it may be missing — ask for it again, or for the .dris file');
  }
}
