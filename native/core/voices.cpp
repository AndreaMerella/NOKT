// Port of Archaeology.trigger() (src/instruments/archaeology.js) and src/pad.js.
#include "voices.h"

#include <cctype>
#include <cstring>
#include <map>
#include <stdexcept>

namespace dris {

const char* const kPadStyles[5] = {"pad", "keys", "stab", "glass", "choir"};
static const char* const kVoiceNames[V_COUNT] = {"HIT", "SUB", "BAND", "GRAIN"};
const char* voiceName(int v) { return v >= 0 && v < V_COUNT ? kVoiceNames[v] : "?"; }
int voiceIndex(const std::string& n) { for (int i = 0; i < V_COUNT; i++) if (n == kVoiceNames[i]) return i; return -1; }

double Drift::cents() const { return wow * amount + rnd().bi() * 8 * amount; }

const float* hann64() {
  static float c[64];
  static bool init = false;
  if (!init) { for (int i = 0; i < 64; i++) c[i] = float(0.5 - 0.5 * std::cos(TAU * i / 63)); init = true; }
  return c;
}

// ───────────────────────── ARCHAEOLOGY ─────────────────────────
void Archaeology::define(Params& p) {
  v[V_HIT] = {0.1f, 0.09f, 900, 0, 0, 0, 0, 0, 0, 0, 1, 0};
  v[V_SUB] = {0.3f, 0.8f, 0, 140, 0, 0, 0, 0, 0, -12, 1, 0};
  v[V_BAND] = {0.5f, 0.35f, 0, 0, 0, 18, 0, 0, 0, 0, 1, 0};
  v[V_GRAIN] = {0.7f, 0, 0, 0, 0, 0, 0.3f, 5, 0.06f, 0, 1, 0};
  for (int i = 0; i < V_COUNT; i++) {
    const std::string n = kVoiceNames[i];
    p.define(n + ".POS", &v[i].pos, 0, 1, v[i].pos);
    p.define(n + ".PITCH", &v[i].pitch, -36, 24, v[i].pitch, 1);
    p.define(n + ".REV", &v[i].rev, 0, 1, 0, 1);
    p.define(n + ".VOL", &v[i].vol, 0, 1.5f, 1, 0, false, [this, i](float x) { vol_[i].to(x, 0.02, sr_); });
  }
  p.define("HIT.LEN", &v[V_HIT].len, 0.01f, 0.4f, 0.09f, 0, true);
  p.define("HIT.TONE", &v[V_HIT].tone, 40, 8000, 900, 0, true);
  p.define("SUB.LEN", &v[V_SUB].len, 0.1f, 2.5f, 0.8f, 0, true);
  p.define("SUB.CUT", &v[V_SUB].cut, 40, 600, 140, 0, true);
  p.define("BAND.LEN", &v[V_BAND].len, 0.04f, 1.5f, 0.35f, 0, true);
  p.define("BAND.PEAK", &v[V_BAND].peak, 0, 7, 0, 1);
  p.define("BAND.Q", &v[V_BAND].q, 1, 60, 18, 0, true);
  // the envelope (as archaeology.js): atk = how slowly it comes in, hold = how much of len it stays up (the kick keeps its punch)
  // a slow attack stretches the sound, so HIT's stops at HIT's longest len: fast hits must not pile up
  const float atk0[3] = {0.002f, 0.004f, 0.004f}, atkMax[3] = {0.4f, 1.5f, 1.5f}; const int ev[3] = {V_HIT, V_SUB, V_BAND};
  for (int k = 0; k < 3; k++) {
    const std::string n = kVoiceNames[ev[k]];
    p.define(n + ".ATK", &v[ev[k]].atk, 0.001f, atkMax[k], atk0[k], 0, true);
    p.define(n + ".HOLD", &v[ev[k]].hold, 0, 1, 0);
  }
  p.define("GRAIN.SPRAY", &v[V_GRAIN].spray, 0, 1, 0.3f);
  p.define("GRAIN.DENS", &v[V_GRAIN].dens, 1, 16, 5, 1);
  p.define("GRAIN.SIZE", &v[V_GRAIN].size, 0.005f, 0.25f, 0.06f, 0, true);
}

void Archaeology::setSample(SampleRef s, Params& p) {
  smp = std::move(s);
  if (smp && !smp->an.onsets.empty()) p.set("HIT.POS", smp->an.onsets[0]);
}

Archaeology::Voice* Archaeology::alloc() {
  Voice* oldest = &pool_[0];
  for (auto& x : pool_) { if (!x.on) { x.wob = false; x.sub = false; x.choke = INT64_MAX; return &x; } if (x.start < oldest->start) oldest = &x; }
  oldest->wob = false; oldest->sub = false; oldest->choke = INT64_MAX;
  return oldest;  // steal
}

// a voice's envelope (as envelope() in archaeology.js): up in atk, held for hold × len, an exponential fall that ends at len.
// At the defaults it is the envelope the voices always had. Returns when the sound is over (seconds).
static double voiceEnv(Auto& g, double t, double peak, double atk, double hold, double len, double lvl = 1) {   // lvl: a raised note falls just as fast
  atk = std::max(0.0015, atk); len = std::max(len, atk + 0.01);
  peak *= lvl;
  g.reset(0); g.set(0, t); g.lin(peak, t + atk);
  const double h = t + atk + std::max(0.0, hold * (len - atk) - 0.004);
  if (h > t + atk) g.set(peak, h);
  g.exp(0.001 * lvl, t + len);
  return t + len;
}

// Even levels (levelFor() in archaeology.js computes the same): BAND is two narrow filters over one slice and HIT a high-passed
// one, so when the slice holds little there the note all but vanished, up to 40 dB under the mix. The note is measured before it
// plays (its loudest 30 ms, filters and envelope included) and a quiet one is raised to kLevel. A loud enough one is left alone.
static const struct { double target, max; } kLevel[V_COUNT] = {{0.10, 8}, {0, 1}, {0.12, 100}, {0, 1}};
// In a key(), BAND's root is the octave nearest its spectral peak, kept inside a melody's range (bandRoot() in archaeology.js):
// lower, it sank into the SUB and under BAND's own low cut; higher, it whistled.
static double bandRoot(double hz, double pk) {
  double f = hz * std::pow(2.0, std::round(std::log2(pk / hz)));
  while (f < 160) f *= 2;
  while (f >= 1280) f /= 2;
  return f;
}
double Archaeology::levelFor(int voice, double off, double step, double f, double g, double len) {
  const V& p = v[voice];
  const std::array<double, 9> key = {double(voice), off, step, f, g, len, p.q, p.atk + 10 * p.hold, p.rev >= 0.5f ? 1.0 : 0.0};
  if (lvSmp_ != smp.get()) { lvSmp_ = smp.get(); for (auto& e : lv_) e.gain = 0; }
  for (auto& e : lv_) if (e.gain > 0 && e.key == key) return e.gain;
  Biquad a, b; const bool band = voice == V_BAND;
  if (band) { a.set(Biquad::BP, f, p.q, sr_); b.set(Biquad::BP, f, p.q * 0.5, sr_); } else a.set(Biquad::HP, f, 1, sr_);
  const std::vector<float>& d = p.rev >= 0.5f ? smp->rev : smp->d;
  const double atk = std::max(0.0015, double(p.atk)), h = atk + std::max(0.0, p.hold * (len - atk) - 0.004);
  const int n = int(std::min(len, atk + 0.35 + 0.25 * p.hold) * sr_), w = std::max(1, int(0.03 * sr_));
  const double kd = std::pow(0.001 / g, 1 / std::max(1.0, (len - h) * sr_));
  double e = 1, sum = 0, best = 0, pos = off * smp->sr;
  for (int i = 0; i < n; i++, pos += step) {
    const size_t k = size_t(pos); const float fr = float(pos - double(k));
    float s = (k < d.size() ? d[k] : 0.f) * (1 - fr) + (k + 1 < d.size() ? d[k + 1] : 0.f) * fr;
    s = a.process(s); if (band) s = b.process(s);
    const double t = i / sr_;
    if (t > h) e *= kd;
    const double y = s * g * (t < atk ? t / atk : e);
    sum += y * y;
    if ((i + 1) % w == 0 || i == n - 1) { best = std::max(best, sum); sum = 0; }
  }
  const double rms = std::sqrt(best / w), gain = rms > 0 ? clampv(kLevel[voice].target / rms, 1.0, kLevel[voice].max) : 1.0;
  Level& slot = lv_[lvNext_++ % lv_.size()]; slot.key = key; slot.gain = gain;
  return gain;
}

void Archaeology::trigger(int voice, int64_t atS, const TrigOpts& o, const Drift& dr) {
  if (!smp || voice < 0 || voice >= V_COUNT) return;
  const V& p = v[voice];
  const double D = smp->seconds(), t = atS / sr_;
  const double vel = o.vel < 0 ? 0.85 : o.vel;
  const double rate = std::pow(2.0, (dr.cents() + (p.pitch + o.pitch) * 100) / 1200);
  const double rate0 = std::pow(2.0, (p.pitch + o.pitch) / 12);   // without the tape drift: what levelFor() measures
  const bool R = p.rev >= 0.5f;
  auto at = [&](double pos, double len) { return R ? clampv(D - pos * D - len, 0.0, D * 0.999) : pos * D * 0.999; };
  auto slice = [&](Voice& x, double offSec, double r) {
    x.isOsc = false; x.smp = smp; x.rev = R; x.pos = offSec * smp->sr; x.step = r * smp->sr / sr_; x.loop = false; x.nf = 0; x.shaper = false;
  };
  auto go = [&](Voice& x, double t0, double t1) { x.on = true; x.bus = voice; x.sub = voice == V_SUB; x.start = int64_t(t0 * sr_); x.stop = int64_t(t1 * sr_); };

  if (voice == V_SUB)   // monophonic like an 808: this note chokes the SUB still ringing (8 ms fade), mirrors archaeology.js
    for (auto& x : pool_)
      if (x.on && x.sub && x.start < atS && atS < x.choke) { x.choke = atS; x.stop = std::min(x.stop, atS + int64_t(0.008 * sr_) + 1); }

  if (voice == V_HIT && (o.slice >= 0 || o.cls >= 0)) {   // slices(): mirrors archaeology.js
    const double sl0 = smp->sliceFrac > 0 ? smp->sliceFrac * D : D / 32;
    const int N = o.of > 0 ? o.of : std::max(1, int(std::floor(D / sl0 + 1e-6)));
    const double sl = o.of > 0 ? D / N : sl0;
    int want = o.slice;
    if (o.cls >= 0 && o.cls < 3) {   // a kick, snare or hat found in the source (on its own 16th grid)
      const auto& h = smp->hits[o.cls];
      want = h.empty() ? 0 : int(std::lround(h[size_t(o.ci) % h.size()] * sl0 / sl));
    }
    const int k = ((want % N) + N) % N;
    const double r = rate * (!o.fit || o.step16 <= 0 ? 1.0 : sl / o.step16);
    const double gate = std::max(0.012, std::min(o.dur > 0 ? o.dur : sl / r, sl / r));
    Voice& x = *alloc(); slice(x, R ? clampv(D - (k + 1) * sl, 0.0, D * 0.999) : k * sl, r);
    x.nf = 1; x.f[0].reset(); x.f[0].set(Biquad::HP, p.tone <= 400 ? double(p.tone) : 20.0, 1, sr_);
    x.gain.reset(0); x.gain.set(0, t); x.gain.lin(vel, t + 0.0015); x.gain.set(vel, t + gate - 0.006); x.gain.lin(0, t + gate);
    go(x, t, t + gate + 0.01);
  } else if (voice == V_HIT) {
    const double len = std::max(double(p.len), std::max(0.0015, double(p.atk)) + 0.01);
    Voice& x = *alloc(); slice(x, at(p.pos, len), rate);
    x.nf = 1; x.f[0].reset(); x.f[0].set(Biquad::HP, p.tone, 1, sr_);
    const double lvl = levelFor(V_HIT, at(p.pos, len), rate0 * smp->sr / sr_, p.tone, 0.95, len);
    const double end = voiceEnv(x.gain, t, vel * 0.95, p.atk, p.hold, p.len, lvl);
    go(x, t, end + 0.03);
  } else if (voice == V_SUB && o.wobNote) {   // wob(): mirrors archaeology.js
    const double dur = std::max(0.03, o.dur > 0 ? o.dur : 0.25), bar = (o.step16 > 0 ? o.step16 : 0.11) * 16;
    const double base = (o.hz > 0 ? o.hz : smp->subF) * std::pow(2.0, (p.pitch + 12) / 12) * std::pow(2.0, dr.cents() / 1200);
    const double f = base * std::pow(2.0, o.pitch / 12), f0 = o.slide ? base * std::pow(2.0, o.from / 12) : f, gl = o.slide ? std::max(0.005, o.glide) : 0;
    auto glideTo = [&](Voice& x) { x.freq.reset(f0); x.freq.set(f0, t); if (gl > 0) x.freq.exp(f, t + gl); };
    auto env = [&](Voice& x, double lvl) { x.gain.reset(0); x.gain.set(0, t); x.gain.lin(lvl, t + 0.004); x.gain.set(lvl, t + std::max(0.005, dur - 0.012)); x.gain.lin(0, t + dur); };
    Voice& s = *alloc();   // the clean sine sub underneath
    s.isOsc = true; s.smp = nullptr; s.osc = Osc(); s.osc.w = Osc::SINE; s.nf = 0; s.shaper = false;
    glideTo(s); env(s, 0.8 * vel * 0.6); go(s, t, t + dur + 0.02);
    Voice& a = *alloc();
    a.isOsc = true; a.smp = nullptr; a.osc = Osc(); a.osc.w = Osc::SAW; a.nf = 0; a.shaper = false;
    a.osc.ph = 0.5;   // a Web Audio saw starts at 0, rising: its fundamental is in phase with the sub
    glideTo(a);
    a.wob = true; a.wT0 = t; a.wCps = o.wob / bar; a.wk = 0; a.wPre = vel * 0.8;
    a.wCut = clampv(double(o.wcut), 30.0, 4000.0); a.wRes = clampv(double(o.wres), 0.5, 18.0); a.wDepth = o.wob > 0 ? clampv(double(o.wdepth), 0.0, 1.0) : 0.0; a.wShape = std::clamp(o.wshape, 0, 3);
    a.wGain = 1 + 12 * std::round(clampv(double(o.wgrit), 0.0, 1.0) * 20) / 20;
    a.f[0].reset(); env(a, 0.8);
    go(a, t, t + dur + 0.02);
  } else if (voice == V_SUB && !o.note) {   // a kick: mirrors archaeology.js (two-stage pitch fall, saturation, click, quieter texture)
    const double f = (o.hz > 0 ? o.hz : smp->subF) * std::pow(2.0, (p.pitch + 12 + o.pitch) / 12) * std::pow(2.0, dr.cents() / 1200);
    const double len = p.len, click = clampv(1.2 - len * 0.5, 0.15, 1.0), rel = t + 0.015 + len * 0.06;
    Voice& a = *alloc();
    a.isOsc = true; a.smp = nullptr; a.osc = Osc(); a.osc.w = Osc::SINE; a.nf = 0; a.shaper = false; a.sat = 2;
    a.freq.reset(f * 4.5); a.freq.set(f * 4.5, t); a.freq.exp(f * 1.6, t + 0.012); a.freq.exp(f, t + 0.075);
    a.gain.reset(0); a.gain.set(0, t); a.gain.lin(vel, t + 0.001); a.gain.target(0, rel, len * 0.15);
    go(a, t, rel + len * 0.9 + 0.05);
    Voice& k = *alloc();
    k.isOsc = true; k.smp = nullptr; k.osc = Osc(); k.osc.w = Osc::SINE; k.nf = 0; k.shaper = false; k.sat = 0;
    k.freq.reset(3000); k.freq.set(3000, t); k.freq.exp(1000, t + 0.006);
    k.gain.reset(0); k.gain.set(0, t); k.gain.lin(vel * 0.5 * click, t + 0.0005); k.gain.target(0, t + 0.0005, 0.003);
    go(k, t, t + 0.03);
    Voice& b = *alloc();
    const double ls = std::min(at(p.pos, 0.25), D * 0.98), le = std::min(D, ls + 0.25);
    slice(b, ls, rate); b.loop = true; b.ls = ls * smp->sr; b.le = le * smp->sr; b.sat = 0;
    b.nf = 1; b.f[0].reset(); b.f[0].set(Biquad::LP, p.cut, 0.7, sr_); b.shaper = true;
    b.gain.reset(0.0001); b.gain.set(0.0001, t); b.gain.exp(vel * 0.2, t + 0.006); b.gain.target(0.0001, t + len * 0.3, len * 0.2);
    go(b, t, t + len * 1.6 + 0.05);
  } else if (voice == V_SUB) {
    const double semis = p.pitch + 12 + o.pitch;
    const double f = (o.hz > 0 ? o.hz : smp->subF) * std::pow(2.0, semis / 12) * std::pow(2.0, dr.cents() / 1200);
    Voice& a = *alloc();
    a.isOsc = true; a.smp = nullptr; a.osc = Osc(); a.osc.w = Osc::SINE; a.nf = 0; a.shaper = false;
    a.freq.reset(f * 2.4); a.freq.set(f * 2.4, t); a.freq.exp(f, t + 0.04);
    const double atk = std::max(0.004, double(p.atk)), fall = t + std::max(atk, p.len * (0.4 + 0.6 * p.hold));
    a.gain.reset(0.0001); a.gain.set(0.0001, t); a.gain.exp(vel * 0.95, t + atk); a.gain.target(0.0001, fall, p.len * 0.22);
    go(a, t, fall + p.len * 1.2 + 0.05);
    Voice& b = *alloc();
    const double ls = std::min(at(p.pos, 0.25), D * 0.98), le = std::min(D, ls + 0.25);
    slice(b, ls, rate); b.loop = true; b.ls = ls * smp->sr; b.le = le * smp->sr;
    b.nf = 1; b.f[0].reset(); b.f[0].set(Biquad::LP, p.cut, 0.7, sr_); b.shaper = true;
    b.gain.reset(0.0001); b.gain.set(0.0001, t); b.gain.exp(vel * 0.5, t + std::max(0.006, atk)); b.gain.target(0.0001, std::max(t + atk, fall - p.len * 0.1), p.len * 0.2);
    go(b, t, fall + p.len * 1.2 + 0.05);
  } else if (voice == V_BAND) {
    const int pi = int(std::lround(p.peak)) % 8; const double pk = o.hz > 0 ? smp->an.tuned[pi] : smp->an.peaks[pi];   // key(): re-pitch so the peak lands on the root (bandRoot)
    const double kr = o.hz > 0 && pk > 0 ? bandRoot(o.hz, pk) / pk : 1.0;
    const double f = clampv(pk * rate * kr, 30.0, 16000.0);
    const double len = std::max(double(p.len), std::max(0.0015, double(p.atk)) + 0.01);
    double off = at(p.pos, len);
    if (kr > 1) off = std::min(off, std::max(0.0, D - len * rate0 * kr));   // sped up: start early enough not to run out of sample
    Voice& x = *alloc(); slice(x, off, rate * kr);
    x.nf = 2; x.f[0].reset(); x.f[1].reset(); x.f[0].set(Biquad::BP, f, p.q, sr_); x.f[1].set(Biquad::BP, f, p.q * 0.5, sr_);
    const double g = 0.5 + std::sqrt(p.q) * 0.24;
    const double lvl = levelFor(V_BAND, off, rate0 * kr * smp->sr / sr_, clampv(pk * rate0 * kr, 30.0, 16000.0), g, len);
    const double end = voiceEnv(x.gain, t, vel * g, p.atk, p.hold, p.len, lvl);
    go(x, t, end + 0.03);
  } else {  // GRAIN
    const int n = int(std::lround(p.dens)); const double win = std::max(0.04, o.dur > 0 ? o.dur : 0.12), size = p.size;
    for (int k = 0; k < n; k++) {
      const double tt = t + k * win / n + rnd()() * 0.004;
      const double off = at(clampv(p.pos + rnd().bi() * p.spray * 0.5, 0.0, 1.0) * std::max(0.0, 1 - size / D), size);
      Voice& x = *alloc(); slice(x, off, rate * (1 + rnd().bi() * 0.03 * p.spray));
      x.gain.reset(0); x.gain.set(0, tt); x.gain.curve(hann64(), 64, tt, size, float(vel * 0.6));
      go(x, tt, tt + size + 0.01);
    }
  }
}

void Archaeology::render(int64_t t0, int n, float* const* out) {
  for (auto& x : pool_) {
    if (!x.on) continue;
    float* o = out[x.bus];
    const float* buf = x.smp ? (x.rev ? x.smp->rev.data() : x.smp->d.data()) : nullptr;
    const long len = x.smp ? long(x.smp->d.size()) : 0;
    for (int i = 0; i < n; i++) {
      const int64_t abs = t0 + i;
      if (abs < x.start) continue;
      if (abs >= x.stop) { x.on = false; x.smp = nullptr; break; }
      const double t = double(abs) / sr_;
      float s;
      if (x.isOsc) { s = x.osc.next(x.freq.at(t), sr_); if (x.sat > 0) s = float(std::tanh(clampv(double(s), -1.0, 1.0) * x.sat) / std::tanh(x.sat)); }
      else {
        if (x.loop && x.pos >= x.le) x.pos = x.ls + std::fmod(x.pos - x.ls, std::max(1.0, x.le - x.ls));
        const long k = long(x.pos); const float f = float(x.pos - k);
        s = (k >= 0 && k < len ? buf[k] : 0.f) * (1 - f) + (k + 1 >= 0 && k + 1 < len ? buf[k + 1] : 0.f) * f;
        x.pos += x.step;
      }
      if (x.wob) {   // grit (tanh drive), then the wobbling low-pass (cutoff updated every 32 samples)
        s = float(std::tanh(clampv(double(s) * x.wPre, -1.0, 1.0) * x.wGain) / std::tanh(x.wGain));
        if ((x.wk++ & 31) == 0) {
          const double ph = (t - x.wT0) * x.wCps;
          const double q = ph - std::floor(ph);   // shapes as archaeology.js wobShape
          const double sh = x.wShape == 1 ? std::pow(1 - q, 1.6) : x.wShape == 2 ? q * q : x.wShape == 3 ? 0.5 + 0.5 * std::tanh(6 * std::sin(TAU * q)) : 0.5 - 0.5 * std::cos(TAU * q);
          x.f[0].set(Biquad::LP, std::min(16000.0, x.wCut * std::pow(2.0, x.wDepth * 5 * sh)), x.wRes, sr_);
        }
        s = x.f[0].process(s);
      }
      for (int j = 0; j < x.nf; j++) s = x.f[j].process(s);
      if (x.shaper) s = drive(s, 0.12f);
      double gk = x.gain.at(t);
      if (abs >= x.choke) gk *= std::max(0.0, 1.0 - double(abs - x.choke) / (0.008 * sr_));
      o[i] += s * float(gk);
    }
  }
  for (int b = 0; b < V_COUNT; b++) for (int i = 0; i < n; i++) out[b][i] *= float(vol_[b].next());
}

std::string Archaeology::dig(const std::string& voiceIn, Params& p) {
  int vi = voiceIndex(Params::upper(voiceIn));
  if (vi < 0) vi = int(rnd()() * 4) % 4;
  if (!smp) return "";
  const auto& a = smp->an;
  double pos;
  if (vi == V_HIT && !a.onsets.empty()) pos = a.onsets[size_t(rnd()() * a.onsets.size()) % a.onsets.size()];
  else pos = !a.loud.empty() ? a.loud[size_t(rnd()() * a.loud.size()) % a.loud.size()] : rnd()();
  p.set(std::string(kVoiceNames[vi]) + ".POS", pos);
  if (vi == V_BAND) p.set("BAND.PEAK", std::floor(rnd()() * 8));
  char buf[64]; snprintf(buf, sizeof buf, "dig %s @%.3f", kVoiceNames[vi], pos);
  return buf;
}

// ───────────────────────── PAD ─────────────────────────
namespace {
const std::map<std::string, std::vector<int>>& qualities() {
  static const std::map<std::string, std::vector<int>> Q = {
      {"", {0, 4, 7}}, {"M", {0, 4, 7}}, {"maj", {0, 4, 7}}, {"m", {0, 3, 7}}, {"min", {0, 3, 7}},
      {"maj7", {0, 4, 7, 11}}, {"M7", {0, 4, 7, 11}}, {"m7", {0, 3, 7, 10}}, {"7", {0, 4, 7, 10}},
      {"maj9", {0, 4, 7, 11, 14}}, {"M9", {0, 4, 7, 11, 14}}, {"m9", {0, 3, 7, 10, 14}}, {"9", {0, 4, 7, 10, 14}},
      {"6", {0, 4, 7, 9}}, {"m6", {0, 3, 7, 9}}, {"69", {0, 4, 7, 9, 14}},
      {"sus2", {0, 2, 7}}, {"sus4", {0, 5, 7}}, {"sus", {0, 5, 7}}, {"7sus4", {0, 5, 7, 10}},
      {"add9", {0, 4, 7, 14}}, {"madd9", {0, 3, 7, 14}}, {"m11", {0, 3, 7, 10, 14, 17}}, {"maj7s11", {0, 4, 7, 11, 18}},
      {"dim", {0, 3, 6}}, {"m7b5", {0, 3, 6, 10}}, {"aug", {0, 4, 8}}, {"5", {0, 7, 12}},
      {"11", {0, 7, 10, 14, 17}}, {"13", {0, 4, 10, 14, 21}}, {"maj13", {0, 4, 11, 14, 21}}, {"m13", {0, 3, 10, 14, 21}}, {"m69", {0, 3, 7, 9, 14}},
      {"7b9", {0, 4, 7, 10, 13}}, {"7s9", {0, 4, 7, 10, 15}}, {"dim7", {0, 3, 6, 9}}, {"mmaj7", {0, 3, 7, 11}}, {"maj7s5", {0, 4, 8, 11}},
      {"7alt", {0, 4, 10, 13, 15, 20}}, {"alt", {0, 4, 10, 13, 15, 20}}, {"7s9b13", {0, 4, 10, 15, 20}}, {"7s11", {0, 4, 7, 10, 18}}, {"7b13", {0, 4, 7, 10, 20}}};
  return Q;
}
struct Chord { int root, bass; std::vector<int> iv; };
Chord parseChord(std::string name) {
  while (!name.empty() && isspace((unsigned char)name.back())) name.pop_back();
  while (!name.empty() && isspace((unsigned char)name.front())) name.erase(0, 1);
  static const int ROOT[7] = {9, 11, 0, 2, 4, 5, 7};  // A..G
  auto bad = [&]() { return std::runtime_error("can't read chord \"" + name + "\" — try Am9, Fmaj7, C, G7, Dsus2"); };
  if (name.empty() || name[0] < 'A' || name[0] > 'G') throw bad();
  size_t i = 1; int acc = 0;
  if (i < name.size() && (name[i] == '#' || name[i] == 'b')) { acc = name[i] == '#' ? 1 : -1; i++; }
  const int root = (ROOT[name[0] - 'A'] + acc + 12) % 12;
  const size_t slash = name.find('/', i);
  std::string q = name.substr(i, slash == std::string::npos ? std::string::npos : slash - i);
  const std::string typed = q;
  for (size_t h = q.find('#'); h != std::string::npos; h = q.find('#')) q[h] = 's';
  int bass = root;
  if (slash != std::string::npos) {
    const std::string b = name.substr(slash + 1);
    if (b.empty() || b[0] < 'A' || b[0] > 'G' || b.size() > 2 || (b.size() == 2 && b[1] != '#' && b[1] != 'b')) throw bad();
    bass = (ROOT[b[0] - 'A'] + (b.size() == 2 ? (b[1] == '#' ? 1 : -1) : 0) + 12) % 12;
  }
  auto it = qualities().find(q);
  if (it == qualities().end()) throw std::runtime_error("unknown chord type \"" + typed + "\" in \"" + name + "\" — try m, 7, maj7, m7, m9, m11, 13, sus4, 7b9, 7#9, 7alt, m7b5, dim7");
  return {root, bass, it->second};
}
}  // namespace

void Pad::check(const std::string& c) { parseChord(c); }

void Pad::define(Params& p) {
  p.define("PAD.VOL", &vol, 0, 1.5f, 0.8f, 0, false, [this](float x) { volS_.to(x, 0.03, sr_); });
  p.define("PAD.CUT", &cut, 200, 12000, 2600, 0, true);
  p.define("PAD.ATTACK", &attack, 0.003f, 4, 0.6f, 0, true);
  p.define("PAD.RELEASE", &release, 0.05f, 6, 1.6f, 0, true);
  p.define("PAD.WIDTH", &width, 0, 1, 0.35f);
  p.define("PAD.OCT", &oct, 2, 6, 4, 1);
  p.define("PAD.STYLE", &style, 0, 4, 0, 1);
}

std::vector<int> Pad::voice(int root, const std::vector<int>& iv, int o) {
  const int base = 12 * (o + 1) + root;
  const double target = last_ >= 0 ? last_ : 12 * (o + 1) + 5;
  std::vector<int> best; double bestCost = 1e9, bestMean = 0;
  for (size_t inv = 0; inv < iv.size(); inv++) {
    for (int sh : {-12, 0, 12}) {
      std::vector<int> notes;
      for (size_t i = 0; i < iv.size(); i++) notes.push_back(base + iv[i] + (i < inv ? 12 : 0) + sh);
      std::sort(notes.begin(), notes.end());
      double mean = 0; for (int n : notes) mean += n; mean /= notes.size();
      const double cost = std::abs(mean - target) + (notes.back() - notes.front() > 19 ? 3 : 0);
      if (cost < bestCost) { bestCost = cost; best = notes; bestMean = mean; }
    }
  }
  last_ = bestMean;
  return best;
}

Pad::Note* Pad::alloc() {
  Note* oldest = &pool_[0];
  for (auto& x : pool_) { if (!x.on) return &x; if (x.start < oldest->start) oldest = &x; }
  return oldest;
}

void Pad::trigger(int64_t atS, const Opts& o, const Drift& dr) {
  const std::string name = o.chord.empty() ? current : o.chord;
  const Chord ch = parseChord(name);
  current = name;
  std::string st = o.style;
  for (auto& c : st) c = char(tolower(c));
  if (st.empty()) st = kPadStyles[clampv(int(std::lround(style)), 0, 4)];
  int si = -1; for (int i = 0; i < 5; i++) if (st == kPadStyles[i]) si = i;
  if (si < 0) throw std::runtime_error("no chord style \"" + st + "\" — try pad keys stab glass choir");
  const double t = atS / sr_, dur = std::max(0.05, o.dur), vel = o.vel, tr = o.pitch;
  std::vector<int> notes = voice(ch.root, ch.iv, o.oct != -999 ? o.oct : int(std::lround(oct)));
  if (o.one >= 0) {   // arp: one note of the chord at a time (arpNote in pad.js)
    const int m = int(notes.size()); int q = o.one % m;
    if (o.arp == "down") q = m - 1 - q;
    else if (o.arp == "updown" && m > 1) { q = o.one % (2 * m - 2); if (q >= m) q = 2 * m - 2 - q; }
    notes = {notes[size_t(q)]};
  }
  const int cnt = int(notes.size()), n = o.one >= 0 ? 2 : cnt;   // n: how many share the level
  for (int i = 0; i < cnt; i++) {
    const int side = o.one >= 0 ? o.one : i;
    const double tt = t + (si == 1 ? i * 0.006 : 0), f = midiToFreq(notes[i] + tr) * std::pow(2.0, dr.cents() / 1200);
    const double a = o.attack >= 0 ? o.attack : (si == 0 || si == 4 ? attack : si == 1 ? 0.004 : 0.002);
    // a new strike of a note damps the one still ringing (as pad.js): crossfaded over the new attack, so held
    // pads don't dip, and fast rhythms can't pile up tails (glass on 16ths: 96 notes, 1.4x realtime, before)
    const int key = notes[i] * 1000 + int(std::lround(tr * 10));
    const int64_t s0 = int64_t(tt * sr_);
    const double tau = std::max(0.015, a / 3);
    for (auto& y : pool_)
      if (y.on && !y.bass && y.key == key && y.start <= s0 && y.hushAt > s0) {
        y.hushAt = s0; y.hushK = std::exp(-1.0 / (tau * sr_)); y.stop = std::min(y.stop, s0 + int64_t(tau * 7 * sr_) + 1);
      }
    Note& x = *alloc();
    x = Note(); x.on = true; x.style = si; x.f = f; x.key = key;
    const double rel = o.release >= 0 ? o.release : release;
    const double peak = vel * 0.5 / std::sqrt(double(n)), end = tt + dur;
    x.start = int64_t(tt * sr_); x.stop = int64_t((end + rel * 1.5 + 0.1) * sr_);
    const double pan = (side % 2 ? 1 : -1) * width * 0.5, px = (pan + 1) / 2;
    x.gL = std::cos(px * PI / 2); x.gR = std::sin(px * PI / 2);
    const double c = clampv((o.cut >= 0 ? o.cut : cut) * (0.7 + vel * 0.4), 120.0, 16000.0);
    const double det = width * 14;
    x.lpf.reset(c); x.lp.set(Biquad::LP, c, 0.5, sr_); x.hp.set(Biquad::HP, 120, 0, sr_); x.hp.reset();
    if (si == 0 || si == 4) {
      const double d3[3] = {-det, det * 0.3, det};
      for (int k = 0; k < 3; k++) { x.o[k].w = Osc::SAW; x.o[k].ph = rnd()(); x.det[k] = d3[k] + dr.cents(); }
      x.o[3].w = Osc::TRI;
      if (si == 4) {
        const double F[3][2] = {{760, 560}, {1150, 880}, {2500, 2400}};
        for (int k = 0; k < 3; k++) { x.fr[k][0] = F[k][0]; x.fr[k][1] = F[k][1]; x.bp[k].set(Biquad::BP, F[k][0], 5, sr_); }
        x.frT0 = tt; x.frT1 = end + rel;
      }
      x.lpf.set(c * 0.5, tt); x.lpf.lin(c, tt + std::max(0.05, a * 1.5));
      x.env.reset(0.0001); x.env.set(0.0001, tt); x.env.lin(peak, tt + a);
      x.env.set(peak, std::max(tt + a, end)); x.env.target(0.0001, std::max(tt + a, end), rel / 3);
    } else if (si == 1) {
      x.o[0].w = x.o[1].w = x.o[2].w = Osc::SINE; x.det[0] = dr.cents();
      x.mg.reset(f * 1.6 * vel); x.mg.set(f * 1.6 * vel, tt); x.mg.target(f * 0.15, tt, 0.25);
      x.tg.reset(0.06 * vel); x.tg.set(0.06 * vel, tt); x.tg.target(0, tt, 0.02);
      x.lpf.set(c, tt);
      x.env.reset(0.0001); x.env.set(0.0001, tt); x.env.lin(peak * 1.4, tt + a);
      x.env.target(peak * 0.5, tt + a, 0.5); x.env.target(0.0001, std::max(end, tt + a), rel / 4);
    } else if (si == 2) {
      x.o[0].w = Osc::SAW; x.det[0] = -det; x.o[1].w = Osc::SQUARE; x.det[1] = det;
      x.lpf.set(clampv(c * 2.2, 200.0, 16000.0), tt); x.lpf.target(clampv(c * 0.4, 120.0, 16000.0), tt, 0.06);
      x.env.reset(0.0001); x.env.set(0.0001, tt); x.env.lin(peak * 1.2, tt + a);
      x.env.target(0.0001, tt + a, std::min(dur, 0.3) / 2.5);
    } else {
      const double R[4] = {1, 2.0, 3.01, 5.4}, G[4] = {1, 0.22, 0.12, 0.05}, K[4] = {1, 0.6, 0.35, 0.2};
      for (int k = 0; k < 4; k++) {
        x.o[k].w = Osc::SINE; x.det[k] = std::log2(R[k]) * 1200 + dr.cents();
        x.part[k].reset(G[k]); x.part[k].set(G[k], tt); x.part[k].target(0, tt, (0.8 + rel * 0.4) * K[k]);
      }
      x.lpf.set(c, tt);
      x.env.reset(0.0001); x.env.set(0.0001, tt); x.env.lin(peak * 1.3, tt + a); x.env.target(0.0001, end + 0.4, rel / 2);
    }
    for (double& d : x.det) d = std::pow(2.0, d / 1200);  // cents → frequency ratio
  }
  if (o.bass) {
    const int pc = ((ch.bass + int(tr)) % 12 + 12) % 12;
    Note& x = *alloc(); x = Note(); x.on = true; x.bass = true; x.style = -1;
    x.f = midiToFreq(36 + pc) * std::pow(2.0, dr.cents() / 1200);
    x.o[0].w = Osc::SINE; x.o[1].w = Osc::TRI; x.blp.set(Biquad::LP, 420, 1, sr_);
    x.gL = x.gR = 1;
    x.start = int64_t(t * sr_); x.stop = int64_t((t + dur + 0.6) * sr_);
    x.env.reset(0.0001); x.env.set(0.0001, t); x.env.lin(vel * 0.55, t + 0.02);
    x.env.set(vel * 0.55, t + dur * 0.9); x.env.target(0.0001, t + dur * 0.9, 0.08);
  }
}

void Pad::render(int64_t t0, int n, float* L, float* R) {
  float tmp[512];
  for (int off = 0; off < n; off += 512) {
    const int m = std::min(512, n - off);
    for (auto& x : pool_) {
      if (!x.on) continue;
      std::fill(tmp, tmp + m, 0.f);
      for (int i = 0; i < m; i++) {
        const int64_t abs = t0 + off + i;
        if (abs < x.start) continue;
        if (abs >= x.stop) { x.on = false; break; }
        const double t = double(abs) / sr_;
        if (abs >= x.hushAt) x.hush *= x.hushK;
        double s;
        if (x.bass) {
          s = x.blp.process(float(x.o[0].next(x.f, sr_) + x.o[1].next(x.f, sr_) * 0.3));
        } else {
          if (((abs - x.start) & 31) == 0) {
            if (x.style != 1 && x.style != 3) x.lp.set(Biquad::LP, x.lpf.at(t), 0.5, sr_);
            if (x.style == 4) {
              const double u = clampv((t - x.frT0) / std::max(1e-3, x.frT1 - x.frT0), 0.0, 1.0);
              for (int k = 0; k < 3; k++) x.bp[k].set(Biquad::BP, x.fr[k][0] + (x.fr[k][1] - x.fr[k][0]) * u, 5, sr_);
            }
          }
          if (x.style == 0 || x.style == 4) {
            double g = 0;
            for (int k = 0; k < 3; k++) g += x.o[k].next(x.f * x.det[k], sr_);
            g *= x.style == 4 ? 0.5 : 0.33;
            const double tri = x.o[3].next(x.f / 2, sr_) * 0.15;
            if (x.style == 4) { const double G[3] = {1, 0.55, 0.15}; double y = 0; for (int k = 0; k < 3; k++) y += x.bp[k].process(float(g)) * G[k] * 2.2; g = y; }
            s = x.lp.process(float(g + tri));
          } else if (x.style == 1) {
            const double fd = x.f * x.det[0];
            const double m2 = x.o[1].next(fd, sr_) * x.mg.at(t);
            const double c = x.o[0].next(fd + m2, sr_), tine = x.o[2].next(x.f * 7.02, sr_) * x.tg.at(t);
            s = x.lp.process(float(c + tine));
          } else if (x.style == 2) {
            s = x.lp.process(float((x.o[0].next(x.f * x.det[0], sr_) + x.o[1].next(x.f * x.det[1], sr_)) * 0.45));
          } else {
            double g = 0;
            for (int k = 0; k < 4; k++) g += x.o[k].next(x.f * x.det[k], sr_) * x.part[k].at(t);
            s = x.lp.process(float(g));
          }
        }
        if (!x.bass) s = x.hp.process(float(s));   // the chords leave the low end to the bass
        tmp[i] = float(s * x.env.at(t) * x.hush);
      }
      for (int i = 0; i < m; i++) { L[off + i] += float(tmp[i] * x.gL); R[off + i] += float(tmp[i] * x.gR); }
    }
    for (int i = 0; i < m; i++) { const float g = float(volS_.next()); L[off + i] *= g; R[off + i] *= g; }
  }
}

void Pad::hush(int64_t at) {
  const double k = std::exp(-1.0 / (0.12 * sr_));
  for (auto& x : pool_) if (x.on) { x.hushAt = at; x.hushK = k; x.stop = std::min(x.stop, at + int64_t(sr_ * 1.2)); }
  last_ = -1;
}

}  // namespace dris

namespace dris {

const char* const Mono::kSoundNames[6] = {"bass", "lead", "acid", "brass", "pluck", "sub"};
const char* const Mono::kKeys[11] = {"oct", "cut", "res", "env", "decay", "sub", "drive", "det", "attack", "release", "glide"};
static const Mono::Sound kSounds[6] = {
    {2, 260, 5, 2.6f, 0.22f, 0.7f, 0.35f, 5, 0.003f, 0.06f, 0},      // bass
    {4, 900, 7, 2.2f, 0.5f, 0.2f, 0.4f, 9, 0.005f, 0.12f, 0.06f},    // lead
    {2, 220, 18, 4, 0.16f, 0.1f, 0.7f, 0, 0.002f, 0.04f, 0.04f},     // acid
    {3, 500, 2, 2.4f, 0.7f, 0.3f, 0.3f, 14, 0.05f, 0.2f, 0},         // brass
    {3, 400, 10, 3.5f, 0.09f, 0.3f, 0.25f, 6, 0.002f, 0.08f, 0},     // pluck
    {1, 120, 0, 0.8f, 0.3f, 1, 0.2f, 0, 0.004f, 0.08f, 0},           // sub
};

void Mono::define(Params& p) {
  p.define("MONO.TONE", &tone, -4, 4, 0);
  p.define("MONO.SOUND", &sound, 0, 5, 0, 1);
  p.define("MONO.VOL", &vol, 0, 1.5f, 0.8f, 0, false, [this](float x) { volS_.to(x, 0.03, sr_); });
  p.define("MONO.RES", &mRes, -12, 18, 0);
  p.define("MONO.ENV", &mEnv, 0, 3, 1);
  p.define("MONO.DECAY", &mDecay, 0.2f, 5, 1, 0, true);
  p.define("MONO.GLIDE", &mGlide, 0, 0.5f, 0);
  p.define("MONO.ATTACK", &mAttack, 0, 1, 0);
  p.define("MONO.RELEASE", &mRelease, 0.2f, 10, 1, 0, true);
}

void Mono::trigger(int64_t atS, const Opts& o, const Drift& dr) {
  int si = std::clamp(int(std::lround(sound)), 0, 5);
  if (!o.sound.empty()) {
    si = -1; std::string s = o.sound; for (auto& ch : s) ch = char(std::tolower(ch));
    for (int i = 0; i < 6; i++) if (s == kSoundNames[i]) si = i;
    if (si < 0) throw std::runtime_error("MONO: no sound \"" + o.sound + "\" \u2014 try bass lead acid brass pluck sub");
  }
  float P[11]; std::memcpy(P, &kSounds[si], sizeof P);
  for (int k = 0; k < 11; k++) if (o.has[k]) P[k] = o.v[k];
  // the hands-on knobs, on top of the sound and of the line's own values (as mono.js)
  P[2] = clampv(P[2] + mRes, 0.f, 30.f); P[3] *= mEnv; P[4] *= mDecay; P[8] += mAttack; P[9] *= mRelease;
  if (mGlide > 0) P[10] = mGlide;
  const float oct = P[0], cutB = P[1], res = P[2], env = P[3], decay = P[4], sub = P[5], drv = P[6], det = P[7], att = P[8], rel = P[9], glide = P[10];
  const double vel = clampv(double(o.vel), 0.0, 1.5), dur = std::max(0.02, o.dur), t = double(atS) / sr_;
  const double f = (o.hz > 0 ? o.hz : 32.703) * std::pow(2.0, std::round(oct) - 1) * std::pow(2.0, (o.pitch + dr.cents() / 100) / 12);
  const double from = lastF_ > 0 && glide > 0 && atS <= lastEnd_ + int64_t(0.25 * sr_) ? lastF_ : 0;
  if (last_ && last_->on && lastEnd_ > atS) { last_->ck.set(1, t); last_->ck.lin(0, t + 0.008); last_->stop = std::min(last_->stop, atS + int64_t(0.01 * sr_)); }
  Note* x = &pool_[0];
  for (auto& n : pool_) if (!n.on) { x = &n; break; }
  if (x->on) for (auto& n : pool_) if (n.stop < x->stop) x = &n;
  *x = Note{};
  x->on = true; x->start = atS; x->stop = atS + int64_t((dur + rel * 4 + 0.05) * sr_);
  x->f = f; x->from = from; x->glide = from > 0 ? glide : 0; x->det = std::pow(2.0, det / 1200.0); x->sub = sub * 0.9; x->res = res;
  x->o[0].w = x->o[1].w = Osc::SAW; x->o[2].w = Osc::SQUARE;
  x->pre = 0.42 * (1 + drv * 1.5); x->g = 1 + drv * 5; x->norm = 1 / std::tanh(x->g);   // the web's WaveShaper: input clipped to ±1, then tanh
  const double cut = clampv(cutB * std::pow(2.0, tone + (vel - 0.85) * 0.8), 30.0, 16000.0);
  const double peak = clampv(cut * std::pow(2.0, double(env) + std::max(0.0, vel - 1) * 4), 30.0, 18000.0), sus = clampv(cut * std::pow(2.0, env * 0.25), 30.0, 18000.0);
  x->lpf.reset(cut); x->lpf.set(cut, t); x->lpf.exp(peak, t + 0.004); x->lpf.target(sus, t + 0.004, std::max(0.005, decay / 3.0)); x->lpf.target(cut, t + dur, std::max(0.005, rel / 3.0));
  const double lvl = vel * 0.7 / (1 + res * 0.03), a = std::max(0.002, double(att));
  x->amp.reset(0); x->amp.set(0, t); x->amp.lin(lvl, t + a); x->amp.set(lvl, std::max(t + a, t + dur)); x->amp.target(0, std::max(t + a, t + dur), std::max(0.004, rel / 3.0));
  x->ck.reset(1);
  x->lp1.set(Biquad::LP, cut, 0, sr_); x->lp2.set(Biquad::LP, cut, res, sr_);
  last_ = x; lastF_ = f; lastEnd_ = atS + int64_t(dur * sr_);
}

void Mono::render(int64_t t0, int n, float* L, float* R) {
  for (auto& x : pool_) {
    if (!x.on) continue;
    for (int i = 0; i < n; i++) {
      const int64_t abs = t0 + i;
      if (abs < x.start) continue;
      if (abs >= x.stop) { x.on = false; break; }
      const double t = double(abs) / sr_;
      if (((abs - x.start) & 15) == 0) { const double fc = x.lpf.at(t); x.lp1.set(Biquad::LP, fc, 0, sr_); x.lp2.set(Biquad::LP, fc, x.res, sr_); }
      const double el = t - double(x.start) / sr_;
      const double f = x.glide > 0 && el < x.glide ? x.from * std::pow(x.f / x.from, el / x.glide) : x.f;
      double s = x.o[0].next(f, sr_) + x.o[1].next(f * x.det, sr_) * 0.8 + (x.sub > 0 ? x.o[2].next(f * 0.5, sr_) * x.sub : 0);
      s = std::tanh(clampv(s * x.pre, -1.0, 1.0) * x.g) * x.norm;
      s = x.lp2.process(x.lp1.process(float(s)));
      const float y = float(s * x.amp.at(t) * x.ck.at(t));
      L[i] += y; R[i] += y;
    }
  }
  for (int i = 0; i < n; i++) { const float g = float(volS_.next()); L[i] *= g; R[i] *= g; }
}

}  // namespace dris
