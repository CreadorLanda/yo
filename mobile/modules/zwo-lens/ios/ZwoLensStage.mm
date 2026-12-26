#import "ZwoLensNative.h"

#include <atomic>
#include <vector>

#import "ZwoLensDress.hpp"
#import "ZwoLensWriter.h"
#include "pixels.hpp"
#include "../cpp/worn.hpp"

using namespace zwo::lens;

namespace {

/** Of the shorter side: what a screen shows, and what a story and a live are sent at. The same as on Android. */
constexpr int kSeenShort = 1080;
constexpr int kSentShort = 720;
/** Of a photo on the screen. Its file is written from the whole of it. */
constexpr int kPhotoLong = 2560;
/** The system stops a shader that never ends, after about this long, and whoever wore it is told. */
constexpr double kStuck = 1.5;

std::array<int, 2> within(std::array<int, 2> size, int most) {
  const float by = std::min(1.0f, static_cast<float>(most) / static_cast<float>(std::min(size[0], size[1])));
  return {std::max(1, static_cast<int>(std::lround(static_cast<float>(size[0]) * by))), std::max(1, static_cast<int>(std::lround(static_cast<float>(size[1]) * by)))};
}

/** Of the shape of `size`, and large enough to cover `least`. */
std::array<int, 2> covering(std::array<int, 2> size, std::array<int, 2> least) {
  const float by = std::max(static_cast<float>(least[0]) / static_cast<float>(size[0]), static_cast<float>(least[1]) / static_cast<float>(size[1]));
  return {std::max(1, static_cast<int>(std::lround(static_cast<float>(size[0]) * by))), std::max(1, static_cast<int>(std::lround(static_cast<float>(size[1]) * by)))};
}

} // namespace

@implementation ZwoLensStage {
  std::unique_ptr<Pixels> _pixels;
  std::shared_ptr<Worn> _worn;
  CAMetalLayer *_layer;
  BOOL _first;

  CVPixelBufferRef _last;
  CMTime _from;
  float _time;

  std::array<int, 2> _photo;
  /** Its address is the name by which the lens knows who watches it. It is not that of this object, which the next one may be given. */
  std::shared_ptr<char> _watching;
  std::atomic<bool> _asked;

  ZwoLensWriter *_writer;
  ZwoLensMicrophone *_microphone;
  id _heat;
  std::atomic<bool> _hot;
}

static NSMapTable<NSString *, ZwoLensStage *> *stages;

+ (void)initialize {
  if (self == ZwoLensStage.class) stages = [NSMapTable strongToWeakObjectsMapTable];
}

+ (instancetype)stageForLens:(NSString *)lens {
  @synchronized(stages) {
    ZwoLensStage *stage = [stages objectForKey:lens];
    if (!stage) {
      stage = [[ZwoLensStage alloc] initWithLens:lens];
      [stages setObject:stage forKey:lens];
    }
    return stage;
  }
}

+ (instancetype)knownForLens:(NSString *)lens {
  @synchronized(stages) {
    return [stages objectForKey:lens];
  }
}

- (instancetype)initWithLens:(NSString *)lens {
  if (!(self = [super init])) return nil;
  _lens = [lens copy];
  _worn = Worn::named(lens.UTF8String);
  _first = YES;
  _from = kCMTimeInvalid;
  _queue = dispatch_queue_create("app.zwosocial.lens", dispatch_queue_attr_make_with_qos_class(DISPATCH_QUEUE_SERIAL, QOS_CLASS_USER_INTERACTIVE, 0));
  // Nobody waits for it: whoever has a stage already may ask things of it, and they come after.
  __weak ZwoLensStage *weak = self;
  dispatch_async(_queue, ^{
    ZwoLensStage *me = weak;
    if (!me) return;
    me->_pixels = Pixels::make(me->_lens.UTF8String, kSeen);
    if (!me->_pixels) me->_worn->say("broken", "there is no card that can do it");
  });
  [self heatIs:NSProcessInfo.processInfo.thermalState];
  _heat = [NSNotificationCenter.defaultCenter addObserverForName:NSProcessInfoThermalStateDidChangeNotification
                                                          object:nil
                                                           queue:nil
                                                      usingBlock:^(NSNotification *) { [weak heatIs:NSProcessInfo.processInfo.thermalState]; }];
  return self;
}

- (void)dealloc {
  [NSNotificationCenter.defaultCenter removeObserver:_heat];
  if (_watching) {
    // It may be the lens itself that is letting go of this, in the middle of telling it something.
    const auto worn = _worn;
    const auto watching = _watching;
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{ worn->forget(watching.get()); });
  }
  // What was being recorded when the camera closed is not wanted.
  [_microphone stop];
  [_writer cancel];
  _pixels.reset();
  CVPixelBufferRelease(_last);
}

/** Off at one mark and on again at a lower one, or it would come and go. */
- (void)heatIs:(NSProcessInfoThermalState)state {
  const bool hot = _hot ? state > NSProcessInfoThermalStateFair : state >= NSProcessInfoThermalStateSerious;
  if (_hot.exchange(hot) != hot) _worn->say(hot ? "hot" : "cool", "");
}

// Coming in

- (void)again {
  _from = kCMTimeInvalid;
  _first = YES;
  [self endPhoto];
}

- (void)take:(CVPixelBufferRef)buffer at:(CMTime)time {
  if (!_pixels || ZwoLensIsAway()) return;
  if (_photo[0] > 0) [self endPhoto];
  if (CMTIME_IS_INVALID(_from)) _from = time;
  _time = static_cast<float>(MAX(0, CMTimeGetSeconds(CMTimeSubtract(time, _from))));
  CVPixelBufferRetain(buffer);
  CVPixelBufferRelease(_last);
  _last = buffer;
  if (![self paint:_hot]) return;
  [self show];
  [self recordAt:time];
  _pixels->drawer().prepareOne();
}

- (BOOL)paint:(BOOL)bare {
  const auto size = within(Pixels::sizeOf(_last, {}), kSeenShort);
  const CFTimeInterval from = CACurrentMediaTime();
  const bool done = _pixels->paint(_last, {}, _pixels->drawer().sizeOf(size[0], size[1]), _time, bare);
  if (CACurrentMediaTime() - from > kStuck) _worn->say("stuck", "");
  return done;
}

// A photo, drawn again only when something changes

- (void)showPhoto:(NSString *)path then:(void (^)(BOOL))then {
  dispatch_async(_queue, ^{
    [self again];
    CVPixelBufferRelease(self->_last);
    self->_last = nullptr;
    if (self->_pixels) self->_photo = self->_pixels->drawer().engine().hold(path.fileSystemRepresentation, kPhotoLong);
    then(self->_photo[0] > 0);
    if (self->_photo[0] == 0) return;
    __weak ZwoLensStage *weak = self;
    self->_watching = std::make_shared<char>();
    self->_worn->changed(self->_watching.get(), [weak] { [weak askPhoto]; });
    [self photograph];
  });
}

/** However many things change at once, it is drawn once. */
- (void)askPhoto {
  if (_asked.exchange(true)) return;
  __weak ZwoLensStage *weak = self;
  dispatch_async(_queue, ^{ [weak photograph]; });
}

- (void)photograph {
  _asked = false;
  if (!_pixels || _photo[0] == 0 || ZwoLensIsAway()) return;
  // As sharp as the screen it is on, and no sharper.
  auto size = _photo;
  if (_layer) {
    const auto fits = covering(_photo, {static_cast<int>(_layer.drawableSize.width), static_cast<int>(_layer.drawableSize.height)});
    if (fits[0] < size[0]) size = fits;
  }
  auto &drawer = _pixels->drawer();
  size = drawer.sizeOf(size[0], size[1]);
  drawer.paintHeld(size[0], size[1], 0);
  [self show];
  if (drawer.prepareOne()) [self askPhoto];
}

- (void)endPhoto {
  if (_watching) _worn->forget(_watching.get());
  _watching = nullptr;
  _photo = {0, 0};
}

// Going out: to a layer

- (void)showOn:(CAMetalLayer *)layer {
  dispatch_async(_queue, ^{
    if (self->_pixels) layer.device = self->_pixels->device();
    self->_layer = layer;
    self->_first = YES;
    [self showAgain];
  });
}

- (void)hide:(CAMetalLayer *)layer {
  dispatch_async(_queue, ^{
    if (self->_layer == layer) self->_layer = nil;
  });
}

- (void)putAgain {
  dispatch_async(_queue, ^{ [self showAgain]; });
}

- (void)showAgain {
  if (_photo[0] > 0) [self photograph];
  else if (_last && _pixels) [self show];
}

- (void)show {
  if (!_layer || _layer.drawableSize.width < 1 || !_pixels->show(_layer, self.whole) || !_first) return;
  _first = NO;
  void (^onFirst)(void) = self.onFirst;
  if (onFirst) onFirst();
}

// Going out: to a video

- (void)recordTo:(NSURL *)url bitRate:(NSInteger)bitRate sound:(BOOL)sound then:(void (^)(NSError *))then {
  dispatch_async(_queue, ^{
    if (self->_writer || !self->_last || !self->_pixels) return then(ZwoLensError(@"there is nothing to record"));
    NSError *error = nil;
    const auto size = within(Pixels::sizeOf(self->_last, {}), kSentShort);
    ZwoLensWriter *writer = [[ZwoLensWriter alloc] initWithURL:url width:size[0] height:size[1] bitRate:bitRate turn:self.held live:YES error:&error];
    if (!writer) return then(error);
    ZwoLensMicrophone *microphone = sound ? [ZwoLensMicrophone open] : nil;
    if (microphone) {
      [writer hearWith:@{AVFormatIDKey : @(kAudioFormatMPEG4AAC), AVSampleRateKey : @44100, AVNumberOfChannelsKey : @1, AVEncoderBitRateKey : @128000} format:nullptr];
    } else writer.silent = sound;
    error = [writer begin];
    if (error) {
      [writer cancel];
      return then(error);
    }
    self->_writer = writer;
    self->_microphone = microphone;
    microphone.heard = ^(CMSampleBufferRef heard) { [writer writeSound:heard]; };
    [microphone start];
    then(nil);
  });
}

- (void)recordAt:(CMTime)time {
  if (!_writer) return;
  const CVPixelBufferRef room = [_writer room];
  if (!room) return;
  if (_pixels->put(room)) [_writer write:room at:time];
  CVPixelBufferRelease(room);
}

- (void)stopRecording:(void (^)(ZwoLensWritten *, NSError *))then {
  dispatch_async(_queue, ^{
    ZwoLensWriter *writer = self->_writer;
    [self->_microphone stop];
    self->_writer = nil;
    self->_microphone = nil;
    if (!writer) return then(nil, ZwoLensError(@"nothing is being recorded"));
    [writer finish:then];
  });
}

- (void)stillTo:(NSURL *)url width:(NSInteger)width height:(NSInteger)height then:(void (^)(BOOL))then {
  dispatch_async(_queue, ^{
    const bool held = self->_photo[0] > 0;
    if (!self->_pixels || (!held && !self->_last)) return then(NO);
    auto &drawer = self->_pixels->drawer();
    if (held) {
      const auto size = covering(self->_photo, {static_cast<int>(width), static_cast<int>(height)});
      drawer.paintHeld(size[0], size[1], 0, true);
    } else [self paint:YES];
    std::vector<uint8_t> points;
    const bool done = drawer.engine().take(static_cast<int>(width), static_cast<int>(height), points);
    if (held) [self askPhoto];
    then(done && zwo::lens::writeJpeg(points, width, height, url));
  });
}
@end
