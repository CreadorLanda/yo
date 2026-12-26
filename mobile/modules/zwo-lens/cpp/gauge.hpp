#pragma once

#include <algorithm>
#include <array>
#include <cstddef>

namespace zwo::lens {

/**
 * Whether the card keeps up. It hears how long each frame took, and gives way by
 * itself: first a smaller picture to work on, then no filter at all. It never
 * comes back up by itself, or a phone at its limit would go up and down for ever.
 *
 * `data/lens/gauge.ts` does the same in a browser, and both are held to the same
 * numbers by `__tests__/lens-gauge.test.ts` and `tests/core_test.cpp`.
 */
class Gauge {
public:
  /** Of the frames that are looked at together: a second and a half of video. */
  static constexpr int kFrames = 45;
  /** How large the picture it works on is, at each step down. */
  static constexpr std::array<float, 3> kScales{1.0f, 0.75f, 0.5f};

  enum class Turn { same, smaller, off };

  /** `budget`: in milliseconds, for each frame. */
  explicit Gauge(float budget) : budget_(budget) {}

  float scale() const { return kScales[static_cast<size_t>(step_)]; }
  bool off() const { return off_; }

  Turn took(float ms) {
    if (off_ || !(ms >= 0)) return Turn::same;
    // One that took a second was waiting for something else, and must not weigh as thirty.
    sum_ += std::min(ms, budget_ * 6);
    if (++count_ < kFrames) return Turn::same;
    const float mean = sum_ / static_cast<float>(count_);
    sum_ = 0;
    count_ = 0;
    if (mean <= budget_) return Turn::same;
    // What is twice too slow at this size is still too slow at the next one.
    const int down = mean > budget_ * 2 ? 2 : 1;
    if (step_ + 1 >= static_cast<int>(kScales.size())) {
      off_ = true;
      return Turn::off;
    }
    step_ = std::min(step_ + down, static_cast<int>(kScales.size()) - 1);
    return Turn::smaller;
  }

  /** Another filter: it is given the same chance as any. */
  void again() {
    step_ = 0;
    off_ = false;
    sum_ = 0;
    count_ = 0;
  }

private:
  float budget_;
  float sum_ = 0;
  int count_ = 0;
  int step_ = 0;
  bool off_ = false;
};

} // namespace zwo::lens
