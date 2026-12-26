import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import { useEngine } from '@/data/lens/engine';
import { isBare, type Wear } from '@/data/lens/look';
import { showToast } from '@/data/toast-store';
import { useClipClock } from '@/hooks/use-clip-clock';
import { useLens } from '@/hooks/use-lens';
import { t } from '@/i18n';
import type { Engine } from '@/modules/zwo-lens';

type Props = {
  uri: string;
  wear: Wear;
  turnedOff: (said: string) => void;
  playing: boolean;
  muted: boolean;
  /** The stretch of it that will be sent. */
  range?: { startMs: number; endMs: number };
  /** Nothing of it cut, instead of all of the room covered. */
  whole?: boolean;
  /** Told where the clip is, in milliseconds, for what is drawn over it. The children tell it when they are what is seen. */
  clock?: SharedValue<number>;
  /** The same video with nothing on it: what is seen while there is no filter, and on a phone that cannot draw one. */
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/** A video that plays with its filter on. Whether it can is asked with `useCanWearVideo`, before a filter is offered for one. */
export function LensVideo(props: Props) {
  const engine = useEngine();
  if (typeof engine !== 'object' || isBare(props.wear)) return <>{props.children}</>;
  return <Drawn engine={engine} {...props} />;
}

function Drawn({ engine, uri, wear, turnedOff, playing, muted, range, whole, clock, style }: Props & { engine: Engine }) {
  const lens = useLens(engine, wear, turnedOff);
  const tell = useClipClock(clock);
  const cannot = () => {
    showToast(t('lens.cannot'), 'info', 3600);
    turnedOff(t('lens.cannot'));
  };
  return (
    <View style={style}>
      {lens ? (
        <engine.View
          lens={lens.key}
          video={uri}
          startMs={range?.startMs}
          endMs={range?.endMs}
          playing={playing}
          muted={muted}
          whole={whole}
          timed={!!clock}
          style={StyleSheet.absoluteFill}
          onFailed={cannot}
          onTime={(e) => tell(e.nativeEvent)}
        />
      ) : null}
    </View>
  );
}

/** A filter on a video needs our module: JavaScript is not fast enough for thirty pictures a second. */
export const useCanWearVideo = (): boolean => typeof useEngine() === 'object';
