import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTable } from '@/components/play/table-theme';
import { BrokenThread } from '@/components/web-games/broken-thread';
import { Thread } from '@/components/web-games/thread';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import type { Line } from '@/data/web-games/model';

/** Lying down with nothing on it: a thread with nothing tied to it yet. */
const SLACK: Line = [[60, 420], [190, 560], [330, 610], [450, 480], [420, 330], [330, 380], [380, 560], [560, 640], [720, 560], [860, 430], [940, 470]];
/** Held at both ends. */
const HELD: Line = [[60, 520], [240, 470], [420, 540], [600, 470], [780, 530], [940, 480]];

const SIZE = { w: 168, h: 92 };

/**
 * A place with nothing in it, or that could not be brought, said by the thread:
 * slack while there is nothing yet, broken when something failed, and with a
 * light running along it while something is on its way.
 */
export function ThreadNote({ how, title, body, children }: { how: 'empty' | 'broken' | 'waiting'; title?: string; body?: string; children?: ReactNode }) {
  const c = useTable();
  return (
    <View style={styles.note} accessibilityLiveRegion="polite">
      <View style={SIZE_STYLE}>
        {how === 'broken' ? <BrokenThread line={HELD} {...SIZE} /> : <Thread line={how === 'empty' ? SLACK : HELD} {...SIZE} runs={how === 'waiting'} knot={how !== 'empty'} />}
      </View>
      {title ? <Text style={[Typography.h2, styles.middle, { color: c.text }]} accessibilityRole="header">{title}</Text> : null}
      {body ? <Text style={[Typography.callout, styles.middle, { color: c.soft }]}>{body}</Text> : null}
      {children ? <View style={styles.ways}>{children}</View> : null}
    </View>
  );
}

const SIZE_STYLE = { width: SIZE.w, height: SIZE.h };

const styles = StyleSheet.create({
  note: { alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.xl, paddingVertical: Spacing.xl, alignSelf: 'center', maxWidth: 420 },
  middle: { textAlign: 'center' },
  ways: { marginTop: Spacing.md, alignSelf: 'stretch', gap: Spacing.sm },
});
