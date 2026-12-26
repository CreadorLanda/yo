#import "ZwoLensWriter.h"

#import <UIKit/UIKit.h>

#include <atomic>

#include "pixels.hpp"

NSError *ZwoLensError(NSString *said) { return [NSError errorWithDomain:@"ZwoLens" code:ZwoLensAnyError userInfo:@{NSLocalizedDescriptionKey : said}]; }

static std::atomic<bool> away{false};
static std::atomic<int> departures{0};

BOOL ZwoLensIsAway(void) {
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    NSNotificationCenter *centre = NSNotificationCenter.defaultCenter;
    [centre addObserverForName:UIApplicationDidEnterBackgroundNotification object:nil queue:nil usingBlock:^(NSNotification *) {
      away = true;
      departures++;
    }];
    [centre addObserverForName:UIApplicationWillEnterForegroundNotification object:nil queue:nil usingBlock:^(NSNotification *) { away = false; }];
    // It may have been away already when it was first asked.
    dispatch_async(dispatch_get_main_queue(), ^{ away = UIApplication.sharedApplication.applicationState == UIApplicationStateBackground; });
  });
  return away;
}

BOOL ZwoLensWhileHere(BOOL (^work)(void)) {
  for (int i = 0; i < 4; i++) {
    // Whoever is away does not run either, or only for a while: this ends once the person is back.
    while (ZwoLensIsAway()) [NSThread sleepForTimeInterval:0.1];
    const int before = departures;
    const BOOL done = work();
    if (departures == before) return done;
  }
  return NO;
}

@interface ZwoLensWritten ()
- (instancetype)initWithURL:(NSURL *)url durationMs:(double)durationMs width:(NSInteger)width height:(NSInteger)height silent:(BOOL)silent;
@end

@implementation ZwoLensWritten
- (instancetype)initWithURL:(NSURL *)url durationMs:(double)durationMs width:(NSInteger)width height:(NSInteger)height silent:(BOOL)silent {
  if ((self = [super init])) {
    _url = url;
    _durationMs = durationMs;
    _width = width;
    _height = height;
    _silent = silent;
  }
  return self;
}
@end

@implementation ZwoLensWriter {
  AVAssetWriter *_writer;
  AVAssetWriterInputPixelBufferAdaptor *_adaptor;
  CVPixelBufferPoolRef _pool;
  CMTime _first;
  CMTime _last;
  /** Behind `self`, as all that goes into the file is: something that comes after its end would close the app. */
  BOOL _over;
}

- (instancetype)initWithURL:(NSURL *)url width:(int)width height:(int)height bitRate:(NSInteger)bitRate turn:(NSInteger)turn live:(BOOL)live error:(NSError **)error {
  if (!(self = [super init])) return nil;
  _width = MAX(2, width / 2 * 2);
  _height = MAX(2, height / 2 * 2);
  _first = _last = kCMTimeInvalid;
  [NSFileManager.defaultManager removeItemAtURL:url error:nil];
  _writer = [AVAssetWriter assetWriterWithURL:url fileType:AVFileTypeMPEG4 error:error];
  if (!_writer) return nil;
  // What says what the file is comes first in it, so that it plays while it arrives.
  _writer.shouldOptimizeForNetworkUse = YES;
  _picture = [AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeVideo
                                                outputSettings:@{
                                                  AVVideoCodecKey : AVVideoCodecTypeH264,
                                                  AVVideoWidthKey : @(_width),
                                                  AVVideoHeightKey : @(_height),
                                                  AVVideoColorPropertiesKey : @{
                                                    AVVideoColorPrimariesKey : AVVideoColorPrimaries_ITU_R_709_2,
                                                    AVVideoTransferFunctionKey : AVVideoTransferFunction_ITU_R_709_2,
                                                    AVVideoYCbCrMatrixKey : AVVideoYCbCrMatrix_ITU_R_709_2,
                                                  },
                                                  AVVideoCompressionPropertiesKey : @{
                                                    AVVideoAverageBitRateKey : @(bitRate),
                                                    AVVideoProfileLevelKey : AVVideoProfileLevelH264HighAutoLevel,
                                                    AVVideoExpectedSourceFrameRateKey : @30,
                                                    AVVideoMaxKeyFrameIntervalDurationKey : @1,
                                                    // One that looks ahead would hand pictures over in another order than they are seen.
                                                    AVVideoAllowFrameReorderingKey : @NO,
                                                  },
                                                }];
  _picture.expectsMediaDataInRealTime = live;
  _picture.transform = CGAffineTransformMakeRotation(static_cast<CGFloat>(turn) * M_PI / 180);
  _adaptor = [AVAssetWriterInputPixelBufferAdaptor assetWriterInputPixelBufferAdaptorWithAssetWriterInput:_picture sourcePixelBufferAttributes:nil];
  _pool = zwo::lens::poolOf(_width, _height);
  if (!_pool || ![_writer canAddInput:_picture]) {
    if (error) *error = ZwoLensError(@"no encoder for this size");
    return nil;
  }
  [_writer addInput:_picture];
  return self;
}

- (void)dealloc {
  CVPixelBufferPoolRelease(_pool);
}

- (void)hearWith:(NSDictionary<NSString *, id> *)settings format:(CMFormatDescriptionRef)format {
  AVAssetWriterInput *sound = [AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeAudio outputSettings:settings sourceFormatHint:format];
  sound.expectsMediaDataInRealTime = _picture.expectsMediaDataInRealTime;
  if (![_writer canAddInput:sound]) {
    _silent = YES;
    return;
  }
  [_writer addInput:sound];
  _sound = sound;
}

- (NSError *)begin { return [_writer startWriting] ? nil : (_writer.error ?: ZwoLensError(@"the file does not open")); }

- (CVPixelBufferRef)room {
  if (!_picture.readyForMoreMediaData) return nullptr;
  CVPixelBufferRef buffer = nullptr;
  CVPixelBufferPoolCreatePixelBuffer(kCFAllocatorDefault, _pool, &buffer);
  if (!buffer) return nullptr;
  // The encoder is told what the colours are, or it would guess them from the size.
  CVBufferSetAttachment(buffer, kCVImageBufferColorPrimariesKey, kCVImageBufferColorPrimaries_ITU_R_709_2, kCVAttachmentMode_ShouldPropagate);
  CVBufferSetAttachment(buffer, kCVImageBufferTransferFunctionKey, kCVImageBufferTransferFunction_ITU_R_709_2, kCVAttachmentMode_ShouldPropagate);
  CVBufferSetAttachment(buffer, kCVImageBufferYCbCrMatrixKey, kCVImageBufferYCbCrMatrix_ITU_R_709_2, kCVAttachmentMode_ShouldPropagate);
  return buffer;
}

- (BOOL)write:(CVPixelBufferRef)buffer at:(CMTime)time {
  @synchronized(self) {
    if (_over || _writer.status != AVAssetWriterStatusWriting) return NO;
    if (CMTIME_IS_VALID(_last) && CMTimeCompare(time, _last) <= 0) return YES;
    if (!_picture.readyForMoreMediaData) return YES;
    if (CMTIME_IS_INVALID(_first)) {
      [_writer startSessionAtSourceTime:time];
      _first = time;
    }
    _last = time;
    return [_adaptor appendPixelBuffer:buffer withPresentationTime:time];
  }
}

- (BOOL)hasFailed { return _writer.status == AVAssetWriterStatusFailed; }

- (BOOL)begun {
  @synchronized(self) {
    return CMTIME_IS_VALID(_first);
  }
}

- (void)writeSound:(CMSampleBufferRef)sound {
  @synchronized(self) {
    if (_over || !_sound || CMTIME_IS_INVALID(_first) || _writer.status != AVAssetWriterStatusWriting) return;
    if (CMTimeCompare(CMSampleBufferGetPresentationTimeStamp(sound), _first) < 0 || !_sound.readyForMoreMediaData) return;
    [_sound appendSampleBuffer:sound];
  }
}

- (void)finish:(void (^)(ZwoLensWritten *, NSError *))then {
  NSError *why = nil;
  double durationMs = 0;
  @synchronized(self) {
    if (_over || _writer.status != AVAssetWriterStatusWriting || CMTIME_IS_INVALID(_first)) {
      why = _writer.error ?: ZwoLensError(@"nothing was drawn");
    } else {
      const CMTime end = CMTimeAdd(_last, CMTimeMake(1, 30));
      [_writer endSessionAtSourceTime:end];
      [_picture markAsFinished];
      // Of a file, whoever copies its sound has already said that there is no more.
      if (_picture.expectsMediaDataInRealTime) [_sound markAsFinished];
      durationMs = CMTimeGetSeconds(CMTimeSubtract(end, _first)) * 1000;
    }
    _over = YES;
  }
  if (why) {
    [self cancel];
    return then(nil, why);
  }
  [_writer finishWritingWithCompletionHandler:^{
    if (self->_writer.status == AVAssetWriterStatusCompleted) {
      then([[ZwoLensWritten alloc] initWithURL:self->_writer.outputURL durationMs:durationMs width:self->_width height:self->_height silent:self->_silent], nil);
    } else {
      [NSFileManager.defaultManager removeItemAtURL:self->_writer.outputURL error:nil];
      then(nil, self->_writer.error ?: ZwoLensError(@"the file was not written"));
    }
  }];
}

- (void)cancel {
  @synchronized(self) {
    _over = YES;
  }
  if (_writer.status == AVAssetWriterStatusWriting) [_writer cancelWriting];
  [NSFileManager.defaultManager removeItemAtURL:_writer.outputURL error:nil];
}
@end

@interface ZwoLensMicrophone () <AVCaptureAudioDataOutputSampleBufferDelegate>
@end

@implementation ZwoLensMicrophone {
  AVCaptureSession *_session;
  dispatch_queue_t _queue;
}

+ (instancetype)open {
  if ([AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeAudio] != AVAuthorizationStatusAuthorized) return nil;
  AVCaptureDevice *device = [AVCaptureDevice defaultDeviceWithMediaType:AVMediaTypeAudio];
  AVCaptureDeviceInput *input = device ? [AVCaptureDeviceInput deviceInputWithDevice:device error:nil] : nil;
  AVCaptureSession *session = [AVCaptureSession new];
  AVCaptureAudioDataOutput *output = [AVCaptureAudioDataOutput new];
  if (!input || ![session canAddInput:input] || ![session canAddOutput:output]) return nil;
  [session addInput:input];
  [session addOutput:output];
  ZwoLensMicrophone *made = [ZwoLensMicrophone new];
  made->_session = session;
  made->_queue = dispatch_queue_create("app.zwosocial.lens.sound", DISPATCH_QUEUE_SERIAL);
  [output setSampleBufferDelegate:made queue:made->_queue];
  return made;
}

- (void)captureOutput:(AVCaptureOutput *)output didOutputSampleBuffer:(CMSampleBufferRef)sample fromConnection:(AVCaptureConnection *)connection {
  void (^heard)(CMSampleBufferRef) = self.heard;
  if (!heard) return;
  // Each session counts by a clock of its own. The pictures come by the clock of the phone, and the sound is brought to it.
  CMClockRef own = nullptr;
  if (@available(iOS 15.4, *)) own = _session.synchronizationClock;
  else own = _session.masterClock;
  const CMClockRef phone = CMClockGetHostTimeClock();
  if (!own || CFEqual(own, phone)) return heard(sample);
  CMSampleTimingInfo timing;
  CMSampleBufferRef moved = nullptr;
  if (CMSampleBufferGetSampleTimingInfo(sample, 0, &timing) != noErr) return;
  timing.presentationTimeStamp = CMSyncConvertTime(timing.presentationTimeStamp, own, phone);
  timing.decodeTimeStamp = kCMTimeInvalid;
  if (CMSampleBufferCreateCopyWithNewTiming(kCFAllocatorDefault, sample, 1, &timing, &moved) != noErr || !moved) return;
  heard(moved);
  CFRelease(moved);
}

- (void)start {
  AVCaptureSession *session = _session;
  dispatch_async(_queue, ^{ [session startRunning]; });
}

- (void)stop {
  self.heard = nil;
  AVCaptureSession *session = _session;
  dispatch_async(_queue, ^{ [session stopRunning]; });
}
@end
