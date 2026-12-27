#pragma once

#import <CoreVideo/CoreVideo.h>
#import <Metal/Metal.h>
#import <QuartzCore/CAMetalLayer.h>

#include <array>
#include <deque>
#include <memory>
#include <string>

#include "../cpp/drawer.hpp"

namespace zwo::lens {

/** How a frame lies in its pixel buffer. */
struct Lies {
  /** How far to the right it has to be turned to stand up: 0, 90, 180 or 270. */
  int turn = 0;
  /** The part of the buffer that is the frame, from 0 to 1: left, top, width and height. */
  std::array<float, 4> part{0, 0, 1, 1};
};

/**
 * A drawer for whoever has pixel buffers: cameras, videos and calls. A buffer is
 * looked at by the card where it is, and is never copied by the processor. It is
 * used by one thread at a time.
 */
class Pixels {
public:
  /** Null when there is no Metal here. */
  static std::unique_ptr<Pixels> make(const std::string &lens, float budget);
  ~Pixels();

  /** As large as the frame is once it stands up. */
  static std::array<int, 2> sizeOf(CVPixelBufferRef buffer, const Lies &lies);

  /** Draws a frame at a size, with what is worn. `bare`: with nothing. */
  bool paint(CVPixelBufferRef buffer, const Lies &lies, std::array<int, 2> size, float time, bool bare = false);
  /** Takes a frame that is drawn nowhere, as nothing is worn: it goes `straight` to where it is wanted. */
  bool look(CVPixelBufferRef buffer, const Lies &lies);

  /** The last picture that was painted, on a buffer of four bytes for each point. It is done when this returns. `straight`: the frame that was looked at last. */
  bool put(CVPixelBufferRef into, bool straight = false);
  /** And on the screen. */
  bool show(CAMetalLayer *layer, bool whole, bool straight = false);

  Drawer &drawer() { return *drawer_; }
  id<MTLDevice> device() const { return device_; }

private:
  Pixels(id<MTLDevice> device, id<MTLCommandQueue> queue, CVMetalTextureCacheRef cache, std::unique_ptr<Drawer> drawer);
  /** A plane as the card sees it. It has to be let go of. */
  CVMetalTextureRef plane(CVPixelBufferRef buffer, size_t which, MTLPixelFormat format, bool drawnOn) const;

  id<MTLDevice> device_;
  id<MTLCommandQueue> queue_;
  CVMetalTextureCacheRef cache_;
  std::unique_ptr<Drawer> drawer_;
  Frame frame_;
  bool out(const Target &target, bool straight);

  /** What the card may still be looking at: as many frames as a screen may be behind. */
  struct Held {
    CVPixelBufferRef buffer;
    std::array<CVMetalTextureRef, 2> planes;
  };
  std::deque<Held> held_;
  void let(const Held &held) const;
};

/** Memory that the card draws on, and that an encoder and a call can take as it is. */
CVPixelBufferPoolRef poolOf(int width, int height) CF_RETURNS_RETAINED;

} // namespace zwo::lens
