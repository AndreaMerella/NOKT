// Find the kicks, snares and hats in any sound, so slices('k . s . k k s h') can play them by name.
// The source is cut into its 16th slices (as slices() plays it); each slice's attack is split into
// low (< 150 Hz), middle (200 Hz – 4 kHz) and high (> 5 kHz) energy, and every slice that starts with
// a real hit goes to the class it sounds most like, the strongest first.
// native/core/sources.cpp (findHits) mirrors this: keep the numbers the same.
const CLASSES = ['k', 's', 'h'];

export function findHits(d, sr, sliceSec) {
  const n = d.length, N = Math.max(1, Math.floor(n / (sliceSec * sr) + 1e-6)), L = sliceSec * sr;
  const one = (fc) => 1 - Math.exp((-2 * Math.PI * fc) / sr);
  const aL = one(150), aM1 = one(200), aM2 = one(4000), aH = one(5000);
  const low = new Float32Array(n), mid = new Float32Array(n), high = new Float32Array(n);
  let l1 = 0, l2 = 0, m1 = 0, m2 = 0, h1 = 0, h2 = 0;
  for (let i = 0; i < n; i++) {
    const x = d[i];
    l1 += aL * (x - l1); l2 += aL * (l1 - l2); low[i] = l2;
    m1 += aM1 * (x - m1); m2 += aM2 * (x - m1 - m2); mid[i] = m2;
    h1 += aH * (x - h1); h2 += aH * (h1 - h2); high[i] = x - h2;
  }
  const rms = (a, s, e) => { s = Math.max(0, Math.floor(s)); e = Math.min(n, Math.floor(e)); let q = 0; for (let i = s; i < e; i++) q += a[i] * a[i]; return e > s ? Math.sqrt(q / (e - s)) : 0; };
  const W = Math.min(L, 0.05 * sr), P = 0.01 * sr;
  const f = [];
  let maxE = 0;
  for (let k = 0; k < N; k++) {
    const s = k * L, E = rms(d, s, s + W), pre = rms(d, s - P, s), H = rms(high, s, s + W), preH = rms(high, s - P, s);
    f.push({ k, E, att: Math.max(0, Math.min(1, (E - pre * 1.4) / (E + 1e-9))), attH: Math.max(0, Math.min(1, (H - preH * 1.4) / (H + 1e-9))), lr: rms(low, s, s + W) / (E + 1e-9), mr: rms(mid, s, s + W) / (E + 1e-9), hr: rms(high, s, s + W) / (E + 1e-9) });
    maxE = Math.max(maxE, E);
  }
  const score = (x) => {
    const loud = Math.sqrt(x.E / (maxE + 1e-9));
    return {
      k: x.att * x.lr * loud,
      s: x.att * (x.mr + 0.5 * x.hr) * Math.max(0, 1 - x.lr) * loud,
      h: Math.max(0.3, x.attH) * x.hr * Math.max(0, 1 - 4 * x.lr) * Math.max(0, 1.15 - loud) * (x.hr / (x.hr + x.mr + 1e-9)),
    };
  };
  const sc = f.map(score), top = { k: 1e-9, s: 1e-9, h: 1e-9 };
  for (const s of sc) for (const c of CLASSES) top[c] = Math.max(top[c], s[c]);
  const kit = { k: [], s: [], h: [] };
  f.forEach((x, i) => {
    if (x.E < maxE * 0.06 || (Math.max(x.att, x.attH) < 0.15 && !(x.hr > 0.8 && x.lr < 0.05 && x.E > maxE * 0.12))) return;   // no hit starts here (a hat may sit under a tail)
    let best = null, bv = 0;
    for (const c of CLASSES) { const v = sc[i][c] / top[c]; if (v > bv) { bv = v; best = c; } }
    if (best && bv > 0.25) kit[best].push({ k: x.k, v: sc[i][best] });
  });
  for (const c of CLASSES) {
    if (!kit[c].length) {   // nothing sounds like it: the slice that comes closest
      let bi = 0; sc.forEach((s, i) => { if (s[c] > sc[bi][c]) bi = i; });
      kit[c].push({ k: bi, v: sc[bi][c] });
    }
    kit[c] = kit[c].sort((a, b) => b.v - a.v || a.k - b.k).map((e) => e.k);
  }
  return { k: kit.k, s: kit.s, h: kit.h, n: N };
}
