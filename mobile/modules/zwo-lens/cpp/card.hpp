#pragma once

#include <array>
#include <map>
#include <memory>
#include <string>
#include <vector>

#include "engine.hpp"
#include "lens.hpp"

#include "include/core/SkImage.h"
#include "include/core/SkMatrix.h"
#include "include/core/SkRefCnt.h"
#include "include/core/SkShader.h"
#include "include/core/SkSurface.h"
#include "include/gpu/ganesh/GrDirectContext.h"

namespace zwo::lens {

/**
 * All that an engine does that is the same on every card. What is not, how a
 * frame comes in and where a picture goes out, is in `card-gl.cpp` and in
 * `ios/card-metal.mm`.
 */
class Card : public Engine {
public:
  explicit Card(sk_sp<GrDirectContext> context);
  ~Card() override;

  bool dress(const Wear &wear, std::string &said) override;
  void prepare(const Recipe &recipe) override;
  bool paint(const Frame &frame, const Wear &wear) override;
  bool pass(const Frame &frame, const Target &target) override;
  bool put(const Target &target) override;
  bool take(int width, int height, std::vector<uint8_t> &into) override;
  std::array<int, 2> hold(const std::string &path, int most) override;
  bool paintHeld(int width, int height, const Wear &wear) override;
  bool save(const std::string &path, int quality, const Wear &wear) override;
  float took() override;
  bool moves() const override;
  void lost() override;

protected:
  /** What a picture of the card gives, in the points of the frame as it is seen. */
  virtual sk_sp<SkShader> lookAt(const Frame &frame) = 0;
  virtual sk_sp<SkSurface> surfaceOf(const Target &target) = 0;
  /** Somebody else used the card since the last time. */
  virtual void again() = 0;

  GrDirectContext *context() const { return context_.get(); }
  /** One of our own shaders, compiled once. */
  sk_sp<SkRuntimeEffect> own(const char *sksl);
  /** The two planes of a pixel buffer, as colours: the light in the red of the first, and in the second blue and red less the light. */
  sk_sp<SkShader> joined(sk_sp<SkShader> light, sk_sp<SkShader> colour, const Frame &frame);
  /** From a picture that has `width` by `height` points to the frame, given where each point of the frame is in it. */
  static SkMatrix placed(const std::array<float, 9> &place, float width, float height, const Frame &frame);

private:
  using Worn = std::shared_ptr<const Lens>;

  Worn ready(const Recipe &recipe, std::string &said);
  /** What comes in, with the light of a screen, and smooth when it is drawn much smaller. */
  sk_sp<SkShader> comes(const Frame &frame);
  sk_sp<SkSurface> room(int width, int height);
  bool draw(sk_sp<SkShader> frame, bool drawn, int width, int height, const Wear &wear);
  /** On a picture of its own. In strips when it is large, so that the card is never kept for long. */
  sk_sp<SkImage> flat(const sk_sp<SkShader> &shader, int width, int height);
  void time(SkSurface *surface);
  sk_sp<SkShader> held(int width, int height) const;
  static Moment moment(const Wear &wear, int side, int width, int height);

  sk_sp<GrDirectContext> context_;
  std::map<const char *, sk_sp<SkRuntimeEffect>> own_;
  /** What was compiled lately, by the text of its program: going back to a filter costs nothing. */
  std::vector<std::pair<std::string, Worn>> known_;
  std::array<std::shared_ptr<const Recipe>, 2> asked_;
  std::array<Worn, 2> worn_;

  sk_sp<SkImage> seen_;
  sk_sp<SkImage> held_;
  SkMatrix heldTurn_;
  std::array<int, 2> heldSize_{0, 0};

  /** Outlives the engine, since the card may answer after it is gone. */
  struct Clock {
    float ms = -1;
  };
  std::shared_ptr<Clock> clock_ = std::make_shared<Clock>();
  bool counts_ = false;
  int frames_ = 0;
};

} // namespace zwo::lens
