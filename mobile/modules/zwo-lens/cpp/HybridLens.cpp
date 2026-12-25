#include "HybridLens.hpp"

#include <algorithm>
#include <atomic>

#include "worn.hpp"

namespace margelo::nitro::zwolens {
namespace {

using zwo::lens::Recipe;
using zwo::lens::Worn;

std::string next() {
  static std::atomic<int> made{0};
  return "lens-" + std::to_string(++made);
}

/** The addresses that JavaScript has of files, as paths. */
Recipe recipeOf(const std::string &program, const std::vector<std::string> &pictures) {
  Recipe recipe{program, {}};
  for (const auto &address : pictures) {
    std::string path;
    const size_t from = address.rfind("file://", 0) == 0 ? 7 : 0;
    for (size_t i = from; i < address.size(); i++) {
      const auto hex = address[i] == '%' && i + 2 < address.size() ? address.substr(i + 1, 2) : std::string();
      if (hex.size() == 2 && hex.find_first_not_of("0123456789abcdefABCDEF") == std::string::npos) {
        path += static_cast<char>(std::stoi(hex, nullptr, 16));
        i += 2;
      } else path += address[i];
    }
    recipe.pictures.push_back(std::move(path));
  }
  return recipe;
}

std::vector<float> floats(const std::vector<double> &numbers) { return {numbers.begin(), numbers.end()}; }

} // namespace

HybridLens::HybridLens() : HybridObject(TAG), key_(next()), worn_(Worn::named(key_)) {}

HybridLens::~HybridLens() { worn_->hear(nullptr); }

std::string HybridLens::getKey() { return key_; }
double HybridLens::getSplit() { return worn_->split(); }
void HybridLens::setSplit(double split) { worn_->split(static_cast<float>(split)); }
bool HybridLens::getBare() { return worn_->bare(); }
void HybridLens::setBare(bool bare) { worn_->bare(bare); }
double HybridLens::getSeed() { return worn_->seed(); }
void HybridLens::setSeed(double seed) { worn_->seed(static_cast<float>(seed)); }

void HybridLens::wear(const std::string &program, const std::vector<std::string> &pictures, const std::vector<double> &controls) {
  worn_->wear(recipeOf(program, pictures), floats(controls));
}
void HybridLens::bring(const std::string &program, const std::vector<std::string> &pictures, const std::vector<double> &controls) {
  worn_->bring(recipeOf(program, pictures), floats(controls));
}
void HybridLens::settle() { worn_->settle(); }
void HybridLens::prepare(const std::string &program, const std::vector<std::string> &pictures) { worn_->prepare(recipeOf(program, pictures)); }
void HybridLens::turn(const std::vector<double> &controls) { worn_->turn(floats(controls)); }
void HybridLens::touch(double x, double y) { worn_->touch(static_cast<float>(x), static_cast<float>(y)); }
void HybridLens::hear(const std::function<void(const std::string &, const std::string &)> &heard) { worn_->hear(heard); }

} // namespace margelo::nitro::zwolens
