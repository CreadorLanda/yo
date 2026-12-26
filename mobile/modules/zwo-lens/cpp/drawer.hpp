#pragma once

#include <memory>
#include <string>

#include "engine.hpp"
#include "gauge.hpp"
#include "worn.hpp"

namespace zwo::lens {

/** For each frame, in milliseconds: what the viewfinder and a video may take of the card, and what a live may, which also has to be sent. */
inline constexpr float kSeen = 16;
inline constexpr float kSent = 12;

/**
 * An engine that wears what somebody chose, and gives way when the card does not
 * keep up. It is what Android and iOS both hold, each on its own thread.
 *
 * What it says, through `Worn::say`: `smaller` when it works on a smaller
 * picture, `slow` when it took the filter off, `burning` when it did so because
 * the phone is too hot, `bad` when one cannot be drawn.
 */
class Drawer {
public:
  /** `budget`: 0 for something that nobody waits for, as a photo or a video that is being written. */
  Drawer(std::unique_ptr<Engine> engine, std::shared_ptr<Worn> worn, float budget);

  /** How large to draw something that is this large, both even, as a video wants them. */
  std::array<int, 2> sizeOf(int width, int height) const;

  /**
   * How hot the phone is: 0, 1 when it has to work less, 2 when it must not work
   * at all. It is asked of every frame that somebody waits for. A photo and a
   * video that are being written are whole whatever happens.
   */
  void heat(int level) { heat_ = level; }

  /** `bare`: as if nothing were worn. Of what is being written, false when what is worn cannot be drawn. */
  bool paint(const Frame &frame, float time, bool bare = false);
  bool paintHeld(int width, int height, float time, bool bare = false);
  bool save(const std::string &path, int quality);

  /** Whether there is anything to draw: with nothing worn, a frame may go by as it came. */
  bool idle();
  /** Compiles one thing that was asked for ahead of time. False when there is none. */
  bool prepareOne();

  Engine &engine() { return *engine_; }
  bool moves() const { return engine_->moves(); }

private:
  Wear dressed(float time, bool bare);
  void measure();
  /** What was found out of the last filter is not of the one that came. */
  void meet(const Wear &wear);
  /** Nothing is drawn, whatever is worn. */
  bool rests() const { return measured_ && (gauge_.off() || heat_ >= 2); }

  std::unique_ptr<Engine> engine_;
  std::shared_ptr<Worn> worn_;
  bool measured_;
  Gauge gauge_;
  int heat_ = 0;
  bool toldOfHeat_ = false;
  /** What is worn could not be drawn. */
  bool bad_ = false;
  std::shared_ptr<const Recipe> last_;
  std::vector<Recipe> next_;
};

} // namespace zwo::lens
