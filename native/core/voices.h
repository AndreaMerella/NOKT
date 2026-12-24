// SPECTRAL ARCHAEOLOGY voices (HIT SUB BAND GRAIN) and the PAD chord engine.
// Every note is a small pooled voice with Web-Audio-style envelopes, rendered
// sample-accurately into its own bus.
#pragma once
#include <array>
#include <string>

#include "dsp.h"
#include "params.h"
#include "sources.h"

namespace dris {

struct TrigOpts {
  float vel = -1;      // < 0 = voice default
  float pitch = 0;     // semitones
  double dur = 0;      // seconds (seq step length × ratchet)
  int slice = -1;      // slices(): which 16th of the source to play (HIT)
  int cls = -1, ci = 0;   // slices('k s h'): play the ci-th strongest kick (0), snare (1) or hat (2) found in the source
  int of = 0;          // slices(): how many slices the sample holds (0 = from the source)
  bool note = false;   // a numbered note (a bass note on SUB), not a hit (a kick)
  bool fit = true;     // slices(): re-pitch so a sample 16th lasts a song 16th
  double step16 = 0;   // seconds per 16th at the current tempo
  bool wobNote = false; double wob = 0;   // wob(): a held note whose filter wobbles `wob` times per bar (0 = no wobble)
  float wcut = 160, wres = 6, wdepth = 0.75f, wgrit = 0.5f; int wshape = 0;
  double hz = 0;       // key(): the root at octave 1 (0 = the source's own low note)
  bool slide = false; float from = 0; double glide = 0;   // wob(glide): slide in from this pitch
};

struct Drift {  // tape wow shared by all voices (engine owns it)
  double wow = 0, amount = 0.2;
  double cents() const;
};

enum VoiceId { V_HIT, V_SUB, V_BAND, V_GRAIN, V_COUNT };
const char* voiceName(int v);
int voiceIndex(const std::string& upperName);  // -1 if not a voice

class Archaeology {
 public:
  struct V { float pos, len, tone, cut, peak, q, spray, dens, size, pitch, vol, rev, atk, hold; };   // atk/hold: HIT SUB BAND envelope
  std::array<V, V_COUNT> v{};
  SampleRef smp;

  void define(Params& p);
  void prepare(double sr) { sr_ = sr; for (auto& s : vol_) s.init(1); }
  void setSample(SampleRef s, Params& p);
  void trigger(int voice, int64_t at, const TrigOpts& o, const Drift& d);
  // adds into out[voice][0..n)
  void render(int64_t t0, int n, float* const* out);
  std::string dig(const std::string& voice, Params& p);
  void hush() { for (auto& x : pool_) x.on = false; }
  int active() const { int c = 0; for (auto& x : pool_) c += x.on; return c; }

 private:
  struct Voice {
    bool on = false; int bus = 0; int64_t start = 0, stop = 0;
    bool isOsc = false; Osc osc; Auto freq;
    SampleRef smp; bool rev = false; double pos = 0, step = 1; bool loop = false; double ls = 0, le = 0;
    int nf = 0; Biquad f[2]; bool shaper = false; double sat = 0;   // sat: tanh(sat·x)/tanh(sat) after the oscillator (the kick)
    Auto gain;
    bool sub = false; int64_t choke = INT64_MAX;   // SUB is monophonic: a later SUB note fades this one out from `choke`
    bool wob = false; double wT0 = 0, wCps = 0, wCut = 160, wRes = 6, wDepth = 0.75, wPre = 1, wGain = 1; int wk = 0, wShape = 0;
  };
  Voice* alloc();
  double levelFor(int voice, double off, double step, double f, double g, double len);   // raises a HIT or BAND note its slice left too quiet
  struct Level { std::array<double, 9> key{}; double gain = 0; };   // measured once per note, then remembered (no allocation: this is the audio thread)
  std::array<Level, 64> lv_{}; const Sample* lvSmp_ = nullptr; size_t lvNext_ = 0;
  std::array<Voice, 320> pool_;
  std::array<Smooth, V_COUNT> vol_;
  double sr_ = 44100;
};

class Pad {
 public:
  float vol = 0.8f, cut = 2600, attack = 0.6f, release = 1.6f, width = 0.35f, oct = 4, style = 0;
  void define(Params& p);
  void prepare(double sr) { sr_ = sr; volS_.init(vol); }
  // throws std::runtime_error with a friendly message on a bad chord/style
  struct Opts { std::string chord, style, arp; int one = -1; int oct = -999; double dur = 1; float vel = 0.8f, pitch = 0; bool bass = false; float cut = -1, attack = -1, release = -1; };
  void trigger(int64_t at, const Opts& o, const Drift& d);
  static void check(const std::string& chord);
  void render(int64_t t0, int n, float* L, float* R);
  void hush(int64_t at);
  std::string current = "Am9";

 private:
  struct Note {
    bool on = false; int style = 0; int64_t start = 0, stop = 0;
    double f = 440, gL = 0.7, gR = 0.7;
    Osc o[4]; double det[4] = {};
    Auto env, lpf, mg, tg, part[4];
    Biquad lp, bp[3]; double fr[3][2] = {}; double frT0 = 0, frT1 = 1;
    bool bass = false; Biquad blp, hp;
    double hush = 1, hushK = 0; int64_t hushAt = INT64_MAX;
    int key = -1;   // the note (and transposition) it plays: a new strike of the same note damps this one
  };
  Note* alloc();
  std::vector<int> voice(int root, const std::vector<int>& iv, int oct);
  std::array<Note, 96> pool_;
  double last_ = -1;
  double sr_ = 44100;
  Smooth volS_;
};

extern const char* const kPadStyles[5];

// MONO: the analog-style synth, one note at a time (as src/mono.js). Two saws (the second detuned) and a square
// an octave down, driven into two resonant low-passes in a row, with a filter envelope; a new note cuts the last
// one, and with glide slides in from its pitch.
class Mono {
 public:
  float tone = 0, vol = 0.8f, sound = 0;   // sound: of lines that name none (0 bass … 5 sub)
  // hands-on, on top of every sound (as mono.js): resonance added, filter env / decay / release ×, attack added (s), glide (0 = the sound's own)
  float mRes = 0, mEnv = 1, mDecay = 1, mGlide = 0, mAttack = 0, mRelease = 1;
  struct Sound { float oct, cut, res, env, decay, sub, drive, det, attack, release, glide; };
  struct Opts { std::string sound; double dur = 0.2, hz = 0; float vel = 0.85f, pitch = 0; float v[11]; bool has[11] = {}; };
  static const char* const kSoundNames[6];
  static const char* const kKeys[11];   // the per-line values, in Sound order: oct cut res env decay sub drive det attack release glide
  void define(Params& p);
  void prepare(double sr) { sr_ = sr; volS_.init(vol); }
  void trigger(int64_t at, const Opts& o, const Drift& d);   // throws on an unknown sound
  void render(int64_t t0, int n, float* L, float* R);
  void hush() { for (auto& x : pool_) x.on = false; lastF_ = 0; lastEnd_ = -1; }

 private:
  struct Note {
    bool on = false; int64_t start = 0, stop = 0;
    double f = 110, from = 0, glide = 0, det = 0, sub = 0, pre = 1, g = 1, norm = 1, res = 0;
    Osc o[3]; Biquad lp1, lp2; Auto lpf, amp, ck;
  };
  std::array<Note, 6> pool_;
  double sr_ = 44100, lastF_ = 0; int64_t lastEnd_ = -1; Note* last_ = nullptr;
  Smooth volS_;
};

}  // namespace dris
