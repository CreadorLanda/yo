#pragma once

#import "ZwoLensNative.h"

#include <string>
#include <vector>

#include "../cpp/engine.hpp"

@interface ZwoLensDress ()
@property(nonatomic, readonly) zwo::lens::Recipe recipe;
@property(nonatomic, readonly) std::vector<float> controls;
@property(nonatomic, readonly) float seed;
/** Puts it on a lens that a drawer already has. */
- (void)on:(const std::string &)lens;
@end

namespace zwo::lens {

/** A name that nobody else has, for something that is drawn once. */
std::string once();

bool writeJpeg(const std::vector<uint8_t> &points, NSInteger width, NSInteger height, NSURL *url);

} // namespace zwo::lens
