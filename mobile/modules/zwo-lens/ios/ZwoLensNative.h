#pragma once

#import <AVFoundation/AVFoundation.h>
#import <Foundation/Foundation.h>
#import <QuartzCore/CAMetalLayer.h>

NS_ASSUME_NONNULL_BEGIN

/** All that Swift sees of the filters. What is behind it is Objective-C++, since it speaks with `cpp/`. */

/** What came out of a recording or of an export. */
NS_SWIFT_SENDABLE
@interface ZwoLensWritten : NSObject
@property(nonatomic, readonly) NSURL *url;
@property(nonatomic, readonly) double durationMs;
@property(nonatomic, readonly) NSInteger width;
@property(nonatomic, readonly) NSInteger height;
/** There was a sound, and it could not be taken. */
@property(nonatomic, readonly) BOOL silent;
@end

/** What is worn, for something that is drawn once and by itself. */
@interface ZwoLensDress : NSObject
- (instancetype)initWithProgram:(NSString *)program pictures:(NSArray<NSString *> *)pictures controls:(NSArray<NSNumber *> *)controls seed:(double)seed;
@end

/**
 * Where frames come in, are drawn with what a lens wears, and go out: to a layer,
 * and to a video while one is being recorded. There is one for each lens, and it
 * lives for as long as somebody holds it. All of it happens on `queue`.
 */
@interface ZwoLensStage : NSObject
+ (instancetype)stageForLens:(NSString *)lens;
/** Null when nobody holds it. */
+ (nullable instancetype)knownForLens:(NSString *)lens;
- (instancetype)init NS_UNAVAILABLE;

@property(nonatomic, readonly) NSString *lens;
@property(nonatomic, readonly) dispatch_queue_t queue;
/** How far to the right what is recorded has to be turned to stand up, when the phone is held on its side. */
@property(atomic) NSInteger held;
/** All of the frame with black around it, or all of the layer covered. */
@property(atomic) BOOL whole;
@property(atomic, copy, nullable) void (^onFirst)(void);

/** On `queue`: a frame that stands up. */
- (void)take:(CVPixelBufferRef)buffer at:(CMTime)time;
/** Another camera or another video comes next. */
- (void)again;
- (void)showPhoto:(NSString *)path then:(void (^)(BOOL opened))then;

- (void)showOn:(CAMetalLayer *)layer;
- (void)hide:(CAMetalLayer *)layer;
/** What is there is put on the layer again, as after a change of its size. */
- (void)putAgain;

/** `ended`: only of a video that ends by itself, with the reason and with the file, if there is one (ZwoLensFilm.h). The error of `then` has a code of ZwoLensWriter.h. */
- (void)recordTo:(NSURL *)url bitRate:(NSInteger)bitRate sound:(BOOL)sound ended:(void (^)(NSString *why, ZwoLensWritten *_Nullable written))ended then:(void (^)(NSError *_Nullable))then;
- (void)stopRecording:(void (^)(ZwoLensWritten *_Nullable, NSError *_Nullable))then;
/** A small still of what is seen, as it is without a filter. */
- (void)stillTo:(NSURL *)url width:(NSInteger)width height:(NSInteger)height then:(void (^)(BOOL done))then;
@end

/**
 * A video as we want to have it whatever it was: standing up, no larger than
 * `most` on its shorter side, thirty frames a second, and with the light of a
 * screen. The system does it, for what is seen and for what is written.
 */
FOUNDATION_EXPORT void ZwoLensCompose(AVAsset *asset, CGFloat most, void (^then)(AVVideoComposition *_Nullable, NSError *_Nullable));

/**
 * A video written again with a filter on every frame, cut and made smaller on the
 * way. The sound goes along as it was, unless the file is of a kind that cannot
 * hold it.
 */
@interface ZwoLensExport : NSObject
- (instancetype)initWithSource:(NSURL *)source to:(NSURL *)to dress:(ZwoLensDress *)dress;
/** The end is 0 when it is all of it. */
@property(nonatomic) double startMs;
@property(nonatomic) double endMs;
@property(nonatomic) NSInteger most;
@property(nonatomic) NSInteger bitRate;
@property(nonatomic) BOOL muted;
@property(nonatomic, copy, nullable) void (^progress)(double);
- (void)run:(void (^)(ZwoLensWritten *_Nullable, NSError *_Nullable))then;
- (void)stop;
/** Where its time went, and what it waits for now, in words. */
@property(nonatomic, readonly) NSString *times;
@end

/** The frames of a call or of a live, between the camera and whoever sends them. */
@interface ZwoLensLive : NSObject
/** From now on, a track that asks for an effect with the name of the lens is given what it wears. */
+ (void)begin:(NSString *)lens;
+ (void)end:(NSString *)lens;
@end

/** A photo written again with a filter on it, all of it and the way up it is seen. The size is empty when it does not open. */
FOUNDATION_EXPORT CGSize ZwoLensBake(NSString *path, ZwoLensDress *dress, NSString *to, NSInteger quality, NSString *_Nullable *_Nullable said);

/** Whether this phone draws filters, and draws them rightly. Empty when it does. */
FOUNDATION_EXPORT NSString *ZwoLensTry(void);

NS_ASSUME_NONNULL_END
