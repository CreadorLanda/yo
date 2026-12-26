#include "drawer.hpp"

#include <algorithm>
#include <cmath>
#include <utility>

namespace zwo::lens {

Drawer::Drawer(std::unique_ptr<Engine> engine, std::shared_ptr<Worn> worn, float budget)
    : engine_(std::move(engine)), worn_(std::move(worn)), measured_(budget > 0), gauge_(budget > 0 ? budget : 1) {}

std::array<int, 2> Drawer::sizeOf(int width, int height) const {
  const float scale = measured_ ? gauge_.scale() : 1;
  const auto even = [&](int v) { return std::max(2, static_cast<int>(std::lround(static_cast<float>(v) * scale / 2)) * 2); };
  return {even(width), even(height)};
}

Wear Drawer::dressed(float time, bool bare) {
  Wear wear = worn_->now();
  wear.time = time;
  if (wear.recipes[0] != last_) {
    last_ = wear.recipes[0];
    gauge_.again();
  }
  if (bare || (measured_ && gauge_.off())) wear.recipes = {nullptr, nullptr};
  std::string why;
  if (!engine_->dress(wear, why)) worn_->say("bad", why);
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
  const bool done = engine_->paint(frame, dressed(time, bare));
  measure();
  return done;
}

bool Drawer::paintHeld(int width, int height, float time, bool bare) {
  const bool done = engine_->paintHeld(width, height, dressed(time, bare));
  measure();
  return done;
}

bool Drawer::save(const std::string &path, int quality) { return engine_->save(path, quality, dressed(0, false)); }

bool Drawer::idle() const {
  const Wear wear = worn_->now();
  return (!wear.recipes[0] || (measured_ && gauge_.off())) && wear.split == 0;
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
