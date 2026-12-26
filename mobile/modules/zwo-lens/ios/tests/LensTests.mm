#import <WebRTC/WebRTC.h>
#import <XCTest/XCTest.h>
#if __has_include(<livekit_react_native_webrtc/ProcessorProvider.h>)
#import <livekit_react_native_webrtc/ProcessorProvider.h>
#else
#import <livekit-react-native-webrtc/ProcessorProvider.h>
#endif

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
    [done fulfill];
  }];
  [self waitForExpectations:@[ done ] timeout:60];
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
  [self frameOf:asset at:0.7 is:{swapped(kRed), swapped(kGreen), swapped(kBlue), grey(80)}];
  [self frameOf:asset at:2.3 is:{swapped(kRed), swapped(kGreen), swapped(kBlue), grey(200)}];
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
  [self frameOf:asset at:0.1 is:{swapped(kRed), swapped(kGreen), swapped(kBlue), grey(80)}];
  XCTAssertEqual([asset tracksWithMediaType:AVMediaTypeAudio].count, 0u);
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
  [stage recordTo:[self file:@"filmed.mp4"] bitRate:1'500'000 sound:NO then:^(NSError *error) {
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
