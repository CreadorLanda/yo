#include "worn.hpp"

#include <algorithm>
#include <map>
#include <utility>

namespace zwo::lens {
namespace {

std::shared_ptr<const Recipe> shared(Recipe recipe) {
  return recipe.program.empty() ? nullptr : std::make_shared<const Recipe>(std::move(recipe));
}

} // namespace

std::shared_ptr<Worn> Worn::named(const std::string &name) {
  static std::mutex lock;
  static std::map<std::string, std::weak_ptr<Worn>> all;
  const std::lock_guard<std::mutex> hold(lock);
  auto &known = all[name];
  auto worn = known.lock();
  if (!worn) known = worn = std::make_shared<Worn>();
  for (auto it = all.begin(); it != all.end();) it = it->second.expired() ? all.erase(it) : std::next(it);
  return worn;
}

void Worn::wear(Recipe recipe, std::vector<float> controls) {
  {
    const std::lock_guard<std::mutex> hold(lock_);
    wear_.recipes[0] = shared(std::move(recipe));
    wear_.controls[0] = std::move(controls);
    wear_.split = 0;
  }
  tell();
}

void Worn::bring(Recipe recipe, std::vector<float> controls) {
  {
    const std::lock_guard<std::mutex> hold(lock_);
    wear_.recipes[1] = shared(std::move(recipe));
    wear_.controls[1] = std::move(controls);
  }
  tell();
}

void Worn::settle() {
  {
    const std::lock_guard<std::mutex> hold(lock_);
    // Swapped, and not copied: the one that leaves is the one that is likely to come back.
    std::swap(wear_.recipes[0], wear_.recipes[1]);
    std::swap(wear_.controls[0], wear_.controls[1]);
    wear_.split = 0;
  }
  tell();
}

void Worn::turn(std::vector<float> controls) {
  {
    const std::lock_guard<std::mutex> hold(lock_);
    wear_.controls[0] = std::move(controls);
  }
  tell();
}

void Worn::split(float split) {
  {
    const std::lock_guard<std::mutex> hold(lock_);
    wear_.split = std::clamp(split, -1.0f, 1.0f);
  }
  tell();
}

float Worn::split() const {
  const std::lock_guard<std::mutex> hold(lock_);
  return wear_.split;
}

void Worn::touch(float x, float y) {
  {
    const std::lock_guard<std::mutex> hold(lock_);
    wear_.touchX = x;
    wear_.touchY = y;
  }
  tell();
}

void Worn::seed(float seed) {
  {
    const std::lock_guard<std::mutex> hold(lock_);
    wear_.seed = seed;
  }
  tell();
}

float Worn::seed() const {
  const std::lock_guard<std::mutex> hold(lock_);
  return wear_.seed;
}

void Worn::bare(bool bare) {
  {
    const std::lock_guard<std::mutex> hold(lock_);
    bare_ = bare;
  }
  tell();
}

bool Worn::bare() const {
  const std::lock_guard<std::mutex> hold(lock_);
  return bare_;
}

void Worn::prepare(Recipe recipe) {
  if (recipe.program.empty()) return;
  {
    const std::lock_guard<std::mutex> hold(lock_);
    next_.push_back(std::move(recipe));
    // A finger that goes past ten filters is not waiting for the first of them.
    if (next_.size() > 3) next_.erase(next_.begin());
  }
  tell();
}

Wear Worn::now() const {
  const std::lock_guard<std::mutex> hold(lock_);
  if (!bare_) return wear_;
  Wear as = wear_;
  as.recipes = {nullptr, nullptr};
  return as;
}

std::vector<Recipe> Worn::prepared() {
  const std::lock_guard<std::mutex> hold(lock_);
  return std::exchange(next_, {});
}

void Worn::hear(std::function<void(const std::string &, const std::string &)> heard) {
  const std::lock_guard<std::mutex> hold(lock_);
  heard_ = std::move(heard);
}

void Worn::say(const std::string &what, const std::string &why) const {
  std::function<void(const std::string &, const std::string &)> heard;
  {
    const std::lock_guard<std::mutex> hold(lock_);
    heard = heard_;
  }
  if (heard) heard(what, why);
}

void Worn::changed(const void *who, std::function<void()> then) {
  const std::lock_guard<std::mutex> hold(calling_);
  watching_.emplace_back(who, std::move(then));
}

void Worn::forget(const void *who) {
  const std::lock_guard<std::mutex> hold(calling_);
  watching_.erase(std::remove_if(watching_.begin(), watching_.end(), [&](const auto &w) { return w.first == who; }), watching_.end());
}

void Worn::tell() const {
  const std::lock_guard<std::mutex> hold(calling_);
  for (const auto &w : watching_) w.second();
}

} // namespace zwo::lens
