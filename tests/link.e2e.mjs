// NOKT links in the real app (Playwright): a first visit, a returning user, ⧉ LINK, a pasted link, a damaged one.
//   python3 -m http.server 8766   then   node tests/link.e2e.mjs [http://localhost:8766/]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? '✅' : '❌'} ${n}${d ? '  — ' + d : ''}`); };
const B = process.argv[2] || 'http://localhost:8766/';
const code = "// from a link\nbpm(150)\nsource('rain', 3)\nseq('HIT', 'x . x . | x . . x')\nchords('Am9 Fmaj7')";
const link = B + '#c=' + Buffer.from(code).toString('base64url') + '&bpm=172&v=1';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const state = (p) => p.evaluate(() => ({ code: document.querySelector('#editor textarea')?.value, hash: location.hash, welcome: !!document.querySelector('.overlay.welcome'), log: [...document.querySelectorAll('#console div')].map(d => d.textContent).slice(-4), bpm: document.querySelector('#bpm, #bpm-val, .bpm')?.textContent || document.querySelector('#bpm')?.value }));
// 1. a first-time visitor opens a code link
{
  const ctx = await b.newContext({ permissions: ['clipboard-read', 'clipboard-write'] }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(link); await p.waitForTimeout(4000);
  const s = await state(p);
  check('first visit: the code from the link is in the editor', s.code === code, (s.code || '').slice(0, 40));
  check('no welcome card over the piece', !s.welcome);
  check('the link is taken out of the address (a reload keeps your edits)', s.hash === '', s.hash);
  check('the log says how to hear it', s.log.some(l => /a piece from a link/.test(l)), s.log.join(' | '));
  await p.click('#play'); await p.waitForTimeout(2500);
  const playing = await p.evaluate(() => document.querySelector('#play').classList.contains('on'));
  check('PLAY plays it', playing);
  check('no errors', !errs.length && !s.log.some(l => /^✗/.test(l)), errs.join(' | '));
  // 2. ⧉ LINK copies a link that opens this piece in another tab
  await p.click('#link'); await p.waitForTimeout(800);
  const copied = await p.evaluate(() => navigator.clipboard.readText());
  check('⧉ LINK copies a nokt.live/#p= link', /^https:\/\/nokt\.live\/#p=[A-Za-z0-9_-]+&v=1$/.test(copied), copied.slice(0, 50) + '… ' + copied.length);
  const p2 = await (await b.newContext()).newPage(); await p2.goto(B + copied.slice(copied.indexOf('#'))); await p2.waitForTimeout(4000);
  const s2 = await state(p2);
  check('that link opens the same code elsewhere', s2.code === code, (s2.code || '').slice(0, 40));
  await ctx.close();
}
// 3. a returning user: their session is replaced, BACK returns their code, the old session is kept
{
  const ctx = await b.newContext(); const p = await ctx.newPage();
  await p.goto(B); await p.waitForTimeout(3500);
  await p.evaluate(() => { const t = document.querySelector('#editor textarea'); t.value = "// MY OWN\nseq('HIT','x x x x')"; t.dispatchEvent(new Event('input')); });
  await p.goto('about:blank'); // beforeunload saves dris:last
  await p.goto(link); await p.waitForTimeout(4000);
  const s = await state(p);
  check('returning user: the link\'s piece opens', s.code === code);
  const kept = await p.evaluate(() => (JSON.parse(localStorage.getItem('dris:before-link') || '{}').code || ''));
  check('their last session is kept (dris:before-link)', /MY OWN/.test(kept), kept.slice(0, 20));
  await p.evaluate(() => document.querySelector('#back-code').click()); await p.waitForTimeout(500);
  check('◂ BACK returns their own code', /MY OWN/.test((await state(p)).code || ''));
  // 4. a link pasted into the open tab (hash change, no reload)
  await p.evaluate((h) => { location.hash = h; }, '#c=' + Buffer.from("// pasted\nseq('HIT','x')").toString('base64url'));
  await p.waitForTimeout(2500);
  check('a link pasted into an open NOKT opens too', /pasted/.test((await state(p)).code || ''));
  // 5. a damaged link
  await p.evaluate(() => { location.hash = '#p=AAAA'; }); await p.waitForTimeout(1500);
  const s5 = await state(p);
  check('a damaged link: a readable message, the piece stays', s5.log.some(l => /damaged/.test(l)) && /pasted/.test(s5.code || ''), s5.log.slice(-1)[0]);
  await ctx.close();
}
await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
