#pragma once

#import "ZwoLensWriter.h"

NS_ASSUME_NONNULL_BEGIN

/** Why a video ended by itself. The words are those of Film.kt. */
FOUNDATION_EXPORT NSString *const ZwoLensLeft;
FOUNDATION_EXPORT NSString *const ZwoLensFull;
FOUNDATION_EXPORT NSString *const ZwoLensFailed;

/**
 * A video while it is being filmed. It ends once, whoever asks and however many
 * do, on a queue of its own: the card may be stuck and the camera gone, and still
 * the microphone is let go of and what was filmed is a file.
 *
 * It also ends by itself, before anything is lost: when the app is about to leave
 * the screen, when the phone is nearly full, when the pictures stop coming, and
 * when the file cannot be written. `ended` is told then, with the file if there
 * is one.
 */
@interface ZwoLensFilm : NSObject
- (nullable instancetype)initWithURL:(NSURL *)url
                               width:(int)width
                              height:(int)height
                             bitRate:(NSInteger)bitRate
                                turn:(NSInteger)turn
                               sound:(BOOL)sound
                               ended:(void (^)(NSString *why, ZwoLensWritten *_Nullable))ended
                               error:(NSError **)error;
- (instancetype)init NS_UNAVAILABLE;

@property(atomic, readonly) BOOL isOver;

/** On the queue that draws, for each frame. `draw` fills what it is given, and is not asked when the encoder is behind. */
- (void)takeAt:(CMTime)time draw:(BOOL (^)(CVPixelBufferRef into))draw;
/** `why`: when it ends by itself. */
- (void)end:(nullable NSString *)why;
/** The file, once it is whole. */
- (void)written:(void (^)(ZwoLensWritten *_Nullable, NSError *_Nullable))then;
@end

NS_ASSUME_NONNULL_END
