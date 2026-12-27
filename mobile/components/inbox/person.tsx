import { StyleSheet, View } from 'react-native';

import { AppMark } from '@/components/connections/app-logo';
import { Avatar } from '@/components/ui/avatar';
import { Sizes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Someone who wrote on another app, with that app's mark on them. */
export function InboxPerson({ id, name, app, size = Sizes.listAvatar }: { id: string; name: string; app: string; size?: number }) {
  const { colors } = useTheme();
  const badge = Math.round(size * 0.42);
  return (
    <View>
      <Avatar uri="" id={id} username={name} size={size} />
      <View
        style={[
          styles.badge,
          { width: badge, height: badge, borderRadius: badge / 2, backgroundColor: colors.surface, borderColor: colors.surface },
        ]}
      >
        <AppMark app={app} size={badge - 6} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', right: -4, bottom: -4, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
