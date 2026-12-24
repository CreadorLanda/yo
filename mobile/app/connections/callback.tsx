import { router } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { finishPending, hasPending } from '@/data/connections';
import { useTheme } from '@/hooks/use-theme';

/**
 * Where the provider sends the person back (#337), when the browser hands the
 * link to the app rather than to the auth session. The server is asked
 * whether the account is connected; the screen then shows the answer.
 */
export default function ConnectionCallback() {
  const { colors } = useTheme();
  useEffect(() => {
    const done = () => router.replace('/connections');
    if (hasPending()) void finishPending().finally(done);
    else done();
  }, []);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}
