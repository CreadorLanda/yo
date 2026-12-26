import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { threadStyles as styles } from '@/components/chat/thread-styles';
import { Text } from '@/components/ui/text';
import { barOf } from '@/data/chat-wears';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** The bar as the theme has it, the same over any conversation. */
export function useBar() {
  const { colors, chat, layout } = useTheme();
  return useMemo(() => barOf(chat, colors, layout), [chat, colors, layout]);
}

/** Who a conversation is with, as over any chat. What can be done from there goes on the right. */
export function ThreadHeader({
  avatar,
  name,
  badge,
  status,
  onPeer,
  peerLabel,
  children,
}: {
  avatar?: ReactNode;
  name: string;
  badge?: ReactNode;
  status?: ReactNode;
  onPeer?: () => void;
  peerLabel?: string;
  children?: ReactNode;
}) {
  const bar = useBar();
  return (
    <View style={[styles.header, { borderBottomColor: bar.line }]}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        hitSlop={12}
        style={({ pressed }) => [styles.backBtn, pressed && [styles.iconBtnPressed, { backgroundColor: bar.pressed }]]}
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
      >
        <Ionicons name="chevron-back" size={24} color={bar.ink} />
      </Pressable>
      <Pressable style={styles.peer} hitSlop={6} onPress={onPeer} disabled={!onPeer} accessibilityRole={onPeer ? 'button' : 'header'} accessibilityLabel={peerLabel}>
        {avatar}
        <View style={styles.peerInfo}>
          <View style={styles.peerNameRow}>
            <Text style={[styles.peerName, { color: bar.ink, flexShrink: 1 }]} numberOfLines={1}>
              {name}
            </Text>
            {badge}
          </View>
          {status ? (
            <View style={styles.peerStatusRow}>
              {typeof status === 'string' ? (
                <Text style={[styles.peerStatus, { color: bar.soft }]} numberOfLines={1}>
                  {status}
                </Text>
              ) : (
                status
              )}
            </View>
          ) : null}
        </View>
      </Pressable>
      <View style={styles.headerActions}>{children}</View>
    </View>
  );
}

/** One of the buttons on the right. */
export function HeaderAction({
  icon,
  label,
  onPress,
  color,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  color?: string;
}) {
  const bar = useBar();
  return (
    <Pressable
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={20} color={color ?? bar.ink} />
    </Pressable>
  );
}
