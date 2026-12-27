#import "ZwoLensFilm.h"

#import <QuartzCore/QuartzCore.h>
#import <UIKit/UIKit.h>

#include <atomic>

NSString *const ZwoLensLeft = @"left";
NSString *const ZwoLensFull = @"full";
NSString *const ZwoLensFailed = @"failed";

/** An MP4 is only one once its last part is written, so there has to be room for that, and for whatever else the phone writes. */
static constexpr int64_t kLeastRoom = 24 * 1024 * 1024;
/** A camera that gives nothing for this long is with somebody else. */
static constexpr double kGap = 4;

static int64_t roomAt(NSURL *url) {
  NSNumber *free = nil;
  [url.URLByDeletingLastPathComponent getResourceValue:&free forKey:NSURLVolumeAvailableCapacityKey error:nil];
  return free ? free.longLongValue : INT64_MAX;
}

@implementation ZwoLensFilm {
  NSURL *_url;
  ZwoLensWriter *_writer;
  ZwoLensMicrophone *_microphone;
  void (^_ended)(NSString *, ZwoLensWritten *);
  dispatch_queue_t _queue;
  dispatch_source_t _looks;
  id _leaving;
  std::atomic<double> _seenAt;

  /** All of this is behind `self`. */
  NSString *_why;
  BOOL _done;
  ZwoLensWritten *_result;
  NSError *_error;
  NSMutableArray<void (^)(ZwoLensWritten *, NSError *)> *_waiting;
}

- (instancetype)initWithURL:(NSURL *)url width:(int)width height:(int)height bitRate:(NSInteger)bitRate turn:(NSInteger)turn sound:(BOOL)sound ended:(void (^)(NSString *, ZwoLensWritten *))ended error:(NSError **)error {
  if (!(self = [super init])) return nil;
  if (roomAt(url) < 2 * kLeastRoom) {
    if (error) *error = [NSError errorWithDomain:@"ZwoLens" code:ZwoLensNoRoom userInfo:@{NSLocalizedDescriptionKey : @"there is no room left"}];
    return nil;
  }
  NSError *why = nil;
  _url = url;
  _ended = [ended copy];
  _waiting = [NSMutableArray new];
  _writer = [[ZwoLensWriter alloc] initWithURL:url width:width height:height bitRate:bitRate turn:turn live:YES error:&why];
  _microphone = _writer && sound ? [ZwoLensMicrophone open] : nil;
  if (_microphone) {
    [_writer hearWith:@{AVFormatIDKey : @(kAudioFormatMPEG4AAC), AVSampleRateKey : @44100, AVNumberOfChannelsKey : @1, AVEncoderBitRateKey : @128000} format:nullptr];
  } else _writer.silent = sound;
  if (_writer) why = [_writer begin];
  if (!_writer || why) {
    [_writer cancel];
    if (error) *error = [NSError errorWithDomain:@"ZwoLens" code:ZwoLensCannotFilm userInfo:@{NSLocalizedDescriptionKey : why.localizedDescription ?: @"no encoder"}];
    return nil;
  }
  ZwoLensWriter *writer = _writer;
  _microphone.heard = ^(CMSampleBufferRef heard) { [writer writeSound:heard]; };
  [_microphone start];

  _seenAt = CACurrentMediaTime();
  _queue = dispatch_queue_create("app.zwosocial.lens.film", DISPATCH_QUEUE_SERIAL);
  __weak ZwoLensFilm *weak = self;
  _looks = dispatch_source_create(DISPATCH_SOURCE_TYPE_TIMER, 0, 0, _queue);
  dispatch_source_set_timer(_looks, DISPATCH_TIME_NOW, NSEC_PER_SEC / 4, NSEC_PER_SEC / 20);
  dispatch_source_set_event_handler(_looks, ^{ [weak look]; });
  dispatch_resume(_looks);
  // Now, and not once it has left: by then the encoder is not ours any more, and the file would be lost.
  _leaving = [NSNotificationCenter.defaultCenter addObserverForName:UIApplicationWillResignActiveNotification object:nil queue:nil usingBlock:^(NSNotification *) { [weak end:ZwoLensLeft]; }];
  return self;
}

- (void)dealloc {
  if (_leaving) [NSNotificationCenter.defaultCenter removeObserver:_leaving];
  if (_looks) dispatch_source_cancel(_looks);
}

- (void)look {
  if (_writer.hasFailed) [self end:ZwoLensFailed];
  else if (roomAt(_url) < kLeastRoom) [self end:ZwoLensFull];
  else if (CACurrentMediaTime() - _seenAt > kGap) [self end:ZwoLensLeft];
}

- (void)takeAt:(CMTime)time draw:(BOOL (^)(CVPixelBufferRef))draw {
  if (self.isOver) return;
  _seenAt = CACurrentMediaTime();
  const CVPixelBufferRef room = [_writer room];
  if (!room) return;
  if (draw(room)) [_writer write:room at:time];
  CVPixelBufferRelease(room);
}

- (void)end:(NSString *)why {
  @synchronized(self) {
    if (_isOver) return;
    _isOver = YES;
    _why = why;
  }
  UIApplication *app = UIApplication.sharedApplication;
  __block UIBackgroundTaskIdentifier time = [app beginBackgroundTaskWithExpirationHandler:^{
    [app endBackgroundTask:time];
    time = UIBackgroundTaskInvalid;
  }];
  // It holds itself until the file is whole, whoever lets go of it meanwhile.
  dispatch_async(_queue, ^{
    dispatch_source_cancel(self->_looks);
    [self->_microphone stop];
    [self->_writer finish:^(ZwoLensWritten *written, NSError *error) {
      [self settle:written error:error];
      dispatch_async(dispatch_get_main_queue(), ^{
        if (time != UIBackgroundTaskInvalid) [app endBackgroundTask:time];
        time = UIBackgroundTaskInvalid;
      });
    }];
  });
}

- (void)settle:(ZwoLensWritten *)written error:(NSError *)error {
  NSArray<void (^)(ZwoLensWritten *, NSError *)> *waiting = nil;
  @synchronized(self) {
    _done = YES;
    _result = written;
    _error = error;
    waiting = [_waiting copy];
    [_waiting removeAllObjects];
  }
  for (void (^then)(ZwoLensWritten *, NSError *) in waiting) then(written, error);
  if (_why) _ended(_why, written);
}

- (void)written:(void (^)(ZwoLensWritten *, NSError *))then {
  @synchronized(self) {
    if (!_done) return [_waiting addObject:[then copy]];
  }
  then(_result, _error);
}
@end
