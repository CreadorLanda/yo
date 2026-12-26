#include "lens.hpp"

#include <algorithm>
#include <cmath>
#include <utility>

#include "include/core/SkColorSpace.h"
#include "include/core/SkData.h"
#include "include/core/SkMatrix.h"
#include "include/core/SkSamplingOptions.h"
#include "include/core/SkString.h"
#include "include/core/SkTileMode.h"

namespace zwo::lens {
namespace {

constexpr int kPictureMost = 2048;
/** So that a card that counts in few bits goes on counting well. */
constexpr float kTimeWraps = 3600.0f;

SkSamplingOptions smooth(bool small) {
  return SkSamplingOptions(SkFilterMode::kLinear, small ? SkMipmapMode::kLinear : SkMipmapMode::kNone);
}

/** Where a picture goes over a frame: `laid` of data/lens/program.ts. */
SkMatrix laid(Lay lay, const SkImage &picture, const Moment &now) {
  const float w = static_cast<float>(now.width) / static_cast<float>(picture.width());
  const float h = static_cast<float>(now.height) / static_cast<float>(picture.height());
  const float sx = lay == Lay::fill ? w : lay == Lay::cover ? std::max(w, h) : std::min(w, h);
  const float sy = lay == Lay::fill ? h : sx;
  SkMatrix m = SkMatrix::Scale(sx, sy);
  m.postTranslate((static_cast<float>(now.width) - static_cast<float>(picture.width()) * sx) / 2,
                  (static_cast<float>(now.height) - static_cast<float>(picture.height()) * sy) / 2);
  return m;
}

/** How many numbers it takes, or 0 for something that a recipe cannot give. */
int countOf(const SkRuntimeEffect::Uniform &u) {
  if (u.isArray()) return 0;
  switch (u.type) {
  case SkRuntimeEffect::Uniform::Type::kFloat: return 1;
  case SkRuntimeEffect::Uniform::Type::kFloat2: return 2;
  case SkRuntimeEffect::Uniform::Type::kFloat3: return 3;
  case SkRuntimeEffect::Uniform::Type::kFloat4: return 4;
  default: return 0;
  }
}

} // namespace

std::shared_ptr<const Lens> Lens::make(Program program, std::vector<sk_sp<SkImage>> pictures, std::string &said) {
  auto lens = std::shared_ptr<Lens>(new Lens());
  if (pictures.size() != static_cast<size_t>(program.pictures)) {
    said = "a picture is missing";
    return nullptr;
  }
  lens->moves_ = program.moves();
  lens->pictures_ = std::move(pictures);
  for (auto &stage : program.stages) {
    auto [effect, error] = SkRuntimeEffect::MakeForShader(SkString(stage.sksl));
    if (!effect) {
      said = error.c_str();
      return nullptr;
    }
    Ready ready{stage.around, effect, {}, {}};
    for (const auto &u : effect->uniforms()) {
      const auto it = std::find_if(stage.uniforms.begin(), stage.uniforms.end(), [&](const Uniform &o) { return o.name == u.name; });
      if (it == stage.uniforms.end() || countOf(u) != it->size) {
        said = "nothing for the uniform " + std::string(u.name);
        return nullptr;
      }
      ready.numbers.push_back({u.offset, it->size, it->source});
    }
    // The card wants them in the order in which they are written in the shader.
    for (const auto &child : effect->children()) {
      const auto it = std::find_if(stage.looks.begin(), stage.looks.end(), [&](const Look &o) { return o.name == child.name; });
      if (it == stage.looks.end() || child.type != SkRuntimeEffect::ChildType::kShader) {
        said = "nothing for the shader " + std::string(child.name);
        return nullptr;
      }
      ready.looks.push_back(*it);
    }
    lens->stages_.push_back(std::move(ready));
  }
  // One that is laid over the frame may be drawn much smaller than it is.
  for (const auto &stage : lens->stages_)
    for (const auto &look : stage.looks)
      if (look.lay == Lay::cover || look.lay == Lay::contain || look.lay == Lay::fill) {
        auto &picture = lens->pictures_[static_cast<size_t>(look.picture)];
        if (!picture->hasMipmaps()) picture = picture->withDefaultMipmaps();
      }
  return lens;
}

void Lens::write(const Number &n, const Moment &now, float *into) const {
  const auto &s = n.source;
  std::array<float, 4> v = s.numbers;
  switch (s.from) {
  case From::size: v = {static_cast<float>(now.width), static_cast<float>(now.height)}; break;
  case From::time: v = {std::fmod(now.time, kTimeWraps)}; break;
  case From::seed: v = {now.seed}; break;
  case From::touch: v = {now.touchX, now.touchY}; break;
  case From::picture: {
    const auto &p = pictures_[static_cast<size_t>(s.index)];
    v = {static_cast<float>(p->width()), static_cast<float>(p->height())};
    break;
  }
  case From::control: v = {static_cast<size_t>(s.index) < now.controls.size() ? now.controls[static_cast<size_t>(s.index)] : 0.0f}; break;
  case From::numbers: break;
  }
  std::copy_n(v.begin(), n.count, into);
}

sk_sp<SkShader> Lens::over(sk_sp<SkShader> before, bool drawn, const Moment &now, const Flat &flat) const {
  for (const auto &stage : stages_) {
    if (stage.around && !drawn) {
      const auto picture = flat(before);
      if (!picture) return nullptr;
      before = picture->makeShader(SkTileMode::kClamp, SkTileMode::kClamp, smooth(false));
    }
    auto numbers = SkData::MakeUninitialized(stage.effect->uniformSize());
    auto *bytes = static_cast<char *>(numbers->writable_data());
    for (const auto &n : stage.numbers) write(n, now, reinterpret_cast<float *>(bytes + n.offset));

    std::vector<SkRuntimeEffect::ChildPtr> looks;
    looks.reserve(stage.looks.size());
    for (const auto &look : stage.looks) {
      if (look.lay == Lay::image) {
        looks.emplace_back(before);
        continue;
      }
      const auto &picture = pictures_[static_cast<size_t>(look.picture)];
      const bool own = look.lay == Lay::table || look.lay == Lay::repeat;
      const auto tile = look.lay == Lay::repeat ? SkTileMode::kRepeat : look.lay == Lay::contain ? SkTileMode::kDecal : SkTileMode::kClamp;
      const SkMatrix place = own ? SkMatrix::I() : laid(look.lay, *picture, now);
      const bool small = !own && (place.getScaleX() < 1 || place.getScaleY() < 1);
      looks.emplace_back(picture->makeShader(tile, tile, smooth(small), &place));
    }
    before = stage.effect->makeShader(std::move(numbers), SkSpan(looks.data(), looks.size()));
    if (!before) return nullptr;
    drawn = false;
  }
  return before;
}

int64_t Lens::points() const {
  int64_t all = 0;
  for (const auto &p : pictures_) all += static_cast<int64_t>(p->width()) * p->height();
  return all;
}

sk_sp<SkImage> openPicture(const std::string &path, int64_t &left) {
  auto data = SkData::MakeFromFileName(path.c_str());
  if (!data) return nullptr;
  const auto image = SkImages::DeferredFromEncodedData(std::move(data));
  if (!image || image->width() > kPictureMost || image->height() > kPictureMost) return nullptr;
  // Counted before it is opened, which is what takes the memory.
  left -= static_cast<int64_t>(image->width()) * image->height();
  if (left < 0) return nullptr;
  const auto raster = image->makeRasterImage(nullptr, SkImage::kDisallow_CachingHint);
  // The numbers of the file as they are: a table of colours must not be corrected on its way to the card.
  return raster ? raster->reinterpretColorSpace(SkColorSpace::MakeSRGB()) : nullptr;
}

} // namespace zwo::lens
