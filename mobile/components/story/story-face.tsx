import { StyleSheet, View } from 'react-native';

import { StoryVideo } from '@/components/story/story-video';
import { StoryVignette } from '@/components/story/story-vignette';
import { CachedImage } from '@/components/ui/cached-image';
import type { Story } from '@/data/mock';

/** A story made of words or sound: a colour stands where the picture would be. */
function hasNoPicture(story: Story): boolean {
  return (story.kind === 'text' && !story.coverUri) || story.kind === 'poll' || story.kind === 'question' || !story.coverUri;
}

/** What stands behind a story made of words. */
export function StoryPlainGround({ color }: { color: string }) {
  return (
    <View style={[styles.words, { backgroundColor: color }]}>
      <View style={styles.orbA} />
      <View style={styles.orbB} />
      <View style={styles.grain} />
    </View>
  );
}

/** Over the picture behind the words of a text story, so they read. */
export function StoryWordsShade() {
  return <View style={styles.contrast} />;
}

/** The picture of a story, without its words, its stickers or anything around it. */
export function StoryFace({
  story,
  active,
  paused,
  muted,
  onExpired,
}: {
  story: Story;
  /** The one being watched. The faces beside it wait on their first picture. */
  active: boolean;
  paused: boolean;
  muted: boolean;
  onExpired?: () => void;
}) {
  if (hasNoPicture(story) || story.kind === 'audio') {
    return <StoryPlainGround color={story.kind === 'audio' ? '#12141A' : story.accent} />;
  }
  return (
    <>
      {/* A video brings its own still and its own failures. Drawing its file
          as a picture fetched all of it a second time, and no iPhone can
          draw a video that way. */}
      {story.kind === 'video' ? (
        // A song on the story is its sound, as the author heard it in the editor.
        <StoryVideo
          url={story.coverUri}
          active={active}
          paused={paused}
          muted={muted || !!story.music}
          onExpired={onExpired}
        />
      ) : (
        // Through the cache, not straight to <Image>. The media endpoint
        // is authenticated and expo-image cannot attach the header, so
        // every story cover came back 401 and rendered as nothing.
        <CachedImage
          url={story.coverUri}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          // No fade: the turn is the transition. A fade on top of
          // it made a preloaded picture look like it arrived late.
          transition={0}
          // Gone from the server: drop it and move on to the next one
          // rather than play a "No longer available" card for its length.
          onExpired={onExpired}
        />
      )}
      <StoryVignette />
      {story.kind === 'text' ? <StoryWordsShade /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  words: { ...StyleSheet.absoluteFillObject },
  contrast: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.34)' },
  orbA: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(255,255,255,0.16)',
    top: '18%',
    left: '-12%',
  },
  orbB: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(0,0,0,0.12)',
    bottom: '22%',
    right: '-8%',
  },
  grain: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(255,255,255,0.04)' },
});
