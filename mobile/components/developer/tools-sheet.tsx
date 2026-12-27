import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '@/components/gallery/chips';
import { useTable } from '@/components/play/table-theme';
import { ConsoleView } from '@/components/developer/console-view';
import { ScrollView, SheetModal } from '@/components/ui/sheet';
import { SheetEdge } from '@/components/ui/sheet-edge';
import { Radii, Spacing } from '@/constants/theme';
import type { Tools } from '@/data/creations/tools';
import { t } from '@/i18n';

export type ToolPage = { id: string; label: string; body: ReactNode };

/** The tools of whoever makes something, over what they are making, which goes on behind them. The console is always the first. */
export function ToolsSheet({ visible, onClose, name, tools, pages }: { visible: boolean; onClose: () => void; name: string; tools: Tools; pages: readonly ToolPage[] }) {
  const c = useTable();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [at, setAt] = useState('console');
  const bottom = insets.bottom + Spacing.xl;
  const all: readonly Pick<ToolPage, 'id' | 'label'>[] = [{ id: 'console', label: t('developer.console') }, ...pages];
  const page = pages.find((p) => p.id === at);
  return (
    <SheetModal visible={visible} onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.window}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} />
        {/* As tall whatever is on it, so that going from one to another moves nothing. */}
        <View style={[styles.sheet, { height: Math.min(height * 0.78, 760), backgroundColor: c.sheet }]}>
          <SheetEdge />
          <View style={[styles.grabber, { backgroundColor: c.line }]} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabs} contentContainerStyle={styles.tabsRow} accessibilityRole="tablist">
            {all.map((p) => <Chip key={p.id} label={p.label} on={p.id === at} onPress={() => setAt(p.id)} />)}
          </ScrollView>
          {page ? (
            <ScrollView key={page.id} style={styles.fill} contentContainerStyle={{ paddingHorizontal: Spacing.xl, paddingTop: Spacing.sm, paddingBottom: bottom }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {page.body}
            </ScrollView>
          ) : (
            <ConsoleView tools={tools} name={name} bottom={bottom} />
          )}
        </View>
      </KeyboardAvoidingView>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  window: { flex: 1, justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: 640, alignSelf: 'center', borderTopLeftRadius: Radii.xxl, borderTopRightRadius: Radii.xxl, overflow: 'hidden' },
  grabber: { width: 36, height: 4, borderRadius: Radii.pill, alignSelf: 'center', marginTop: Spacing.md, marginBottom: Spacing.md },
  tabs: { flexGrow: 0 },
  tabsRow: { paddingHorizontal: Spacing.lg, gap: Spacing.sm, paddingBottom: Spacing.md },
  fill: { flex: 1 },
});
