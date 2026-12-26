#include "mixer.h"

#include <algorithm>
#include <cmath>
#include <cstring>

namespace dris {

const char* const kStripNames[kStrips] = {"HIT", "SUB", "BAND", "GRAIN", "PAD", "MONO"};

// The mix by role, before any fader (same as CLEAN in src/mixer.js): only SUB owns the low end,
// the others are high-passed below what they need, and SUB sits 3 dB back. {hp Hz (0 = none), trim dB, drive}
// drive: tanh(k·x)/k then +1 dB — unity when quiet, rounds the peaks and adds harmonics (drums and sub)
static const float kClean[kStrips][3] = {{50, 0, 1.4f}, {0, -3, 1.3f}, {150, 0, 0}, {220, 0, 0}, {35, 0, 0}, {30, 0, 0}};  // HIT SUB BAND GRAIN PAD MONO

// the three-band EQ of every channel, in dB (same as EQ in src/mixer.js)
struct EqBand { const char* name; Biquad::Type type; double hz, q; };
static const EqBand kEq[3] = {{"BODY", Biquad::PEAK, 200, 0.8}, {"BITE", Biquad::PEAK, 2200, 0.7}, {"AIR", Biquad::HSHELF, 8000, 0}};
void Mixer::setEq(int i, int b) { for (auto& f : eq_[i][b]) f.set(kEq[b].type, kEq[b].hz, kEq[b].q, sr_, ch[size_t(i)].eq[b]); }

void Mixer::define(Params& P) {
  auto re = [this](float) { retarget(); };
  for (int i = 0; i < kStrips; i++) {
    const std::string k = std::string("MIX.") + kStripNames[i] + ".";
    auto& s = ch[size_t(i)];
    P.define(k + "LEVEL", &s.vol, -60, 6, 0, 0, false, re);
    static const float kPan[kStrips] = {-0.35f, 0.f, -0.2f, 0.45f, 0.f, 0.f};  // as the web app spreads its voices
    P.define(k + "PAN", &s.pan, -1, 1, kPan[i], 0, false, re);
    P.define(k + "MUTE", &s.mute, 0, 1, 0, 1, false, re);
    P.define(k + "SOLO", &s.solo, 0, 1, 0, 1, false, re);
    P.define(k + "ROOM", &s.room, 0, 1, 0, 0, false, re);
    P.define(k + "ECHO", &s.echo, 0, 1, 0, 0, false, re);
    for (int b = 0; b < 3; b++) P.define(k + kEq[b].name, &s.eq[b], -12, 12, 0, 0, false, [this, i, b](float) { setEq(i, b); });
    // mix('PAD', { low: 250 }): the channel starts at 250 Hz and leaves what is below to the others (as mixer.js)
    if (kClean[i][0] > 0) P.define(k + "LOW", &s.low, 20, 2000, kClean[i][0], 0, true, [this, i](float v) { for (auto& f : cleanHp_[i]) f.set(Biquad::HP, v, 0, sr_); });
  }
  P.define("MIX.ROOM.LEVEL", &roomRet, -60, 6, 0, 0, false, re);
  P.define("MIX.ECHO.LEVEL", &echoRet, -60, 6, 0, 0, false, re);
  P.define("MIX.MASTER", &master, -60, 6, 0, 0, false, re);
  P.define("MIX.ROOM.SIZE", &roomSize, 0.6f, 8, 2.8f, 0, true, [this](float) { room_.set(roomSize, 0.55, 0.02); });
  P.define("MIX.ECHO.FB", &echoFb, 0, 0.85f, 0.38f);
}

static constexpr float kDriveMakeup = 1.12f;

void Mixer::prepare(double sr, int maxBlock) {
  sr_ = sr;
  for (int c = 0; c < kStrips; c++) {
    for (auto& f : cleanHp_[c]) { f = Biquad{}; if (kClean[c][0] > 0) f.set(Biquad::HP, ch[size_t(c)].low, 0, sr); }
    for (int b = 0; b < 3; b++) { for (auto& f : eq_[c][b]) f = Biquad{}; setEq(c, b); }
    cleanTrim_[c] = std::pow(10.f, kClean[c][1] / 20.f);
  }
  for (auto* v : {&aL_, &aR_, &bL_, &bR_, &rL_, &rR_}) v->assign(size_t(maxBlock), 0.f);
  room_.prepare(sr); room_.set(roomSize, 0.55, 0.02);
  for (auto& f : roomHp_) f.set(Biquad::HP, 220, 0, sr);
  echoHp_.set(Biquad::HP, 160, 0, sr);
  for (auto& f : echoLp_) f.set(Biquad::LP, 4200, 0, sr);
  dL_.init(int(sr * 2.2)); dR_.init(int(sr * 2.2));
  retarget();
  snap();
  timeS_.init(60.0 / bpm * 0.75 * sr);
}

void Mixer::retarget() {
  bool anySolo = false;
  for (auto& s : ch) anySolo |= s.solo >= 0.5f;
  for (auto& s : ch) {
    const bool on = s.mute < 0.5f && (!anySolo || s.solo >= 0.5f);
    const float g = on ? db(s.vol) : 0.f;
    const double th = (double(s.pan) + 1) * PI / 4;  // constant power, 0 dB in the middle
    s.gl.to(g * std::cos(th) * 1.41421356, 0.015, sr_);
    s.gr.to(g * std::sin(th) * 1.41421356, 0.015, sr_);
    s.sa.to(g * s.room, 0.015, sr_);
    s.sb.to(g * s.echo, 0.015, sr_);
  }
  roomS_.to(db(roomRet), 0.02, sr_);
  echoS_.to(db(echoRet), 0.02, sr_);
  masterS_.to(db(master), 0.02, sr_);
}

void Mixer::snap() {
  for (auto& s : ch) { s.gl.cur = s.gl.target; s.gr.cur = s.gr.target; s.sa.cur = s.sa.target; s.sb.cur = s.sb.target; }
  roomS_.cur = roomS_.target; echoS_.cur = echoS_.target; masterS_.cur = masterS_.target;
}

void Mixer::reset() { room_.clear(); dL_.clear(); dR_.clear(); }

void Mixer::strips(float* const* L, float* const* R, int n) {
  std::memset(aL_.data(), 0, size_t(n) * 4); std::memset(aR_.data(), 0, size_t(n) * 4);
  std::memset(bL_.data(), 0, size_t(n) * 4); std::memset(bR_.data(), 0, size_t(n) * 4);
  for (int c = 0; c < kStrips; c++) {
    auto& s = ch[size_t(c)];
    float* l = L[c]; float* r = R[c]; float pk = 0;
    if (kClean[c][0] > 0) for (int i = 0; i < n; i++) { l[i] = float(cleanHp_[c][0].process(l[i])); r[i] = float(cleanHp_[c][1].process(r[i])); }
    if (cleanTrim_[c] != 1.f) for (int i = 0; i < n; i++) { l[i] *= cleanTrim_[c]; r[i] *= cleanTrim_[c]; }
    if (const float k = kClean[c][2]; k > 0) {
      const float lim = 2.f;   // the web shaper's range
      for (int i = 0; i < n; i++) {
        l[i] = std::tanh(k * std::clamp(l[i], -lim, lim)) / k * kDriveMakeup;
        r[i] = std::tanh(k * std::clamp(r[i], -lim, lim)) / k * kDriveMakeup;
      }
    }
    for (int b = 0; b < 3; b++) {
      if (s.eq[b] == 0.f) { eq_[c][b][0].reset(); eq_[c][b][1].reset(); continue; }
      for (int i = 0; i < n; i++) { l[i] = float(eq_[c][b][0].process(l[i])); r[i] = float(eq_[c][b][1].process(r[i])); }
    }
    for (int i = 0; i < n; i++) {
      const float gl = float(s.gl.next()), gr = float(s.gr.next()), ga = float(s.sa.next()), gb = float(s.sb.next());
      const float m = 0.5f * (l[i] + r[i]);
      aL_[size_t(i)] += l[i] * ga; aR_[size_t(i)] += r[i] * ga;
      bL_[size_t(i)] += m * gb; bR_[size_t(i)] += m * gb;
      l[i] *= gl; r[i] *= gr;
      pk = std::max(pk, std::max(std::abs(l[i]), std::abs(r[i])));
    }
    peak[c] = std::max(pk, peak[c].load(std::memory_order_relaxed));
  }
}

void Mixer::returns(float* L, float* R, int n) {
  // ROOM: high-passed so the low end stays dry
  for (int i = 0; i < n; i++) { aL_[size_t(i)] = roomHp_[0].process(aL_[size_t(i)]); aR_[size_t(i)] = roomHp_[1].process(aR_[size_t(i)]); }
  room_.process(aL_.data(), aR_.data(), rL_.data(), rR_.data(), n);
  float pr = 0, pe = 0;
  // ECHO: dotted-eighth ping-pong, darker each repeat
  const double target = 60.0 / std::max(20.0, bpm) * 0.75 * sr_;
  timeS_.to(target, 0.08, sr_);
  for (int i = 0; i < n; i++) {
    const float gr = float(roomS_.next()), ge = float(echoS_.next());
    const double d = timeS_.next();
    const float yl = dL_.read(d), yr = dR_.read(d);
    const float in = echoHp_.process(0.5f * (bL_[size_t(i)] + bR_[size_t(i)]));
    dL_.push(in + echoLp_[1].process(yr) * echoFb);   // L takes the dry hit + R's repeat
    dR_.push(echoLp_[0].process(yl) * echoFb);         // R only repeats L → ping-pong
    const float roomL = rL_[size_t(i)] * gr, roomR = rR_[size_t(i)] * gr, el = yl * ge, er = yr * ge;
    L[i] += roomL + el; R[i] += roomR + er;
    pr = std::max(pr, std::max(std::abs(roomL), std::abs(roomR)));
    pe = std::max(pe, std::max(std::abs(el), std::abs(er)));
  }
  peak[kStrips] = std::max(pr, peak[kStrips].load(std::memory_order_relaxed));
  peak[kStrips + 1] = std::max(pe, peak[kStrips + 1].load(std::memory_order_relaxed));
}

void Mixer::masterFader(float* L, float* R, int n) {
  float pk = 0;
  for (int i = 0; i < n; i++) { const float g = float(masterS_.next()); L[i] *= g; R[i] *= g; pk = std::max(pk, std::max(std::abs(L[i]), std::abs(R[i]))); }
  peak[kStrips + 2] = std::max(pk, peak[kStrips + 2].load(std::memory_order_relaxed));
}

}  // namespace dris
