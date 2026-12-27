#pragma once

#include <atomic>
#include <chrono>
#include <condition_variable>
#include <cstdint>
#include <deque>
#include <functional>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

#include <pthread.h>

struct box;

namespace zwo {

/** Why an engine is over. */
enum class End {
  /** The app did not need it any more. */
  Stopped,
  /** Something took longer than it may, the script never rested, or it said too much ("talk"). */
  Time,
  /** It called itself too deep. */
  Depth,
  /** The script could not be loaded. */
  Load,
  /** There was no memory for a box, the engine broke, or the app had more to tell it than there is room for ("full"). */
  Broken,
};

struct Ears {
  /** The script says something to the app. */
  std::function<void(std::string)> say;
  /** Something in it failed and it goes on: what and where. */
  std::function<void(std::string)> failed;
  /** Told once, and nothing after it. */
  std::function<void(End, std::string)> ended;
};

/**
 * How long each thing may take, in milliseconds of the processor: a phone that is busy
 * with something else does not make a script late.
 */
struct Limits {
  int load = 1500;
  int event = 400;
  int frame = 120;
  /** It may work this share of the time for ever, and all of it for `at_once`. */
  double share = 0.75;
  double at_once = 6000;
};

/**
 * A mod at work: a box (box.h) with a thread of its own and a queue. Every call
 * returns at once, and may come from any thread. What the script answers comes
 * back through the ears, on the thread of the engine.
 *
 * Destroying it stops whatever it is doing, within the next loop.
 */
class Engine {
public:
  using Drawn = std::function<void(std::vector<uint8_t>)>;

  Engine(Ears ears, Limits limits = {});
  ~Engine();
  Engine(const Engine &) = delete;
  Engine &operator=(const Engine &) = delete;

  /** The runtime, and then the script of the creator. After them the compiler is gone. */
  void load(std::string runtime, std::string name, std::string script);
  void tell(std::string text);
  /** One picture of a canvas. Empty when there is nothing to draw, or nobody left to draw it. */
  void frame(uint32_t view, double time, Drawn drawn);
  void stop();

  /** What it holds now, in bytes, and how much of the time it has been working, from 0 to 1. */
  size_t memory() const { return memory_; }
  double busy() const { return busy_; }

private:
  using Clock = std::chrono::steady_clock;
  struct Task {
    enum Kind { Load, Tell, Frame, Wake } kind;
    std::string text, name, script;
    uint32_t view = 0;
    double time = 0;
    Drawn drawn;
  };

  static void *work(void *);
  void work();
  void put(Task);
  bool take(Task &);
  void end(End why, std::string detail);
  int run(Task &);
  /** Counts what a task took, in milliseconds. False when the script never rests. */
  bool rested(double worked);
  /** Counts what it says to the app, in bytes, before any of it is copied. False when it is too much, and then it stops. */
  bool spoke(size_t length);

  static void on_say(void *, const char *, size_t);
  static void on_drawn(void *, const uint8_t *, size_t);
  static void on_later(void *, double);
  static void on_failed(void *, const char *, size_t);

  const Ears ears_;
  const Limits limits_;
  pthread_t thread_{};
  bool running_ = false;

  std::mutex lock_;
  std::condition_variable news_;
  std::deque<Task> tasks_;
  size_t waiting_ = 0;
  bool stopping_ = false;
  bool full_ = false;
  box *box_ = nullptr;

  // Only for the thread of the engine.
  Clock::time_point wake_at_ = Clock::time_point::max();
  std::vector<uint8_t> picture_;
  std::string last_failure_;
  double allowance_;
  Clock::time_point counted_;
  double words_;
  Clock::time_point spoke_at_;
  bool shouted_ = false;

  std::atomic<size_t> memory_{0};
  std::atomic<double> busy_{0};
};

} // namespace zwo
