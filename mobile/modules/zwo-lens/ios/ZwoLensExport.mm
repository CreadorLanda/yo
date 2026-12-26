#import "ZwoLensNative.h"

#import <QuartzCore/QuartzCore.h>

#include <algorithm>
#include <atomic>
#include <cstdio>
#include <map>
#include <memory>
#include <mutex>
#include <string>
#include <utility>

#import "ZwoLensDress.hpp"
#import "ZwoLensWriter.h"
#include "pixels.hpp"

using namespace zwo::lens;

namespace {

/** What the pictures and the sound, on a queue each, know of one another. */
struct Going {
  std::atomic<bool> failed{false};
  std::atomic<bool> seen{false};
};

/** Nothing moved for this long, with the app on the screen: whatever it waits for is not coming. */
constexpr double kPatience = 30;
/** A writer that has room says so, once. For when that word is lost. */
constexpr double kNudge = 0.5;

/** Where the time of an export goes, and what it waits for now. */
class Times {
public:
  void now(const char *doing) {
    const std::lock_guard<std::mutex> hold(lock_);
    const double at = CACurrentMediaTime();
    auto &all = spent_[doing_];
    all.first += at - since_;
    all.second = std::max(all.second, at - since_);
    doing_ = doing;
    since_ = at;
  }
  /** For how long it has been at the same thing. */
  double still() const {
    const std::lock_guard<std::mutex> hold(lock_);
    return CACurrentMediaTime() - since_;
  }
  /** The time that the app was away is nobody's. */
  void forgive() {
    const std::lock_guard<std::mutex> hold(lock_);
    since_ = CACurrentMediaTime();
  }
  void nudged() { nudges_++; }
  std::string said() const {
    const std::lock_guard<std::mutex> hold(lock_);
    std::string out;
    char line[96];
    for (const auto &[doing, all] : spent_) {
      std::snprintf(line, sizeof line, "%s %.2f s (at most %.2f), ", doing.c_str(), all.first, all.second);
      out += line;
    }
    std::snprintf(line, sizeof line, "now %s for %.2f s, nudged %d times", doing_.c_str(), CACurrentMediaTime() - since_, nudges_.load());
    return out + line;
  }

private:
  mutable std::mutex lock_;
  std::string doing_ = "opening";
  double since_ = CACurrentMediaTime();
  std::map<std::string, std::pair<double, double>> spent_;
  std::atomic<int> nudges_{0};
};

} // namespace

void ZwoLensCompose(AVAsset *asset, CGFloat most, void (^then)(AVVideoComposition *, NSError *)) {
  [asset loadValuesAsynchronouslyForKeys:@[ @"tracks", @"duration" ]
                       completionHandler:^{
                         NSError *error = nil;
                         if ([asset statusOfValueForKey:@"tracks" error:&error] != AVKeyValueStatusLoaded) return then(nil, error);
                         AVAssetTrack *track = [asset tracksWithMediaType:AVMediaTypeVideo].firstObject;
                         if (!track) return then(nil, ZwoLensError(@"there is no picture in it"));
                         // How the file says it is to be turned, as the size it then has.
                         const CGRect seen = CGRectApplyAffineTransform(CGRectMake(0, 0, track.naturalSize.width, track.naturalSize.height), track.preferredTransform);
                         const CGFloat by = MIN(1, most / MIN(seen.size.width, seen.size.height));
                         AVMutableVideoCompositionLayerInstruction *layer = [AVMutableVideoCompositionLayerInstruction videoCompositionLayerInstructionWithAssetTrack:track];
                         const CGAffineTransform stands = CGAffineTransformConcat(track.preferredTransform, CGAffineTransformMakeTranslation(-seen.origin.x, -seen.origin.y));
                         [layer setTransform:CGAffineTransformConcat(stands, CGAffineTransformMakeScale(by, by)) atTime:kCMTimeZero];
                         AVMutableVideoCompositionInstruction *all = [AVMutableVideoCompositionInstruction videoCompositionInstruction];
                         all.timeRange = CMTimeRangeMake(kCMTimeZero, asset.duration);
                         all.layerInstructions = @[ layer ];
                         AVMutableVideoComposition *composition = [AVMutableVideoComposition videoComposition];
                         composition.instructions = @[ all ];
                         composition.renderSize = CGSizeMake(MAX(2, round(seen.size.width * by / 2) * 2), MAX(2, round(seen.size.height * by / 2) * 2));
                         const float rate = track.nominalFrameRate;
                         composition.frameDuration = CMTimeMakeWithSeconds(1.0 / (rate > 0 ? MIN(30, rate) : 30), 60000);
                         // A brighter video is brought down to what a screen shows, by those who know how each phone films it.
                         composition.colorPrimaries = AVVideoColorPrimaries_ITU_R_709_2;
                         composition.colorTransferFunction = AVVideoTransferFunction_ITU_R_709_2;
                         composition.colorYCbCrMatrix = AVVideoYCbCrMatrix_ITU_R_709_2;
                         then(composition, nil);
                       }];
}

@implementation ZwoLensExport {
  NSURL *_source;
  NSURL *_to;
  ZwoLensDress *_dress;
  dispatch_queue_t _queue;
  dispatch_queue_t _hearing;
  std::atomic<bool> _stopped;
  std::unique_ptr<Pixels> _pixels;
  Times _times;
  dispatch_source_t _watch;
}

- (instancetype)initWithSource:(NSURL *)source to:(NSURL *)to dress:(ZwoLensDress *)dress {
  if (!(self = [super init])) return nil;
  _source = source;
  _to = to;
  _dress = dress;
  _most = 720;
  _bitRate = 2'500'000;
  _queue = dispatch_queue_create("app.zwosocial.lens.export", DISPATCH_QUEUE_SERIAL);
  _hearing = dispatch_queue_create("app.zwosocial.lens.export.sound", DISPATCH_QUEUE_SERIAL);
  return self;
}

- (void)stop {
  _stopped = true;
}

- (NSString *)times { return @(_times.said().c_str()); }

- (void)run:(void (^)(ZwoLensWritten *, NSError *))whoever {
  const auto told = std::make_shared<std::atomic<bool>>(false);
  // Whoever asked hears one word. What comes after they were told that it does not come is not a file that anybody has.
  void (^then)(ZwoLensWritten *, NSError *) = ^(ZwoLensWritten *written, NSError *error) {
    if (!told->exchange(true)) return whoever(written, error);
    if (written) [NSFileManager.defaultManager removeItemAtURL:written.url error:nil];
  };
  _watch = dispatch_source_create(DISPATCH_SOURCE_TYPE_TIMER, 0, 0, dispatch_get_global_queue(QOS_CLASS_UTILITY, 0));
  dispatch_source_set_timer(_watch, dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC), NSEC_PER_SEC, NSEC_PER_SEC / 10);
  __block double looked = CACurrentMediaTime();
  dispatch_source_set_event_handler(_watch, ^{
    if (*told) return dispatch_source_cancel(self->_watch);
    const double before = std::exchange(looked, CACurrentMediaTime());
    // This did not run either while the app was put aside.
    if (ZwoLensIsAway() || looked - before > 5) return self->_times.forgive();
    if (self->_times.still() < kPatience) return;
    self->_stopped = true;
    then(nil, ZwoLensError([@"the phone does not go on with it: " stringByAppendingString:self.times]));
  });
  dispatch_resume(_watch);

  AVURLAsset *asset = [AVURLAsset URLAssetWithURL:_source options:@{AVURLAssetPreferPreciseDurationAndTimingKey : @YES}];
  ZwoLensCompose(asset, _most, ^(AVVideoComposition *composition, NSError *error) {
    dispatch_async(self->_queue, ^{
      if (!composition) return then(nil, error);
      [self write:asset as:composition then:then];
    });
  });
}

- (void)write:(AVAsset *)asset as:(AVVideoComposition *)composition then:(void (^)(ZwoLensWritten *, NSError *))then {
  NSError *error = nil;
  AVAssetReader *reader = [AVAssetReader assetReaderWithAsset:asset error:&error];
  if (!reader) return then(nil, error);
  const CMTime start = CMTimeMakeWithSeconds(_startMs / 1000, 60000);
  const CMTime end = _endMs > 0 ? CMTimeMinimum(CMTimeMakeWithSeconds(_endMs / 1000, 60000), asset.duration) : asset.duration;
  reader.timeRange = CMTimeRangeFromTimeToTime(start, end);

  AVAssetReaderVideoCompositionOutput *pictures = [AVAssetReaderVideoCompositionOutput assetReaderVideoCompositionOutputWithVideoTracks:[asset tracksWithMediaType:AVMediaTypeVideo]
                                                                                                                         videoSettings:@{
                                                                                                                           (__bridge NSString *)kCVPixelBufferPixelFormatTypeKey : @(kCVPixelFormatType_32BGRA),
                                                                                                                           (__bridge NSString *)kCVPixelBufferMetalCompatibilityKey : @YES,
                                                                                                                         }];
  pictures.videoComposition = composition;
  pictures.alwaysCopiesSampleData = NO;
  const int width = static_cast<int>(composition.renderSize.width);
  const int height = static_cast<int>(composition.renderSize.height);
  ZwoLensWriter *writer = [[ZwoLensWriter alloc] initWithURL:_to width:width height:height bitRate:_bitRate turn:0 live:NO error:&error];
  if (!writer) return then(nil, error);
  if (![reader canAddOutput:pictures]) return then(nil, ZwoLensError(@"nobody here reads this video"));
  [reader addOutput:pictures];

  AVAssetReaderOutput *sounds = nil;
  AVAssetTrack *track = _muted ? nil : [asset tracksWithMediaType:AVMediaTypeAudio].firstObject;
  if (track) {
    const auto format = (__bridge CMFormatDescriptionRef)track.formatDescriptions.firstObject;
    const auto *how = format ? CMAudioFormatDescriptionGetStreamBasicDescription(format) : nullptr;
    // What an MP4 can hold goes as it is, bit by bit. The rest is written again.
    const bool same = how && how->mFormatID == kAudioFormatMPEG4AAC && track.formatDescriptions.count == 1;
    if (same) {
      sounds = [AVAssetReaderTrackOutput assetReaderTrackOutputWithTrack:track outputSettings:nil];
      [writer hearWith:nil format:format];
    } else {
      sounds = [AVAssetReaderAudioMixOutput assetReaderAudioMixOutputWithAudioTracks:@[ track ]
                                                                       audioSettings:@{AVFormatIDKey : @(kAudioFormatLinearPCM), AVSampleRateKey : @44100, AVNumberOfChannelsKey : @2}];
      [writer hearWith:@{AVFormatIDKey : @(kAudioFormatMPEG4AAC), AVSampleRateKey : @44100, AVNumberOfChannelsKey : @2, AVEncoderBitRateKey : @128000} format:nullptr];
    }
    sounds.alwaysCopiesSampleData = NO;
    if (writer.sound && [reader canAddOutput:sounds]) [reader addOutput:sounds];
    else {
      sounds = nil;
      writer.silent = YES;
    }
  }

  const auto lens = once();
  _pixels = Pixels::make(lens, 0);
  if (!_pixels) return then(nil, ZwoLensError(@"there is no card that can do it"));
  [_dress on:lens];
  if (![reader startReading]) return then(nil, reader.error);
  if ((error = [writer begin])) {
    [reader cancelReading];
    return then(nil, error);
  }

  // Each asks for more when it has room, and neither waits for the other: a writer that wants sound takes no more pictures.
  dispatch_group_t both = dispatch_group_create();
  const double whole = MAX(0.001, CMTimeGetSeconds(CMTimeSubtract(end, start)));
  const auto going = std::make_shared<Going>();
  dispatch_group_enter(both);
  void (^pictured)(void) = ^{
                                          while (!going->seen && writer.picture.readyForMoreMediaData) {
                                            @autoreleasepool {
                                              self->_times.now("reading");
                                              const CMSampleBufferRef sample = self->_stopped ? nullptr : [pictures copyNextSampleBuffer];
                                              if (sample) {
                                                self->_times.now("drawing");
                                                const CMTime at = CMSampleBufferGetPresentationTimeStamp(sample);
                                                if (ZwoLensIsAway() || ![self draw:CMSampleBufferGetImageBuffer(sample) at:at since:start into:writer]) going->failed = true;
                                                CFRelease(sample);
                                                if (self.progress) self.progress(MIN(1, MAX(0, CMTimeGetSeconds(CMTimeSubtract(at, start)) / whole)));
                                              }
                                              if (!sample || going->failed) {
                                                going->seen = true;
                                                dispatch_group_leave(both);
                                              }
                                            }
                                          }
                                          self->_times.now(going->seen ? "the sound" : "room in the file");
  };
  [writer.picture requestMediaDataWhenReadyOnQueue:_queue usingBlock:pictured];
  [self nudge:pictured until:going];
  if (sounds) {
    dispatch_group_enter(both);
    __block BOOL heard = NO;
    dispatch_async(_hearing, ^{
      [writer.sound requestMediaDataWhenReadyOnQueue:self->_hearing
                                          usingBlock:^{
                                            while (!heard && writer.sound.readyForMoreMediaData) {
                                              const CMSampleBufferRef sample = self->_stopped || going->failed ? nullptr : [sounds copyNextSampleBuffer];
                                              if (sample) {
                                                // Before the first picture there is nowhere to put it.
                                                while (!writer.begun && !going->seen) [NSThread sleepForTimeInterval:0.002];
                                                [writer writeSound:sample];
                                                CFRelease(sample);
                                              } else {
                                                heard = YES;
                                                [writer.sound markAsFinished];
                                                dispatch_group_leave(both);
                                              }
                                            }
                                          }];
    });
  }
  dispatch_group_notify(both, _queue, ^{
    self->_times.now("the end of the file");
    self->_pixels.reset();
    NSError *why = self->_stopped ? ZwoLensError(@"stopped") : going->failed || reader.status == AVAssetReaderStatusFailed ? (reader.error ?: ZwoLensError(@"a frame was not drawn")) : nil;
    if (why) {
      [reader cancelReading];
      [writer cancel];
      return then(nil, why);
    }
    [writer finish:then];
  });
}

/** Goes on by itself when there is room and nobody said so. On the queue of the pictures, as whoever is called back is. */
- (void)nudge:(void (^)(void))pictured until:(std::shared_ptr<Going>)going {
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, static_cast<int64_t>(kNudge * NSEC_PER_SEC)), _queue, ^{
    if (going->seen) return;
    if (self->_times.still() > kNudge / 2) {
      self->_times.nudged();
      pictured();
    }
    [self nudge:pictured until:going];
  });
}

- (BOOL)draw:(CVPixelBufferRef)buffer at:(CMTime)at since:(CMTime)start into:(ZwoLensWriter *)writer {
  if (!buffer) return YES;
  const CVPixelBufferRef room = [writer room];
  if (!room) return NO;
  const float time = static_cast<float>(MAX(0, CMTimeGetSeconds(CMTimeSubtract(at, start))));
  const bool done = _pixels->paint(buffer, {}, {writer.width, writer.height}, time) && _pixels->put(room) && [writer write:room at:at];
  CVPixelBufferRelease(room);
  return done;
}
@end
