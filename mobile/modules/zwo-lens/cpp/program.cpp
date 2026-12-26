#include "program.hpp"

#include <charconv>
#include <cmath>
#include <cstdlib>

namespace zwo::lens {
namespace {

// Far above what a recipe comes to (8 steps, of up to 3 stages each).
constexpr int kStages = 32;
constexpr int kPictures = 40;
// A filter has up to 8. The page where one is made moves more than that at once.
constexpr int kControls = 24;
constexpr int kUniforms = 40;
constexpr int kLooks = 8;
constexpr int kShader = 64 * 1024;

/** Goes through the text line by line, and through a line word by word. */
class Reader {
public:
  explicit Reader(std::string_view text) : rest_(text) {}

  bool line() {
    if (rest_.empty()) return false;
    const auto end = rest_.find('\n');
    line_ = rest_.substr(0, end);
    rest_.remove_prefix(end == std::string_view::npos ? rest_.size() : end + 1);
    return true;
  }

  std::string_view word() {
    const auto from = line_.find_first_not_of(' ');
    if (from == std::string_view::npos) return {};
    line_.remove_prefix(from);
    const auto word = line_.substr(0, line_.find(' '));
    line_.remove_prefix(word.size());
    return word;
  }

  /** A whole number from 0 to `most`, or -1. */
  int number(int most) {
    const auto w = word();
    int v = -1;
    const auto [end, error] = std::from_chars(w.data(), w.data() + w.size(), v);
    return error == std::errc() && end == w.data() + w.size() && v >= 0 && v <= most ? v : -1;
  }

  bool real(float &into) {
    // from_chars for floats is missing from the libc++ of the oldest phones.
    const std::string w(word());
    if (w.empty()) return false;
    char *end = nullptr;
    into = std::strtof(w.c_str(), &end);
    return end == w.c_str() + w.size() && std::isfinite(into);
  }

  bool bytes(int count, std::string &into) {
    if (count < 0 || rest_.size() < static_cast<size_t>(count) + 1 || rest_[static_cast<size_t>(count)] != '\n') return false;
    into.assign(rest_.substr(0, static_cast<size_t>(count)));
    rest_.remove_prefix(static_cast<size_t>(count) + 1);
    return true;
  }

private:
  std::string_view rest_;
  std::string_view line_;
};

bool readUniform(Reader &in, const Program &program, Uniform &u) {
  u.name = in.word();
  u.size = in.number(4);
  if (u.name.empty() || u.size < 1) return false;
  const auto from = in.word();
  auto &s = u.source;
  if (from == "size") s.from = From::size;
  else if (from == "time") s.from = From::time;
  else if (from == "seed") s.from = From::seed;
  else if (from == "touch") s.from = From::touch;
  else if (from == "picture") {
    s.from = From::picture;
    s.index = in.number(program.pictures - 1);
  } else if (from == "control") {
    s.from = From::control;
    s.index = in.number(program.controls - 1);
  } else if (from == "numbers") {
    for (int i = 0; i < u.size; i++)
      if (!in.real(s.numbers[static_cast<size_t>(i)])) return false;
  } else return false;
  return s.index >= 0;
}

bool readLook(Reader &in, const Program &program, Look &look) {
  look.name = in.word();
  const auto of = in.word();
  if (look.name.empty()) return false;
  if (of == "image") return true;
  if (of != "picture") return false;
  look.picture = in.number(program.pictures - 1);
  const auto lay = in.word();
  if (lay == "table") look.lay = Lay::table;
  else if (lay == "repeat") look.lay = Lay::repeat;
  else if (lay == "cover") look.lay = Lay::cover;
  else if (lay == "contain") look.lay = Lay::contain;
  else if (lay == "fill") look.lay = Lay::fill;
  else return false;
  return look.picture >= 0;
}

} // namespace

std::optional<Program> Program::read(std::string_view text) {
  Reader in(text);
  Program program;
  if (!in.line() || in.word() != "zwo.lens" || in.number(1) != 1) return {};
  program.pictures = in.number(kPictures);
  program.controls = in.number(kControls);
  if (program.pictures < 0 || program.controls < 0) return {};

  while (in.line()) {
    const auto what = in.word();
    if (what == "end") {
      for (const auto &stage : program.stages)
        if (stage.sksl.empty()) return {};
      return program;
    }
    if (what == "stage") {
      const auto how = in.word();
      if (program.stages.size() >= kStages || (how != "around" && how != "through")) return {};
      program.stages.emplace_back().around = how == "around";
      continue;
    }
    if (program.stages.empty()) return {};
    auto &stage = program.stages.back();
    if (what == "uniform") {
      if (stage.uniforms.size() >= kUniforms || !readUniform(in, program, stage.uniforms.emplace_back())) return {};
    } else if (what == "look") {
      if (stage.looks.size() >= kLooks || !readLook(in, program, stage.looks.emplace_back())) return {};
    } else if (what == "sksl") {
      if (!stage.sksl.empty() || !in.bytes(in.number(kShader), stage.sksl)) return {};
    } else return {};
  }
  // It was cut short.
  return {};
}

bool Program::moves() const {
  for (const auto &stage : stages)
    for (const auto &u : stage.uniforms)
      if (u.source.from == From::time) return true;
  return false;
}

} // namespace zwo::lens
