#include "ZwoLensDress.hpp"

#import <ImageIO/ImageIO.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>

#import "ZwoLensWriter.h"
#include "pixels.hpp"
#include "../cpp/worn.hpp"

@implementation ZwoLensDress
- (instancetype)initWithProgram:(NSString *)program pictures:(NSArray<NSString *> *)pictures controls:(NSArray<NSNumber *> *)controls seed:(double)seed {
  if (!(self = [super init])) return nil;
  _recipe.program = program.UTF8String;
  for (NSString *path in pictures) _recipe.pictures.emplace_back(path.fileSystemRepresentation);
  for (NSNumber *control in controls) _controls.push_back(control.floatValue);
  _seed = static_cast<float>(seed);
  return self;
}

- (void)on:(const std::string &)lens {
  const auto worn = zwo::lens::Worn::named(lens);
  worn->seed(_seed);
  worn->wear(_recipe, _controls);
}
@end

namespace zwo::lens {

std::string once() { return std::string("once-") + NSUUID.UUID.UUIDString.UTF8String; }

bool writeJpeg(const std::vector<uint8_t> &points, NSInteger width, NSInteger height, NSURL *url) {
  const CGColorSpaceRef colours = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  const CFDataRef data = CFDataCreate(kCFAllocatorDefault, points.data(), static_cast<CFIndex>(points.size()));
  const CGDataProviderRef from = CGDataProviderCreateWithCFData(data);
  const CGImageRef image = CGImageCreate(static_cast<size_t>(width), static_cast<size_t>(height), 8, 32, static_cast<size_t>(width) * 4, colours,
                                         static_cast<CGBitmapInfo>(kCGImageAlphaNoneSkipLast) | kCGBitmapByteOrder32Big, from, nullptr, false, kCGRenderingIntentDefault);
  const CGImageDestinationRef to = CGImageDestinationCreateWithURL((__bridge CFURLRef)url, (__bridge CFStringRef)UTTypeJPEG.identifier, 1, nullptr);
  bool done = false;
  if (image && to) {
    CGImageDestinationAddImage(to, image, (__bridge CFDictionaryRef) @{(__bridge NSString *)kCGImageDestinationLossyCompressionQuality : @0.88});
    done = CGImageDestinationFinalize(to);
  }
  if (to) CFRelease(to);
  CGImageRelease(image);
  CGDataProviderRelease(from);
  CFRelease(data);
  CGColorSpaceRelease(colours);
  return done;
}

} // namespace zwo::lens

/** Of its longer side. A photo of a hundred million points would not fit in the memory of the phones that take them. */
static constexpr int kBakedLong = 4096;

CGSize ZwoLensBake(NSString *path, ZwoLensDress *dress, NSString *to, NSInteger quality, NSString **said) {
  const auto lens = zwo::lens::once();
  const auto pixels = zwo::lens::Pixels::make(lens, 0);
  if (!pixels) {
    if (said) *said = @"there is no card that can do it";
    return CGSizeZero;
  }
  [dress on:lens];
  auto *drawer = &pixels->drawer();
  __block std::array<int, 2> size{0, 0};
  // A phone gives back black pictures to whoever draws while the app is away, and this one is sent.
  const BOOL done = ZwoLensWhileHere(^{
    size = drawer->engine().hold(path.fileSystemRepresentation, kBakedLong);
    return static_cast<BOOL>(size[0] > 0 && drawer->save(to.fileSystemRepresentation, static_cast<int>(quality)));
  });
  if (done) return CGSizeMake(size[0], size[1]);
  if (said && size[0] > 0) *said = @"the photo was not written with its filter";
  return CGSizeZero;
}

static NSString *tryOut(void) {
  using namespace zwo::lens;
  const auto lens = once();
  const auto pixels = Pixels::make(lens, 0);
  if (!pixels) return @"no Metal";
  // Red becomes blue and blue red, so nothing that merely passes by is taken for right.
  const std::string turned = "uniform shader image;\nhalf4 main(float2 p) { return image.eval(p).bgra; }";
  const std::string program = "zwo.lens 1 0 0\nstage through\nlook image image\nsksl " + std::to_string(turned.size()) + "\n" + turned + "\nend\n";
  const auto worn = Worn::named(lens);
  worn->wear({program, {}}, {});
  constexpr int kSide = 64;
  const CVPixelBufferPoolRef pool = poolOf(kSide, kSide);
  CVPixelBufferRef in = nullptr;
  CVPixelBufferRef out = nullptr;
  if (pool) {
    CVPixelBufferPoolCreatePixelBuffer(kCFAllocatorDefault, pool, &in);
    CVPixelBufferPoolCreatePixelBuffer(kCFAllocatorDefault, pool, &out);
  }
  NSString *said = @"no memory for the card";
  if (in && out) {
    CVPixelBufferLockBaseAddress(in, 0);
    auto *points = static_cast<uint8_t *>(CVPixelBufferGetBaseAddress(in));
    const size_t row = CVPixelBufferGetBytesPerRow(in);
    // Blue, green, red: 20, 60, 230 above and 200, 120, 40 below.
    for (size_t y = 0; y < kSide; y++)
      for (size_t x = 0; x < kSide; x++) {
        auto *p = points + y * row + x * 4;
        const bool above = y < kSide / 2;
        p[0] = above ? 20 : 200;
        p[1] = above ? 60 : 120;
        p[2] = above ? 230 : 40;
        p[3] = 255;
      }
    CVPixelBufferUnlockBaseAddress(in, 0);
    said = @"it does not draw";
    if (pixels->paint(in, {}, {kSide, kSide}, 0) && pixels->put(out)) {
      CVPixelBufferLockBaseAddress(out, kCVPixelBufferLock_ReadOnly);
      const auto *seen = static_cast<const uint8_t *>(CVPixelBufferGetBaseAddress(out));
      const size_t line = CVPixelBufferGetBytesPerRow(out);
      const auto is = [&](size_t y, int b, int g, int r) {
        const auto *p = seen + y * line + kSide / 2 * 4;
        return std::abs(p[0] - b) <= 6 && std::abs(p[1] - g) <= 6 && std::abs(p[2] - r) <= 6;
      };
      said = is(kSide / 4, 230, 60, 20) && is(kSide * 3 / 4, 40, 120, 200) ? @"" : @"the colours are wrong";
      CVPixelBufferUnlockBaseAddress(out, kCVPixelBufferLock_ReadOnly);
    }
  }
  CVPixelBufferRelease(in);
  CVPixelBufferRelease(out);
  CVPixelBufferPoolRelease(pool);
  return said;
}

NSString *ZwoLensTry(void) {
  __block NSString *said = @"the app was away";
  ZwoLensWhileHere(^{
    said = tryOut();
    return YES;
  });
  return said;
}
