#pragma once

#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * How hot the phone is, before it slows everything down by itself: 0; 1 when a
 * filter is drawn on a smaller picture; and 2 when that was not enough, or there
 * is no time for it, and there is none. What is done of it is in cpp/drawer.cpp,
 * and the marks are those of Heat.kt.
 */
@interface ZwoLensHeat : NSObject
/** The lens is told when it begins and when it is over. */
- (instancetype)initWithLens:(NSString *)lens;
- (instancetype)init NS_UNAVAILABLE;
@property(atomic, readonly) int level;
@end

/** Up at one mark and down again at a lower one, or it would come and go. `waited`: it was as hot for a while already. */
FOUNDATION_EXPORT int ZwoLensHeatNext(int level, NSProcessInfoThermalState state, BOOL waited);

NS_ASSUME_NONNULL_END
