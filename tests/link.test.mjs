// NOKT links: node tests/link.test.mjs  (exits 1 on any failure)
import { codeLink, patchLink, openLink, LANG_VERSION } from '../src/link.js';
let failed = 0;
const ok = (name, cond, got) => { if (!cond) failed++; console.log((cond ? 'ok  ' : 'FAIL') + ' ' + name + (cond ? '' : '\n   got ' + JSON.stringify(got))); };
const hash = (url) => url.slice(url.indexOf('#'));

const code = "bpm(174)\nsource('jungle', 2)\nslices('0 1 2 3 | 4 5 6 7', { bars: 1 })\nchords('Am9 Fmaj7') // à è — 雨";
let L = await openLink(hash(codeLink(code, { bpm: 170 })));
ok('code link: the code comes back exactly (accents, CJK, newlines)', L && L.kind === 'code' && L.code === code, L);
ok('code link: tempo and language version', L.bpm === 170 && L.v === LANG_VERSION && !L.newer, L);
ok('code link starts at nokt.live/#c=', codeLink('x').startsWith('https://nokt.live/#c='), codeLink('x'));
// built by hand, as a chatbot would: base64url of the text, no tempo, no version
const byHand = '#c=' + Buffer.from("seq('HIT', 'x . x .')").toString('base64url');
L = await openLink(byHand);
ok('a hand-made link (no bpm, no v) opens as language v1', L.code === "seq('HIT', 'x . x .')" && L.bpm === null && L.v === 1, L);
ok('plain base64 (+ / =) is read too', (await openLink('#c=' + Buffer.from('ab?>~').toString('base64'))).code === 'ab?>~');

const patch = { format: 'dris', version: 1, bpm: 92, code: "chords('Cmaj9')", graph: { cables: [['HIT', 'DLY']] }, inst: { source: { kind: 'rain', seed: 3 } } };
L = await openLink(hash(await patchLink(patch)));
ok('patch link: the whole patch comes back', L.kind === 'patch' && JSON.stringify(L.patch) === JSON.stringify(patch), L);
L = await openLink(hash(await patchLink({ ...patch, inst: { sample: 'x'.repeat(1e6) } })));
ok('patch link leaves out an uploaded sample', L.patch.inst && !L.patch.inst.sample, L.patch.inst);

ok('newer language flagged', (await openLink('#c=eA&v=' + (LANG_VERSION + 1))).newer === true);
ok('no piece in the hash: null', (await openLink('')) === null && (await openLink('#theme=night')) === null);
for (const [name, h] of [['cut-off patch', hash(await patchLink(patch)).slice(0, 30)], ['not UTF-8', '#c=' + Buffer.from([0xff, 0xfe]).toString('base64url')], ['not a patch', '#p=' + 'q1YqSi0uyclXslIqLs1N']]) {
  let msg = ''; try { await openLink(h); } catch (e) { msg = e.message; }
  ok('damaged (' + name + '): a readable error', /damaged/.test(msg), msg);
}
if (failed) { console.log(failed + ' failed'); process.exit(1); } else console.log('all passed');
