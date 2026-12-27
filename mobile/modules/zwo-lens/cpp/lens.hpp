#pragma once

#include <cstdint>
#include <functional>
#include <memory>
#include <string>
#include <vector>

#include "program.hpp"

#include "include/core/SkImage.h"
#include "include/core/SkRefCnt.h"
#include "include/core/SkShader.h"
#include "include/effects/SkRuntimeEffect.h"

namespace zwo::lens {

/** All that a drawing depends on, besides the picture under it. */
struct Moment {
  int width = 0;
  int height = 0;
  /** In seconds. In a photo it is 0. */
  float time = 0;
  float seed = 0;
  /** From 0 to 1, or -1 while nobody touches. */
  float touchX = -1;
  float touchY = -1;
  std::vector<float> controls;
};

/**
 * A program compiled for the card, with its pictures. It draws what
 * `data/lens/draw.ts` draws, from the same program: a change in one of them is a
 * change in both, and `tests/same.mjs` compares them point by point.
 */
class Lens {
public:
  /** Null when it cannot be drawn: `said` has why. */
  static std::shared_ptr<const Lens> make(Program program, std::vector<sk_sp<SkImage>> pictures, std::string &said);

  /** Draws something on a picture of its own, as large as the frame. */
  using Flat = std::function<sk_sp<SkImage>(const sk_sp<SkShader> &)>;

  /** What gives the colour of each point. `drawn`: `before` is a picture as large as the frame, and not something still to be worked out. */
  sk_sp<SkShader> over(sk_sp<SkShader> before, bool drawn, const Moment &, const Flat &) const;

  bool moves() const { return moves_; }
  /** Of all its pictures together. */
  int64_t points() const;

private:
  struct Number {
    size_t offset;
    int count;
    Source source;
  };
  struct Ready {
    bool around;
    sk_sp<SkRuntimeEffect> effect;
    std::vector<Number> numbers;
    std::vector<Look> looks;
  };

  void write(const Number &, const Moment &, float *into) const;

  std::vector<Ready> stages_;
  std::vector<sk_sp<SkImage>> pictures_;
  bool moves_ = false;
};

/** How many points all the pictures of a filter may have together: four bytes each, twice, and a third more for the smaller copies. */
inline constexpr int64_t kPointsMost = 16'000'000;

/** A picture of a recipe, with its numbers as they are in the file. Null when it is none, or larger than it may be, or than `left`, which it takes its own from. */
sk_sp<SkImage> openPicture(const std::string &path, int64_t &left);

} // namespace zwo::lens
