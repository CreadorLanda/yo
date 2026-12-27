import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { SlideThumb } from '@/components/post/slide-thumb';
import { PictureTile } from '@/components/story/story-tile';
import { Text } from '@/components/ui/text';
import { CameraColors, Spacing, Typography } from '@/constants/theme';
import { relativeTime } from '@/data/api/stories';
import { FEED, retryPostPublish, type Post } from '@/data/post-store';
import { t } from '@/i18n';

/** A post or a reel on the page of the stories, as one more of them. */
export function PostTile({ post, ...box }: { post: Post; width: number; height: number; lead?: boolean }) {
  const cover = post.slides[0];
  const failed = post.uploadStatus === 'failed';
  const name = post.authorName || post.authorUsername;
  const when = relativeTime(post.createdAt);
  return (
    <PictureTile
      {...box}
      picture={cover ? <SlideThumb uri={cover.uri} kind={cover.kind} style={StyleSheet.absoluteFill} /> : null}
      who={{ name, username: post.authorUsername, id: post.authorId, avatar: post.authorAvatar }}
      when={when}
      mark={post.kind === 'reel' ? { icon: 'play' } : post.slides.length > 1 ? { icon: 'copy-outline', text: String(post.slides.length) } : undefined}
      caption={post.caption}
      over={
        post.uploadStatus ? (
          <View style={styles.way} pointerEvents="none">
            {failed ? (
              <>
                <Ionicons name="refresh" size={26} color={CameraColors.onStage} />
                <Text style={[Typography.label, { color: CameraColors.onStage }]}>{t('posts.retry_upload')}</Text>
              </>
            ) : (
              <ActivityIndicator color={CameraColors.onStage} />
            )}
          </View>
        ) : null
      }
      label={failed ? t('posts.retry_upload') : [t(post.kind === 'reel' ? 'posts.open_reel' : 'posts.open_post'), name, when, post.caption].filter(Boolean).join(', ')}
      onPress={() => {
        // One that did not go is sent again, and one on its way has no page yet.
        if (failed) retryPostPublish(post.id);
        else if (!post.uploadStatus) router.push({ pathname: '/post/[id]', params: { id: post.id, list: FEED } });
      }}
    />
  );
}

const styles = StyleSheet.create({
  way: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, backgroundColor: CameraColors.scrim },
});
