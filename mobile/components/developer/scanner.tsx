import Ionicons from '@expo/vector-icons/Ionicons';
import { useIsFocused } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedProps, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useCameraPermission } from 'react-native-vision-camera';

import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { DarkTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Springs } from '@/constants/motion';
import { CameraColors, PlayColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { QrScanner } from '@/modules/qr-scanner';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { t } from '@/i18n';

/** Whether this phone reads codes at all. A build from before the scanner types them. */
export const canScan = QrScanner !== null;

/** The same code is seen many times a second, and one that leads nowhere is not said each time. */
const REST_MS = 2500;
/** How long the frame closes on the code before the page it leads to comes. */
const CLOSES_MS = 260;

/**
 * The camera with a frame in the middle of it. `onCode` says whether the code
 * leads somewhere: if it does the frame closes in on it, in gold, and if not it
 * says so and goes on looking.
 */
export function Scanner({ onCode, onGo, onType, onClose }: { onCode: (text: string) => boolean; onGo: () => void; onType: () => void; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const { hasPermission, requestPermission } = useCameraPermission();
  const [refused, setRefused] = useState(false);
  const [torch, setTorch] = useState(false);
  const [trouble, setTrouble] = useState<'none' | 'busy' | null>(null);
  const [wrong, setWrong] = useState(false);
  const focused = useIsFocused();
  const front = useInFront();
  const found = useSharedValue(0);
  const shaken = useSharedValue(0);
  const done = useRef(false);
  const last = useRef({ text: '', at: 0 });

  const ask = useStableCallback(async () => setRefused(!(await requestPermission())));
  useEffect(() => {
    if (!hasPermission) void ask();
  }, [hasPermission, ask]);
  useEffect(() => {
    if (!wrong) return;
    const timer = setTimeout(() => setWrong(false), REST_MS);
    return () => clearTimeout(timer);
  }, [wrong]);

  const heard = useStableCallback((text: string) => {
    if (done.current || (text === last.current.text && Date.now() - last.current.at < REST_MS)) return;
    last.current = { text, at: Date.now() };
    if (!onCode(text)) {
      setWrong(true);
      shaken.value = withSequence(withTiming(-7, { duration: 50 }), withTiming(7, { duration: 80 }), withSpring(0, Springs.pop));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      return;
    }
    done.current = true;
    found.value = withSpring(1, Springs.settle);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setTimeout(onGo, CLOSES_MS);
  });

  const size = Math.min(W * 0.68, H * 0.42, 320);
  const frame = useAnimatedStyle(() => ({ transform: [{ translateX: shaken.value }, { scale: 1 - 0.1 * found.value }] }));
  const live = hasPermission && focused && front && !trouble;
  return (
    <DarkTable>
      <View style={[StyleSheet.absoluteFill, styles.stage]}>
        {QrScanner && hasPermission ? (
          <QrScanner active={live} torch={torch && live} onCode={(e) => heard(e.nativeEvent.text)} onTrouble={(e) => setTrouble(e.nativeEvent.why)} style={StyleSheet.absoluteFill} />
        ) : null}
        {hasPermission && !trouble ? (
          <>
            <Shade size={size} />
            <View pointerEvents="none" style={styles.middle}>
              <Animated.View style={[{ width: size, height: size }, frame]}><Held size={size} found={found} /></Animated.View>
            </View>
            <View pointerEvents="none" style={[styles.says, { top: H / 2 + size / 2 + Spacing.xl }]} accessibilityLiveRegion="polite">
              <Text style={[Typography.body, styles.words]}>{t(wrong ? 'developer.scan_other' : 'developer.scan_aim')}</Text>
            </View>
          </>
        ) : (
          <View style={styles.middle}>
            {trouble ? (
              <ThreadNote how="broken" title={t(trouble === 'none' ? 'developer.scan_none' : 'developer.scan_busy')} body={t('developer.scan_type_instead')} />
            ) : refused ? (
              <ThreadNote how="empty" title={t('developer.scan_camera')} body={t('developer.scan_camera_body')}>
                <TableButton tone="main" label={t('developer.scan_settings')} onPress={() => void Linking.openSettings()} />
              </ThreadNote>
            ) : null}
          </View>
        )}
        <View style={[styles.top, { top: insets.top + Spacing.sm }]}>
          <Round icon="close" label={t('common.close')} onPress={onClose} />
          {hasPermission && !trouble ? <Round icon={torch ? 'flash' : 'flash-outline'} label={t('developer.scan_light')} on={torch} onPress={() => setTorch(!torch)} /> : null}
        </View>
        <View style={[styles.foot, { paddingBottom: insets.bottom + Spacing.lg }]}>
          <TableButton label={t('developer.scan_type')} onPress={onType} />
        </View>
      </View>
    </DarkTable>
  );
}

/** What is around the frame is darker, with a hole as round as its corners. */
function Shade({ size }: { size: number }) {
  const { width: W, height: H } = useWindowDimensions();
  const r = size * 0.16;
  const [x, y] = [(W - size) / 2, (H - size) / 2];
  const hole = `M${x + r} ${y} H${x + size - r} Q${x + size} ${y} ${x + size} ${y + r} V${y + size - r} Q${x + size} ${y + size} ${x + size - r} ${y + size} H${x + r} Q${x} ${y + size} ${x} ${y + size - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`;
  return (
    <Svg pointerEvents="none" width={W} height={H} style={StyleSheet.absoluteFill}>
      <Path d={`M0 0 H${W} V${H} H0 Z ${hole}`} fill={PlayColors.clothShade} fillOpacity={0.52} fillRule="evenodd" />
    </Svg>
  );
}

const Drawn = Animated.createAnimatedComponent(Path);

/** The corners of the frame, that turn to gold once they hold something. */
function Held({ size, found }: { size: number; found: { value: number } }) {
  const [a, r, l] = [2, size * 0.16, size * 0.26];
  const b = size - a;
  const d = `M${a} ${l} V${r} Q${a} ${a} ${r} ${a} H${l} M${size - l} ${a} H${size - r} Q${b} ${a} ${b} ${r} V${l} M${b} ${size - l} V${size - r} Q${b} ${b} ${size - r} ${b} H${size - l} M${l} ${b} H${r} Q${a} ${b} ${a} ${size - r} V${size - l}`;
  const ink = useAnimatedProps(() => ({ stroke: interpolateColor(found.value, [0, 1], [PlayColors.onScrim, PlayColors.gold]) }));
  return (
    <Svg width={size} height={size}>
      <Drawn d={d} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" animatedProps={ink} />
    </Svg>
  );
}

function Round({ icon, label, onPress, on }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; on?: boolean }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} style={({ pressed }) => [styles.round, pressed && styles.pressed]} accessibilityRole={on === undefined ? 'button' : 'switch'} accessibilityLabel={label} {...(on === undefined ? {} : { 'aria-checked': on })}>
      <Ionicons name={icon} size={22} color={on ? PlayColors.gold : PlayColors.onScrim} />
    </Pressable>
  );
}

/** The app is the one in front: behind another the camera is not ours to hold. */
function useInFront(): boolean {
  const [front, setFront] = useState(() => AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setFront(state === 'active'));
    return () => sub.remove();
  }, []);
  return front;
}

const styles = StyleSheet.create({
  stage: { backgroundColor: CameraColors.stage },
  middle: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  says: { position: 'absolute', left: Spacing.xl, right: Spacing.xl, alignItems: 'center' },
  words: { color: PlayColors.onScrim, textAlign: 'center', maxWidth: 340 },
  top: { position: 'absolute', left: Spacing.lg, right: Spacing.lg, flexDirection: 'row', justifyContent: 'space-between' },
  round: { width: Sizes.hitTarget, height: Sizes.hitTarget, borderRadius: Radii.pill, backgroundColor: PlayColors.scrim, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  foot: { position: 'absolute', left: Spacing.xl, right: Spacing.xl, bottom: 0, alignItems: 'center' },
});
