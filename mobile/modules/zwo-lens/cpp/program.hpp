#pragma once

#include <array>
#include <optional>
#include <string>
#include <string_view>
#include <vector>

/**
 * A recipe made ready to be drawn. It is made in TypeScript
 * (data/lens/program.ts, which also writes the text that is read here) and is
 * the same for the browser, for a photo and for whatever moves.
 */
namespace zwo::lens {

enum class From { size, time, seed, touch, picture, control, numbers };

/** Where the numbers of a uniform come from, each time something is drawn. */
struct Source {
  From from = From::numbers;
  /** Which picture, or which control. */
  int index = 0;
  std::array<float, 4> numbers{};
};

struct Uniform {
  std::string name;
  int size = 1;
  Source source;
};

/** `image`: what came before this stage. The others are ways to lay a picture. */
enum class Lay { image, table, repeat, cover, contain, fill };

struct Look {
  std::string name;
  Lay lay = Lay::image;
  int picture = -1;
};

struct Stage {
  /** It looks around the point it draws, so what came before is drawn to a picture first. */
  bool around = false;
  std::string sksl;
  std::vector<Uniform> uniforms;
  std::vector<Look> looks;
};

struct Program {
  int pictures = 0;
  int controls = 0;
  std::vector<Stage> stages;

  /** Nothing when it is not a program that this can draw. */
  static std::optional<Program> read(std::string_view text);

  /** It changes by itself as time goes by. */
  bool moves() const;
};

} // namespace zwo::lens
