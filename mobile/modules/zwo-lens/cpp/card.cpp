#include "card.hpp"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstring>

#include "light.hpp"

#include "include/codec/SkCodec.h"
#include "include/codec/SkEncodedOrigin.h"
#include "include/core/SkBitmap.h"
#include "include/core/SkBlendMode.h"
#include "include/core/SkCanvas.h"
#include "include/core/SkColorSpace.h"
#include "include/core/SkData.h"
#include "include/core/SkM44.h"
#include "include/core/SkPaint.h"
#include "include/core/SkPixmap.h"
#include "include/core/SkSamplingOptions.h"
#include "include/core/SkStream.h"
#include "include/encode/SkJpegEncoder.h"
#include "include/encode/SkPngEncoder.h"
#include "include/encode/SkWebpEncoder.h"
#include "include/gpu/ganesh/SkImageGanesh.h"
#include "include/gpu/ganesh/SkSurfaceGanesh.h"

namespace zwo::lens {
namespace {

/** Enough for the pictures of a few filters and three frames of a phone's screen. */
constexpr size_t kMemory = 96 * 1024 * 1024;
constexpr size_t kKnown = 6;
/** Of the pictures of all of those together. The one that is worn stays whatever it has. */
constexpr int64_t kKnownPoints = 24'000'000;
/** How much of a large photo the card is given at once. */
constexpr int kStrip = 512;
constexpr int kLarge = 2048;

SkImageInfo points(int width, int height, SkAlphaType alpha = kPremul_SkAlphaType) {
  return SkImageInfo::Make(width, height, kRGBA_8888_SkColorType, alpha, SkColorSpace::MakeSRGB());
}

SkPaint with(sk_sp<SkShader> shader) {
  SkPaint paint;
  paint.setBlendMode(SkBlendMode::kSrc);
  paint.setShader(std::move(shader));
  return paint;
}

bool endsWith(const std::string &text, const char *end) {
  const size_t n = std::strlen(end);
  return text.size() >= n && text.compare(text.size() - n, n, end) == 0;
}

} // namespace

Card::Card(sk_sp<GrDirectContext> context) : context_(std::move(context)) {
  context_->setResourceCacheLimit(kMemory);
  counts_ = static_cast<uint32_t>(context_->supportedGpuStats()) & static_cast<uint32_t>(skgpu::GpuStatsFlags::kElapsedTime);
}

Card::~Card() {
  worn_ = {};
  known_.clear();
  own_.clear();
  seen_.reset();
  held_.reset();
  if (!context_->abandoned()) context_->releaseResourcesAndAbandonContext();
}

void Card::lost() { context_->abandonContext(); }

sk_sp<SkRuntimeEffect> Card::own(const char *sksl) {
  auto &effect = own_[sksl];
  if (!effect) effect = SkRuntimeEffect::MakeForShader(SkString(sksl)).effect;
  return effect;
}

sk_sp<SkShader> Card::joined(sk_sp<SkShader> light, sk_sp<SkShader> colour, const Frame &frame) {
  const float red = frame.matrix == 601 ? 0.299f : frame.matrix == 2020 ? 0.2627f : 0.2126f;
  const float blue = frame.matrix == 601 ? 0.114f : frame.matrix == 2020 ? 0.0593f : 0.0722f;
  SkRuntimeEffectBuilder b(own(kPlanes));
  b.child("light") = std::move(light);
  b.child("colour") = std::move(colour);
  b.uniform("range") = frame.narrow ? SkV4{16 / 255.0f, 128 / 255.0f, 255 / 219.0f, 255 / 224.0f} : SkV4{0, 128 / 255.0f, 1, 1};
  b.uniform("red") = SkV2{red, 2 * (1 - red)};
  b.uniform("blue") = SkV2{blue, 2 * (1 - blue)};
  return b.makeShader();
}

SkMatrix Card::placed(const std::array<float, 9> &p, float width, float height, const Frame &frame) {
  SkMatrix place = SkMatrix::MakeAll(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8]);
  place.preScale(1 / static_cast<float>(frame.width), 1 / static_cast<float>(frame.height));
  place.postScale(width, height);
  SkMatrix back;
  return place.invert(&back) ? back : SkMatrix::I();
}

Card::Worn Card::ready(const Recipe &recipe, std::string &said) {
  std::string name = recipe.program;
  for (const auto &path : recipe.pictures) name += path + '\n';
  const auto it = std::find_if(known_.begin(), known_.end(), [&](const auto &k) { return k.first == name; });
  if (it != known_.end()) {
    std::rotate(known_.begin(), it, it + 1);
    return known_.front().second;
  }
  auto program = Program::read(recipe.program);
  if (!program) {
    said = "not a program";
    return nullptr;
  }
  std::vector<sk_sp<SkImage>> pictures;
  int64_t left = kPointsMost;
  for (const auto &path : recipe.pictures) {
    auto picture = openPicture(path, left);
    if (!picture) {
      said = left < 0 ? "its pictures are too large" : "a picture does not open";
      return nullptr;
    }
    pictures.push_back(std::move(picture));
  }
  auto lens = Lens::make(std::move(*program), std::move(pictures), said);
  if (!lens) return nullptr;
  known_.insert(known_.begin(), {std::move(name), lens});
  int64_t all = 0;
  for (const auto &k : known_) all += k.second->points();
  while (known_.size() > 1 && (known_.size() > kKnown || all > kKnownPoints)) {
    all -= known_.back().second->points();
    known_.pop_back();
  }
  return lens;
}

bool Card::dress(const Wear &wear, std::string &said) {
  bool all = true;
  for (size_t side = 0; side < asked_.size(); side++) {
    if (wear.recipes[side] != asked_[side]) {
      asked_[side] = wear.recipes[side];
      worn_[side] = asked_[side] ? ready(*asked_[side], said) : nullptr;
    }
    all = all && (worn_[side] || !asked_[side]);
  }
  return all;
}

void Card::prepare(const Recipe &recipe) {
  std::string said;
  const auto lens = ready(recipe, said);
  if (!lens) return;
  again();
  // A card translates a shader the first time it draws with it. A few points are enough for that.
  auto surface = room(16, 16);
  if (!surface) return;
  Moment now;
  now.width = now.height = 16;
  const auto nothing = SkShaders::Color(SkColor4f{0.5f, 0.5f, 0.5f, 1}, SkColorSpace::MakeSRGB());
  const auto under = flat(nothing, 16, 16);
  if (!under) return;
  const auto shader = lens->over(under->makeShader(SkTileMode::kClamp, SkTileMode::kClamp, SkSamplingOptions(SkFilterMode::kLinear)), true, now,
                                 [this](const sk_sp<SkShader> &s) { return flat(s, 16, 16); });
  if (shader) surface->getCanvas()->drawPaint(with(shader));
  context_->flushAndSubmit(surface.get());
}

bool Card::moves() const { return (worn_[0] && worn_[0]->moves()) || (worn_[1] && worn_[1]->moves()); }

sk_sp<SkSurface> Card::room(int width, int height) {
  const SkSurfaceProps props(0, kUnknown_SkPixelGeometry);
  return SkSurfaces::RenderTarget(context_.get(), skgpu::Budgeted::kYes, points(width, height), 0, kTopLeft_GrSurfaceOrigin, &props);
}

sk_sp<SkImage> Card::flat(const sk_sp<SkShader> &shader, int width, int height) {
  auto surface = room(width, height);
  if (!surface) return nullptr;
  const auto paint = with(shader);
  if (height <= kLarge && width <= kLarge) {
    surface->getCanvas()->drawPaint(paint);
  } else {
    for (int y = 0; y < height; y += kStrip) {
      surface->getCanvas()->drawIRect(SkIRect::MakeLTRB(0, y, width, std::min(height, y + kStrip)), paint);
      context_->flushAndSubmit(surface.get(), GrSyncCpu::kYes);
    }
  }
  return surface->makeImageSnapshot();
}

Moment Card::moment(const Wear &wear, int side, int width, int height) {
  Moment now;
  now.width = width;
  now.height = height;
  now.time = wear.time;
  now.seed = wear.seed;
  now.touchX = wear.touchX;
  now.touchY = wear.touchY;
  now.controls = wear.controls[static_cast<size_t>(side)];
  return now;
}

bool Card::draw(sk_sp<SkShader> frame, bool drawn, int width, int height, const Wear &wear) {
  auto surface = room(width, height);
  if (!surface || !frame) return false;
  auto *canvas = surface->getCanvas();
  const float split = std::clamp(wear.split, -1.0f, 1.0f);
  const auto w = static_cast<float>(width);
  const auto h = static_cast<float>(height);
  const float line = std::round(split > 0 ? w * split : w * (1 + split));
  const auto side = [&](int which, float from, float to) {
    if (to <= from) return true;
    const auto &lens = worn_[static_cast<size_t>(which)];
    auto shader = frame;
    if (lens) shader = lens->over(frame, drawn, moment(wear, which, width, height), [&](const sk_sp<SkShader> &s) { return flat(s, width, height); });
    if (!shader) return false;
    canvas->drawRect(SkRect::MakeLTRB(from, 0, to, h), with(shader));
    return true;
  };
  bool done = true;
  if (split == 0) done = side(0, 0, w);
  else if (split > 0) done = side(1, 0, line) && side(0, line, w);
  else done = side(0, 0, line) && side(1, line, w);
  seen_ = surface->makeImageSnapshot();
  time(surface.get());
  return done;
}

void Card::time(SkSurface *surface) {
  if (counts_) {
    struct Asked {
      std::weak_ptr<Clock> clock;
    };
    GrFlushInfo info;
    info.fGpuStatsFlags = skgpu::GpuStatsFlags::kElapsedTime;
    info.fFinishedContext = new Asked{clock_};
    info.fFinishedWithStatsProc = [](GrGpuFinishedContext c, const skgpu::GpuStats &stats) {
      const std::unique_ptr<Asked> asked(static_cast<Asked *>(c));
      const auto clock = asked->clock.lock();
      if (clock && stats.elapsedTime > 0) clock->ms = static_cast<float>(static_cast<double>(stats.elapsedTime) / 1e6);
    };
    context_->flush(surface, SkSurfaces::BackendSurfaceAccess::kNoAccess, info);
    context_->submit();
    return;
  }
  // A card that does not count its own time is waited for, once in a while.
  if (frames_++ % 4 != 0) {
    context_->flushAndSubmit(surface);
    return;
  }
  context_->submit(GrSyncCpu::kYes);
  const auto from = std::chrono::steady_clock::now();
  context_->flushAndSubmit(surface, GrSyncCpu::kYes);
  clock_->ms = std::chrono::duration<float, std::milli>(std::chrono::steady_clock::now() - from).count();
}

float Card::took() {
  context_->checkAsyncWorkCompletion();
  return std::exchange(clock_->ms, -1.0f);
}

sk_sp<SkShader> Card::comes(const Frame &frame) {
  auto shader = lookAt(frame);
  if (!shader) return nullptr;
  const auto over = [&](const char *sksl, float pq) {
    SkRuntimeEffectBuilder b(own(sksl));
    b.child("image") = shader;
    if (pq >= 0) b.uniform("pq") = pq;
    shader = b.makeShader();
  };
  if (std::max(frame.ownWidth, frame.ownHeight) * 2 > std::max(frame.width, frame.height) * 3) over(kSmaller, -1);
  if (frame.light != Light::screen) over(kBright, frame.light == Light::pq ? 1.0f : 0.0f);
  return shader;
}

bool Card::paint(const Frame &frame, const Wear &wear) {
  if (context_->abandoned() || frame.width < 1 || frame.height < 1) return false;
  again();
  return draw(comes(frame), false, frame.width, frame.height, wear);
}

namespace {

/** How much larger something of this size is on the target. */
float scaleOn(const Target &target, float width, float height) {
  const float across = static_cast<float>(target.width) / (target.turned ? height : width);
  const float down = static_cast<float>(target.height) / (target.turned ? width : height);
  return target.whole ? std::min(across, down) : std::max(across, down);
}

/** From here on, what is drawn has its middle at 0, and stands as the target wants it. */
void middle(SkCanvas *canvas, const Target &target) {
  if (target.whole) canvas->clear(SK_ColorBLACK);
  canvas->translate(static_cast<float>(target.width) / 2, static_cast<float>(target.height) / 2);
  if (target.turned) canvas->rotate(90);
  if (target.mirrored) canvas->scale(-1, 1);
}

} // namespace

bool Card::pass(const Frame &frame, const Target &target) {
  if (context_->abandoned() || frame.width < 1 || frame.height < 1) return false;
  again();
  // Measured in the points of the target, where it is drawn once.
  const float scale = scaleOn(target, static_cast<float>(frame.width), static_cast<float>(frame.height));
  Frame there = frame;
  there.width = std::max(1, static_cast<int>(std::lround(static_cast<float>(frame.width) * scale)));
  there.height = std::max(1, static_cast<int>(std::lround(static_cast<float>(frame.height) * scale)));
  const auto shader = comes(there);
  const auto surface = shader ? surfaceOf(target) : nullptr;
  if (!surface) return false;
  auto *canvas = surface->getCanvas();
  middle(canvas, target);
  canvas->translate(-static_cast<float>(there.width) / 2, -static_cast<float>(there.height) / 2);
  canvas->drawRect(SkRect::MakeWH(static_cast<float>(there.width), static_cast<float>(there.height)), with(shader));
  context_->flushAndSubmit(surface.get(), target.wait ? GrSyncCpu::kYes : GrSyncCpu::kNo);
  return true;
}

bool Card::put(const Target &target) {
  if (context_->abandoned() || !seen_) return false;
  again();
  auto surface = surfaceOf(target);
  if (!surface) return false;
  auto *canvas = surface->getCanvas();
  const auto iw = static_cast<float>(seen_->width());
  const auto ih = static_cast<float>(seen_->height());
  const float scale = scaleOn(target, iw, ih);
  middle(canvas, target);
  canvas->scale(scale, scale);
  SkPaint paint;
  paint.setBlendMode(SkBlendMode::kSrc);
  canvas->drawImage(seen_, -iw / 2, -ih / 2, SkSamplingOptions(SkFilterMode::kLinear), &paint);
  context_->flushAndSubmit(surface.get(), target.wait ? GrSyncCpu::kYes : GrSyncCpu::kNo);
  return true;
}

bool Card::take(int width, int height, std::vector<uint8_t> &into) {
  if (context_->abandoned() || !seen_) return false;
  again();
  auto surface = room(width, height);
  if (!surface) return false;
  const float scale = std::max(static_cast<float>(width) / static_cast<float>(seen_->width()), static_cast<float>(height) / static_cast<float>(seen_->height()));
  const auto small = scale < 0.7f ? SkImages::TextureFromImage(context_.get(), seen_.get(), skgpu::Mipmapped::kYes) : nullptr;
  auto *canvas = surface->getCanvas();
  canvas->translate(static_cast<float>(width) / 2, static_cast<float>(height) / 2);
  canvas->scale(scale, scale);
  const auto &image = small ? small : seen_;
  canvas->drawImage(image, -static_cast<float>(image->width()) / 2, -static_cast<float>(image->height()) / 2,
                    SkSamplingOptions(SkFilterMode::kLinear, small ? SkMipmapMode::kLinear : SkMipmapMode::kNone));
  into.resize(static_cast<size_t>(width) * static_cast<size_t>(height) * 4);
  return surface->readPixels(points(width, height), into.data(), static_cast<size_t>(width) * 4, 0, 0);
}

std::array<int, 2> Card::hold(const std::string &path, int most) {
  held_.reset();
  heldSize_ = {0, 0};
  auto data = SkData::MakeFromFileName(path.c_str());
  auto codec = data ? SkCodec::MakeFromData(std::move(data)) : nullptr;
  if (!codec) return heldSize_;
  const int limit = std::min(most > 0 ? most : context_->maxTextureSize(), context_->maxTextureSize());
  const auto whole = codec->dimensions();
  const int side = std::max(whole.width(), whole.height());
  // A JPEG can be read at a half, a quarter or an eighth of its size, which costs that much less memory.
  float near = 1;
  while (static_cast<float>(side) * near / 2 >= static_cast<float>(limit)) near /= 2;
  const auto size = near < 1 ? codec->getScaledDimensions(near) : whole;
  const bool solid = codec->getInfo().isOpaque();
  SkBitmap bitmap;
  if (!bitmap.tryAllocPixels(points(size.width(), size.height(), solid ? kOpaque_SkAlphaType : kPremul_SkAlphaType))) return heldSize_;
  const auto result = codec->getPixels(bitmap.pixmap());
  if (result != SkCodec::kSuccess && result != SkCodec::kIncompleteInput) return heldSize_;
  if (std::max(size.width(), size.height()) > limit) {
    const float by = static_cast<float>(limit) / static_cast<float>(std::max(size.width(), size.height()));
    SkBitmap less;
    const int w = std::max(1, static_cast<int>(std::lround(static_cast<float>(size.width()) * by)));
    const int h = std::max(1, static_cast<int>(std::lround(static_cast<float>(size.height()) * by)));
    if (!less.tryAllocPixels(bitmap.info().makeWH(w, h)) || !bitmap.pixmap().scalePixels(less.pixmap(), SkSamplingOptions(SkFilterMode::kLinear, SkMipmapMode::kLinear))) return heldSize_;
    bitmap = std::move(less);
  }
  const auto origin = codec->getOrigin();
  int w = bitmap.width();
  int h = bitmap.height();
  if (SkEncodedOriginSwapsWidthHeight(origin)) std::swap(w, h);
  heldTurn_ = SkEncodedOriginToMatrix(origin, w, h);
  bitmap.setImmutable();
  again();
  held_ = SkImages::TextureFromImage(context_.get(), bitmap.asImage().get(), skgpu::Mipmapped::kYes);
  if (held_) heldSize_ = {w, h};
  return heldSize_;
}

sk_sp<SkShader> Card::held(int width, int height) const {
  SkMatrix place = heldTurn_;
  place.postScale(static_cast<float>(width) / static_cast<float>(heldSize_[0]), static_cast<float>(height) / static_cast<float>(heldSize_[1]));
  const bool smaller = width * 3 < heldSize_[0] * 2;
  return held_->makeShader(SkTileMode::kClamp, SkTileMode::kClamp, SkSamplingOptions(SkFilterMode::kLinear, smaller ? SkMipmapMode::kLinear : SkMipmapMode::kNone), &place);
}

bool Card::paintHeld(int width, int height, const Wear &wear) {
  if (context_->abandoned() || !held_ || width < 1 || height < 1) return false;
  again();
  return draw(held(width, height), false, width, height, wear);
}

bool Card::save(const std::string &path, int quality, const Wear &wear) {
  if (context_->abandoned() || !held_) return false;
  again();
  const auto [width, height] = heldSize_;
  auto shader = held(width, height);
  if (worn_[0]) shader = worn_[0]->over(shader, false, moment(wear, 0, width, height), [&](const sk_sp<SkShader> &s) { return flat(s, width, height); });
  SkBitmap out;
  if (!shader || !out.tryAllocPixels(points(width, height))) return false;
  const auto paint = with(shader);
  for (int y = 0; y < height; y += kStrip) {
    const int tall = std::min(kStrip, height - y);
    auto surface = room(width, tall);
    if (!surface) return false;
    surface->getCanvas()->translate(0, -static_cast<float>(y));
    surface->getCanvas()->drawPaint(paint);
    if (!surface->readPixels(points(width, tall), out.getAddr32(0, y), out.rowBytes(), 0, 0)) return false;
  }
  SkFILEWStream file(path.c_str());
  if (!file.isValid()) return false;
  if (endsWith(path, ".png")) return SkPngEncoder::Encode(&file, out.pixmap(), {});
  if (endsWith(path, ".webp")) {
    SkWebpEncoder::Options how;
    how.fQuality = static_cast<float>(quality);
    return SkWebpEncoder::Encode(&file, out.pixmap(), how);
  }
  SkJpegEncoder::Options how;
  how.fQuality = quality;
  return SkJpegEncoder::Encode(&file, out.pixmap(), how);
}

} // namespace zwo::lens
