import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { memo, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ModCanvas } from '@/components/mods/canvas';
import { ModButton, ModChoice, ModInput, ModSlider, ModSwitch } from '@/components/mods/controls';
import { glyph } from '@/components/mods/glyph';
import { Moving } from '@/components/mods/moving';
import { ModPlace, useNode, usePlace, type Place } from '@/components/mods/place';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Radii, Spacing } from '@/constants/theme';
import { DEPTH_MOST, type Props } from '@/data/mods/nodes';
import { painter, textStyle, viewStyle } from '@/data/mods/style';
import { withAlpha } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * What a mod draws, with the pieces of the app and in its theme. The tree comes
 * from data/mods/nodes.ts, where everything in it was read and measured. Each piece
 * listens to its own node, so one that changes is the only one drawn again.
 */
export function ModView({ style, picture, fallback, ...place }: Omit<Place, 'color'> & {
  style?: StyleProp<ViewStyle>;
  /** Added when all there is is one picture. */
  picture?: ViewStyle;
  /** While there is nothing yet. */
  fallback?: ReactNode;
}) {
  const { colors } = useTheme();
  const { view, file, face, word, still, inChat, hold, onFrame } = place;
  const { tree } = view;
  const roots = useSyncExternalStore(
    (changed) => tree.listen(0, changed),
    tree.roots,
    tree.roots,
  );
  const value = useMemo<Place>(
    () => ({ view, file, face, word, still, inChat, hold, onFrame, color: painter(colors as unknown as Record<string, string>, withAlpha) }),
    [view, file, face, word, still, inChat, hold, onFrame, colors],
  );
  return (
    <ModPlace.Provider value={value}>
      <View style={[styles.view, style, picture && roots.length === 1 && PICTURES.has(tree.get(roots[0])?.type) && picture]}>{roots.length ? roots.map((id) => <Node key={id} id={id} deep={0} />) : fallback}</View>
    </ModPlace.Provider>
  );
}

const PICTURES = new Set<string | undefined>(['Canvas', 'Image']);

const Node = memo(function Node({ id, deep }: { id: number; deep: number }) {
  const node = useNode(id);
  const place = usePlace();
  if (!node || deep > DEPTH_MOST) return null;
  const { type, props, kids } = node;
  const { view, color } = place;
  const style = viewStyle(props.style, color);
  const inside = () => kids.map((k) => <Node key={k} id={k} deep={deep + 1} />);
  /** A box that can be touched, or that is only a box. */
  const box = (own: StyleProp<ViewStyle>) =>
    props.onPress || props.onLongPress ? (
      <Pressable
        onPress={props.onPress ? () => view.touch(id, 'onPress') : undefined}
        onLongPress={props.onLongPress ? () => view.touch(id, 'onLongPress') : place.hold}
        style={({ pressed }) => [own, style, pressed && styles.pressed]}
        accessibilityRole="button"
        // Without one, a screen reader reads the words inside as they are at that moment.
        accessibilityLabel={props.label as string | undefined}
      >
        {inside()}
      </Pressable>
    ) : (
      <View style={[own, style]} accessibilityLabel={props.label as string | undefined} accessible={props.label ? true : undefined}>
        {inside()}
      </View>
    );

  switch (type) {
    case 'View':
      return box(null);
    case 'Row':
      return box(styles.row);
    case 'Card':
      return <Card>{(own) => box(own)}</Card>;
    case 'ScrollView':
      return (
        <ScrollView horizontal={props.horizontal === true} style={[styles.scroll, sized(style)]} contentContainerStyle={filled(style)} showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
          {inside()}
        </ScrollView>
      );
    case 'List':
      return <List id={id} kids={kids} style={style} gap={props.gap as number | undefined} refresh={props.onRefresh === true} deep={deep} />;
    case 'Animated':
      return (
        <Moving props={props} style={style} onEnd={props.onEnd ? () => view.touch(id, 'onEnd') : undefined}>
          {inside()}
        </Moving>
      );
    case 'Text':
      return <Words id={id} deep={deep} />;
    case 'Button':
      return <ModButton id={id} props={props} style={style} />;
    case 'Input':
      return <ModInput id={id} props={props} style={style} />;
    case 'Switch':
      return <ModSwitch id={id} props={props} />;
    case 'Slider':
      return <ModSlider id={id} props={props} style={style} />;
    case 'Choice':
      return <ModChoice id={id} props={props} style={style} />;
    case 'Image':
      return <Picture id={id} src={props.src as string | undefined} fit={props.fit as 'cover' | undefined} label={props.label as string | undefined} pressed={props.onPress === true} style={style} />;
    case 'Icon': {
      const name = glyph(props.name);
      return name ? <Ionicons name={name} size={(props.size as number | undefined) ?? 22} color={color(props.color ?? 'text')} accessibilityLabel={props.label as string | undefined} accessible={!!props.label} /> : null;
    }
    case 'Avatar': {
      const of = props.of as { id?: string; name?: string } | undefined;
      const face = of?.id ? place.face(of.id) : undefined;
      return <Avatar uri={face?.uri} id={face?.id ?? of?.id} username={face?.username ?? of?.name} size={(props.size as number | undefined) ?? 40} />;
    }
    case 'Name':
      return <Words id={id} deep={deep} />;
    case 'Progress':
      return <Progress value={props.value as number | undefined} color={color(props.color ?? 'primary')} label={props.label as string | undefined} style={style} />;
    case 'Spinner':
      return <ActivityIndicator size={(props.size as 'small' | undefined) ?? 'small'} color={color('primary')} />;
    case 'Divider':
      return <View style={[styles.divider, { backgroundColor: color('divider') }]} />;
    case 'Spacer':
      return <View style={props.size === undefined ? styles.spacer : { width: props.size as number, height: props.size as number }} />;
    case 'Canvas':
      return <ModCanvas id={id} props={props} style={style} />;
    default:
      return null;
  }
});

function Card({ children }: { children: (own: StyleProp<ViewStyle>) => ReactNode }) {
  const { card, colors } = useTheme();
  return children([styles.card, { backgroundColor: card, borderColor: colors.border }]);
}

/** The name of somebody of the chat as the app knows it. What the mod wrote is for whoever is not there any more. */
function nameOf(props: Props, face: Place['face']): string {
  const of = props.of as { id?: string; name?: string } | undefined;
  return (of?.id ? face(of.id)?.name : undefined) || of?.name || t('mods.somebody');
}

/** A text and the ones inside it, which are one for whoever reads and for how the lines break. */
function Words({ id, deep }: { id: number; deep: number }) {
  const node = useNode(id);
  const { color, face } = usePlace();
  if (!node || deep > DEPTH_MOST) return null;
  if (node.type === '#') return <>{String(node.props.text ?? '')}</>;
  if (node.type === 'Name') return <Text style={textStyle({}, color)}>{nameOf(node.props, face)}</Text>;
  if (node.type !== 'Text') return null;
  return (
    <Text style={[textStyle(node.props, color), viewStyle(node.props.style, color)]} numberOfLines={node.props.lines as number | undefined}>
      {node.kids.map((k) => (
        <Inner key={k} id={k} deep={deep + 1} />
      ))}
    </Text>
  );
}
function Inner({ id, deep }: { id: number; deep: number }) {
  const node = useNode(id);
  const { color, face } = usePlace();
  if (!node || deep > DEPTH_MOST) return null;
  if (node.type === '#') return <>{String(node.props.text ?? '')}</>;
  if (node.type === 'Name') return <>{nameOf(node.props, face)}</>;
  if (node.type !== 'Text') return null;
  return (
    <Text style={textStyle(node.props, color, true)}>
      {node.kids.map((k) => (
        <Inner key={k} id={k} deep={deep + 1} />
      ))}
    </Text>
  );
}

const OUTSIDE = ['flex', 'width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight', 'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'position', 'top', 'bottom', 'left', 'right', 'alignSelf', 'backgroundColor', 'borderRadius', 'borderWidth', 'borderColor', 'opacity', 'overflow', 'aspectRatio', 'transform'];
/** What scrolls has two boxes: the one that is seen, and the one that moves inside it. */
const sized = (style: ViewStyle): ViewStyle => Object.fromEntries(Object.entries(style).filter(([k]) => OUTSIDE.includes(k)));
const filled = (style: ViewStyle): ViewStyle => Object.fromEntries(Object.entries(style).filter(([k]) => !OUTSIDE.includes(k)));

function List({ id, kids, style, gap, refresh, deep }: { id: number; kids: readonly number[]; style: ViewStyle; gap?: number; refresh: boolean; deep: number }) {
  const { view, color } = usePlace();
  return (
    <FlatList
      data={kids as number[]}
      keyExtractor={String}
      renderItem={({ item }) => <Node id={item} deep={deep + 1} />}
      style={[styles.scroll, sized(style)]}
      contentContainerStyle={[gap !== undefined && { gap }, filled(style)]}
      initialNumToRender={14}
      windowSize={7}
      nestedScrollEnabled
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={refresh ? <RefreshControl refreshing={false} onRefresh={() => view.touch(id, 'onRefresh')} tintColor={color('primary')} /> : undefined}
    />
  );
}

function Picture({ id, src, fit = 'cover', label, pressed, style }: { id: number; src?: string; fit?: 'cover' | 'contain' | 'fill'; label?: string; pressed: boolean; style: ViewStyle }) {
  const { view, file, hold } = usePlace();
  const uri = src ? file(src) : undefined;
  const it = (own: object) => <Image source={uri ? { uri } : null} contentFit={fit} transition={120} style={own} accessibilityLabel={label} accessible={!!label && !pressed} />;
  if (!pressed) return it([styles.picture, style]);
  return (
    <Pressable onPress={() => view.touch(id, 'onPress')} onLongPress={hold} accessibilityRole="imagebutton" accessibilityLabel={label} style={({ pressed: down }) => [styles.picture, style, styles.cut, down && styles.pressed]}>
      {it(StyleSheet.absoluteFill)}
    </Pressable>
  );
}

function Progress({ value, color, label, style }: { value?: number; color?: string; label?: string; style: ViewStyle }) {
  const { colors } = useTheme();
  if (value === undefined) return <ActivityIndicator color={color} accessibilityLabel={label} />;
  return (
    <View style={[styles.progress, { backgroundColor: colors.surfaceMuted }, style]} accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}>
      <View style={[styles.done, { width: `${value * 100}%`, backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  // Nothing of a mod is drawn outside its own place: not over the bar of a page, nor over the message above.
  view: { alignSelf: 'stretch', flexShrink: 1, overflow: 'hidden' },
  cut: { overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  card: { borderRadius: Radii.xl, borderWidth: StyleSheet.hairlineWidth, padding: Spacing.lg, gap: Spacing.sm },
  pressed: { opacity: 0.7 },
  scroll: { flexGrow: 1, flexShrink: 1 },
  divider: { height: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  spacer: { flex: 1 },
  picture: { minWidth: 1, minHeight: 1 },
  progress: { height: 6, borderRadius: 3, overflow: 'hidden', alignSelf: 'stretch' },
  done: { height: '100%', borderRadius: 3 },
});
