import Ionicons from '@expo/vector-icons/Ionicons';
import { Component, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ModView } from '@/components/mods/mod-view';
import { useModView } from '@/components/mods/use-mod-view';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { faceIn } from '@/data/mods/crew';
import type { What } from '@/data/mods/host';
import { modFrame } from '@/data/mods/watch';
import { useAppActive } from '@/hooks/use-app-active';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** What a mod draws, with what there is to see while it comes and when it does not. */
export function ModSurface({ mod, name, what, still = false, inChat, hold, style, picture, coming, instead }: {
  mod: string;
  name: string;
  what: What;
  /** Nobody is looking at it. */
  still?: boolean;
  /** See `Place`. */
  inChat?: boolean;
  hold?: () => void;
  style?: StyleProp<ViewStyle>;
  /** Added to it when all there is is one picture. */
  picture?: ViewStyle;
  /** Until there is something of it. */
  coming?: ReactNode;
  /** When it broke or may not run: in place of what the app would say. */
  instead?: (why: 'off' | 'broken', again: () => void) => ReactNode;
}) {
  const { seen, again } = useModView(mod, what);
  const active = useAppActive();
  if (seen.state === 'coming') return <>{coming}</>;
  if (seen.state !== 'on') return <>{instead ? instead(seen.state, again) : <Broken name={name} why={seen.state} again={again} />}</>;
  const broken = (tried: () => void) => (instead ? instead('broken', tried) : <Broken name={name} why="broken" again={tried} />);
  return (
    <Guard broken={broken} again={again}>
      <ModView
        view={seen.view}
        file={seen.file}
        face={(person) => {
          const it = faceIn(mod, person);
          return it ? { id: it.id, uri: it.avatar, username: it.username ?? it.name, name: it.name } : undefined;
        }}
        word={seen.mod.word}
        still={still || !active}
        inChat={inChat}
        hold={hold}
        onFrame={(ms) => modFrame(mod, ms)}
        style={style}
        picture={picture}
        fallback={coming}
      />
    </Guard>
  );
}

/**
 * Whatever goes wrong while something of a mod is drawn ends here. Without it, an error of ours or of a library, on one
 * phone and not on another, would take the whole app off the screen because of a mod.
 */
class Guard extends Component<{ broken: (tried: () => void) => ReactNode; again: () => void; children: ReactNode }, { fell: boolean }> {
  state = { fell: false };
  static getDerivedStateFromError() {
    return { fell: true };
  }
  componentDidCatch(error: unknown) {
    console.warn('[mods] what a mod draws could not be shown:', error);
  }
  render() {
    if (!this.state.fell) return this.props.children;
    return this.props.broken(() => {
      this.props.again();
      this.setState({ fell: false });
    });
  }
}

/** One line, and the way out of it. */
export function Broken({ name, why, again }: { name: string; why: 'off' | 'broken'; again: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.broken}>
      <Ionicons name={why === 'off' ? 'power-outline' : 'pause-circle-outline'} size={28} color={colors.textSecondary} />
      <Text style={[Typography.callout, styles.words, { color: colors.textSecondary }]}>{t(why === 'off' ? 'mods.off' : 'mods.broke', { name })}</Text>
      {why === 'broken' ? (
        <Pressable onPress={again} style={({ pressed }) => [styles.again, { backgroundColor: colors.surfaceMuted }, pressed && styles.pressed]} accessibilityRole="button">
          <Text style={[Typography.label, { color: colors.text }]}>{t('mods.again')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  broken: { alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl, flexGrow: 1 },
  words: { textAlign: 'center' },
  again: { minHeight: 44, borderRadius: Radii.pill, paddingHorizontal: Spacing.xl, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
