#import "ZwoLensNative.h"

#import <QuartzCore/QuartzCore.h>
#import <WebRTC/WebRTC.h>
#if __has_include(<livekit_react_native_webrtc/ProcessorProvider.h>)
#import <livekit_react_native_webrtc/ProcessorProvider.h>
#else
#import <livekit-react-native-webrtc/ProcessorProvider.h>
#endif

#include <memory>
#include <mutex>

#import "ZwoLensDress.hpp"
#import "ZwoLensWriter.h"
#include "pixels.hpp"
#include "../cpp/worn.hpp"

using namespace zwo::lens;

/**
 * WebRTC waits here for each frame, on the queue of its camera. So what goes
 * wrong, or takes too long, lets the frame go on as it came: a call without a
 * filter is still a call.
 *
 * It outlives a camera that is turned off and on again, which makes a new track
 * and asks for a processor again by the same name, and is given this one.
 */
@interface ZwoLensLiveOne : NSObject <VideoFrameProcessorDelegate>
- (instancetype)initWithLens:(NSString *)lens;
- (void)end;
@end

@implementation ZwoLensLiveOne {
  std::string _lens;
  std::shared_ptr<Worn> _worn;
  std::mutex _drawing;
  std::unique_ptr<Pixels> _pixels;
  BOOL _broken;
  BOOL _ended;
  BOOL _hot;
  int64_t _from;
  CVPixelBufferPoolRef _pool;
  std::array<int, 2> _size;
}

/** How many frames may be out there at once. An encoder that is further behind does not need one more. */
static constexpr int kMost = 5;

- (instancetype)initWithLens:(NSString *)lens {
  if (!(self = [super init])) return nil;
  _lens = lens.UTF8String;
  _worn = Worn::named(_lens);
  return self;
}

- (void)dealloc {
  CVPixelBufferPoolRelease(_pool);
}

- (void)end {
  const std::lock_guard<std::mutex> hold(_drawing);
  _ended = YES;
  _pixels.reset();
}

- (RTCVideoFrame *)capturer:(RTCVideoCapturer *)capturer didCaptureVideoFrame:(RTCVideoFrame *)frame {
  const std::lock_guard<std::mutex> hold(_drawing);
  return [self draw:frame] ?: frame;
}

- (RTCVideoFrame *)draw:(RTCVideoFrame *)frame {
  if (_ended || _broken || ZwoLensIsAway() || [self isHot] || ![frame.buffer isKindOfClass:RTCCVPixelBuffer.class]) return nil;
  if (!_pixels) {
    _pixels = Pixels::make(_lens, kSent);
    if (!_pixels) {
      _broken = YES;
      _worn->say("broken", "there is no card that can do it");
      return nil;
    }
  }
  auto &drawer = _pixels->drawer();
  if (drawer.idle()) {
    drawer.prepareOne();
    return nil;
  }
  RTCCVPixelBuffer *has = (RTCCVPixelBuffer *)frame.buffer;
  const CVPixelBufferRef buffer = has.pixelBuffer;
  const auto width = static_cast<float>(CVPixelBufferGetWidth(buffer));
  const auto height = static_cast<float>(CVPixelBufferGetHeight(buffer));
  Lies lies;
  lies.turn = static_cast<int>(frame.rotation);
  lies.part = {static_cast<float>(has.cropX) / width, static_cast<float>(has.cropY) / height, static_cast<float>(has.cropWidth) / width, static_cast<float>(has.cropHeight) / height};
  const bool lying = lies.turn % 180 != 0;
  // As large as it was asked to be, which may be smaller than what the camera gave.
  const auto size = lying ? drawer.sizeOf(has.height, has.width) : drawer.sizeOf(has.width, has.height);
  if (_from == 0) _from = frame.timeStampNs;
  const auto time = static_cast<float>(MAX(0, frame.timeStampNs - _from)) / 1e9f;
  const CFTimeInterval began = CACurrentMediaTime();
  if (!_pixels->paint(buffer, lies, size, time)) return nil;
  const CVPixelBufferRef room = [self room:size];
  if (!room) return nil;
  const bool done = _pixels->put(room);
  if (CACurrentMediaTime() - began > 1) _worn->say("stuck", "");
  drawer.prepareOne();
  // It goes out standing up, whichever way the camera lies.
  RTCVideoFrame *out = done ? [[RTCVideoFrame alloc] initWithBuffer:[[RTCCVPixelBuffer alloc] initWithPixelBuffer:room] rotation:RTCVideoRotation_0 timeStampNs:frame.timeStampNs] : nil;
  CVPixelBufferRelease(room);
  return out;
}

- (BOOL)isHot {
  const auto state = NSProcessInfo.processInfo.thermalState;
  const BOOL hot = _hot ? state > NSProcessInfoThermalStateFair : state >= NSProcessInfoThermalStateSerious;
  if (hot != _hot) _worn->say(hot ? "hot" : "cool", "");
  return _hot = hot;
}

- (CVPixelBufferRef)room:(std::array<int, 2>)size CF_RETURNS_RETAINED {
  if (!_pool || size != _size) {
    CVPixelBufferPoolRelease(_pool);
    _pool = poolOf(size[0], size[1]);
    _size = size;
  }
  CVPixelBufferRef buffer = nullptr;
  if (_pool) CVPixelBufferPoolCreatePixelBufferWithAuxAttributes(kCFAllocatorDefault, _pool, (__bridge CFDictionaryRef) @{(__bridge NSString *)kCVPixelBufferPoolAllocationThresholdKey : @(kMost)}, &buffer);
  return buffer;
}
@end

@implementation ZwoLensLive
static NSMutableDictionary<NSString *, ZwoLensLiveOne *> *lives;

+ (void)initialize {
  if (self == ZwoLensLive.class) lives = [NSMutableDictionary new];
}

+ (void)begin:(NSString *)lens {
  @synchronized(lives) {
    if (lives[lens]) return;
    lives[lens] = [[ZwoLensLiveOne alloc] initWithLens:lens];
    [ProcessorProvider addProcessor:lives[lens] forName:lens];
  }
}

+ (void)end:(NSString *)lens {
  @synchronized(lives) {
    ZwoLensLiveOne *live = lives[lens];
    if (!live) return;
    [lives removeObjectForKey:lens];
    [ProcessorProvider removeProcessor:lens];
    // A track that still has it gets its frames as they come.
    [live end];
  }
}
@end
