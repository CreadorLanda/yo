#include "pixels.hpp"

#include <algorithm>
#include <utility>

#include "../cpp/worn.hpp"

namespace zwo::lens {
namespace {

constexpr size_t kBehind = 3;

/** From a point of the frame as it is seen to one of its buffer, both from the top left. The same as in Place.kt. */
std::array<float, 9> placeOf(const Lies &lies) {
  const auto [left, top, width, height] = lies.part;
  switch (((lies.turn % 360) + 360) % 360) {
  case 90: return {0, width, left, -height, 0, top + height, 0, 0, 1};
  case 180: return {-width, 0, left + width, 0, -height, top + height, 0, 0, 1};
  case 270: return {0, -width, left + width, height, 0, top, 0, 0, 1};
  default: return {width, 0, left, 0, height, top, 0, 0, 1};
  }
}

/** Which way red, green and blue were made into light and colour. Files say it, and cameras say nothing and mean 709. */
int matrixOf(CVPixelBufferRef buffer) {
  const CFTypeRef said = CVBufferCopyAttachment(buffer, kCVImageBufferYCbCrMatrixKey, nullptr);
  if (!said) return 709;
  const int matrix = CFEqual(said, kCVImageBufferYCbCrMatrix_ITU_R_601_4) ? 601 : CFEqual(said, kCVImageBufferYCbCrMatrix_ITU_R_2020) ? 2020 : 709;
  CFRelease(said);
  return matrix;
}

} // namespace

std::unique_ptr<Pixels> Pixels::make(const std::string &lens, float budget) {
  const id<MTLDevice> device = MTLCreateSystemDefaultDevice();
  const id<MTLCommandQueue> queue = [device newCommandQueue];
  CVMetalTextureCacheRef cache = nullptr;
  if (!queue || CVMetalTextureCacheCreate(kCFAllocatorDefault, nullptr, device, nullptr, &cache) != kCVReturnSuccess) return nullptr;
  auto engine = engineOnMetal((__bridge void *)device, (__bridge void *)queue);
  if (!engine) {
    CFRelease(cache);
    return nullptr;
  }
  return std::unique_ptr<Pixels>(new Pixels(device, queue, cache, std::make_unique<Drawer>(std::move(engine), Worn::named(lens), budget)));
}

Pixels::Pixels(id<MTLDevice> device, id<MTLCommandQueue> queue, CVMetalTextureCacheRef cache, std::unique_ptr<Drawer> drawer)
    : device_(device), queue_(queue), cache_(cache), drawer_(std::move(drawer)) {}

Pixels::~Pixels() {
  // The card first: it may still be looking at what follows.
  drawer_.reset();
  for (const auto &held : held_) let(held);
  CFRelease(cache_);
}

void Pixels::let(const Held &held) const {
  for (const auto plane : held.planes)
    if (plane) CFRelease(plane);
  CVPixelBufferRelease(held.buffer);
}

std::array<int, 2> Pixels::sizeOf(CVPixelBufferRef buffer, const Lies &lies) {
  const int width = static_cast<int>(std::lround(static_cast<float>(CVPixelBufferGetWidth(buffer)) * lies.part[2]));
  const int height = static_cast<int>(std::lround(static_cast<float>(CVPixelBufferGetHeight(buffer)) * lies.part[3]));
  return lies.turn % 180 == 0 ? std::array<int, 2>{width, height} : std::array<int, 2>{height, width};
}

CVMetalTextureRef Pixels::plane(CVPixelBufferRef buffer, size_t which, MTLPixelFormat format, bool drawnOn) const {
  const bool flat = CVPixelBufferIsPlanar(buffer);
  const size_t width = flat ? CVPixelBufferGetWidthOfPlane(buffer, which) : CVPixelBufferGetWidth(buffer);
  const size_t height = flat ? CVPixelBufferGetHeightOfPlane(buffer, which) : CVPixelBufferGetHeight(buffer);
  NSDictionary *how = drawnOn ? @{(__bridge NSString *)kCVMetalTextureUsage : @(MTLTextureUsageRenderTarget | MTLTextureUsageShaderRead)} : nil;
  CVMetalTextureRef texture = nullptr;
  const CVReturn done = CVMetalTextureCacheCreateTextureFromImage(kCFAllocatorDefault, cache_, buffer, (__bridge CFDictionaryRef)how, format, width, height, which, &texture);
  return done == kCVReturnSuccess ? texture : nullptr;
}

bool Pixels::look(CVPixelBufferRef buffer, const Lies &lies) {
  Held held{CVPixelBufferRetain(buffer), {nullptr, nullptr}};
  Frame frame;
  const OSType format = CVPixelBufferGetPixelFormatType(buffer);
  if (format == kCVPixelFormatType_32BGRA) {
    held.planes[0] = plane(buffer, 0, MTLPixelFormatBGRA8Unorm, false);
  } else if (format == kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange || format == kCVPixelFormatType_420YpCbCr8BiPlanarFullRange) {
    held.planes = {plane(buffer, 0, MTLPixelFormatR8Unorm, false), plane(buffer, 1, MTLPixelFormatRG8Unorm, false)};
    frame.narrow = format == kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange;
    frame.matrix = matrixOf(buffer);
  }
  const bool two = CVPixelBufferIsPlanar(buffer);
  if (!held.planes[0] || (two && !held.planes[1])) {
    let(held);
    return false;
  }
  held_.push_back(held);
  if (held_.size() > kBehind) {
    let(held_.front());
    held_.pop_front();
    // The cache keeps them for a while more, and whoever makes the frames has only so many.
    CVMetalTextureCacheFlush(cache_, 0);
  }
  frame.planes[0] = (__bridge void *)CVMetalTextureGetTexture(held.planes[0]);
  if (two) frame.planes[1] = (__bridge void *)CVMetalTextureGetTexture(held.planes[1]);
  const auto own = sizeOf(buffer, lies);
  frame.width = frame.ownWidth = own[0];
  frame.height = frame.ownHeight = own[1];
  frame.place = placeOf(lies);
  frame_ = frame;
  return true;
}

bool Pixels::paint(CVPixelBufferRef buffer, const Lies &lies, std::array<int, 2> size, float time, bool bare) {
  if (!look(buffer, lies)) return false;
  Frame frame = frame_;
  frame.width = size[0];
  frame.height = size[1];
  return drawer_->paint(frame, time, bare);
}

bool Pixels::out(const Target &target, bool straight) { return straight ? drawer_->engine().pass(frame_, target) : drawer_->engine().put(target); }

bool Pixels::put(CVPixelBufferRef into, bool straight) {
  const CVMetalTextureRef texture = plane(into, 0, MTLPixelFormatBGRA8Unorm, true);
  if (!texture) return false;
  Target target;
  target.texture = (__bridge void *)CVMetalTextureGetTexture(texture);
  target.width = static_cast<int>(CVPixelBufferGetWidth(into));
  target.height = static_cast<int>(CVPixelBufferGetHeight(into));
  target.wait = true;
  const bool done = out(target, straight);
  CFRelease(texture);
  return done;
}

bool Pixels::show(CAMetalLayer *layer, bool whole, bool straight) {
  const id<CAMetalDrawable> drawable = [layer nextDrawable];
  if (!drawable) return false;
  Target target;
  target.texture = (__bridge void *)drawable.texture;
  target.width = static_cast<int>(drawable.texture.width);
  target.height = static_cast<int>(drawable.texture.height);
  target.whole = whole;
  if (!out(target, straight)) return false;
  // On the same queue as what was just drawn, so it is shown after it is done.
  const id<MTLCommandBuffer> commands = [queue_ commandBuffer];
  [commands presentDrawable:drawable];
  [commands commit];
  return true;
}

CVPixelBufferPoolRef poolOf(int width, int height) {
  NSDictionary *buffers = @{
    (__bridge NSString *)kCVPixelBufferPixelFormatTypeKey : @(kCVPixelFormatType_32BGRA),
    (__bridge NSString *)kCVPixelBufferWidthKey : @(width),
    (__bridge NSString *)kCVPixelBufferHeightKey : @(height),
    (__bridge NSString *)kCVPixelBufferMetalCompatibilityKey : @YES,
    (__bridge NSString *)kCVPixelBufferIOSurfacePropertiesKey : @{},
  };
  CVPixelBufferPoolRef pool = nullptr;
  CVPixelBufferPoolCreate(kCFAllocatorDefault, nullptr, (__bridge CFDictionaryRef)buffers, &pool);
  return pool;
}

} // namespace zwo::lens
