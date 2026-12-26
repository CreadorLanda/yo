#import "ZwoLensNative.h"

#include <atomic>
#include <memory>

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

- (void)run:(void (^)(ZwoLensWritten *, NSError *))then {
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
  [writer.picture requestMediaDataWhenReadyOnQueue:_queue
                                        usingBlock:^{
                                          while (!going->seen && writer.picture.readyForMoreMediaData) {
                                            @autoreleasepool {
                                              const CMSampleBufferRef sample = self->_stopped ? nullptr : [pictures copyNextSampleBuffer];
                                              if (sample) {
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
                                        }];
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
