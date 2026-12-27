#pragma once

#import "ZwoLensNative.h"

NS_ASSUME_NONNULL_BEGIN

FOUNDATION_EXPORT NSError *ZwoLensError(NSString *said);
/** The codes of an error that JavaScript has something of its own to do about. */
enum : NSInteger { ZwoLensAnyError = 1, ZwoLensNoRoom = 2, ZwoLensCannotFilm = 3 };

/** The app is not on the screen. The phone then lets nobody draw, and gives back black pictures. */
FOUNDATION_EXPORT BOOL ZwoLensIsAway(void);
/** Does something that draws for a file while the app is on the screen, and again if it left in the middle. Not on the main thread. */
FOUNDATION_EXPORT BOOL ZwoLensWhileHere(BOOL (^work)(void));

/** Writes an MP4: H.264 from pixel buffers, and sound. The two come on queues of their own, and the end on another. */
@interface ZwoLensWriter : NSObject
/**
 * `turn`: how far to the right a player still has to turn it. `live`: what comes
 * in cannot wait, as from a camera.
 */
- (nullable instancetype)initWithURL:(NSURL *)url width:(int)width height:(int)height bitRate:(NSInteger)bitRate turn:(NSInteger)turn live:(BOOL)live error:(NSError **)error;
- (instancetype)init NS_UNAVAILABLE;

@property(nonatomic, readonly) int width;
@property(nonatomic, readonly) int height;
@property(nonatomic, readonly) AVAssetWriterInput *picture;
/** Null when there is to be none. */
@property(nonatomic, readonly, nullable) AVAssetWriterInput *sound;
@property(nonatomic) BOOL silent;
/** Nothing more goes into the file. */
@property(nonatomic, readonly) BOOL hasFailed;
/** There is a first picture. */
@property(nonatomic, readonly) BOOL begun;

/** Before `begin`. `settings` is null for sound that is copied, and `format` is then what it is. */
- (void)hearWith:(nullable NSDictionary<NSString *, id> *)settings format:(nullable CMFormatDescriptionRef)format;
- (nullable NSError *)begin;

/** Memory to draw the next picture on. Null when the encoder is behind. */
- (nullable CVPixelBufferRef)room CF_RETURNS_RETAINED;
/** The first one is where everything is counted from. */
- (BOOL)write:(CVPixelBufferRef)buffer at:(CMTime)time;
/** What was heard before the first picture is left out. */
- (void)writeSound:(CMSampleBufferRef)sound;

- (void)finish:(void (^)(ZwoLensWritten *_Nullable, NSError *_Nullable))then;
/** Nothing is left of it. */
- (void)cancel;
@end

/** The sound of a recording, in a session of its own, so that a camera without a video does not take the microphone. */
@interface ZwoLensMicrophone : NSObject
/** Null when somebody else has it, or nobody let us have it: a video without sound is better than none. */
+ (nullable instancetype)open;
/** On a queue of its own. */
@property(atomic, copy, nullable) void (^heard)(CMSampleBufferRef sound);
- (void)start;
- (void)stop;
@end

NS_ASSUME_NONNULL_END
