// Port of the offline sources, sample tools and analysis in src/instruments/archaeology.js.
#include "sources.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <functional>
#include <map>
#include <numeric>

#include "dsp.h"
#include "generated/drumkits.h"
#include "radio.h"

namespace dris {

namespace {
constexpr double SR = 44100;
constexpr int LEN = 44100 * 4;
using Buf = std::vector<float>;
using SrcFn = void (*)(Rng&, Buf&);

inline double sgn(double x) { return (x > 0) - (x < 0); }
inline float at(const Buf& d, long i) { return i >= 0 && i < long(d.size()) ? d[i] : 0.f; }

void hum(Rng& r, Buf& d) {
  double ph[13]; for (auto& p : ph) p = r() * TAU;
  for (size_t i = 0; i < d.size(); i++) {
    const double t = i / SR; double s = 0;
    for (int k = 1; k <= 12; k++) s += ((k % 2 ? 1 : 0.35) / std::pow(k, 0.8)) * std::sin(TAU * 50 * k * t + ph[k]);
    s *= 0.22 * (1 + 0.35 * std::sin(TAU * 0.31 * t));
    s += sgn(std::sin(TAU * 100 * t + ph[0])) * 0.035 * (1 + std::sin(TAU * 0.07 * t));
    d[i] = float(s + r.bi() * 0.012);
  }
  for (int k = 0; k < 6; k++) {
    const long T = long(std::floor(r() * (d.size() - 4000))); const double ring = 1200 + r() * 2400;
    for (int j = 0; j < 4000; j++) d[T + j] += float(r.bi() * std::exp(-j / 70.0) * 0.9 + std::sin(TAU * ring * j / SR) * std::exp(-j / 420.0) * 0.5);
  }
}

void glitch(Rng& r, Buf& d) {
  long i = 0; const long n = long(d.size());
  while (i < n) {
    const long L = long((0.015 + r() * 0.3) * SR); const int kind = int(r() * 6);
    const double f0 = 80 * std::pow(2, r() * 7), amp = 0.3 + r() * 0.7; const long step = long(8 + f0 / 40);
    const long click = long(SR / (20 + f0 / 10));
    double ph = 0, hold = 0;
    for (long j = 0; j < L && i + j < n; j++) {
      const double t = j / SR; double s = 0;
      if (kind == 0) { ph += TAU * f0 * std::pow(8, double(j) / L) / SR; s = std::round(std::sin(ph) * 4) / 4; }
      else if (kind == 1) { if (j % step == 0) hold = r.bi(); s = hold; }
      else if (kind == 2) s = r.bi() * 0.004;
      else if (kind == 3) { ph += f0 / SR; s = (std::fmod(ph, 1.0) < 0.5 ? 1 : -1) * std::exp(-t * 12); }
      else if (kind == 4) s = j % click < 3 ? 1 : 0;
      else { ph += TAU * f0 / SR; s = (std::round(std::sin(ph) * 3) / 3) * (1 - double(j) / L); }
      d[i + j] = float(s * amp);
    }
    i += L;
  }
}

void fan(Rng& r, Buf& d) {
  double b = 0, ph = 0, rot = 0; const double base = 24 + r() * 10;
  for (size_t i = 0; i < d.size(); i++) {
    const double t = i / SR;
    const double rpm = base + 1.8 * std::sin(TAU * 0.05 * t) + 0.6 * std::sin(TAU * 0.31 * t);
    b = (b + 0.02 * r.bi()) / 1.02;
    ph += TAU * rpm * 7 / SR; rot += TAU * rpm / SR;
    double s = b * 2.1 + 0.18 * std::sin(ph) + 0.09 * std::sin(2 * ph + 0.3) + 0.05 * std::sin(3 * ph + 1.1);
    s *= 1 + 0.25 * std::sin(rot);
    s += 0.02 * std::sin(TAU * 3170 * t + 3 * std::sin(TAU * 0.4 * t));
    if (std::sin(rot * 3) > 0.985) s += r.bi() * 0.25;
    d[i] = float(s);
  }
}

void brk(Rng& r, Buf& d) {
  const double st = 0.125 * SR; const long n = long(d.size());
  auto hit = [&](long a, const std::function<double(double)>& fn, long len) { for (long j = 0; j < len && a + j < n; j++) d[a + j] += float(fn(j / SR)); };
  auto kick = [&](long a) { hit(a, [](double t) { return std::sin(TAU * (45 * t + (105.0 / 22) * (1 - std::exp(-t * 22)))) * std::exp(-t * 7) * 0.95; }, long(SR * 0.4)); };
  double sm = 0;   // the snare's crack (as archaeology.js)
  auto snare = [&](long a, double g) { hit(a, [&](double t) { const double x = r.bi(); sm += 0.32 * (x - sm); return (x * 0.45 + sm * 1.1 + std::sin(TAU * 190 * t) * 0.5) * std::exp(-t * 18) * g; }, long(SR * 0.25)); };
  double hp = 0;
  auto hat = [&](long a, double g, bool open) { hit(a, [&](double t) { const double x = r.bi(), y = x - hp; hp = x; return y * std::exp(-t * (open ? 14 : 60)) * 0.35 * g; }, long(SR * (open ? 0.25 : 0.06))); };
  std::vector<int> kicks = {0, 10, 16, 26}; kicks.push_back(r() < 0.5 ? 7 : 23);
  for (int i = 0; i < 32; i++) {
    const long a = long(std::floor(i * st + (i % 2 ? st * 0.08 : 0)));
    if (std::find(kicks.begin(), kicks.end(), i) != kicks.end()) kick(a);
    if (i % 8 == 4) snare(a, 1);
    else if (r() < 0.12) snare(a, 0.25);
    if (i % 2 == 0) hat(a, i % 4 ? 0.6 : 1, r() < 0.08); else if (r() < 0.35) hat(a, 0.3, false);
  }
}

// 2 bars of an amen-STYLE break at 136 bpm on a straight 16th grid, synthesised (no sample). Mirrors SOURCES.jungle.
void jungle(Rng& r, Buf& d) {
  const double st = 60.0 / 136 / 4 * SR; const long n = long(d.size());
  auto hit = [&](long a, const std::function<double(double)>& fn, long len) { for (long j = 0; j < len && a + j < n; j++) d[a + j] += float(fn(j / SR)); };
  auto kick = [&](long a, double g) { hit(a, [g](double t) { return (std::sin(TAU * (58 * t + (140.0 / 40) * (1 - std::exp(-t * 40)))) * std::exp(-t * 16) + (t < 0.0015 ? 0.4 : 0)) * 0.95 * g; }, long(SR * 0.22)); };
  double sp = 0, sm = 0;   // the wires, and the crack (as archaeology.js)
  auto snare = [&](long a, double g) { hit(a, [&](double t) { const double x = r.bi(); sm += 0.32 * (x - sm); const double y = (x - sp * 0.85) * 0.6 + sm * 1.1; sp = x;
    const double body = std::sin(TAU * 196 * t) * 0.6 + std::sin(TAU * 362 * t + 1) * 0.25 + std::sin(TAU * 524 * t) * 0.12;
    return std::tanh((body * std::exp(-t * 26) + y * 0.9 * std::exp(-t * 11)) * 1.7) * 0.78 * g; }, long(SR * 0.3)); };
  static const double RF[6] = {3120, 4307, 5280, 6421, 7533, 9017};
  double rp = 0;
  auto ride = [&](long a, double g, bool bell) { hit(a, [&](double t) { double m = 0; for (double f : RF) m += std::sin(TAU * f * t) > 0 ? 1 : -1;
    const double x0 = r.bi(), x = m / 6 * 0.55 + x0 * 0.45, y = x - rp; rp = x;
    return (y * std::exp(-t * 7) * 0.15 + (bell ? std::sin(TAU * 1180 * t) * std::exp(-t * 9) * 0.07 : 0)) * g; }, long(SR * 0.45)); };
  auto crash = [&](long a, double g) { hit(a, [&](double t) { const double x = r.bi(), y = x - rp; rp = x; return y * std::exp(-t * 3.2) * 0.22 * g; }, long(SR * 1.2)); };
  double K[32] = {0}, S[32] = {0};
  K[0] = 1; K[2] = 0.9; K[10] = 0.9; K[11] = 0.85; K[16] = 1; K[18] = 0.9; K[26] = 0.9;
  S[4] = 1; S[7] = 0.5; S[9] = 0.55; S[12] = 1; S[15] = 0.5; S[20] = 1; S[23] = 0.5; S[25] = 0.55; S[30] = 0.9;
  if (r() < 0.5) K[27] = 0.8; else { S[28] = 0.45; S[31] = 0.4; }
  const int crashAt = r() < 0.6 ? 26 : -1;
  for (int i = 0; i < 32; i++) {
    const long a = long(std::floor(i * st));
    if (K[i] > 0) kick(a, K[i]);
    if (S[i] > 0) snare(a, S[i]); else if (r() < 0.08) snare(a, 0.16);
    if (i == crashAt) crash(a, 1);
    else if (i % 2 == 0) ride(a, i % 4 ? 0.75 : 1, i % 8 == 0); else if (r() < 0.2) ride(a, 0.3, false);
  }
  for (auto& x : d) x = float(std::tanh(x * 1.25) / 1.05);
}

void chord(Rng& r, Buf& d) {
  const double root = 41.2 * std::pow(2, std::floor(r() * 7) / 12); const int iv[] = {0, 12, 15, 19, 22, 26};
  struct V { double f, ph; }; std::vector<V> vs;
  for (int s : iv) for (int c : {-7, 0, 6}) vs.push_back({root * std::pow(2, (s + c / 100.0) / 12), r()});
  double lp = 0;
  for (size_t i = 0; i < d.size(); i++) {
    const double t = i / SR; double s = 0;
    for (auto& v : vs) { v.ph = std::fmod(v.ph + v.f / SR, 1.0); s += v.ph * 2 - 1; }
    const double cut = 0.04 + 0.03 * std::sin(TAU * 0.25 * t);
    lp += cut * (s / vs.size() - lp);
    const double dust = r() < 0.0006 ? r.bi() * 0.3 : 0;
    d[i] = float(lp * std::min(1.0, t / 0.6) * (0.85 + 0.15 * std::sin(TAU * 0.5 * t)) + dust);
  }
}

void metal(Rng& r, Buf& d) {
  const int n = 6 + int(r() * 5);
  const double ratios[] = {1.4, 2.76, 3.5, 1.99};
  for (int k = 0; k < n; k++) {
    const long a = long(r() * (d.size() - SR)); const double f = 180 * std::pow(2, std::floor(r() * 24) / 12);
    const double ratio = ratios[int(r() * 4)], idx = 2 + r() * 6, dec = 1.5 + r() * 4, g = 0.3 + r() * 0.5;
    for (long j = 0; j < SR * 1.2 && a + j < long(d.size()); j++) {
      const double t = j / SR, e = std::exp(-t * dec);
      d[a + j] += float(std::sin(TAU * f * t + idx * e * std::sin(TAU * f * ratio * t)) * e * g);
    }
  }
}

// ---- more places (mirrors archaeology.js) ----
void wind(Rng& r, Buf& d) {
  const double f0 = 500 + r() * 500, f1 = 1100 + r() * 900, p0 = r() * TAU;
  double a = 0, lo = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b2 = 0, a1 = 0, a2 = 0;
  for (size_t i = 0; i < d.size(); i++) {
    const double t = i / SR, gust = 0.5 + 0.5 * std::sin(TAU * 0.17 * t + p0) * std::sin(TAU * 0.05 * t + 1.1), g2 = gust * gust;
    const double n = r() * 2 - 1; a += (0.02 + 0.12 * g2) * (n - a); lo += 0.002 * (n - lo);
    if (i % 64 == 0) { const double w = TAU * (f0 + (f1 - f0) * g2) / SR, al = std::sin(w) / 28, a0 = 1 + al; b0 = al / a0; b2 = -al / a0; a1 = -2 * std::cos(w) / a0; a2 = (1 - al) / a0; }
    const double y = b0 * n + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = n; y2 = y1; y1 = y;
    d[i] = float(a * 0.9 * (0.3 + g2) + y * 0.5 * g2 + lo * 2.5);
  }
}

void night(Rng& r, Buf& d) {
  double air = 0;
  for (size_t i = 0; i < d.size(); i++) { air += 0.03 * ((r() * 2 - 1) - air); d[i] = float(air * 0.35); }
  const int cr = 2 + int(std::floor(r() * 2));
  for (int c = 0; c < cr; c++) {
    const double f = 4200 + r() * 900, rate = 0.55 + r() * 0.5; const int pulses = 3 + int(std::floor(r() * 3));
    const double pr = 28 + r() * 10, g = 0.05 + r() * 0.06, off = r(), cd = pulses / pr;
    for (size_t i = 0; i < d.size(); i++) {
      const double t = i / SR, tc = std::fmod(t * rate + off, 1.0) / rate;
      if (tc < cd) { const double pp = std::fmod(tc * pr, 1.0), e = std::sin(PI * pp); d[i] += float(std::sin(TAU * f * t) * e * e * g); }
    }
  }
  const int fr = 2 + int(std::floor(r() * 3));
  for (int k = 0; k < fr; k++) {
    const long at0 = long(std::floor(r() * (d.size() - SR * 0.7))); const double f = 180 + r() * 120, pr = 40 + r() * 20; const long L = long(std::floor(SR * 0.25));
    for (int rep = 0; rep < 2; rep++) {
      const long s0 = at0 + rep * long(std::floor(SR * 0.4));
      for (long j = 0; j < L && s0 + j < long(d.size()); j++) { const double t = j / SR; d[s0 + j] += float(std::sin(TAU * f * t) * (0.5 + 0.5 * std::sin(TAU * pr * t)) * std::sin(PI * j / double(L)) * 0.25); }
    }
  }
}

void city(Rng& r, Buf& d) {
  double lp = 0, lp2 = 0, hiss = 0;
  for (size_t i = 0; i < d.size(); i++) {
    const double n = r() * 2 - 1; lp += 0.004 * (n - lp); lp2 += 0.04 * (n - lp2); hiss += 0.5 * (n - hiss);
    const double pass = 0.6 + 0.4 * std::sin(TAU * 0.11 * i / SR + 0.7);
    d[i] = float(lp * 3.2 + (lp2 - lp) * 0.5 * pass + (n - hiss) * 0.03);
  }
  {
    const long s0 = long(std::floor(r() * SR * 1.5)), L = long(std::floor(SR * 2.2)); const double fA = 700 + r() * 150; double ph = 0;
    for (long j = 0; j < L && s0 + j < long(d.size()); j++) {
      const double t = j / SR, f = fA * (1 + 0.18 * (0.5 + 0.5 * std::sin(TAU * 0.9 * t))) * (1 - 0.03 * t / 2.2);
      ph += TAU * f / SR; d[s0 + j] += float((std::sin(ph) + 0.3 * std::sin(2 * ph)) * 0.05 * std::sin(PI * j / double(L)));
    }
  }
  {
    const long s0 = long(std::floor(r() * (d.size() - SR * 0.6))); const double f = 290 + r() * 60; const long L = long(std::floor(SR * (0.25 + r() * 0.3))); double ph = 0;
    for (long j = 0; j < L; j++) {
      ph += TAU * f / SR; const double env = std::min(1.0, j / (SR * 0.02)) * std::min(1.0, (L - j) / (SR * 0.06));
      d[s0 + j] += float((std::sin(ph) + 0.4 * std::sin(3 * ph)) * 0.07 * env);
    }
  }
}

void drips(Rng& r, Buf& d) {
  double a = 0;
  for (size_t i = 0; i < d.size(); i++) { a += 0.002 * ((r() * 2 - 1) - a); d[i] = float(a * 1.5); }
  static const int scale[7] = {0, 3, 5, 7, 10, 12, 15};
  const int root = 64 + int(std::floor(r() * 6)), nd = 18 + int(std::floor(r() * 14));
  Buf w(d.size(), 0.f);
  for (int k = 0; k < nd; k++) {
    const long at0 = long(std::floor(r() * (d.size() - 6000))); const int m = root + scale[int(std::floor(r() * 7))];
    const double f = 440 * std::pow(2.0, (m - 69) / 12.0), g = 0.12 + r() * 0.25, dec = 900 + r() * 1800; double ph = 0;
    for (int j = 0; j < 6000; j++) { ph += TAU * f * (1 + 0.25 * (1 - std::exp(-j / 400.0))) / SR; w[at0 + j] += float(std::sin(ph) * std::exp(-j / dec) * g * std::min(1.0, j / 20.0)); }
  }
  const long D1 = long(std::floor(0.137 * SR)), D2 = long(std::floor(0.291 * SR));
  for (long i = 0; i < long(d.size()); i++) d[i] += float(double(w[i]) + (i >= D1 ? w[i - D1] * 0.32 : 0) + (i >= D2 ? w[i - D2] * 0.18 : 0));
}

void drone(Rng& r, Buf& d) {
  static const int IV[3][4] = {{0, 7, 12, 19}, {0, 7, 10, 15}, {0, 5, 12, 17}};
  const int root = 38 + int(std::floor(r() * 8)); const int* iv = IV[int(std::floor(r() * 3))];
  const double c = 4 + r() * 5, p0 = r() * TAU;
  double f[8], ph[8]; int n = 0;
  for (int k = 0; k < 4; k++) for (double ct : {-c, c}) { f[n] = 440 * std::pow(2.0, (root + iv[k] - 69 + ct / 100) / 12); ph[n] = r(); n++; }
  double lp = 0, lp2 = 0;
  for (size_t i = 0; i < d.size(); i++) {
    const double t = i / SR; double s = 0;
    for (int k = 0; k < n; k++) { ph[k] = std::fmod(ph[k] + f[k] / SR, 1.0); s += ph[k] * 2 - 1; }
    const double kk = 0.02 + 0.03 * (0.5 + 0.5 * std::sin(TAU * 0.09 * t + p0));
    lp += kk * (s / n - lp); lp2 += kk * (lp - lp2);
    d[i] = float(lp2 * 1.2 * (0.8 + 0.2 * std::sin(TAU * 0.13 * t)) * std::min(1.0, i / (SR * 0.3)));
  }
}

void rain(Rng& r, Buf& d) {
  double a = 0, b = 0, c2 = 0;
  for (size_t i = 0; i < d.size(); i++) {
    const double n = r.bi(); a += 0.22 * (n - a); b += 0.018 * (n - b); c2 += 0.004 * (n - c2);
    const double swell = 0.75 + 0.25 * std::sin(TAU * 0.13 * i / SR + 1.3);
    d[i] = float((a - b) * 0.3 * swell + c2 * 0.9);
  }
  const int drops = 300 + int(r() * 200);
  for (int k = 0; k < drops; k++) {
    const long a0 = long(r() * (d.size() - 2000)); const double f = 1400 + r() * 3200, g = 0.02 + std::pow(r(), 3) * 0.25, dec = 180 + r() * 500;
    for (int j = 0; j < 1600; j++) { const double e = std::exp(-j / dec); d[a0 + j] += float(std::sin(TAU * f * (1 - j / 5000.0) * j / SR) * e * g); }
  }
  for (int k = 0; k < 14; k++) {
    const long a0 = long(r() * (d.size() - 3000)); double lp = 0;
    for (int j = 0; j < 3000; j++) { lp += 0.08 * (r.bi() - lp); d[a0 + j] += float(lp * std::exp(-j / 500.0) * 1.6); }
  }
}

void forest(Rng& r, Buf& d) {
  double w = 0, w2 = 0;
  for (size_t i = 0; i < d.size(); i++) {
    const double t = i / SR, gust = 0.55 + 0.45 * std::sin(TAU * 0.21 * t + 0.4) * std::sin(TAU * 0.07 * t);
    const double n = r.bi(); w += (0.01 + 0.03 * gust) * (n - w); w2 += 0.25 * (w - w2);
    d[i] = float(w2 * 1.8 * gust);
  }
  const int phrases = 4 + int(r() * 4);
  for (int p = 0; p < phrases; p++) {
    long a0 = long(r() * (d.size() - SR)); const double f0 = 2200 + r() * 2600, far = r() < 0.3 ? 0.25 : 1;
    const int syl = 2 + int(r() * 5), kind = int(r() * 3);
    for (int s = 0; s < syl; s++) {
      const long L = long((0.05 + r() * 0.12) * SR); double ph = 0;
      for (long j = 0; j < L && a0 + j < long(d.size()); j++) {
        const double x = double(j) / L, env = std::pow(std::sin(PI * x), 2);
        const double f = kind == 0 ? f0 * (1.3 - 0.5 * x) : kind == 1 ? f0 * (1 + 0.12 * std::sin(TAU * 38 * j / SR)) : f0 * (0.8 + 0.5 * x * x);
        ph += TAU * f / SR; d[a0 + j] += float(std::sin(ph) * env * 0.22 * far);
      }
      a0 += L + long((0.03 + r() * 0.08) * SR);
    }
  }
}

void waves(Rng& r, Buf& d) {
  double lp = 0, low = 0; const double T = 3.2 + r() * 1.6, off = r() * T;
  for (size_t i = 0; i < d.size(); i++) {
    const double t = i / SR, ph = std::fmod(t + off, T) / T;
    const double env = ph < 0.55 ? std::pow(ph / 0.55, 2) : std::exp(-(ph - 0.55) * 6);
    const double n = r.bi(); lp += (0.015 + 0.2 * env) * (n - lp); low += 0.003 * (n - low);
    d[i] = float(lp * (0.25 + 1.1 * env) + low * 2.2);
  }
}

void rhodes(Rng& r, Buf& d) {
  static const std::vector<std::vector<std::vector<int>>> PROG = {
      {{53, 57, 60, 64}, {52, 55, 59, 62}}, {{50, 53, 57, 60, 64}, {55, 59, 62, 65}},
      {{56, 60, 63, 67}, {55, 58, 62, 65}}, {{57, 60, 64, 67}, {53, 57, 60, 64}}};
  const auto& prog = PROG[int(r() * PROG.size())]; const int tr = int(std::floor(r() * 5)) - 2;
  const long half = long(d.size() / 2);
  for (size_t ci = 0; ci < prog.size(); ci++) {
    const long a0 = long(ci * d.size() / 2);
    std::vector<int> notes = {prog[ci][0] - 12}; notes.insert(notes.end(), prog[ci].begin(), prog[ci].end());
    for (size_t k = 0; k < notes.size(); k++) {
      const double f = midiToFreq(notes[k] + tr); const long a = a0 + long(k * (0.012 + r() * 0.01) * SR); const double g = k ? 0.32 : 0.4;
      for (long j = 0; j < half && a + j < long(d.size()); j++) {
        const double t = j / SR, I = 1.5 * std::exp(-t * 3) + 0.25;
        const double s = std::sin(TAU * f * t + I * std::sin(TAU * f * t)) + std::sin(TAU * f * 7.02 * t) * 0.04 * std::exp(-t * 40);
        d[a + j] += float(s * g * std::exp(-t * 0.8) * std::min(1.0, j / 60.0));
      }
    }
  }
  for (size_t i = 0; i < d.size(); i++) d[i] *= float(1 + 0.18 * std::sin(TAU * 4.2 * i / SR));
}

void choir(Rng& r, Buf& d) {
  const int root = 48 + int(r() * 7);
  static const int IVS[3][4] = {{0, 3, 7, 10}, {0, 4, 7, 14}, {0, 3, 7, 14}};
  const int* ivs = IVS[int(r() * 3)];
  struct O { double f, ph, vib; }; std::vector<O> osc;
  for (int x = 0; x < 4; x++) for (int c : {-9, 0, 8}) { O o; o.f = 440 * std::pow(2, (root + ivs[x] + 12 - 69 + c / 100.0) / 12); o.ph = r(); o.vib = 4.5 + r(); osc.push_back(o); }
  Buf src(d.size());
  for (size_t i = 0; i < d.size(); i++) {
    const double t = i / SR; double s = 0;
    for (auto& o : osc) { o.ph = std::fmod(o.ph + o.f * (1 + 0.004 * std::sin(TAU * o.vib * t)) / SR, 1.0); s += o.ph * 2 - 1; }
    src[i] = float(s / osc.size());
  }
  auto bp = [&](double f0, double f1, double q, double g) {
    double x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b2 = 0, a1 = 0, a2 = 0;
    for (size_t i = 0; i < d.size(); i++) {
      if (i % 64 == 0) {
        const double f = f0 + (f1 - f0) * (0.5 - 0.5 * std::cos(TAU * 0.2 * i / SR)), w = TAU * f / SR, al = std::sin(w) / (2 * q), a0 = 1 + al;
        b0 = al / a0; b2 = -al / a0; a1 = -2 * std::cos(w) / a0; a2 = (1 - al) / a0;
      }
      const double y = b0 * src[i] + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = src[i]; y2 = y1; y1 = y;
      d[i] += float(y * g);
    }
  };
  bp(750, 520, 6, 1); bp(1150, 850, 7, 0.6); bp(2600, 2450, 9, 0.18);
  for (size_t i = 0; i < d.size(); i++) d[i] *= float(std::min(1.0, i / (SR * 0.5)));
}

void glass(Rng& r, Buf& d) {
  const int scale[] = {0, 2, 4, 7, 9, 12, 14, 16, 19}; const int root = 60 + int(r() * 7);
  const int n = 7 + int(r() * 6);
  for (int k = 0; k < n; k++) {
    const long a = long(std::floor(double(k) / n * (d.size() - SR * 0.4) + r() * SR * 0.15)); const int m = root + scale[int(r() * 9)];
    const double f = midiToFreq(m), g = 0.25 + r() * 0.25;
    for (long j = 0; j < SR * 2.2 && a + j < long(d.size()); j++) {
      const double t = j / SR;
      d[a + j] += float((std::sin(TAU * f * t) * std::exp(-t * 1.6) + std::sin(TAU * f * 2 * t) * 0.2 * std::exp(-t * 3) + std::sin(TAU * f * 3.01 * t) * 0.1 * std::exp(-t * 6)) * g * std::min(1.0, j / 40.0));
    }
  }
}

void radio(Rng& r, Buf& d) {  // intercepted radio: static, squelch, garbled voices, whistle, morse
  const long N = long(d.size());
  double hp = 0, lp1 = 0;
  for (long i = 0; i < N; i++) {
    const double t = i / SR, n = r.bi();
    hp += 0.06 * (n - hp); lp1 += 0.35 * ((n - hp) - lp1);
    d[i] = float(lp1 * 0.09 + std::sin(TAU * (900 + 600 * std::sin(TAU * 0.37 * t)) * t) * 0.018);
  }
  long at;
  if (radioCount() > 0) {  // real words: lines from the radio bank, squelch between them
    const int NL = radioCount(), first = int(std::floor(r() * NL));
    at = long(std::floor((0.12 + r() * 0.1) * SR));
    for (int k = 0; k < NL; k++) {
      const auto& src = radioLine((first + k) % NL);
      const long len = long(std::floor(src.size() * SR / kRadioSR));
      if (k > 0 && at + 600 + len + 5000 > N) break;
      for (long j = 0; j < 600 && at + j < N; j++) d[at + j] += float(r.bi() * 0.5 * (1 - j / 600.0));
      double h1 = 0, l1 = 0, l2 = 0; const long b = at + 600;
      for (long j = 0; j < len && b + j < N; j++) {
        const double x = j * kRadioSR / SR; const size_t i0 = size_t(std::floor(x)); const double f = x - i0;
        double v = (i0 < src.size() ? src[i0] : 0) * (1 - f) + (i0 + 1 < src.size() ? src[i0 + 1] : 0) * f;
        h1 += 0.055 * (v - h1); v -= h1; l1 += 0.33 * (v - l1); l2 += 0.33 * (l1 - l2);
        d[b + j] = float(d[b + j] * 0.35 + std::tanh(l2 * 3) * 0.6 * (0.8 + 0.2 * std::sin(TAU * 3.1 * ((b + j) / SR))));
      }
      const long end = std::min(N - 5000, b + len);
      for (int j = 0; j < 5000; j++) d[end + j] += float(r.bi() * 0.45 * std::exp(-j / 1600.0));
      at = end + 5000 + long(std::floor((0.12 + r() * 0.18) * SR));
    }
  } else {
    static const double VOW[6][2] = {{800, 1200}, {500, 1900}, {300, 2300}, {500, 900}, {350, 800}, {650, 1700}};
    auto reso = [](double F, double BW, double& c1, double& c2) { const double rr = std::exp(-PI * BW / SR); c1 = 2 * rr * std::cos(TAU * F / SR); c2 = -rr * rr; };
    const int tx = 2 + int(r() * 2);
    at = long(std::floor(r() * 0.25 * SR));
    for (int k = 0; k < tx && at < N - SR * 0.5; k++) {
      const long len = long(std::floor((0.7 + r() * 0.7) * SR)), end = std::min(N - 6000, at + len);
      for (int j = 0; j < 600; j++) d[at + j] += float(r.bi() * 0.5 * (1 - j / 600.0));
      const double f0 = 95 + r() * 90; long pos = at + 600;
      double ph = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0, h1 = 0, l1 = 0, l2 = 0;
      while (pos < end) {
        const long sl = long(std::floor((0.06 + r() * 0.13) * SR));
        const double* v = VOW[int(r() * 6)]; const bool fric = r() < 0.35, gap = r() < 0.2;
        double a1, a2, b1, b2; reso(v[0], 90, a1, a2); reso(v[1], 140, b1, b2);
        for (long j = 0; j < sl && pos + j < end; j++) {
          const double x = double(j) / sl; const long i = pos + j; const double t = double(i - at) / len;
          const double pitch = f0 * (1.15 - 0.3 * t) * (1 + 0.04 * std::sin(TAU * 5 * j / SR));
          ph += pitch / SR; double src = 0; if (ph >= 1) { ph -= 1; src = 1; }
          src += r.bi() * 0.03;
          const double ya = src + a1 * y1 + a2 * y2; y2 = y1; y1 = ya;
          const double yb = src + b1 * z1 + b2 * z2; z2 = z1; z1 = yb;
          double s = (ya * 0.06 + yb * 0.045) * std::pow(std::sin(PI * x), 0.6);
          if (fric && x < 0.3) s += r.bi() * 0.25 * (1 - x / 0.3);
          if (gap) s *= 0.08;
          h1 += 0.055 * (s - h1); s -= h1;
          l1 += 0.33 * (s - l1); l2 += 0.33 * (l1 - l2);
          s = std::tanh(l2 * 5) * 0.55 * (0.78 + 0.22 * std::sin(TAU * 3.1 * (i / SR)));
          d[i] = float(d[i] * 0.35 + s);
        }
        pos += sl;
      }
      for (int j = 0; j < 5000; j++) d[end + j] += float(r.bi() * 0.45 * std::exp(-j / 1600.0));
      at = end + 5000 + long(std::floor((0.15 + r() * 0.35) * SR));
    }
  }
  if (at < N - SR * 0.4) {
    long p = at;
    while (p < N - 9000) {
      const long L = long(std::floor((r() < 0.5 ? 0.06 : 0.18) * SR));
      for (long j = 0; j < L; j++) d[p + j] += float(std::sin(TAU * 620 * j / SR) * 0.22 * std::min({1.0, j / 80.0, (L - j) / 80.0}));
      p += L + long(std::floor(0.06 * SR));
    }
  }
}

// one of the synthesised drum kits. Mirrors drumKit() in src/drumkits.js (same table, same random draws).
void drumKit(const DrumKit& K, Rng& r, Buf& d) {
  static const double RF[] = {3120, 4307, 5280, 6421, 7533, 9017};
  const double st = 60.0 / K.bpm / 4 * SR; const long n = long(d.size());
  const auto& beat = K.beats[int(std::floor(r() * 4)) % 4];
  const double kt = 0.88 + 0.24 * r(), sn = 0.85 + 0.3 * r(), ht = 0.75 + 0.5 * r(), pt = 0.85 + 0.35 * r(), ghost = r() * 0.12;
  auto lv = [](char c) { return c == 'x' ? 1.0 : c == 'o' ? 0.6 : c == '-' ? 0.25 : 0.0; };
  auto hit = [&](long a, double len, auto fn) { const long m = long(std::floor(len * SR)); for (long j = 0; j < m && a + j < n; j++) d[a + j] = float(d[a + j] + fn(j / SR)); };
  double sm = 0, sp = 0, hp = 0, pp = 0, kl = 0, tn = 1; const double W = K.wood;
  auto kick = [&](long a, double g) { hit(a, 0.4, [&](double t) { kl += 0.3 * (r() * 2 - 1 - kl);
    return (std::sin(TAU * (K.kick[0] * kt * tn * t + K.kick[1] * (1 - std::exp(-t * K.kick[2])))) * std::exp(-t * K.kick[3]) + W * 0.22 * std::sin(TAU * K.kick[0] * kt * tn * 2.3 * t) * std::exp(-t * 26) + W * 2 * kl * std::exp(-t * 170) + (t < 0.0015 ? K.kick[4] * (1 - W) : 0)) * 0.95 * g; }); };
  const bool clap = K.snare[6] > 0;
  auto snare = [&](long a, double g) { hit(a, 0.32, [&](double t) {
    const double x = r() * 2 - 1; sm += 0.32 * (x - sm); const double y = (x - sp * 0.7) * K.snare[4] + sm * K.snare[5]; sp = x;
    const double e = clap && t < 0.024 ? std::exp(-std::fmod(t, 0.008) * 260) : std::exp(-(clap ? t - 0.024 : t) * K.snare[3]);
    const double f = K.snare[0] * sn * tn, sd = K.snare[1], shell = W * (0.45 * std::sin(TAU * f * 1.59 * t) + 0.3 * std::sin(TAU * f * 2.14 * t + 1) + 0.2 * std::sin(TAU * f * 2.65 * t + 2)) * std::exp(-t * sd * 1.4);
    return (y * e + ((std::sin(TAU * f * t) + 0.4 * std::sin(TAU * f * 1.83 * t)) * std::exp(-t * sd) + shell) * K.snare[2]) * 0.8 * g; }); };
  auto hat = [&](long a, double g, bool open) { hit(a, open ? 0.25 : 0.07, [&](double t) {
    double m = 0; for (double f : RF) m += std::sin(TAU * f * ht * tn * t) > 0 ? 1 : -1;
    const double x = (m / 6) * K.hat[2] + (r() * 2 - 1) * (1 - K.hat[2] * 0.6), y = x - hp; hp = x;
    return y * std::exp(-t * (open ? K.hat[1] : K.hat[0])) * K.hat[3] * g; }); };
  auto perc = [&](long a, double g, bool low) { hit(a, 0.3, [&](double t) {
    const double f = K.perc[1] * pt * tn * (low ? 0.67 : 1), x = r() * 2 - 1, e = std::exp(-t * K.perc[2]) * K.perc[3] * g;
    switch (int(K.perc[0])) {
      case 0: return std::sin(TAU * (f * t + 0.35 * (1 - std::exp(-t * 60)))) * e + x * std::exp(-t * 180) * 0.35 * K.perc[3] * g;
      case 1: return ((std::sin(TAU * f * t) > 0 ? 0.5 : -0.5) + (std::sin(TAU * f * 1.48 * t) > 0 ? 0.5 : -0.5)) * e;
      case 2: { const double y = x - pp; pp = x; return y * std::min(1.0, t / 0.012) * e; }
      case 3: return std::sin(TAU * f * t + 4 * std::exp(-t * K.perc[2]) * std::sin(TAU * f * 2.76 * t)) * e;
      default: return (std::sin(TAU * f * t) + 0.6 * std::sin(TAU * f * 0.31 * t)) * e;
    } }); };
  for (int i = 0; i * st < n; i++) {
    const long a = long(std::floor(i * st + (i % 2 ? st * K.swing : 0)));
    const char k = beat[0][i % 32], s = beat[1][i % 32], h = beat[2][i % 32], p = beat[3][i % 32]; const bool gh = r() < ghost;
    struct Hit { long at; double g; };
    auto by = [&](double g) { const double v = 1 + K.human * (r() - 0.5); const long late = long(std::floor(K.human * r() * 0.008 * SR)); tn = 1 + K.human * (r() - 0.5) * 0.08; return Hit{a + late, g * v}; };
    if (lv(k) > 0) { const Hit x = by(lv(k)); kick(x.at, x.g); }
    if (lv(s) > 0) { const Hit x = by(lv(s)); snare(x.at, x.g); } else if (gh) { const Hit x = by(0.2); snare(x.at, x.g); }
    if (lv(h) > 0) { const Hit x = by(h == '-' ? 0.4 : i % 4 ? 0.75 : 1); hat(x.at, x.g, h == 'o'); }
    if (lv(p) > 0) { const Hit x = by(p == '-' ? 0.35 : 1); perc(x.at, x.g, p == 'o'); }
  }
  if (K.room > 0) {
    const Buf dry = d;
    for (int L : {1116, 1277, 1422, 1557}) {
      Buf b(L, 0.f); double lp = 0; int k = 0;
      for (long i = 0; i < n; i++, k = (k + 1) % L) { const double o = b[k]; lp += 0.55 * (o - lp); b[k] = float(dry[i] + lp * 0.68); d[i] = float(d[i] + o * K.room * 0.3); }
    }
  }
  for (long i = 0; i < n; i++) d[i] = float(std::tanh(d[i] * K.drive) + (K.dust > 0 ? (r() * 2 - 1) * K.dust : 0));
}
const DrumKit* kitOf(const std::string& k) { for (const auto& K : kDrumKits) if (k == K.name) return &K; return nullptr; }

const std::map<std::string, SrcFn>& table() {
  static const std::map<std::string, SrcFn> t = {
      {"rain", rain}, {"forest", forest}, {"waves", waves}, {"wind", wind}, {"night", night}, {"city", city}, {"drips", drips}, {"drone", drone}, {"fan", fan}, {"hum", hum}, {"radio", radio}, {"chord", chord},
      {"rhodes", rhodes}, {"choir", choir}, {"glass", glass}, {"break", brk}, {"jungle", jungle}, {"glitch", glitch}, {"metal", metal}};
  return t;
}

// ---------- sample tools ----------
Buf resample(const Buf& d, double rate, double wow = 0) {
  const size_t n = std::min<size_t>(size_t(d.size() / rate), size_t(SR * 30));
  Buf o(n); double p = 0;
  for (size_t i = 0; i < n; i++) {
    const long k = long(p); const double f = p - k;
    o[i] = float(at(d, k) * (1 - f) + at(d, k + 1) * f);
    p += rate * (1 + wow * std::sin(TAU * 0.45 * i / SR) + wow * 0.5 * std::sin(TAU * 1.7 * i / SR));
  }
  return o;
}
Buf warm(const Buf& d, double sr) {
  Buf o(d.size()); const double a = 1 - std::exp(-TAU * 3800 / sr), k = std::tanh(1.8);
  double y = 0, y2 = 0;
  for (size_t i = 0; i < d.size(); i++) { y += a * (d[i] - y); y2 += a * (y - y2); o[i] = float(std::tanh(y2 * 1.8) / k); }
  return o;
}
Buf applyTool(const std::string& t, const Buf& d, double sr, Rng& r) {
  if (t == "rev") { Buf o(d.rbegin(), d.rend()); return o; }
  if (t == "slow") return resample(d, 0.5);
  if (t == "vapor") return warm(resample(d, 0.8, 0.006), sr);
  if (t == "warm") return warm(d, sr);
  if (t == "oct") return resample(d, 2);
  if (t == "shuf") {
    const int n = 8; const size_t L = d.size() / n; std::vector<int> order(n); std::iota(order.begin(), order.end(), 0);
    for (int i = n - 1; i > 0; i--) std::swap(order[i], order[int(r() * (i + 1))]);
    Buf o(L * n);
    for (int i = 0; i < n; i++) std::copy(d.begin() + order[i] * L, d.begin() + order[i] * L + L, o.begin() + i * L);
    return o;
  }
  return d;
}

// ---------- analysis ----------
void fft(std::vector<double>& re, std::vector<double>& im) {
  const size_t n = re.size();
  for (size_t i = 1, j = 0; i < n; i++) {
    size_t bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { std::swap(re[i], re[j]); std::swap(im[i], im[j]); }
  }
  for (size_t len = 2; len <= n; len <<= 1) {
    const double ang = -TAU / len, wr = std::cos(ang), wi = std::sin(ang);
    for (size_t i = 0; i < n; i += len) {
      double cr = 1, ci = 0;
      for (size_t k = 0; k < len / 2; k++) {
        const double br = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, bi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        const double ar = re[i + k], ai = im[i + k];
        re[i + k] = ar + br; im[i + k] = ai + bi; re[i + k + len / 2] = ar - br; im[i + k + len / 2] = ai - bi;
        const double t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

Analysis analyze(const Buf& d, double sr) {
  Analysis A; const size_t n = d.size();
  const int F = 512; const int frames = int(n / F);
  std::vector<float> e(frames);
  for (int f = 0; f < frames; f++) { double s = 0; for (int j = 0; j < F; j++) s += double(d[f * F + j]) * d[f * F + j]; e[f] = float(std::sqrt(s / F)); }
  std::vector<std::pair<float, int>> flux;
  for (int f = 0; f < frames; f++) flux.push_back({f ? std::max(0.f, e[f] - e[f - 1]) : 0.f, f});
  std::stable_sort(flux.begin(), flux.end(), [](auto& a, auto& b) { return a.first > b.first; });
  std::vector<int> ons;
  for (auto& c : flux) {
    if (ons.size() >= 16) break;
    if (std::all_of(ons.begin(), ons.end(), [&](int o) { return std::abs(o - c.second) > 6; })) ons.push_back(c.second);
  }
  std::sort(ons.begin(), ons.end());
  for (int o : ons) A.onsets.push_back(float(o) / frames);
  std::vector<float> se = e; std::sort(se.begin(), se.end());
  const float med = frames ? se[frames / 2] : 0;
  for (int f = 0; f < frames; f++) if (e[f] > med) A.loud.push_back(float(f) / frames);

  const int N = 4096; const int K = std::max(1, std::min(16, int(n / N)));
  std::vector<double> avg(N / 2, 0.0), re(N), im(N);
  for (int k = 0; k < K; k++) {
    const size_t off = K > 1 ? size_t(double(n - N) * k / (K - 1)) : 0;
    for (int j = 0; j < N; j++) { re[j] = at(d, long(off + j)) * (0.5 - 0.5 * std::cos(TAU * j / (N - 1))); im[j] = 0; }
    fft(re, im);
    for (int b = 0; b < N / 2; b++) avg[b] += std::hypot(re[b], im[b]);
  }
  const auto fine = [&](int b) {   // as fine() in archaeology.js
    const double x = std::log(avg[b - 1] + 1e-12), y = std::log(avg[b] + 1e-12), z = std::log(avg[b + 1] + 1e-12), q = x - 2 * y + z;
    return (b + (q < 0 ? clampv(0.5 * (x - z) / q, -0.5, 0.5) : 0.0)) * sr / N;
  };
  struct C { double f, m, t; }; std::vector<C> cands;
  for (int b = 3; b < N / 2 - 1; b++) {
    const double f = b * sr / N;
    if (f < 45 || f > 9000) continue;
    if (avg[b] > avg[b - 1] && avg[b] >= avg[b + 1]) cands.push_back({f, avg[b], fine(b)});
  }
  std::stable_sort(cands.begin(), cands.end(), [](const C& a, const C& b) { return a.m > b.m; });
  std::vector<double> peaks, tuned;
  for (auto& c : cands) {
    if (peaks.size() >= 8) break;
    if (std::all_of(peaks.begin(), peaks.end(), [&](double p) { return std::abs(std::log2(p / c.f)) > 1.0 / 6; })) { peaks.push_back(c.f); tuned.push_back(c.t); }
  }
  while (peaks.size() < 8) { peaks.push_back(220 * std::pow(2, peaks.size())); tuned.push_back(peaks.back()); }
  for (int i = 0; i < 8; i++) { A.peaks[i] = float(peaks[i]); A.tuned[i] = float(tuned[i]); }
  for (int i = 0; i < 160; i++) {
    const double f0 = 40 * std::pow(400, i / 160.0), f1 = 40 * std::pow(400, (i + 1) / 160.0);
    double m = 0; int c = 0;
    for (int b = int(f0 * N / sr); b <= int(std::ceil(f1 * N / sr)) && b < N / 2; b++) { m = std::max(m, avg[b]); c++; }
    A.spec[i] = c ? float(20 * std::log10(m / K + 1e-9)) : -120.f;
  }
  return A;
}

// slices('k . s . h'): find the kicks, snares and hats among the 16th slices (mirrors src/hitfind.js)
void findHits(const Buf& d, double sr, double sliceSec, std::vector<int> out[3]) {
  const size_t n = d.size(); const double L = sliceSec * sr;
  const int N = std::max(1, int(std::floor(n / L + 1e-6)));
  auto one = [&](double fc) { return 1 - std::exp(-TAU * fc / sr); };
  const double aL = one(150), aM1 = one(200), aM2 = one(4000), aH = one(5000);
  std::vector<float> low(n), mid(n), high(n);
  double l1 = 0, l2 = 0, m1 = 0, m2 = 0, h1 = 0, h2 = 0;
  for (size_t i = 0; i < n; i++) {
    const double x = d[i];
    l1 += aL * (x - l1); l2 += aL * (l1 - l2); low[i] = float(l2);
    m1 += aM1 * (x - m1); m2 += aM2 * (x - m1 - m2); mid[i] = float(m2);
    h1 += aH * (x - h1); h2 += aH * (h1 - h2); high[i] = float(x - h2);
  }
  auto rms = [&](const float* a, double s0, double e0) {
    const long s = std::max(0L, long(std::floor(s0))), e = std::min(long(n), long(std::floor(e0)));
    double q = 0; for (long i = s; i < e; i++) q += double(a[i]) * a[i];
    return e > s ? std::sqrt(q / double(e - s)) : 0.0;
  };
  const double W = std::min(L, 0.05 * sr), P = 0.01 * sr;
  struct F { double E, att, attH, lr, mr, hr; };
  std::vector<F> f(N); double maxE = 0;
  for (int k = 0; k < N; k++) {
    const double s = k * L, E = rms(d.data(), s, s + W), pre = rms(d.data(), s - P, s), H = rms(high.data(), s, s + W), preH = rms(high.data(), s - P, s);
    f[k] = {E, clampv((E - pre * 1.4) / (E + 1e-9), 0.0, 1.0), clampv((H - preH * 1.4) / (H + 1e-9), 0.0, 1.0),
            rms(low.data(), s, s + W) / (E + 1e-9), rms(mid.data(), s, s + W) / (E + 1e-9), H / (E + 1e-9)};
    maxE = std::max(maxE, E);
  }
  std::vector<std::array<double, 3>> sc(N);
  double top[3] = {1e-9, 1e-9, 1e-9};
  for (int k = 0; k < N; k++) {
    const F& x = f[k]; const double loud = std::sqrt(x.E / (maxE + 1e-9));
    sc[k] = {x.att * x.lr * loud,
             x.att * (x.mr + 0.5 * x.hr) * std::max(0.0, 1 - x.lr) * loud,
             std::max(0.3, x.attH) * x.hr * std::max(0.0, 1 - 4 * x.lr) * std::max(0.0, 1.15 - loud) * (x.hr / (x.hr + x.mr + 1e-9))};
    for (int c = 0; c < 3; c++) top[c] = std::max(top[c], sc[k][c]);
  }
  std::vector<std::pair<double, int>> kit[3];
  for (int k = 0; k < N; k++) {
    const F& x = f[k];
    if (x.E < maxE * 0.06 || (std::max(x.att, x.attH) < 0.15 && !(x.hr > 0.8 && x.lr < 0.05 && x.E > maxE * 0.12))) continue;
    int best = -1; double bv = 0;
    for (int c = 0; c < 3; c++) { const double v = sc[k][c] / top[c]; if (v > bv) { bv = v; best = c; } }
    if (best >= 0 && bv > 0.25) kit[best].push_back({sc[k][best], k});
  }
  for (int c = 0; c < 3; c++) {
    if (kit[c].empty()) { int bi = 0; for (int k = 0; k < N; k++) if (sc[k][c] > sc[bi][c]) bi = k; kit[c].push_back({sc[bi][c], bi}); }
    std::stable_sort(kit[c].begin(), kit[c].end(), [](auto& a, auto& b) { return a.first > b.first || (a.first == b.first && a.second < b.second); });
    out[c].clear(); for (auto& e : kit[c]) out[c].push_back(e.second);
  }
}

// slices('k s h') on a drum kit: it knows where its drums are (kitHits in src/drumkits.js)
bool kitHits(Sample& s) {
  const DrumKit* K = kitOf(s.kind);
  if (!K || std::count(s.fx.begin(), s.fx.end(), "rev") || std::count(s.fx.begin(), s.fx.end(), "shuf")) return false;
  Rng r{uint32_t(s.seed)}; const auto& b = K->beats[int(std::floor(r() * 4)) % 4];
  const char *k = b[0], *sn = b[1], *h = b[2], *p = b[3]; std::vector<int> ks, hs;
  for (int i = 0; i < 32; i++) { if (k[i] == 'x' && sn[i] == '.') ks.push_back(i); if (h[i] != '.' && k[i] == '.' && sn[i] == '.') hs.push_back(i); }
  std::stable_sort(ks.begin(), ks.end(), [&](int x, int y) { return (p[x] != '.') < (p[y] != '.'); });
  auto w = [&](int i) { return (p[i] == '.' ? 0 : 2) + (h[i] == 'x' ? 0 : 1); };
  std::stable_sort(hs.begin(), hs.end(), [&](int x, int y) { return w(x) < w(y); });
  s.hits[0] = ks; s.hits[1] = {4, 12, 20, 28}; s.hits[2] = hs.empty() ? std::vector<int>{2} : hs;
  return true;
}

std::shared_ptr<Sample> finish(Buf d, double sr, std::shared_ptr<Sample> s) {
  for (size_t i = 0; i < s->fx.size(); i++) {
    Rng r(uint32_t((s->seed ? s->seed : 1) * 31 + int(i)));
    d = applyTool(s->fx[i], d, sr, r);
  }
  float m = 0; for (float v : d) m = std::max(m, std::abs(v));
  if (m > 0) { const float g = 0.9f / m; for (auto& v : d) v *= g; }
  const int n = std::min(32, int(sr * 0.004));
  for (int i = 0; i < n && size_t(2 * n) < d.size(); i++) { d[i] *= float(i) / n; d[d.size() - 1 - i] *= float(i) / n; }
  s->sr = sr;
  s->rev.assign(d.rbegin(), d.rend());
  s->an = analyze(d, sr);
  if (!kitHits(*s)) findHits(d, sr, s->sliceFrac > 0 ? s->sliceFrac * (d.size() / sr) : (d.size() / sr) / 32, s->hits);
  float low = 0;
  for (float f : s->an.peaks) if (f >= 38 && f <= 110 && (low == 0 || f < low)) low = f;
  s->subF = low ? low : 55;
  s->d = std::move(d);
  return s;
}
}  // namespace

const std::vector<std::string>& sourceKinds() {
  static const std::vector<std::string> k = {"rain", "forest", "waves", "wind", "night", "city", "drips", "fan", "hum", "radio", "chord", "drone", "rhodes", "choir", "glass", "break", "jungle", "funk", "dusty", "machine", "garage", "hands", "steel", "glitch", "metal"};
  return k;
}
const std::vector<std::string>& toolNames() {
  static const std::vector<std::string> k = {"rev", "slow", "vapor", "warm", "shuf", "oct"};
  return k;
}
bool isSource(const std::string& k) { return table().count(k) > 0 || kitOf(k); }
bool isTool(const std::string& t) { const auto& v = toolNames(); return std::find(v.begin(), v.end(), t) != v.end(); }

SampleRef makeSource(const std::string& kind, int seed, const std::vector<std::string>& fx) {
  auto s = std::make_shared<Sample>();
  s->kind = isSource(kind) ? kind : "hum"; s->seed = seed; s->fx = fx;
  std::string up = s->kind; for (auto& c : up) c = char(toupper(c));
  s->name = up + " #" + std::to_string(seed);
  Buf d(LEN, 0.f);
  Rng r{uint32_t(seed)};
  if (const DrumKit* K = kitOf(s->kind)) { drumKit(*K, r, d); s->sliceFrac = (60.0 / K->bpm / 4) / (double(LEN) / SR); }
  else table().at(s->kind)(r, d);
  if (s->kind == "break") s->sliceFrac = 0.125 / (double(LEN) / SR);
  if (s->kind == "jungle") s->sliceFrac = (60.0 / 136 / 4) / (double(LEN) / SR);   // mirrors SLICE_SEC in archaeology.js
  return finish(std::move(d), SR, s);
}

SampleRef makeFromAudio(const std::vector<float>& mono, double sr, const std::string& name, const std::vector<std::string>& fx) {
  auto s = std::make_shared<Sample>();
  s->kind = "file"; s->name = name; s->fx = fx; s->seed = 1;
  Buf d(mono.begin(), mono.begin() + std::min(mono.size(), size_t(sr * 30)));
  if (d.empty()) d.assign(4096, 0.f);
  return finish(std::move(d), sr, s);
}

}  // namespace dris
