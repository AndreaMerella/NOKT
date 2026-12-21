// AUDIO IN in the real app (Playwright, a fake mic): not played back by default, HEADPHONES plays back dry and says how late.
//   python3 -m http.server 8766   then   node tests/mic.e2e.cjs [http://localhost:8766/]
const { chromium } = require('playwright');
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? '✅' : '❌'} ${n}${d ? '  — ' + d : ''}`); };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['microphone'] });
  await ctx.addInitScript(() => {
    localStorage.setItem('dris:seen', '1'); window.__gum = [];
    const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (c) => { window.__gum.push(JSON.parse(JSON.stringify(c))); return g(c); };
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(process.argv[2] || 'http://localhost:8766/', { waitUntil: 'load' }); await p.waitForTimeout(2500); await p.mouse.click(700, 5); await p.click('#play');
  const lastLog = () => p.evaluate(() => [...document.querySelectorAll('#console > div')].map(x=>x.textContent).filter(t=>/AUDIO IN/.test(t)).slice(-1)[0] || '');
  // 1: default — not played back, echo cancelled
  await p.click('#mic'); await p.waitForTimeout(300);
  check('menu has HEAR with NO selected', await p.evaluate(() => [...document.querySelectorAll('.in-menu .vid-field')].some((f) => /HEAR/.test(f.textContent) && /NO/.test(f.querySelector('.on')?.textContent || ''))));
  await p.click('.in-menu .btn.sig'); await p.waitForTimeout(1200);
  let g = await p.evaluate(() => window.__gum.at(-1).audio);
  check('default: echo cancelled', g.echoCancellation === true, JSON.stringify(g));
  check('default: button lit while recording', await p.evaluate(() => document.querySelector('#mic').classList.contains('rec')));
  check('default: not played back', /not played back/.test(await lastLog()), await lastLog());
  await p.click('#mic'); await p.waitForTimeout(1500);
  // 2: HEADPHONES
  await p.click('#mic'); await p.waitForTimeout(300);
  await p.evaluate(() => [...document.querySelectorAll('.in-menu button')].find((x) => x.textContent === 'HEADPHONES').click());
  await p.click('.in-menu .btn.sig'); await p.waitForTimeout(1200);
  g = await p.evaluate(() => window.__gum.at(-1).audio);
  check('headphones: no echo cancelling (less delay)', g.echoCancellation === false, JSON.stringify(g));
  const l = await lastLog(); check('headphones: live, with the delay in ms', /live in your headphones \(about \d+ ms late/.test(l), l);
  await p.click('#mic'); await p.waitForTimeout(1500);
  check('HEADPHONES remembered', await p.evaluate(() => JSON.parse(localStorage.getItem('dris:in')).hear === true));
  // 3: per-frame DOM writes gone
  await p.evaluate(() => { window.__mut = 0; new MutationObserver((l) => (window.__mut += l.length)).observe(document.body, { childList: true, subtree: true, characterData: true }); });
  await p.waitForTimeout(3000);
  const m = await p.evaluate(() => window.__mut); check('idle page: few DOM changes (no per-frame text writes)', m < 60, m + ' in 3 s');
  const saved = await p.evaluate(() => [...document.querySelectorAll('#console > div')].filter((x) => /MIC take saved/.test(x.textContent)).length); check('both takes kept in TAPES', saved === 2, saved + ' saved');
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})();
