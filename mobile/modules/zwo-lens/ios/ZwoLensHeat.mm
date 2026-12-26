#import "ZwoLensHeat.h"

#include <memory>

#include "../cpp/worn.hpp"

/** Still as hot after this long on a smaller picture. */
static constexpr int64_t kEnough = 60;

int ZwoLensHeatNext(int level, NSProcessInfoThermalState state, BOOL waited) {
  if (state >= NSProcessInfoThermalStateCritical) return 2;
  if (state >= NSProcessInfoThermalStateSerious) return level == 2 || (level == 1 && waited) ? 2 : 1;
  return state > NSProcessInfoThermalStateNominal ? MIN(level, 1) : 0;
}

@implementation ZwoLensHeat {
  std::shared_ptr<zwo::lens::Worn> _worn;
  id _heard;
  /** Which time it is that it got hot: a wait from the last one says nothing of this. */
  int _turn;
}

- (instancetype)initWithLens:(NSString *)lens {
  if (!(self = [super init])) return nil;
  _worn = zwo::lens::Worn::named(lens.UTF8String);
  __weak ZwoLensHeat *weak = self;
  _heard = [NSNotificationCenter.defaultCenter addObserverForName:NSProcessInfoThermalStateDidChangeNotification
                                                           object:nil
                                                            queue:nil
                                                       usingBlock:^(NSNotification *) { [weak look:NO]; }];
  [self look:NO];
  return self;
}

- (void)dealloc {
  [NSNotificationCenter.defaultCenter removeObserver:_heard];
}

- (void)look:(BOOL)waited {
  int was = 0;
  int now = 0;
  @synchronized(self) {
    was = _level;
    now = ZwoLensHeatNext(was, NSProcessInfo.processInfo.thermalState, waited);
    if (now == was) return;
    _level = now;
    _turn++;
    if (now == 1) {
      const int turn = _turn;
      __weak ZwoLensHeat *weak = self;
      dispatch_after(dispatch_time(DISPATCH_TIME_NOW, kEnough * static_cast<int64_t>(NSEC_PER_SEC)), dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{ [weak waited:turn]; });
    }
  }
  // At 2, whoever draws says so, and only of a filter that is on.
  if (now == 0 || was == 0) _worn->say(now > 0 ? "hot" : "cool", "");
}

- (void)waited:(int)turn {
  @synchronized(self) {
    if (turn != _turn) return;
  }
  [self look:YES];
}
@end
