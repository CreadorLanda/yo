import { expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import type { Post } from '@/data/post-store';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

mock.module('react-native', () => ({
  View: 'View', Pressable: 'Pressable', ScrollView: 'ScrollView', ActivityIndicator: 'Spinner',
  StyleSheet: { create: (s: unknown) => s, absoluteFillObject: {} },
  useWindowDimensions: () => ({ width: 360, height: 800 }),
}));
mock.module('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: 'Icon' }));
mock.module('expo-haptics', () => ({ impactAsync: async () => {}, ImpactFeedbackStyle: {} }));
mock.module('@/components/camera/audience-picker', () => ({ publishedTo: () => ({ icon: 'people', label: 'Contacts' }) }));
mock.module('@/components/camera/looping-video', () => ({ LoopingVideo: 'LocalVideo' }));
mock.module('@/components/post/slide-thumb', () => ({ SlideThumb: 'Photo' }));
mock.module('@/components/story/story-video', () => ({ StoryVideo: 'Video' }));
mock.module('@/components/story/comments-sheet', () => ({ CommentsSheet: 'Comments' }));
mock.module('@/components/story/viewers-sheet', () => ({ ReactorsSheet: 'Reactors' }));
mock.module('@/components/ui/avatar', () => ({ Avatar: 'Avatar' }));
mock.module('@/components/ui/reaction-tray', () => ({ ReactionTray: 'Reactions' }));
mock.module('@/components/ui/text', () => ({ Text: 'Text' }));
mock.module('@/constants/theme', () => ({ CameraColors: {}, Sizes: {}, Spacing: {}, Typography: {}, Radii: {} }));
mock.module('@/data/activity-store', () => ({ markPostActivityRead: () => {} }));
mock.module('@/data/api/stories', () => ({ relativeTime: () => '1h' }));
mock.module('@/data/media-cache', () => ({ mediaIdFromURL: () => 'remote' }));
mock.module('@/data/dialog-store', () => ({ useDialog: () => null, appAlert: () => {} }));
mock.module('@/data/post-store', () => ({ reactToPost: mock(), removeMyPost: mock(), changePostPolicy: mock() }));
mock.module('@/data/toast-store', () => ({ showToast: mock() }));
mock.module('@/data/story-reactions', () => ({ shownReaction: () => null, busiestReactions: () => [] }));
mock.module('@/hooks/use-post-comments', () => ({ usePostComments: () => ({ comments: [] }) }));
mock.module('@/hooks/use-theme', () => ({ useTheme: () => ({ colors: {} }) }));
mock.module('@/i18n', () => ({ t: (key: string) => key }));
const { PostCard } = await import('@/components/post/post-card');

const album = {
  id: 'album', kind: 'post', authorName: 'Ana', caption: 'Praia', allowComments: true, allowAnonReplies: true,
  allowReactions: true, reactions: [], myReactions: [], commentCount: 2,
  slides: ['one', 'two'].map((id) => ({ id, kind: 'image', uri: id })),
} as Post;

test('two photos share a swipeable carousel that keeps its place while comments open', () => {
  let tree!: ReactTestRenderer;
  act(() => { tree = create(<PostCard post={album} active />); });
  const carousel = tree.root.findByProps({ pagingEnabled: true });
  expect(carousel.props.horizontal).toBe(true);
  expect(carousel.props.children).toHaveLength(2);
  act(() => carousel.props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { x: 360 } } }));
  expect(carousel.props.contentOffset.x).toBe(360);
  act(() => tree.root.findByProps({ accessibilityLabel: 'stories.view_comments, 2' }).props.onPress());
  expect(carousel.props.contentOffset.x).toBe(360);
  expect(tree.root.findByProps({ words: 'posts' }).props.about.id).toBe('album');
  expect(tree.root.findAllByProps({ accessibilityLabel: 'stories.next' })).toHaveLength(0);
  act(() => tree.unmount());
});

test('a reel only offers comments, plays in view and pauses under its comments', () => {
  const reel: Post = { ...album, kind: 'reel', slides: [{ id: 'one', kind: 'video', uri: 'clip' }] };
  let tree!: ReactTestRenderer;
  act(() => { tree = create(<PostCard post={reel} active={false} />); });
  expect(tree.root.findAllByProps({ url: 'clip' })).toHaveLength(0);
  act(() => tree.update(<PostCard post={reel} active />));
  expect(tree.root.findByProps({ url: 'clip' }).props.paused).toBe(false);
  expect(tree.root.findAllByProps({ accessibilityLabel: 'stories.like' })).toHaveLength(0);
  act(() => tree.root.findByProps({ accessibilityLabel: 'stories.view_comments, 2' }).props.onPress());
  expect(tree.root.findByProps({ url: 'clip' }).props.paused).toBe(true);
  expect(tree.root.findByProps({ words: 'posts' }).props.about.allowAnonymousReplies).toBe(false);
  act(() => tree.unmount());
});
