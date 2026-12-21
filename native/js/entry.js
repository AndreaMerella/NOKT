// Bundled into the native build (scripts/bundle-js.mjs → core/generated/dris_js.h).
// The browser's own language runtime + presets + randomizer run inside QuickJS,
// so code and presets behave the same in the web app and in the plugin.
// Natives provided by C++ on globalThis.__host:
//   checkChord(name)  throws on a bad chord   log(msg)   setBpm(n)
//   set(key, v)  dig(voice)  rewire()  connect(a, b)  disconnect(a, b)   (custom rules)
import { compile, runCycle } from '../../src/lang.js';
import { PRESETS, GENRES, randomPatch } from '../../src/presets.js';

const H = () => globalThis.__host;
let cur = null, pend = null, fresh = false, fns = [], songStart = null;   // songStart: song() counts from the patch load
const env = (bar, bpm, density, rot, dry, isFresh, energy = 1) => ({
  bar, rot, density, energy, fresh: !dry && isFresh, since: songStart == null ? 0 : bar - songStart,
  bpm: () => bpm,
  checkChord: (n) => H().checkChord(String(n)),
  setBpm: dry || !isFresh ? () => {} : (n) => H().setBpm(+n),
  log: dry ? () => {} : (m) => H().log(String(m)),
});
const clean = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'function' || k === 'hl' ? undefined : v)));

globalThis.DRIS = {
  // compile + dry run; '' on success, else the error message. now=true replaces the program at once.
  load(code, bar, bpm, now, isFresh = true) {
    let f;
    try { f = compile(code); runCycle(f, env(bar, bpm, 0.5, {}, true)); }
    catch (e) { return String(e && e.message || e); }
    if (now || !cur) { cur = f; pend = null; fresh = isFresh; songStart = null; } else pend = f;
    return '';
  },
  check(code, bar, bpm) {
    try { runCycle(compile(code), env(bar, bpm, 0.5, {}, true)); return ''; } catch (e) { return String(e && e.message || e); }
  },
  // one cycle, as main.js newCycle(): returns JSON { events, steps, rules, swapped, error }
  cycle(bar, bpm, density, rotJson, energy = 1) {
    const rot = JSON.parse(rotJson || '{}');
    if (songStart == null || bar < songStart) songStart = bar;   // a restart or a host jumping back starts the song again
    const swapping = !!pend, f = pend || cur, isFresh = swapping || fresh;
    fresh = false;
    let res = null, error = '', swapped = false;
    if (f) {
      try { res = runCycle(f, env(bar, bpm, density, rot, false, isFresh, energy)); }
      catch (e) {
        error = `bar ${bar}: ${e && e.message || e}`;
        if (swapping && cur) { try { res = runCycle(cur, env(bar, bpm, density, rot, false, false, energy)); } catch (_) {} }
        if (swapping) pend = null;
      }
      if (swapping && res && pend) { cur = pend; pend = null; swapped = true; }
    }
    fns = [];
    const rules = res ? res.rules.map((r) => { if (r.kind === 'fn') { fns.push(r.fn); return { ...r, fn: undefined, fnId: fns.length - 1 }; } return r; }) : null;
    return JSON.stringify({ events: res ? clean(res.events) : [], steps: res ? res.steps : 16, rules: rules && clean(rules), swapped, error });
  },
  rule(id, bar) {
    const fn = fns[id]; if (!fn) return '';
    try {
      fn({ bar, set: (k, v) => H().set(String(k), +v), rewire: () => H().rewire(), dig: (v) => H().dig(String(v || '')),
        connect: (a, b) => H().connect(String(a).toUpperCase(), String(b).toUpperCase()),
        disconnect: (a, b) => H().disconnect(String(a).toUpperCase(), String(b).toUpperCase()) });
      return '';
    } catch (e) { return String(e && e.message || e); }
  },
  presets() { return JSON.stringify(PRESETS); },
  genres() { return JSON.stringify(GENRES); },
  random(genre) { return JSON.stringify(randomPatch(genre)); },
  stop() { fresh = true; },
};
