#include "drawer.hpp"

#include <algorithm>
#include <cmath>
#include <utility>

namespace zwo::lens {

Drawer::Drawer(std::unique_ptr<Engine> engine, std::shared_ptr<Worn> worn, float budget)
    : engine_(std::move(engine)), worn_(std::move(worn)), measured_(budget > 0), gauge_(budget > 0 ? budget : 1) {}

std::array<int, 2> Drawer::sizeOf(int width, int height) const {
  const float scale = !measured_ ? 1 : heat_ > 0 ? std::min(gauge_.scale(), Gauge::kScales.back()) : gauge_.scale();
  const auto even = [&](int v) { return std::max(2, static_cast<int>(std::lround(static_cast<float>(v) * scale / 2)) * 2); };
  return {even(width), even(height)};
}

void Drawer::meet(const Wear &wear) {
  if (wear.recipes[0] != last_) {
    last_ = wear.recipes[0];
    gauge_.again();
    toldOfHeat_ = false;
  }
  if (!measured_ || heat_ < 2) toldOfHeat_ = false;
  else if (last_ && !std::exchange(toldOfHeat_, true)) worn_->say("burning", "");
}

Wear Drawer::dressed(float time, bool bare) {
  Wear wear = worn_->now();
  wear.time = time;
  meet(wear);
  if (bare || rests()) wear.recipes = {nullptr, nullptr};
  std::string why;
  bad_ = !engine_->dress(wear, why);
  if (bad_ && !why.empty()) worn_->say("bad", why);
  return wear;
}

void Drawer::measure() {
  const float ms = engine_->took();
  if (!measured_ || ms < 0 || !last_) return;
  switch (gauge_.took(ms)) {
  case Gauge::Turn::smaller: worn_->say("smaller", std::to_string(gauge_.scale())); break;
  case Gauge::Turn::off: worn_->say("slow", std::to_string(ms)); break;
  case Gauge::Turn::same: break;
  }
}

bool Drawer::paint(const Frame &frame, float time, bool bare) {
  const Wear wear = dressed(time, bare);
  // What is seen goes on without it. What is written would be taken for one that has it.
  if (bad_ && !measured_) return false;
  const bool done = engine_->paint(frame, wear);
  measure();
  return done;
}

bool Drawer::paintHeld(int width, int height, float time, bool bare) {
  const bool done = engine_->paintHeld(width, height, dressed(time, bare));
  measure();
  return done;
}

bool Drawer::save(const std::string &path, int quality) {
  const Wear wear = dressed(0, false);
  return !bad_ && engine_->save(path, quality, wear);
}

bool Drawer::idle() {
  const Wear wear = worn_->now();
  meet(wear);
  return rests() || (!wear.recipes[0] && wear.split == 0);
}

bool Drawer::prepareOne() {
  auto more = worn_->prepared();
  std::move(more.begin(), more.end(), std::back_inserter(next_));
  if (next_.empty()) return false;
  engine_->prepare(next_.front());
  next_.erase(next_.begin());
  return true;
}

} // namespace zwo::lens
