#import <WebRTC/WebRTC.h>
#import <XCTest/XCTest.h>
#if __has_include(<livekit_react_native_webrtc/ProcessorProvider.h>)
#import <livekit_react_native_webrtc/ProcessorProvider.h>
#else
#import <livekit-react-native-webrtc/ProcessorProvider.h>
#endif

#import "../ZwoLensHeat.h"
#import "../ZwoLensNative.h"
#include "../../cpp/worn.hpp"

/**
 * The same as android/src/androidTest asks of the other phone. `known.mp4` was
 * made with ffmpeg and not with our own code: 640 by 360 and turned a quarter to
 * the right to be seen, sixty frames a second for two seconds and a half, with a
 * tone in stereo. As it is seen it is red and green above, and below blue, and a
 * grey that is 40 and gets 40 lighter each half second.
 */
using Colour = std::array<int, 3>;
static const Colour kRed{200, 40, 20}, kGreen{20, 180, 60}, kBlue{30, 50, 220}, kGrey{120, 120, 120};
/**
 * The same in `known.mp4`, whose file says that its red, green and blue are those of old television (SMPTE-C). An iPhone
 * brings them to the ones of a screen, where that green has more red in it: 48 and not 20. Worked out by hand from the
 * places of the two in CIE 1931. An Android leaves them as they are written.
 */
static const Colour kFilmRed{195, 49, 18}, kFilmGreen{48, 177, 59}, kFilmBlue{40, 58, 221};

static std::string programOf(const std::string &sksl) { return "zwo.lens 1 0 0\nstage through\nlook image image\nsksl " + std::to_string(sksl.size()) + "\n" + sksl + "\nend\n"; }
/** Red becomes blue and blue red. */
static const std::string kSwap = programOf("uniform shader image;\nhalf4 main(float2 at) { return image.eval(at).bgra; }");
static Colour swapped(Colour c) { return {c[2], c[1], c[0]}; }
static Colour grey(int v) { return {v, v, v}; }

@interface LensTests : XCTestCase
@end

@implementation LensTests

- (NSURL *)file:(NSString *)name {
  NSURL *url = [[NSURL fileURLWithPath:NSTemporaryDirectory()] URLByAppendingPathComponent:name];
  [NSFileManager.defaultManager removeItemAtURL:url error:nil];
  return url;
}

- (NSURL *)known {
  NSURL *url = [[NSBundle bundleForClass:self.class] URLForResource:@"known" withExtension:@"mp4"];
  XCTAssertNotNil(url);
  return url;
}

- (ZwoLensDress *)dress:(const std::string &)program { return [[ZwoLensDress alloc] initWithProgram:@(program.c_str()) pictures:@[] controls:@[] seed:0]; }

/** The middle of each quarter, in the order they are read. */
- (void)colours:(NSString *)what of:(CGImageRef)image are:(std::array<Colour, 4>)wanted within:(int)most {
  XCTAssertTrue(image != nullptr);
  if (!image) return;
  const size_t width = CGImageGetWidth(image), height = CGImageGetHeight(image);
  std::vector<uint8_t> points(width * height * 4);
  const CGColorSpaceRef colours = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  const CGContextRef context = CGBitmapContextCreate(points.data(), width, height, 8, width * 4, colours, static_cast<CGBitmapInfo>(kCGImageAlphaPremultipliedLast));
  CGContextDrawImage(context, CGRectMake(0, 0, width, height), image);
  CGContextRelease(context);
  CGColorSpaceRelease(colours);
  for (size_t i = 0; i < 4; i++) {
    const size_t x = width * (i % 2 ? 3 : 1) / 4, y = height * (i / 2 ? 3 : 1) / 4;
    for (size_t k = 0; k < 3; k++) XCTAssertEqualWithAccuracy(points[(y * width + x) * 4 + k], wanted[i][k], most, @"%@, quarter %zu, colour %zu", what, i, k);
  }
}

- (void)frameOf:(AVAsset *)asset at:(double)seconds is:(std::array<Colour, 4>)wanted {
  AVAssetImageGenerator *from = [AVAssetImageGenerator assetImageGeneratorWithAsset:asset];
  from.appliesPreferredTrackTransform = YES;
  from.requestedTimeToleranceBefore = from.requestedTimeToleranceAfter = kCMTimeZero;
  const CGImageRef image = [from copyCGImageAtTime:CMTimeMakeWithSeconds(seconds, 6000) actualTime:nullptr error:nil];
  [self colours:[NSString stringWithFormat:@"at %.1f", seconds] of:image are:wanted within:16];
  CGImageRelease(image);
}

- (ZwoLensWritten *)export:(void (^)(ZwoLensExport *))how {
  ZwoLensExport *export_ = [[ZwoLensExport alloc] initWithSource:self.known to:[self file:@"out.mp4"] dress:[self dress:kSwap]];
  how(export_);
  XCTestExpectation *done = [self expectationWithDescription:@"written"];
  __block ZwoLensWritten *out = nil;
  [export_ run:^(ZwoLensWritten *written, NSError *error) {
    out = written;
    if (error) NSLog(@"ZWO TOOK error: %@", error.localizedDescription);
    [done fulfill];
  }];
  // It gives up by itself before this, and says why.
  [self waitForExpectations:@[ done ] timeout:100];
  NSLog(@"ZWO TOOK export: %@", export_.times);
  return out;
}

- (void)testThisPhoneDrawsRightly { XCTAssertEqualObjects(ZwoLensTry(), @""); }

- (void)testAWholeVideo {
  ZwoLensWritten *out = [self export:^(ZwoLensExport *) {}];
  XCTAssertEqual(out.width, 360);
  XCTAssertEqual(out.height, 640);
  XCTAssertEqualWithAccuracy(out.durationMs, 2500, 70);
  XCTAssertFalse(out.silent);
  AVAsset *asset = [AVURLAsset assetWithURL:out.url];
  [self frameOf:asset at:0.7 is:{swapped(kFilmRed), swapped(kFilmGreen), swapped(kFilmBlue), grey(80)}];
  [self frameOf:asset at:2.3 is:{swapped(kFilmRed), swapped(kFilmGreen), swapped(kFilmBlue), grey(200)}];
  AVAssetTrack *sound = [asset tracksWithMediaType:AVMediaTypeAudio].firstObject;
  const auto *how = CMAudioFormatDescriptionGetStreamBasicDescription((__bridge CMFormatDescriptionRef)sound.formatDescriptions.firstObject);
  XCTAssertEqual(how->mFormatID, kAudioFormatMPEG4AAC);
  XCTAssertEqual(how->mSampleRate, 48000);
  XCTAssertEqual(how->mChannelsPerFrame, 2u);
}

- (void)testAStretchOfItSmallerAndWithoutSound {
  ZwoLensWritten *out = [self export:^(ZwoLensExport *e) {
    e.startMs = 500;
    e.endMs = 2000;
    e.most = 180;
    e.muted = YES;
  }];
  XCTAssertEqual(out.width, 180);
  XCTAssertEqual(out.height, 320);
  XCTAssertEqualWithAccuracy(out.durationMs, 1500, 70);
  AVAsset *asset = [AVURLAsset assetWithURL:out.url];
  [self frameOf:asset at:0.1 is:{swapped(kFilmRed), swapped(kFilmGreen), swapped(kFilmBlue), grey(80)}];
  XCTAssertEqual([asset tracksWithMediaType:AVMediaTypeAudio].count, 0u);
}

/** The first export of a run once took 25 seconds in the simulator, and the ones after it one. Twice the same tells whether it is being the first that takes so long, or the export. */
- (void)testHowLongAStretchTakes {
  double times[2] = {0, 0};
  for (int i = 0; i < 2; i++) {
    const CFTimeInterval from = CACurrentMediaTime();
    XCTAssertNotNil([self export:^(ZwoLensExport *e) {
      e.startMs = 500;
      e.endMs = 2000;
      e.most = 180;
      e.muted = YES;
    }]);
    times[i] = CACurrentMediaTime() - from;
    NSLog(@"ZWO TOOK a stretch, time %d: %.2f s", i + 1, times[i]);
  }
  // The Mac of the CI draws with its processor, and is slower on some days. What it may never be is slow each time.
  XCTAssertLessThan(times[1], 15);
}

- (void)testItStopsWhenNobodyWantsIt {
  XCTAssertNil([self export:^(ZwoLensExport *e) {
    __weak ZwoLensExport *weak = e;
    e.progress = ^(double at) {
      if (at > 0.2) [weak stop];
    };
  }]);
  XCTAssertFalse([NSFileManager.defaultManager fileExistsAtPath:[NSTemporaryDirectory() stringByAppendingPathComponent:@"out.mp4"]]);
}

/** Four colours on a buffer, in the order they are read. */
- (CVPixelBufferRef)cornersOf:(int)width by:(int)height CF_RETURNS_RETAINED {
  CVPixelBufferRef buffer = nullptr;
  CVPixelBufferCreate(kCFAllocatorDefault, static_cast<size_t>(width), static_cast<size_t>(height), kCVPixelFormatType_32BGRA,
                      (__bridge CFDictionaryRef) @{(__bridge NSString *)kCVPixelBufferIOSurfacePropertiesKey : @{}, (__bridge NSString *)kCVPixelBufferMetalCompatibilityKey : @YES}, &buffer);
  CVPixelBufferLockBaseAddress(buffer, 0);
  auto *points = static_cast<uint8_t *>(CVPixelBufferGetBaseAddress(buffer));
  const size_t row = CVPixelBufferGetBytesPerRow(buffer);
  const std::array<Colour, 4> colours{kRed, kGreen, kBlue, kGrey};
  for (int y = 0; y < height; y++)
    for (int x = 0; x < width; x++) {
      const auto &c = colours[static_cast<size_t>((y >= height / 2 ? 2 : 0) + (x >= width / 2 ? 1 : 0))];
      auto *p = points + static_cast<size_t>(y) * row + x * 4;
      p[0] = static_cast<uint8_t>(c[2]), p[1] = static_cast<uint8_t>(c[1]), p[2] = static_cast<uint8_t>(c[0]), p[3] = 255;
    }
  CVPixelBufferUnlockBaseAddress(buffer, 0);
  return buffer;
}

- (CGImageRef)imageOf:(CVPixelBufferRef)buffer CF_RETURNS_RETAINED {
  CIImage *image = [CIImage imageWithCVPixelBuffer:buffer options:@{kCIImageColorSpace : NSNull.null}];
  return [[CIContext contextWithOptions:@{kCIContextWorkingColorSpace : NSNull.null}] createCGImage:image fromRect:image.extent];
}

- (void)testAViewfinderAndARecordingWithAFilter {
  const std::string lens = "stage-test";
  ZwoLensStage *stage = [ZwoLensStage stageForLens:@(lens.c_str())];
  zwo::lens::Worn::named(lens)->wear({kSwap, {}}, {});
  const CVPixelBufferRef frame = [self cornersOf:360 by:640];
  void (^film)(int, int) = ^(int from, int to) {
    for (int i = from; i < to; i++) {
      dispatch_sync(stage.queue, ^{ [stage take:frame at:CMTimeMake(i, 30)]; });
      [NSThread sleepForTimeInterval:0.02];
    }
  };
  film(0, 3);
  XCTestExpectation *still = [self expectationWithDescription:@"still"];
  NSURL *picture = [self file:@"still.jpg"];
  [stage stillTo:picture width:90 height:160 then:^(BOOL done) {
    XCTAssertTrue(done);
    [still fulfill];
  }];
  [self waitForExpectations:@[ still ] timeout:10];
  [self colours:@"a still has no filter" of:[UIImage imageWithContentsOfFile:picture.path].CGImage are:{kRed, kGreen, kBlue, kGrey} within:10];

  XCTestExpectation *begun = [self expectationWithDescription:@"begun"];
  [stage recordTo:[self file:@"filmed.mp4"] bitRate:1'500'000 sound:NO ended:^(NSString *why, ZwoLensWritten *written) { XCTFail(@"nobody ended it: %@", why); } then:^(NSError *error) {
    XCTAssertNil(error);
    [begun fulfill];
  }];
  [self waitForExpectations:@[ begun ] timeout:10];
  film(3, 48);
  XCTestExpectation *ended = [self expectationWithDescription:@"ended"];
  __block ZwoLensWritten *out = nil;
  [stage stopRecording:^(ZwoLensWritten *written, NSError *error) {
    out = written;
    [ended fulfill];
  }];
  [self waitForExpectations:@[ ended ] timeout:20];
  XCTAssertEqual(out.width, 360);
  XCTAssertEqualWithAccuracy(out.durationMs, 1500, 100);
  [self frameOf:[AVURLAsset assetWithURL:out.url] at:0.7 is:{swapped(kRed), swapped(kGreen), swapped(kBlue), kGrey}];
  CVPixelBufferRelease(frame);
}

/** With nothing worn a frame goes straight to the video, and what is in it is what the camera saw. When the camera closes, what was filmed is handed over. */
- (void)testTheCameraClosesInTheMiddleOfAVideo {
  ZwoLensStage *stage = [ZwoLensStage stageForLens:@"film-test"];
  const CVPixelBufferRef frame = [self cornersOf:360 by:640];
  void (^film)(int, int) = ^(int from, int to) {
    for (int i = from; i < to; i++) {
      dispatch_sync(stage.queue, ^{ [stage take:frame at:CMTimeMake(i, 30)]; });
      [NSThread sleepForTimeInterval:0.02];
    }
  };
  film(0, 2);
  XCTestExpectation *begun = [self expectationWithDescription:@"begun"];
  XCTestExpectation *ended = [self expectationWithDescription:@"ended by itself"];
  __block ZwoLensWritten *out = nil;
  [stage recordTo:[self file:@"left.mp4"] bitRate:1'500'000 sound:NO ended:^(NSString *why, ZwoLensWritten *written) {
    XCTAssertEqualObjects(why, @"left");
    out = written;
    [ended fulfill];
  } then:^(NSError *error) {
    XCTAssertNil(error);
    [begun fulfill];
  }];
  [self waitForExpectations:@[ begun ] timeout:10];
  film(2, 32);
  dispatch_sync(stage.queue, ^{ [stage again]; });
  [self waitForExpectations:@[ ended ] timeout:20];
  XCTAssertEqualWithAccuracy(out.durationMs, 1000, 100);
  [self frameOf:[AVURLAsset assetWithURL:out.url] at:0.5 is:{kRed, kGreen, kBlue, kGrey}];
  // Whoever touches the button just then is given the same one.
  XCTestExpectation *same = [self expectationWithDescription:@"the same"];
  [stage stopRecording:^(ZwoLensWritten *written, NSError *error) {
    XCTAssertEqualObjects(written.url, out.url);
    [same fulfill];
  }];
  [self waitForExpectations:@[ same ] timeout:10];
  CVPixelBufferRelease(frame);
}

- (void)testTheAppLeavesInTheMiddleOfAVideo {
  ZwoLensStage *stage = [ZwoLensStage stageForLens:@"leave-test"];
  const CVPixelBufferRef frame = [self cornersOf:360 by:640];
  for (int i = 0; i < 2; i++) dispatch_sync(stage.queue, ^{ [stage take:frame at:CMTimeMake(i, 30)]; });
  XCTestExpectation *begun = [self expectationWithDescription:@"begun"];
  XCTestExpectation *ended = [self expectationWithDescription:@"ended by itself"];
  [stage recordTo:[self file:@"away.mp4"] bitRate:1'500'000 sound:NO ended:^(NSString *why, ZwoLensWritten *written) {
    XCTAssertEqualObjects(why, @"left");
    XCTAssertNotNil(written);
    [ended fulfill];
  } then:^(NSError *error) { [begun fulfill]; }];
  [self waitForExpectations:@[ begun ] timeout:10];
  for (int i = 2; i < 20; i++) {
    dispatch_sync(stage.queue, ^{ [stage take:frame at:CMTimeMake(i, 30)]; });
    [NSThread sleepForTimeInterval:0.02];
  }
  [NSNotificationCenter.defaultCenter postNotificationName:UIApplicationWillResignActiveNotification object:nil];
  [self waitForExpectations:@[ ended ] timeout:20];
  CVPixelBufferRelease(frame);
}

- (void)testHowHotItIs {
  const std::array<std::pair<NSProcessInfoThermalState, BOOL>, 9> goes{{{NSProcessInfoThermalStateFair, NO}, {NSProcessInfoThermalStateSerious, NO}, {NSProcessInfoThermalStateSerious, YES}, {NSProcessInfoThermalStateSerious, NO},
                                                                       {NSProcessInfoThermalStateFair, NO}, {NSProcessInfoThermalStateNominal, NO}, {NSProcessInfoThermalStateCritical, NO}, {NSProcessInfoThermalStateFair, NO}, {NSProcessInfoThermalStateNominal, NO}}};
  const std::array<int, 9> levels{0, 1, 2, 2, 1, 0, 2, 1, 0};
  int level = 0;
  for (size_t i = 0; i < goes.size(); i++) {
    level = ZwoLensHeatNext(level, goes[i].first, goes[i].second);
    XCTAssertEqual(level, levels[i], @"step %zu", i);
  }
}

/** What is sent has the filter that was seen on it, or nothing is sent. */
- (void)testWithAFilterThatCannotBeDrawnNothingIsWritten {
  const CVPixelBufferRef lying = [self cornersOf:64 by:40];
  const CGImageRef image = [self imageOf:lying];
  NSURL *from = [self file:@"plain.jpg"];
  const CGImageDestinationRef to = CGImageDestinationCreateWithURL((__bridge CFURLRef)from, CFSTR("public.jpeg"), 1, nullptr);
  CGImageDestinationAddImage(to, image, nullptr);
  XCTAssertTrue(CGImageDestinationFinalize(to));
  std::string program = kSwap;
  program.replace(0, 14, "zwo.lens 1 1 0");
  ZwoLensDress *without = [[ZwoLensDress alloc] initWithProgram:@(program.c_str()) pictures:@[ @"/gone.png" ] controls:@[] seed:0];
  NSURL *baked = [self file:@"without.jpg"];
  NSString *said = nil;
  XCTAssertEqual(ZwoLensBake(from.path, without, baked.path, 92, &said).width, 0);
  XCTAssertNotNil(said);
  XCTAssertFalse([NSFileManager.defaultManager fileExistsAtPath:baked.path]);
  CFRelease(to);
  CGImageRelease(image);
  CVPixelBufferRelease(lying);
}

- (void)testAFrameOfALiveGoesOutWithTheFilterAndStandingUp {
  [ZwoLensLive begin:@"live-test"];
  NSObject<VideoFrameProcessorDelegate> *live = [ProcessorProvider getProcessor:@"live-test"];
  const CVPixelBufferRef lying = [self cornersOf:640 by:360];
  RTCVideoFrame *in = [[RTCVideoFrame alloc] initWithBuffer:[[RTCCVPixelBuffer alloc] initWithPixelBuffer:lying] rotation:RTCVideoRotation_90 timeStampNs:1'000'000];
  RTCVideoCapturer *camera = [[RTCVideoCapturer alloc] init];
  XCTAssertEqual([live capturer:camera didCaptureVideoFrame:in], in, @"with nothing on, it goes by untouched");

  const auto worn = zwo::lens::Worn::named("live-test");
  worn->wear({kSwap, {}}, {});
  for (int i = 0; i < 60; i++) {
    @autoreleasepool {
      RTCVideoFrame *out = [live capturer:camera didCaptureVideoFrame:in];
      XCTAssertNotEqual(out, in, @"frame %d", i);
      XCTAssertEqual(out.rotation, RTCVideoRotation_0);
      XCTAssertEqual(out.width, 360);
      XCTAssertEqual(out.height, 640);
      if (i > 0) continue;
      const CGImageRef image = [self imageOf:((RTCCVPixelBuffer *)out.buffer).pixelBuffer];
      // The camera had blue below on the left. A quarter to the right, it is above on the left.
      [self colours:@"live" of:image are:{swapped(kBlue), swapped(kRed), kGrey, swapped(kGreen)} within:6];
      CGImageRelease(image);
    }
  }
  [ZwoLensLive end:@"live-test"];
  XCTAssertNil([ProcessorProvider getProcessor:@"live-test"]);
  XCTAssertEqual([live capturer:camera didCaptureVideoFrame:in], in, @"a track that still has it gets its frames as they come");
  CVPixelBufferRelease(lying);
}

- (void)testAPhotoThatLiesOnItsSide {
  const CVPixelBufferRef lying = [self cornersOf:640 by:400];
  const CGImageRef image = [self imageOf:lying];
  NSURL *from = [self file:@"lying.jpg"];
  const CGImageDestinationRef to = CGImageDestinationCreateWithURL((__bridge CFURLRef)from, CFSTR("public.jpeg"), 1, nullptr);
  CGImageDestinationAddImage(to, image, (__bridge CFDictionaryRef) @{(__bridge NSString *)kCGImagePropertyOrientation : @6, (__bridge NSString *)kCGImageDestinationLossyCompressionQuality : @0.95});
  XCTAssertTrue(CGImageDestinationFinalize(to));
  NSURL *baked = [self file:@"baked.jpg"];
  NSString *said = nil;
  const CGSize size = ZwoLensBake(from.path, [self dress:kSwap], baked.path, 92, &said);
  XCTAssertEqual(size.width, 400);
  XCTAssertEqual(size.height, 640);
  [self colours:@"it stands up, with the filter" of:[UIImage imageWithContentsOfFile:baked.path].CGImage are:{swapped(kBlue), swapped(kRed), kGrey, swapped(kGreen)} within:10];
  XCTAssertEqual(ZwoLensBake(@"/nowhere.jpg", [self dress:kSwap], baked.path, 92, &said).width, 0);
  CFRelease(to);
  CGImageRelease(image);
  CVPixelBufferRelease(lying);
}
@end
