#pragma once

#include <array>
#include <functional>
#include <memory>
#include <mutex>
#include <string>
#include <vector>

#include "engine.hpp"

namespace zwo::lens {

/**
 * What somebody chose to see. JavaScript and the finger write here, and whoever
 * draws reads it once for each frame: they are on different threads, and neither
 * waits for the other's work.
 */
class Worn {
public:
  /** The one with this name, or a new one. It lives for as long as somebody holds it. */
  static std::shared_ptr<Worn> named(const std::string &name);

  void wear(Recipe recipe, std::vector<float> controls);
  /** Another one, ready to come in from a side as `split` leaves 0. */
  void bring(Recipe recipe, std::vector<float> controls);
  /** The one that was coming in is now the one that is worn. */
  void settle();
  void turn(std::vector<float> controls);
  void split(float split);
  float split() const;
  void touch(float x, float y);
  void seed(float seed);
  float seed() const;
  /** The picture as it was, for as long as it is true. */
  void bare(bool bare);
  bool bare() const;
  /** To be compiled before it is worn. */
  void prepare(Recipe recipe);

  Wear now() const;
  /** What was asked to be prepared since this was last called. */
  std::vector<Recipe> prepared();

  /** Called with what happened where it is drawn, on whatever thread that is. */
  void hear(std::function<void(const std::string &what, const std::string &why)> heard);
  void say(const std::string &what, const std::string &why) const;

  /** Called after each change: a photo is drawn again only then. It must not call back here. */
  void changed(const void *who, std::function<void()> then);
  /** Once this returns, it is not being called and will not be. */
  void forget(const void *who);

private:
  void tell() const;

  mutable std::mutex lock_;
  Wear wear_;
  bool bare_ = false;
  std::vector<Recipe> next_;
  std::function<void(const std::string &, const std::string &)> heard_;
  mutable std::mutex calling_;
  std::vector<std::pair<const void *, std::function<void()>>> watching_;
};

} // namespace zwo::lens
