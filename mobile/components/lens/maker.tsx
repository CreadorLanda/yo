import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { CurveEditor } from '@/components/lens/curve-editor';
import { LensPhoto } from '@/components/lens/lens-photo';
import { Slider } from '@/components/ui/slider';
import { Text } from '@/components/ui/text';
import { Times } from '@/constants/motion';
import { CameraColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { isFlat, isUntouched, placesOf, SLIDERS, UNTOUCHED, type Develop, type SliderId } from '@/data/lens/develop';
import type { Wear } from '@/data/lens/look';
import { SAMPLES, sampleUri } from '@/data/lens/samples';
import { surprise } from '@/data/lens/surprise';
import { DRAFT } from '@/data/lens/wardrobe';
import { showToast } from '@/data/toast-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

type Tool = SliderId | 'curve';
const TOOLS: readonly Tool[] = ['light', 'contrast', 'highlights', 'shadows', 'warmth', 'tint', 'colour', 'curve', 'fade', 'grain', 'edge'];
const ICONS: Readonly<Record<Tool, keyof typeof Ionicons.glyphMap>> = {
  light: 'sunny-outline', contrast: 'contrast-outline', highlights: 'flash-outline', shadows: 'moon-outline', warmth: 'thermometer-outline',
  tint: 'eyedrop-outline', colour: 'color-palette-outline', curve: 'analytics-outline', fade: 'cloud-outline', grain: 'apps-outline', edge: 'aperture-outline',
};
/** Of what can be gone back to. */
const BACK_MOST = 60;
const DIAL = 54;
const RING = 2.5;

/**
 * Where a filter is made with nothing but a finger: a picture, and one thing at a
 * time to change of it. What is seen is what comes out, since the same sums are
 * done on the card while it is made and in the table that is kept.
 */
export function Maker({ start, onClose, onKeep, foot, extra }: {
  start: Develop;
  onClose: (changed: boolean) => void;
  /** Asks for a name and keeps it. */
  onKeep: (develop: Develop) => void;
  /** In the place of the tools once it is kept: where to go from here. */
  foot?: ReactNode;
  /** At the end of the bar, before the button that keeps it. */
  extra?: ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [now, setNow] = useState<Develop>(start);
  const [before, setBefore] = useState<readonly Develop[]>([]);
  const settled = useRef(start);
  const [tool, setTool] = useState<Tool>('light');
  const [held, setHeld] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const sample = useRef(0);
  const idea = useRef(-1);
  const [seed] = useState(() => Math.random());
  const wear = useMemo((): Wear => ({ id: DRAFT, controls: placesOf(now), seed }), [now, seed]);
  const changed = now !== start;

  useEffect(() => {
    let on = true;
    void sampleUri(SAMPLES[0]).then((uri) => on && setPhoto((p) => p ?? uri));
    return () => {
      on = false;
    };
  }, []);

  /** One step that can be gone back over, however many places the finger went through. */
  const settle = (next: Develop) => {
    if (next === settled.current) return;
    const was = settled.current;
    setBefore((all) => [...all, was].slice(-BACK_MOST));
    settled.current = next;
  };
  const latest = useRef(now);
  latest.current = now;
  const back = () => {
    const last = before.at(-1);
    if (!last) return;
    void Haptics.selectionAsync().catch(() => {});
    setBefore(before.slice(0, -1));
    settled.current = last;
    setNow(last);
  };
  const surpriseMe = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const next = surprise(Math.random, idea.current);
    idea.current = next.idea;
    setNow(next.develop);
    settle(next.develop);
  };

  const pick = async (from: 'library' | 'camera') => {
    try {
      if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return showToast(t('lens.no_camera'), 'info', 3600);
      const how = { mediaTypes: ['images'] as ImagePicker.MediaType[], quality: 0.92 };
      const result = from === 'camera' ? await ImagePicker.launchCameraAsync(how) : await ImagePicker.launchImageLibraryAsync(how);
      if (!result.canceled && result.assets[0]) setPhoto(result.assets[0].uri);
    } catch {
      showToast(t('lens.no_camera'), 'info', 3600);
    }
  };
  const another = async () => {
    sample.current = (sample.current + 1) % SAMPLES.length;
    setPhoto(await sampleUri(SAMPLES[sample.current]));
  };

  const short = height < 720;
  const slider = tool === 'curve' ? null : SLIDERS.find((s) => s.id === tool)!;
  const curveSize = Math.min(width - Spacing.lg * 4, height * 0.32, 300);

  return (
    <View style={[styles.stage, { paddingTop: insets.top }]}>
      <StatusBar style="light" />
      <View style={styles.bar}>
        <Round icon="close" label={t('common.close')} onPress={() => onClose(changed)} />
        {foot ? null : <Round icon="arrow-undo" label={t('lens.back')} onPress={back} off={!before.length} />}
        <View style={styles.grow} />
        {extra}
        {foot ? null : (
          <Pressable
            onPress={() => onKeep(now)}
            disabled={isUntouched(now)}
            style={({ pressed }) => [styles.keep, { backgroundColor: colors.primary }, pressed && styles.pressed, isUntouched(now) && styles.off]}
            accessibilityRole="button"
            accessibilityState={{ disabled: isUntouched(now) }}
          >
            <Text style={[Typography.label, { color: colors.onPrimary }]}>{t('lens.keep')}</Text>
          </Pressable>
        )}
      </View>

      <Pressable
        style={styles.picture}
        onPressIn={() => setHeld(true)}
        onPressOut={() => setHeld(false)}
        accessibilityRole="image"
        accessibilityLabel={t('lens.picture')}
        accessibilityHint={t('lens.compare_hint')}
      >
        {photo ? <LensPhoto uri={photo} wear={wear} bare={held && tool !== 'curve'} turnedOff={() => {}} style={styles.photo} /> : null}
        {held && tool !== 'curve' ? (
          <Animated.View entering={FadeIn.duration(Times.fade)} exiting={FadeOut.duration(Times.fade)} style={styles.tag} pointerEvents="none">
            <Text style={styles.tagText}>{t('lens.before')}</Text>
          </Animated.View>
        ) : null}
        <View style={styles.sources}>
          <Round over icon="images-outline" label={t('lens.from_photo')} onPress={() => void pick('library')} />
          <Round over icon="camera-outline" label={t('lens.from_camera')} onPress={() => void pick('camera')} />
          <Round over icon="repeat-outline" label={t('lens.from_sample')} onPress={() => void another()} />
        </View>
        {tool === 'curve' && !foot ? (
          <Animated.View entering={FadeIn.duration(Times.leave)} exiting={FadeOut.duration(Times.fade)} style={styles.curve} pointerEvents="box-none">
            <CurveEditor curve={now.curve} size={curveSize} ink={colors.primary} onChange={(curve) => setNow({ ...now, curve })} onEnd={() => settle(latest.current)} />
          </Animated.View>
        ) : null}
      </Pressable>

      <View style={[styles.foot, { paddingBottom: Math.max(insets.bottom, Spacing.md) }]}>
        {foot ?? (
          <>
            <View style={[styles.slide, short && styles.slideShort]}>
              {slider ? (
                <>
                  <Text style={[Typography.bodyStrong, styles.word]} numberOfLines={1}>{t(`lens.tool_${tool}`)}</Text>
                  <Slider
                    key={tool}
                    value={now[slider.id]}
                    min={slider.min}
                    max={1}
                    home={0}
                    label={t(`lens.tool_${tool}`)}
                    said={`${Math.round(now[slider.id] * 100)}`}
                    tint={CameraColors.onStage}
                    track={CameraColors.controlActive}
                    onChange={(v) => setNow((d) => ({ ...d, [slider.id]: Math.round(v * 100) / 100 }))}
                    onEnd={() => settle(latest.current)}
                    style={styles.grow}
                  />
                  <Text style={[Typography.label, styles.much]}>{`${now[slider.id] > 0 && slider.min < 0 ? '+' : ''}${Math.round(now[slider.id] * 100)}`}</Text>
                </>
              ) : (
                <>
                  <Text style={[Typography.callout, styles.soft, styles.grow]}>{t('lens.curve_hint')}</Text>
                  <Pressable
                    onPress={() => {
                      const next = { ...now, curve: UNTOUCHED.curve };
                      setNow(next);
                      settle(next);
                    }}
                    disabled={isFlat(now.curve)}
                    style={[styles.reset, isFlat(now.curve) && styles.off]}
                    accessibilityRole="button"
                  >
                    <Text style={[Typography.label, { color: CameraColors.onStage }]}>{t('lens.reset')}</Text>
                  </Pressable>
                </>
              )}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tools}>
              <Dial icon="sparkles" label={t('lens.surprise')} at={0} on={false} ink={colors.primary} onPress={surpriseMe} />
              {TOOLS.map((id) => (
                <Dial
                  key={id}
                  icon={ICONS[id]}
                  label={t(`lens.tool_${id}`)}
                  at={id === 'curve' ? (isFlat(now.curve) ? 0 : 1) : now[id]}
                  on={id === tool}
                  ink={colors.primary}
                  onPress={() => {
                    void Haptics.selectionAsync().catch(() => {});
                    setTool(id);
                  }}
                />
              ))}
            </ScrollView>
          </>
        )}
      </View>
    </View>
  );
}

/** `over`: it lies over a picture, and is dark to be seen there. */
export function Round({ icon, label, onPress, off = false, over = false }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; off?: boolean; over?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={off} hitSlop={2} style={({ pressed }) => [styles.round, !over && styles.onBar, (pressed || off) && { opacity: off ? 0.35 : 0.6 }]} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }}>
      <Ionicons name={icon} size={21} color={CameraColors.onStage} />
    </Pressable>
  );
}

/** A tool, and around it how much of it there is: to one side for more, and to the other for less. */
function Dial({ icon, label, at, on, ink, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; at: number; on: boolean; ink: string; onPress: () => void }) {
  const r = (DIAL - RING) / 2;
  const round = 2 * Math.PI * r;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.dial, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }}>
      <View style={[styles.disc, on && { backgroundColor: CameraColors.onStage }]}>
        <Svg width={DIAL} height={DIAL} style={StyleSheet.absoluteFill}>
          <Circle cx={DIAL / 2} cy={DIAL / 2} r={r} stroke={CameraColors.hairline} strokeWidth={RING} fill="none" />
          {Math.abs(at) > 0.004 ? (
            <Circle
              cx={DIAL / 2}
              cy={DIAL / 2}
              r={r}
              stroke={ink}
              strokeWidth={RING}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${Math.abs(at) * round} ${round - Math.abs(at) * round}`}
              // Less goes to the left of the top, as more goes to the right of it.
              strokeDashoffset={at < 0 ? -at * round : 0}
              transform={`rotate(-90 ${DIAL / 2} ${DIAL / 2})`}
            />
          ) : null}
        </Svg>
        <Ionicons name={icon} size={22} color={on ? CameraColors.stage : CameraColors.onStage} />
      </View>
      <Text style={[styles.dialWord, on && { color: CameraColors.onStage }]} numberOfLines={1} maxFontSizeMultiplier={1.25}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, backgroundColor: CameraColors.stage },
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.md, minHeight: 56 },
  grow: { flex: 1 },
  round: { width: Sizes.hitTarget, height: Sizes.hitTarget, borderRadius: Sizes.hitTarget / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: CameraColors.control },
  onBar: { backgroundColor: CameraColors.hairline },
  keep: { minHeight: 40, paddingHorizontal: Spacing.xl, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.75 },
  off: { opacity: 0.4 },
  picture: { flex: 1, marginHorizontal: Spacing.md, borderRadius: Radii.xl, overflow: 'hidden', backgroundColor: CameraColors.surface },
  photo: { ...StyleSheet.absoluteFillObject },
  tag: { position: 'absolute', top: Spacing.md, alignSelf: 'center', paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: Radii.pill, backgroundColor: CameraColors.scrim },
  tagText: { ...Typography.label, color: CameraColors.onStage },
  sources: { position: 'absolute', right: Spacing.sm, top: Spacing.sm, gap: Spacing.sm },
  curve: { position: 'absolute', left: 0, right: 0, bottom: Spacing.md, alignItems: 'center' },
  foot: { paddingTop: Spacing.sm },
  slide: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, minHeight: 60 },
  slideShort: { minHeight: 48 },
  word: { color: CameraColors.onStage, minWidth: 78, maxWidth: 130 },
  much: { color: CameraColors.onStageMuted, width: 42, textAlign: 'right', fontVariant: ['tabular-nums'] },
  soft: { color: CameraColors.onStageMuted },
  reset: { minHeight: Sizes.hitTarget, justifyContent: 'center', paddingHorizontal: Spacing.md },
  tools: { paddingHorizontal: Spacing.md, gap: Spacing.xs, paddingTop: Spacing.xs },
  dial: { width: 74, alignItems: 'center', gap: 6 },
  disc: { width: DIAL, height: DIAL, borderRadius: DIAL / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: CameraColors.control },
  dialWord: { ...Typography.micro, color: CameraColors.onStageMuted, maxWidth: 74 },
});
