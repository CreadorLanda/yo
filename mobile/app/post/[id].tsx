import Ionicons from '@expo/vector-icons/Ionicons';
import { useIsFocused } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { PostCard } from '@/components/post/post-card';
import { ScreenSafeArea } from '@/components/ui/screen-safe-area';
import { Text } from '@/components/ui/text';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { loadPost, usePost } from '@/data/post-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/stories'));

export default function PostScreen() {
  const { id, comments, reactions } = useLocalSearchParams<{ id: string; comments?: string; reactions?: string }>();
  const { colors, canvas } = useTheme();
  const focused = useIsFocused();
  const post = usePost(id);
  const [problem, setProblem] = useState<'gone' | 'failed' | null>(null);
  const load = useCallback(async () => {
    setProblem(null);
    const how = await loadPost(id);
    if (how !== 'ok') setProblem(how);
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <ScreenSafeArea style={[styles.root, { backgroundColor: canvas }]}>
      <Pressable onPress={leave} style={styles.back} accessibilityRole="button" accessibilityLabel={t('common.back')}>
        <Ionicons name="chevron-back" size={26} color={colors.text} />
      </Pressable>
      {post ? (
        <ScrollView key={id}>
          <PostCard post={post} active={focused} onDeleted={leave} show={comments === '1' ? 'comments' : reactions === '1' ? 'reactors' : null} />
        </ScrollView>
      ) : (
        <View style={styles.center}>
          {problem ? (
            <>
              <Text style={[Typography.body, { color: colors.textSecondary }]}>{t(problem === 'gone' ? 'posts.not_available' : 'posts.open_failed')}</Text>
              {problem === 'failed' ? (
                <Pressable onPress={() => void load()} style={styles.retry} accessibilityRole="button">
                  <Text style={[Typography.bodyStrong, { color: colors.primary }]}>{t('posts.retry')}</Text>
                </Pressable>
              ) : null}
            </>
          ) : <ActivityIndicator color={colors.textMuted} />}
        </View>
      )}
    </ScreenSafeArea>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  back: { width: Sizes.hitTarget, height: Sizes.hitTarget, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.xl },
  retry: { minHeight: Sizes.hitTarget, justifyContent: 'center' },
});
