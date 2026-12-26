/**
 * The drawing core on this computer: `tests/build.sh <folder>` and then
 * `<folder>/core_test <this folder>`. Built with SANITIZE=address,undefined or
 * SANITIZE=thread, it is also how leaks and races are looked for.
 */
#include <atomic>
#include <cmath>
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <random>
#include <sstream>
#include <thread>

#include "card.hpp"
#include "drawer.hpp"
#include "engine.hpp"
#include "gauge.hpp"
#include "no-screen.hpp"
#include "program.hpp"
#include "rest-gl.hpp"
#include "worn.hpp"

#include "include/core/SkBitmap.h"
#include "include/core/SkColorSpace.h"
#include "include/core/SkStream.h"
#include "include/encode/SkPngEncoder.h"
#include "include/gpu/ganesh/GrContextOptions.h"
#include "include/gpu/ganesh/gl/GrGLAssembleInterface.h"
#include "include/gpu/ganesh/gl/GrGLDirectContext.h"
#include "include/gpu/ganesh/gl/GrGLInterface.h"

using namespace zwo::lens;

namespace {

int failed = 0;
int looked = 0;

void check(bool right, const std::string &what) {
  looked++;
  if (right) return;
  failed++;
  std::cerr << "wrong: " << what << "\n";
}

/** A program of one shader. `uniforms`: the lines that say where its numbers come from. */
std::string programOf(const std::string &sksl, const std::string &uniforms = "", int pictures = 0, int controls = 0, bool around = false) {
  std::ostringstream out;
  out << "zwo.lens 1 " << pictures << " " << controls << "\nstage " << (around ? "around" : "through") << "\n"
      << uniforms << "look image image\nsksl " << sksl.size() << "\n" << sksl << "\nend\n";
  return out.str();
}

const std::string kSwap = "uniform shader image;\nhalf4 main(float2 at) { return image.eval(at).bgra; }";
const std::string kDark = "uniform shader image;\nhalf4 main(float2 at) { return half4(image.eval(at).rgb * 0.5, 1.0); }";
const std::string kLevel = "uniform shader image;\nuniform float level;\nhalf4 main(float2 at) { return half4(half3(half(level)), 1.0); }";

// The gauge

void gauge(const std::string &folder) {
  std::ifstream lines(folder + "/gauge.txt");
  Gauge gauge(1);
  std::string line;
  int read = 0;
  while (std::getline(lines, line)) {
    if (line.empty() || line[0] == '#') continue;
    std::istringstream in(line);
    std::string first, says;
    in >> first;
    if (first == "budget") {
      float budget = 0;
      in >> budget;
      gauge = Gauge(budget);
    } else if (first == "again") gauge.again();
    else {
      float ms = 0;
      float scale = 0;
      in >> ms >> says >> scale;
      auto last = Gauge::Turn::same;
      for (int i = std::stoi(first); i > 0; i--) last = gauge.took(ms);
      const std::string word = last == Gauge::Turn::same ? "same" : last == Gauge::Turn::smaller ? "smaller" : "off";
      check(word == says && gauge.scale() == scale, "the gauge, at: " + line + " (" + word + ")");
    }
    read++;
  }
  check(read > 15, "the lines of gauge.txt were read");
}

// The program

void program() {
  const std::string good = programOf(kLevel, "uniform level 1 control 0\n", 0, 1);
  check(Program::read(good).has_value(), "a good program is read");
  check(Program::read(good)->stages.size() == 1 && Program::read(good)->stages[0].sksl == kLevel, "with its shader whole");
  check(!Program::read(good)->moves(), "that does not move by itself");
  check(Program::read(programOf(kLevel, "uniform level 1 time\n"))->moves(), "one that asks for the time does");

  for (size_t cut = 0; cut < good.size() - 1; cut++) check(!Program::read(good.substr(0, cut)).has_value(), "one that was cut at " + std::to_string(cut));
  for (const char *bad : {
         "", "\n", "zwo.lens 2 0 0\nend\n", "zwo.lens 1 -1 0\nend\n", "zwo.lens 1 99999999999 0\nend\n", "zwo.lens 1 0 25\nend\n",
         "zwo.lens 1 0 0\nstage sideways\nend\n", "zwo.lens 1 0 0\nuniform a 1 time\nend\n", "zwo.lens 1 0 0\nstage through\nuniform a 5 time\nsksl 1\nx\nend\n",
         "zwo.lens 1 0 0\nstage through\nuniform a 1 control 0\nsksl 1\nx\nend\n", "zwo.lens 1 1 0\nstage through\nlook p picture 1 table\nsksl 1\nx\nend\n",
         "zwo.lens 1 1 0\nstage through\nlook p picture 0 upside\nsksl 1\nx\nend\n", "zwo.lens 1 0 0\nstage through\nuniform a 1 numbers nan\nsksl 1\nx\nend\n",
         "zwo.lens 1 0 0\nstage through\nuniform a 2 numbers 1\nsksl 1\nx\nend\n", "zwo.lens 1 0 0\nstage through\nsksl 999999999\nx\nend\n",
         "zwo.lens 1 0 0\nstage through\nsksl 1\nx\nsksl 1\nx\nend\n", "zwo.lens 1 0 0\nstage through\nend\n",
       })
    check(!Program::read(bad).has_value(), std::string("not a program: ") + bad);

  // Whatever is done to its letters, it is read or it is not, and nothing else happens.
  std::mt19937 dice(753);
  for (int i = 0; i < 20000; i++) {
    std::string spoiled = good;
    for (int k = static_cast<int>(dice() % 6); k >= 0; k--) spoiled[dice() % spoiled.size()] = static_cast<char>(dice() % 256);
    if (dice() % 3 == 0) spoiled.erase(dice() % spoiled.size(), dice() % 20);
    Program::read(spoiled);
  }
  check(true, "spoiled programs");
}

// What is worn

void worn() {
  const auto a = Worn::named("one");
  check(a == Worn::named("one"), "the same name is the same lens");
  check(a != Worn::named("another"), "and another name is another");
  std::weak_ptr<Worn> gone = Worn::named("short");
  check(gone.expired() && Worn::named("short") != nullptr, "one that nobody holds is let go of");

  a->wear({"P", {"1.png"}}, {0.5f});
  a->bring({"Q", {}}, {0.25f, 1});
  a->split(0.4f);
  auto now = a->now();
  check(now.recipes[0]->program == "P" && now.recipes[1]->program == "Q" && now.split == 0.4f, "two at once, with an edge");
  a->split(7);
  check(a->split() == 1, "the edge stays on the picture");
  a->settle();
  now = a->now();
  check(now.recipes[0]->program == "Q" && now.controls[0].size() == 2 && now.split == 0, "the one that came in is worn");
  a->bare(true);
  check(!a->now().recipes[0], "nothing is worn while it is bare");
  a->bare(false);
  check(a->now().recipes[0] && a->now().recipes[0]->program == "Q", "and then it is again");
  a->wear({"", {}}, {});
  check(!a->now().recipes[0], "an empty program is no filter");
  for (int i = 0; i < 9; i++) a->prepare({"P" + std::to_string(i), {}});
  const auto next = a->prepared();
  check(next.size() == 3 && next[2].program == "P8" && a->prepared().empty(), "only the last ones asked for are made ready, once");

  int told = 0;
  a->changed(&told, [&] { told++; });
  a->turn({1});
  a->touch(0.5f, 0.5f);
  a->forget(&told);
  a->turn({0});
  check(told == 2, "who watches is told of each change, until it stops");
}

/** One thread moves the finger while another draws, and a third comes and goes. */
void threads() {
  const auto a = Worn::named("busy");
  std::atomic<bool> on{true};
  std::atomic<int> told{0};
  std::thread finger([&] {
    for (int i = 0; on; i++) {
      a->split(static_cast<float>(i % 100) / 100);
      if (i % 50 == 0) a->bring({"P" + std::to_string(i % 7), {"x"}}, {1, 2});
      if (i % 90 == 0) a->settle();
      a->hear([&](const std::string &, const std::string &) { told++; });
    }
  });
  std::thread visitor([&] {
    while (on) {
      int here = 0;
      a->changed(&here, [&here] { here++; });
      std::this_thread::yield();
      // Once it has forgotten, `here` may go: a call that came later would write on nothing.
      a->forget(&here);
    }
  });
  size_t seen = 0;
  for (int i = 0; i < 20000 || seen == 0; i++) {
    const auto now = a->now();
    if (now.recipes[0]) seen += now.recipes[0]->program.size() + now.controls[0].size();
    a->say("smaller", "");
  }
  on = false;
  finger.join();
  visitor.join();
  a->hear(nullptr);
  check(told > 0, "and what was said was heard, whoever listened then");
}

// The drawer, with an engine that only says how long it took

struct Pretend : Engine {
  float ms = -1;
  bool good = true;
  std::array<bool, 2> has{false, false};
  bool dress(const Wear &wear, std::string &said) override {
    has = {wear.recipes[0] != nullptr, wear.recipes[1] != nullptr};
    if (!good) said = "it does not compile";
    return good;
  }
  void prepare(const Recipe &) override {}
  bool paint(const Frame &, const Wear &) override { return true; }
  bool put(const Target &) override { return true; }
  bool take(int, int, std::vector<uint8_t> &) override { return true; }
  std::array<int, 2> hold(const std::string &, int) override { return {0, 0}; }
  bool paintHeld(int, int, const Wear &) override { return true; }
  bool pass(const Frame &, const Target &) override { return true; }
  bool save(const std::string &, int, const Wear &) override { return true; }
  float took() override { return ms; }
  bool moves() const override { return false; }
  void lost() override {}
};

void drawer() {
  const auto a = Worn::named("slow");
  std::string said;
  a->hear([&](const std::string &what, const std::string &) { said += what + " "; });
  auto engine = std::make_unique<Pretend>();
  auto &card = *engine;
  Drawer drawer(std::move(engine), a, kSent);
  Frame frame;
  frame.width = 720;
  frame.height = 1280;

  card.ms = 40;
  for (int i = 0; i < 200; i++) drawer.paint(frame, 0);
  check(said.empty() && drawer.idle(), "with nothing worn, nobody is blamed for being slow");

  a->wear({"P", {}}, {});
  check(!drawer.idle(), "there is something to draw");
  for (int i = 0; i < 45; i++) drawer.paint(frame, 0);
  check(said == "smaller " && drawer.sizeOf(721, 1281) == std::array<int, 2>{360, 640}, "a smaller picture, with even sides: " + said);
  check(card.has[0], "still with the filter");
  for (int i = 0; i < 46; i++) drawer.paint(frame, 0);
  check(said == "smaller slow " && !card.has[0] && drawer.idle(), "and then without the filter: " + said);

  a->wear({"Q", {}}, {});
  drawer.paint(frame, 0);
  check(card.has[0] && drawer.sizeOf(720, 1280)[0] == 720, "another one is given its chance");
  drawer.paint(frame, 0, true);
  check(!card.has[0], "a bare picture wears nothing");

  said.clear();
  card.good = false;
  drawer.paint(frame, 0);
  check(said == "bad ", "one that cannot be drawn is said: " + said);

  auto patient = std::make_unique<Pretend>();
  patient->ms = 900;
  Drawer writes(std::move(patient), a, 0);
  said.clear();
  for (int i = 0; i < 100; i++) writes.paint(frame, 0);
  check(said.empty() && writes.sizeOf(720, 1280)[0] == 720, "nobody waits for a video that is being written");

  // A phone that gets hot: less work first, and none only when that was not enough.
  auto cool = std::make_unique<Pretend>();
  auto &seen = *cool;
  seen.ms = 1;
  Drawer warm(std::move(cool), a, kSeen);
  a->wear({"R", {}}, {});
  warm.paint(frame, 0);
  warm.heat(1);
  warm.paint(frame, 0);
  check(said.empty() && seen.has[0] && warm.sizeOf(720, 1280) == std::array<int, 2>{360, 640}, "hot: the filter stays, on a smaller picture: " + said);
  warm.heat(2);
  check(warm.idle(), "hotter: frames go by as they came");
  warm.paint(frame, 0);
  warm.paint(frame, 0);
  check(said == "burning " && !seen.has[0], "and that is said once: " + said);
  a->wear({"S", {}}, {});
  check(warm.idle() && said == "burning burning ", "whoever puts on another one is told too: " + said);
  warm.heat(0);
  check(!warm.idle(), "and once it is cool there is something to draw again");
  warm.paint(frame, 0);
  check(seen.has[0] && warm.sizeOf(720, 1280)[0] == 720, "on the whole picture");
  said.clear();
  writes.heat(2);
  writes.paint(frame, 0);
  check(said.empty() && writes.sizeOf(720, 1280)[0] == 720, "what is being written is whole however hot it is: " + said);

  // One that was too slow says nothing of the next one, also when nobody painted in between.
  auto slow = std::make_unique<Pretend>();
  slow->ms = 90;
  Drawer live(std::move(slow), a, kSent);
  for (int i = 0; i < 91; i++) live.paint(frame, 0);
  check(live.idle(), "the slow one came off");
  a->wear({"T", {}}, {});
  check(!live.idle(), "and the next one is not taken for it");

  // What is written with a filter that cannot be drawn would be sent as if it had it.
  auto blind = std::make_unique<Pretend>();
  blind->good = false;
  Drawer writer(std::move(blind), a, 0);
  check(!writer.paint(frame, 0) && !writer.save("", 90), "a video and a photo are not written without their filter");
  check(!writer.paint(frame, 0), "nor is the next frame");
  a->wear({}, {});
  a->hear(nullptr);
}

// The card

struct Points {
  std::vector<uint8_t> all;
  int width;
  std::array<int, 3> at(int x, int y) const {
    const size_t i = static_cast<size_t>(y * width + x) * 4;
    return {all[i], all[i + 1], all[i + 2]};
  }
};

std::string text(const std::array<int, 3> &c) { return std::to_string(c[0]) + "," + std::to_string(c[1]) + "," + std::to_string(c[2]); }
bool near(const std::array<int, 3> &a, const std::array<int, 3> &b, int most = 2) {
  return std::abs(a[0] - b[0]) <= most && std::abs(a[1] - b[1]) <= most && std::abs(a[2] - b[2]) <= most;
}

/** Red, green, blue and grey, in the order they are read. */
std::vector<uint8_t> corners(int width, int height) {
  std::vector<uint8_t> all(static_cast<size_t>(width * height) * 4);
  const uint8_t colours[4][3] = {{200, 40, 20}, {20, 180, 60}, {30, 50, 220}, {120, 120, 120}};
  for (int y = 0; y < height; y++)
    for (int x = 0; x < width; x++) {
      const auto &c = colours[(y >= height / 2 ? 2 : 0) + (x >= width / 2 ? 1 : 0)];
      auto *p = &all[static_cast<size_t>(y * width + x) * 4];
      p[0] = c[0], p[1] = c[1], p[2] = c[2], p[3] = 255;
    }
  return all;
}

void card() {
  NoScreen screen;
  if (!screen.open()) return check(false, "there is a card");
  auto engine = engineOnGL();
  if (!engine) return check(false, "there is an engine");
  Frame frame;
  frame.width = frame.ownWidth = 64;
  frame.height = frame.ownHeight = 96;
  frame.external = false;
  frame.texture = textureOf(corners(64, 96), 64, 96);
  Wear wear;
  const auto drawn = [&](int width = 64, int height = 96) {
    std::string said;
    engine->dress(wear, said);
    engine->paint(frame, wear);
    Points points{{}, width};
    engine->take(width, height, points.all);
    return points;
  };

  auto p = drawn();
  check(near(p.at(10, 10), {200, 40, 20}) && near(p.at(50, 10), {20, 180, 60}) && near(p.at(10, 80), {30, 50, 220}), "a frame with nothing on is as it was: " + text(p.at(10, 10)));

  wear.recipes[0] = std::make_shared<Recipe>(Recipe{programOf(kSwap), {}});
  p = drawn();
  check(near(p.at(10, 10), {20, 40, 200}), "with a filter: " + text(p.at(10, 10)));

  // The two halves
  wear.recipes[1] = std::make_shared<Recipe>(Recipe{programOf(kDark), {}});
  wear.split = 0.25f;
  p = drawn();
  check(near(p.at(10, 10), {100, 20, 10}) && near(p.at(20, 10), {20, 40, 200}), "the other one comes in from the left: " + text(p.at(10, 10)) + " " + text(p.at(20, 10)));
  wear.split = -0.25f;
  p = drawn();
  check(near(p.at(10, 10), {20, 40, 200}) && near(p.at(60, 10), {10, 90, 30}), "and from the right: " + text(p.at(60, 10)));
  wear.split = 1;
  p = drawn();
  check(near(p.at(10, 10), {100, 20, 10}) && near(p.at(60, 10), {10, 90, 30}), "and is all there is at the end");
  wear.split = 0;

  // A camera that lies on its side: what is seen is a quarter turn of what the texture has.
  wear.recipes[0] = nullptr;
  frame.width = 96;
  frame.height = 64;
  frame.place = {0, 1, 0, -1, 0, 1, 0, 0, 1};
  p = drawn(96, 64);
  check(near(p.at(10, 10), {30, 50, 220}) && near(p.at(80, 10), {200, 40, 20}), "turned to the right: " + text(p.at(10, 10)) + " " + text(p.at(80, 10)));
  frame.width = 64;
  frame.height = 96;
  frame.place = {1, 0, 0, 0, 1, 0, 0, 0, 1};
  drawn();

  // Out: to a texture of somebody else, as a live wants it.
  const uint32_t out = textureOf(std::vector<uint8_t>(64 * 96 * 4), 64, 96);
  GLuint room = 0;
  glGenFramebuffers(1, &room);
  const auto put = [&](bool fromBelow, bool turned, int width, int height) {
    glBindTexture(GL_TEXTURE_2D, out);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, width, height, 0, GL_RGBA, GL_UNSIGNED_BYTE, nullptr);
    glBindFramebuffer(GL_FRAMEBUFFER, room);
    glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, out, 0);
    Target target;
    target.framebuffer = room;
    target.width = width;
    target.height = height;
    target.fromBelow = fromBelow;
    target.turned = turned;
    engine->put(target);
    Points points{std::vector<uint8_t>(static_cast<size_t>(width * height) * 4), width};
    glBindFramebuffer(GL_FRAMEBUFFER, room);
    glReadPixels(0, 0, width, height, GL_RGBA, GL_UNSIGNED_BYTE, points.all.data());
    return points;
  };
  p = put(false, false, 64, 96);
  check(near(p.at(10, 10), {200, 40, 20}), "the first row of a texture of ours is the top: " + text(p.at(10, 10)));
  p = put(true, false, 64, 96);
  check(near(p.at(10, 10), {30, 50, 220}), "and of a window it is the bottom: " + text(p.at(10, 10)));
  p = put(false, true, 96, 64);
  check(near(p.at(80, 10), {200, 40, 20}) && near(p.at(10, 10), {30, 50, 220}), "lying down for an encoder, its top goes to the right: " + text(p.at(80, 10)));

  // The same frame with nothing on, straight to where it goes: not one point may tell which way it came.
  const auto straight = [&](Target target) {
    glBindTexture(GL_TEXTURE_2D, out);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA8, target.width, target.height, 0, GL_RGBA, GL_UNSIGNED_BYTE, nullptr);
    glBindFramebuffer(GL_FRAMEBUFFER, room);
    glFramebufferTexture2D(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_TEXTURE_2D, out, 0);
    target.framebuffer = room;
    const auto read = [&] {
      std::vector<uint8_t> all(static_cast<size_t>(target.width * target.height) * 4);
      glBindFramebuffer(GL_FRAMEBUFFER, room);
      glReadPixels(0, 0, target.width, target.height, GL_RGBA, GL_UNSIGNED_BYTE, all.data());
      return all;
    };
    engine->paint(frame, Wear{});
    engine->put(target);
    const auto one = read();
    const bool done = engine->pass(frame, target);
    const auto other = read();
    int far = 0;
    for (size_t i = 0; i < one.size(); i++) far = std::max(far, std::abs(one[i] - other[i]));
    return done ? far : 256;
  };
  for (const auto &[name, target] : std::initializer_list<std::pair<const char *, Target>>{
           {"covered", {64, 96}}, {"covered, wider", {96, 96}}, {"from below", {64, 96, 0, true}}, {"whole", {96, 96, 0, true, nullptr, true}},
           {"mirrored", {64, 96, 0, true, nullptr, false, true}}, {"lying down", {96, 64, 0, false, nullptr, false, false, true}}, {"smaller", {32, 48, 0, true}}}) {
    const int far = straight(target);
    // Where two colours meet, one that is drawn twice is a little softer.
    check(far <= (name == std::string("covered, wider") ? 60 : 2), std::string("straight, ") + name + ": " + std::to_string(far));
  }

  // What does not compile, or has a picture that is not one, leaves the frame as it was.
  std::string said;
  wear.recipes[0] = std::make_shared<Recipe>(Recipe{programOf("half4 main(float2 at) { return nothing; }"), {}});
  check(!engine->dress(wear, said) && said.find("nothing") != std::string::npos, "what the compiler says is said: " + said);
  p = drawn();
  check(near(p.at(10, 10), {200, 40, 20}), "and nothing is worn");
  wear.recipes[0] = std::make_shared<Recipe>(Recipe{programOf(kSwap, "", 1), {"/nowhere.png"}});
  said.clear();
  check(!engine->dress(wear, said) && !said.empty(), "a picture that does not open is said: " + said);
  // One that promises numbers the shader does not ask for, and the other way round.
  wear.recipes[0] = std::make_shared<Recipe>(Recipe{programOf(kLevel), {}});
  said.clear();
  check(!engine->dress(wear, said) && !said.empty(), "a shader without its numbers is not put on: " + said);
  wear.recipes[0] = std::make_shared<Recipe>(Recipe{programOf(kLevel, "uniform level 1 control 0\n", 0, 1), {}});
  wear.controls[0] = {};
  p = drawn();
  check(near(p.at(10, 10), {0, 0, 0}), "a control that nobody gave is 0: " + text(p.at(10, 10)));
  wear.controls[0] = {0.5f};
  p = drawn();
  check(near(p.at(10, 10), {128, 128, 128}), "and then where it was put: " + text(p.at(10, 10)));

  // Somebody else draws in the same context next, with corners that are in memory and not on the card, as WebRTC does.
  {
    const auto compiled = [](GLenum kind, const char *text) {
      const GLuint shader = glCreateShader(kind);
      glShaderSource(shader, 1, &text, nullptr);
      glCompileShader(shader);
      return shader;
    };
    const GLuint theirs = glCreateProgram();
    glAttachShader(theirs, compiled(GL_VERTEX_SHADER, "attribute vec4 at; void main() { gl_Position = at; }"));
    glAttachShader(theirs, compiled(GL_FRAGMENT_SHADER, "precision mediump float; uniform sampler2D of; void main() { gl_FragColor = texture2D(of, vec2(2.25, 0.25)); }"));
    glLinkProgram(theirs);
    const GLuint repeats = textureOf(corners(64, 96), 64, 96);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_REPEAT);
    drawn();
    put(false, false, 64, 96);
    restGL();
    glBindFramebuffer(GL_FRAMEBUFFER, room);
    glViewport(0, 0, 64, 96);
    glClearColor(0, 0, 0, 1);
    glClear(GL_COLOR_BUFFER_BIT);
    glUseProgram(theirs);
    glActiveTexture(GL_TEXTURE0);
    glBindTexture(GL_TEXTURE_2D, repeats);
    static const float square[] = {-1, -1, 1, -1, -1, 1, 1, 1};
    const auto at = static_cast<GLuint>(glGetAttribLocation(theirs, "at"));
    glEnableVertexAttribArray(at);
    glVertexAttribPointer(at, 2, GL_FLOAT, GL_FALSE, 0, square);
    glDrawArrays(GL_TRIANGLE_STRIP, 0, 4);
    std::vector<uint8_t> point(4);
    glReadPixels(32, 48, 1, 1, GL_RGBA, GL_UNSIGNED_BYTE, point.data());
    check(near({point[0], point[1], point[2]}, {200, 40, 20}), "whoever draws after us draws what they meant: " + text({point[0], point[1], point[2]}));
    glDeleteTextures(1, &repeats);
    glDeleteProgram(theirs);
    p = drawn();
    check(near(p.at(10, 10), {128, 128, 128}), "and so do we, after them: " + text(p.at(10, 10)));
  }

  // Thirty-two pictures, each as large as one may be: what the card would be given is counted before it is opened.
  {
    SkBitmap large;
    large.allocN32Pixels(2048, 2048);
    large.eraseColor(SK_ColorWHITE);
    const std::string file = std::string(std::getenv("TMPDIR") ? std::getenv("TMPDIR") : "/tmp") + "/zwo-lens-large.png";
    SkFILEWStream stream(file.c_str());
    SkPngEncoder::Encode(&stream, large.pixmap(), {});
    stream.fsync();
    const auto with = [&](int count) {
      std::ostringstream p;
      p << "zwo.lens 1 " << count << " 0\nstage through\nlook image image\nsksl " << kSwap.size() << "\n" << kSwap << "\nend\n";
      Wear many;
      many.recipes[0] = std::make_shared<Recipe>(Recipe{p.str(), std::vector<std::string>(static_cast<size_t>(count), file)});
      std::string why;
      const bool done = engine->dress(many, why);
      return done ? std::string("worn") : why;
    };
    check(with(3) == "worn", "twelve million points: " + with(3));
    check(with(32) == "its pictures are too large", "and not sixteen million and more: " + with(32));
    std::remove(file.c_str());
    engine->dress(wear, said);
  }

  // Many filters, one after the other, do not pile up on the card.
  for (int i = 0; i < 40; i++) {
    wear.recipes[0] = std::make_shared<Recipe>(Recipe{programOf("uniform shader image;\nhalf4 main(float2 at) { return image.eval(at) * " + std::to_string(i) + ".0 / 40.0; }"), {}});
    wear.recipes[0] = i % 3 ? wear.recipes[0] : nullptr;
    drawn();
  }
  engine->prepare({programOf(kSwap), {}});
  engine->prepare({"no", {}});
  check(engine->took() >= -1, "forty filters in a row");

  engine->lost();
  check(!engine->paint(frame, wear) && !engine->put(Target{}), "nothing is asked of a card that is gone");
  engine.reset();
  glDeleteFramebuffers(1, &room);
  glDeleteTextures(1, &out);
  glDeleteTextures(1, &frame.texture);
}

/** What a phone of Apple gives, light and colour apart, with a card of this computer. */
struct Planes final : Card {
  using Card::Card;
  std::array<uint8_t, 3> is{};
  sk_sp<SkShader> lookAt(const Frame &frame) override {
    const auto colour = [](uint8_t r, uint8_t g) { return SkShaders::Color(SkColor4f{static_cast<float>(r) / 255, static_cast<float>(g) / 255, 0, 1}, SkColorSpace::MakeSRGB()); };
    return joined(colour(is[0], 0), colour(is[1], is[2]), frame);
  }
  sk_sp<SkSurface> surfaceOf(const Target &) override { return nullptr; }
  void again() override { context()->resetContext(); }
};

void light() {
  NoScreen screen;
  if (!screen.open()) return check(false, "there is a card");
  auto card = std::make_unique<Planes>(GrDirectContexts::MakeGL(GrGLMakeAssembledGLESInterface(nullptr, [](void *, const char name[]) { return reinterpret_cast<GrGLFuncPtr>(eglGetProcAddress(name)); }), GrContextOptions()));
  Frame frame;
  frame.width = frame.height = 8;
  const auto drawn = [&] {
    Points p{{}, 8};
    card->paint(frame, Wear{});
    card->take(8, 8, p.all);
    return p.at(4, 4);
  };
  // Worked out by hand from ITU-R BT.709 and BT.601: light, blue less light, red less light.
  frame.narrow = true;
  card->is = {16, 128, 128};
  check(near(drawn(), {0, 0, 0}), "black: " + text(drawn()));
  card->is = {235, 128, 128};
  check(near(drawn(), {255, 255, 255}), "white: " + text(drawn()));
  card->is = {63, 102, 240};
  check(near(drawn(), {255, 0, 0}, 3), "red of 709: " + text(drawn()));
  card->is = {32, 240, 118};
  check(near(drawn(), {0, 0, 255}, 3), "blue of 709: " + text(drawn()));
  frame.matrix = 601;
  card->is = {81, 90, 240};
  check(near(drawn(), {254, 0, 0}, 3), "red of 601: " + text(drawn()));
  frame.narrow = false;
  card->is = {76, 85, 255};
  check(near(drawn(), {254, 0, 0}, 3), "red of 601 from 0 to 255: " + text(drawn()));
  frame.matrix = 709;

  // A brighter video. The white of a page is white, black is black, and faces keep their place.
  const auto bright = [&](Light how, uint8_t v) {
    frame.light = how;
    card->is = {v, 128, 128};
    return drawn()[0];
  };
  for (const auto how : {Light::hlg, Light::pq}) {
    const std::string name = how == Light::hlg ? "HLG" : "PQ";
    // 203 nits is 75% of HLG and 58% of PQ, and a face at 26 nits is about 38% of both (BT.2408).
    const int white = bright(how, how == Light::hlg ? 191 : 148);
    const int face = bright(how, how == Light::hlg ? 97 : 96);
    check(bright(how, 0) <= 1, name + ": black");
    check(white >= 228 && white <= 245, name + ": the white of a page: " + std::to_string(white));
    check(face >= 90 && face <= 130, name + ": a face: " + std::to_string(face));
    check(bright(how, 255) > white, name + ": and there is something above it");
    int last = -1;
    bool grows = true;
    for (int v = 0; v < 256; v += 5) {
      const int now = bright(how, static_cast<uint8_t>(v));
      grows = grows && now >= last;
      last = now;
    }
    check(grows, name + ": what is lighter stays lighter");
  }
}

} // namespace

int main(int argc, char **argv) {
  gauge(argc > 1 ? argv[1] : ".");
  program();
  worn();
  threads();
  drawer();
  if (!std::getenv("NO_CARD")) card(), light();
  std::cout << looked - failed << " of " << looked << " right\n";
  return failed ? 1 : 0;
}
