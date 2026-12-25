/**
 * Draws what it is told, line by line, with the engine of the phone. For
 * `same.test.ts`, which draws the same with CanvasKit and compares.
 *
 *   program <file>                      the next ones wear it
 *   picture <file>                      one of its pictures, in order
 *   wear <time> <seed> <x> <y> <n> …    the moment, and its n controls
 *   draw <points> <w> <h> <out>         on these points, to a file of points
 *   photo <file> <out> <quality>        on a photo, written as a photo
 *   bright <points> <w> <h> hlg|pq <out>
 */
#include <chrono>
#include <iostream>
#include <memory>
#include <sstream>
#include <string>

#include "no-screen.hpp"
#include "engine.hpp"

using namespace zwo::lens;

int main() {
  NoScreen screen;
  if (!screen.open()) return std::cerr << "no card\n", 1;
  auto engine = engineOnGL();
  if (!engine) return std::cerr << "no engine\n", 1;

  auto recipe = std::make_shared<Recipe>();
  Wear wear;
  std::string line;
  while (std::getline(std::cin, line)) {
    std::istringstream in(line);
    std::string what, path, out;
    in >> what;
    if (what == "program") {
      in >> path;
      recipe = std::make_shared<Recipe>();
      const auto bytes = path == "-" ? std::vector<uint8_t>() : readFile(path.c_str());
      recipe->program.assign(bytes.begin(), bytes.end());
    } else if (what == "picture") {
      in >> path;
      recipe->pictures.push_back(path);
    } else if (what == "wear") {
      int n = 0;
      in >> wear.time >> wear.seed >> wear.touchX >> wear.touchY >> n;
      wear.controls[0].resize(static_cast<size_t>(n));
      for (auto &c : wear.controls[0]) in >> c;
      wear.recipes[0] = recipe->program.empty() ? nullptr : recipe;
      std::string said;
      if (!engine->dress(wear, said)) std::cout << "bad " << said << std::endl;
    } else if (what == "draw" || what == "bright") {
      Frame frame;
      std::string light;
      in >> path >> frame.width >> frame.height;
      if (what == "bright") in >> light, frame.light = light == "pq" ? Light::pq : Light::hlg;
      in >> out;
      frame.ownWidth = frame.width;
      frame.ownHeight = frame.height;
      frame.external = false;
      frame.texture = textureOf(readFile(path.c_str()), frame.width, frame.height);
      std::vector<uint8_t> points;
      const auto from = std::chrono::steady_clock::now();
      const bool done = engine->paint(frame, wear) && engine->take(frame.width, frame.height, points);
      const float ms = std::chrono::duration<float, std::milli>(std::chrono::steady_clock::now() - from).count();
      glDeleteTextures(1, &frame.texture);
      if (FILE *f = done ? std::fopen(out.c_str(), "wb") : nullptr) {
        std::fwrite(points.data(), 1, points.size(), f);
        std::fclose(f);
      }
      std::cout << (done ? "drawn " : "failed ") << ms << std::endl;
    } else if (what == "photo") {
      int quality = 92;
      in >> path >> out >> quality;
      const auto size = engine->hold(path, 0);
      const bool done = size[0] > 0 && engine->save(out, quality, wear);
      std::cout << (done ? "saved " : "failed ") << size[0] << " " << size[1] << std::endl;
    }
  }
  return 0;
}
