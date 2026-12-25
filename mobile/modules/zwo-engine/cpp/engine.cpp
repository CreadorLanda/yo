#include "engine.hpp"

#include <algorithm>
#include <atomic>
#include <cmath>
#include <map>

#include "box.h"

namespace zwo {
namespace {

/** The stack of the thread, and how much of it the script may use. The rest is for what the app does when it is called. */
constexpr size_t kStack = 4u << 20;
constexpr size_t kStackOfScript = 3u << 20;
/** More than this waiting, and nobody is listening. */
constexpr size_t kTasksMost = 2000;
constexpr size_t kWaitingMost = 8u << 20;
/** A script may work three quarters of the time for ever, and all of it for this long. */
constexpr double kShare = 0.75;
constexpr double kAtOnce = 6000;

/** One thread for every engine: it says stop to whatever passes its time. */
class Watch {
public:
  static Watch &shared() {
    static Watch *watch = new Watch(); // For as long as the app lives.
    return *watch;
  }
  void on(box *b, std::chrono::steady_clock::time_point until) {
    std::lock_guard<std::mutex> hold(lock_);
    until_[b] = until;
    news_.notify_one();
  }
  /** False when it was already told to stop. */
  bool off(box *b) {
    std::lock_guard<std::mutex> hold(lock_);
    return until_.erase(b) > 0;
  }

private:
  Watch() {
    std::thread([this] { run(); }).detach();
  }
  void run() {
    std::unique_lock<std::mutex> hold(lock_);
    for (;;) {
      if (until_.empty()) {
        news_.wait(hold);
        continue;
      }
      // A copy: while this waits, the engine it is of may take it out.
      const auto next = std::min_element(until_.begin(), until_.end(), [](auto &a, auto &b) { return a.second < b.second; })->second;
      if (news_.wait_until(hold, next) == std::cv_status::no_timeout) continue;
      const auto now = std::chrono::steady_clock::now();
      for (auto it = until_.begin(); it != until_.end();) {
        if (it->second > now) {
          ++it;
          continue;
        }
        box_stop(it->first);
        it = until_.erase(it);
      }
    }
  }
  std::mutex lock_;
  std::condition_variable news_;
  std::map<box *, std::chrono::steady_clock::time_point> until_;
};

double ms(std::chrono::steady_clock::duration d) { return std::chrono::duration<double, std::milli>(d).count(); }

} // namespace

Engine::Engine(Ears ears, Limits limits) : ears_(std::move(ears)), limits_(limits), allowance_(kAtOnce), counted_(Clock::now()) {
  pthread_attr_t attr;
  pthread_attr_init(&attr);
  pthread_attr_setstacksize(&attr, kStack);
  running_ = pthread_create(&thread_, &attr, &Engine::work, this) == 0;
  pthread_attr_destroy(&attr);
  if (!running_) ears_.ended(End::Broken, "no thread");
}

Engine::~Engine() {
  stop();
  if (running_) pthread_join(thread_, nullptr);
}

void Engine::stop() {
  std::lock_guard<std::mutex> hold(lock_);
  stopping_ = true;
  if (box_) box_stop(box_);
  news_.notify_all();
}

void Engine::put(Task task) {
  {
    std::lock_guard<std::mutex> hold(lock_);
    const size_t size = task.text.size() + task.script.size();
    if (!stopping_ && tasks_.size() < kTasksMost && waiting_ + size < kWaitingMost) {
      waiting_ += size;
      tasks_.push_back(std::move(task));
      news_.notify_one();
      return;
    }
  }
  if (task.drawn) task.drawn({});
}

void Engine::load(std::string runtime, std::string name, std::string script) {
  Task t{Task::Load};
  t.text = std::move(runtime);
  t.name = std::move(name);
  t.script = std::move(script);
  put(std::move(t));
}
void Engine::tell(std::string text) {
  Task t{Task::Tell};
  t.text = std::move(text);
  put(std::move(t));
}
void Engine::frame(uint32_t view, double time, Drawn drawn) {
  Task t{Task::Frame};
  t.view = view;
  t.time = time;
  t.drawn = std::move(drawn);
  put(std::move(t));
}

bool Engine::take(Task &task) {
  std::unique_lock<std::mutex> hold(lock_);
  for (;;) {
    if (stopping_) return false;
    if (!tasks_.empty()) {
      task = std::move(tasks_.front());
      tasks_.pop_front();
      waiting_ -= task.text.size() + task.script.size();
      return true;
    }
    if (wake_at_ == Clock::time_point::max()) news_.wait(hold);
    else if (Clock::now() >= wake_at_) {
      wake_at_ = Clock::time_point::max();
      task = Task{Task::Wake};
      return true;
    } else news_.wait_until(hold, wake_at_);
  }
}

void *Engine::work(void *self) {
#if defined(__APPLE__)
  pthread_setname_np("zwo-mod");
#else
  pthread_setname_np(pthread_self(), "zwo-mod");
#endif
  static_cast<Engine *>(self)->work();
  return nullptr;
}

void Engine::work() {
  static const box_app app = {&Engine::on_say, &Engine::on_drawn, &Engine::on_later, &Engine::on_failed};
  box *b = box_open(&app, this, kStackOfScript);
  {
    std::lock_guard<std::mutex> hold(lock_);
    box_ = b;
  }
  End why = End::Stopped;
  std::string detail;
  if (!b) why = End::Broken;
  for (Task task; b && take(task);) {
    const int budget = task.kind == Task::Load ? limits_.load : task.kind == Task::Frame ? limits_.frame : limits_.event;
    const auto from = Clock::now();
    picture_.clear();
    Watch::shared().on(b, from + std::chrono::milliseconds(budget));
    const int got = run(task);
    const bool in_time = Watch::shared().off(b);
    const auto to = Clock::now();
    memory_ = box_used(b);
    if (task.drawn) task.drawn(std::move(picture_));

    if (got == BOX_THREW && task.kind == Task::Load) {
      why = End::Load;
      detail = std::move(last_failure_);
      break;
    }
    if (got == BOX_TOO_DEEP) why = End::Depth;
    else if (got == BOX_BROKE) why = End::Broken;
    else if (got == BOX_STOPPED && !in_time) {
      why = End::Time;
      detail = std::to_string(budget);
    } else if (got != BOX_STOPPED && !rested(from, to)) {
      why = End::Time;
      detail = "busy";
    } else if (got != BOX_STOPPED) continue;
    break;
  }
  std::deque<Task> left;
  {
    std::lock_guard<std::mutex> hold(lock_);
    stopping_ = true;
    box_ = nullptr;
    left.swap(tasks_);
  }
  box_close(b);
  memory_ = 0;
  for (auto &task : left)
    if (task.drawn) task.drawn({});
  ears_.ended(why, std::move(detail));
}

int Engine::run(Task &t) {
  switch (t.kind) {
  case Task::Load: {
    int got = box_run(box_, "zwo", t.text.data(), t.text.size(), false);
    if (got == BOX_FINE) got = box_run(box_, t.name.c_str(), t.script.data(), t.script.size(), true);
    if (got == BOX_FINE) got = box_shut(box_);
    return got;
  }
  case Task::Tell:
    return box_tell(box_, t.text.data(), t.text.size());
  case Task::Frame:
    return box_frame(box_, t.view, t.time);
  case Task::Wake:
    return box_wake(box_);
  }
  return BOX_BROKE;
}

bool Engine::rested(Clock::time_point from, Clock::time_point to) {
  const double worked = ms(to - from), since = ms(to - counted_);
  counted_ = to;
  allowance_ = std::min(kAtOnce, allowance_ + since * kShare) - worked;
  // Of the last second or so.
  const double keep = std::exp(-since / 1000);
  busy_ = busy_ * keep + (since > 0 ? worked / since : 0) * (1 - keep);
  return allowance_ > 0;
}

void Engine::on_say(void *self, const char *text, size_t length) { static_cast<Engine *>(self)->ears_.say(std::string(text, length)); }
void Engine::on_failed(void *self, const char *text, size_t length) {
  auto *e = static_cast<Engine *>(self);
  e->last_failure_.assign(text, length);
  e->ears_.failed(e->last_failure_);
}
void Engine::on_drawn(void *self, const uint8_t *bytes, size_t length) { static_cast<Engine *>(self)->picture_.assign(bytes, bytes + length); }
void Engine::on_later(void *self, double in) {
  auto *e = static_cast<Engine *>(self);
  // Not more often than a screen draws: a script that asks for "now" over and over would never rest.
  e->wake_at_ = in < 0 || !std::isfinite(in) ? Clock::time_point::max() : Clock::now() + std::chrono::microseconds((int64_t)(std::clamp(in, 1.0, 864e5) * 1000));
}

} // namespace zwo
