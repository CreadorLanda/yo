// The engine as the app has it: threads, time, and what is told to whom.
#include <atomic>
#include <cstdio>
#include <future>
#include <memory>

#include "../cpp/mod-engine.hpp"

using namespace std::chrono_literals;
using zwo::End;
using zwo::Engine;

namespace {
int bad = 0;
void check(bool ok, const char *what) {
  std::printf("%s %s\n", ok ? "ok  " : "FAIL", what);
  if (!ok) bad++;
}

const char *kRuntime = R"(
const a = __app; delete globalThis.__app;
let due = [], n = 0;
globalThis.setTimeout = (f, ms = 0) => { due.push({ at: a.now() + ms, f, id: ++n }); plan(); return n; };
const plan = () => { due.sort((x, y) => x.at - y.at); a.later(due.length ? Math.max(0, due[0].at - a.now()) : -1); };
a.module('@zwosocial/mod/ui', { hi: (x) => a.say(String(x)) });
a.ends((t) => globalThis.onHear?.(t), (v, t) => globalThis.onDraw?.(v, t), () => { const now = a.now(); const go = due.filter((d) => d.at <= now); due = due.filter((d) => d.at > now); for (const d of go) d.f(); plan(); });
)";

struct Mod {
  std::mutex lock;
  std::condition_variable news;
  std::vector<std::string> said, failed;
  bool over = false;
  End why{};
  std::string detail;
  std::unique_ptr<Engine> engine;

  explicit Mod(const std::string &script, zwo::Limits limits = {}) {
    engine = std::make_unique<Engine>(zwo::Ears{
        [this](std::string t) { std::lock_guard<std::mutex> h(lock); said.push_back(std::move(t)); news.notify_all(); },
        [this](std::string t) { std::lock_guard<std::mutex> h(lock); failed.push_back(std::move(t)); news.notify_all(); },
        [this](End w, std::string d) { std::lock_guard<std::mutex> h(lock); over = true; why = w; detail = std::move(d); news.notify_all(); },
    }, limits);
    engine->load(kRuntime, "main.js", "import { hi } from '@zwosocial/mod/ui';" + script);
  }
  bool hears(const std::string &what, std::chrono::milliseconds in = 30s) {
    std::unique_lock<std::mutex> h(lock);
    return news.wait_for(h, in, [&] { for (auto &s : said) if (s == what) return true; return false; });
  }
  bool fails(size_t times, std::chrono::milliseconds in = 30s) {
    std::unique_lock<std::mutex> h(lock);
    return news.wait_for(h, in, [&] { return failed.size() == times; }) && !over;
  }
  bool ends(End w, std::chrono::milliseconds in = 30s) {
    std::unique_lock<std::mutex> h(lock);
    return news.wait_for(h, in, [&] { return over; }) && why == w;
  }
};
} // namespace

int main() {
  {
    Mod m("hi('up'); globalThis.onHear = (t) => hi('heard ' + t);");
    check(m.hears("up"), "a script starts and speaks");
    m.engine->tell("one");
    m.engine->tell("two");
    check(m.hears("heard two"), "it hears, in order");
    m.engine->stop();
    check(m.ends(End::Stopped), "it is told that it is over");
  }
  {
    Mod m("setTimeout(() => hi('later'), 30); setTimeout(() => hi('sooner'), 5);");
    check(m.hears("later") && m.said.front() == "sooner", "timers go in their order");
  }
  {
    Mod m("globalThis.onHear = () => { for (;;); };");
    m.engine->tell("x");
    const auto from = std::chrono::steady_clock::now();
    const bool ended = m.ends(End::Time);
    const auto took = std::chrono::steady_clock::now() - from;
    // The 400 ms are of the processor. By the clock on the wall a busy computer takes longer.
    check(ended && took > 350ms && took < 10s, "a loop is stopped after its 400 ms");
  }
  {
    Mod m("for (;;);", {.load = 100});
    check(m.ends(End::Time, 1s) && m.detail == "100", "so is one that never loads");
  }
  {
    Mod m("throw new Error('no');");
    check(m.ends(End::Load) && m.detail.rfind("Error: no\n", 0) == 0, "one that throws while loading says why");
  }
  {
    Mod m("globalThis.onHear = () => { throw new Error('once'); }; hi('up');");
    m.engine->tell("x");
    m.engine->tell("x");
    check(m.fails(2), "one that throws later goes on");
  }
  {
    Mod m("const out = new Float32Array(4); globalThis.onDraw = (v, t) => { out.set([v, t, 7, 8]); return out.subarray(0, 3); }; hi('up');");
    std::promise<std::vector<uint8_t>> got;
    m.engine->frame(3, 1.5, [&](std::vector<uint8_t> b) { got.set_value(std::move(b)); });
    const auto bytes = got.get_future().get();
    const auto *f = reinterpret_cast<const float *>(bytes.data());
    check(bytes.size() == 12 && f[0] == 3 && f[1] == 1.5f && f[2] == 7, "a picture comes back as numbers");
  }
  {
    std::promise<size_t> got;
    Mod m("globalThis.onDraw = () => { for (;;); };");
    m.engine->frame(1, 0, [&](std::vector<uint8_t> b) { got.set_value(b.size()); });
    check(got.get_future().get() == 0 && m.ends(End::Time), "a picture that never comes is answered all the same");
    std::promise<size_t> after;
    m.engine->frame(1, 0, [&](std::vector<uint8_t> b) { after.set_value(b.size()); });
    check(after.get_future().get() == 0, "and so is one asked for after the end");
  }
  {
    zwo::Limits tight;
    tight.share = 0.05;
    tight.at_once = 300;
    Mod m("const spin = () => { const t = Date.now(); while (Date.now() - t < 50); setTimeout(spin, 0); }; spin();", tight);
    check(m.ends(End::Time) && m.detail == "busy", "one that never rests is stopped in the end");
  }
  {
    Mod one("Promise.reject('é'.repeat(4e6));");
    check(one.fails(1) && one.failed[0].size() <= 4000, "an error is cut");
    // Many in each turn, or a slow computer could go on for ever within what it may say in a second.
    const auto from = std::chrono::steady_clock::now();
    Mod m("const e = 'x'.repeat(3e3); const go = () => { for (let i = 0; i < 500; i++) Promise.reject(e); setTimeout(go, 1); }; go();");
    check(m.ends(End::Time) && m.detail == "talk", "one that never stops failing is stopped");
    size_t held = 0;
    for (auto &f : m.failed) held += f.size();
    const std::chrono::duration<double> took = std::chrono::steady_clock::now() - from;
    check(held < (9 + 3 * took.count()) * (1 << 20), "and it said no more than it may");
  }
  {
    Mod m("hi('x'.repeat(4e6)); hi('after');");
    check(m.ends(End::Time) && m.detail == "talk" && m.said.empty(), "what is too long is not copied, and it ends there");
  }
  {
    Mod m("const all = new Float32Array(6e5); globalThis.onDraw = () => all; hi('up');");
    std::promise<size_t> got;
    m.engine->frame(1, 0, [&](std::vector<uint8_t> b) { got.set_value(b.size()); });
    check(got.get_future().get() == 0, "a picture with too much in it is no picture");
  }
  {
    Mod m("globalThis.onHear = () => {}; hi('up');");
    m.hears("up");
    m.engine->tell(std::string(9u << 20, 'x'));
    check(m.ends(End::Broken) && m.detail == "full", "one that cannot be told something does not go on without it");
  }
  {
    const auto from = std::chrono::steady_clock::now();
    for (int i = 0; i < 200; i++) {
      Mod m("globalThis.onHear = () => { for (;;); };");
      m.engine->tell("x");
    }
    check(std::chrono::steady_clock::now() - from < 60s, "two hundred open and close while they hang");
  }
  {
    std::vector<std::unique_ptr<Mod>> all;
    for (int i = 0; i < 24; i++) all.push_back(std::make_unique<Mod>("let n = 0; globalThis.onHear = () => { for (let i = 0; i < 1e5; i++) n += i; hi('done'); };"));
    for (int k = 0; k < 20; k++) for (auto &m : all) m->engine->tell("x");
    bool ok = true;
    for (auto &m : all) {
      std::unique_lock<std::mutex> h(m->lock);
      ok &= m->news.wait_for(h, 90s, [&] { return m->said.size() == 20; });
    }
    check(ok, "twenty four work at the same time");
  }
  std::printf(bad ? "%d of them went wrong.\n" : "The engine holds.\n", bad);
  return bad != 0;
}
