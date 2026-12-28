import Ionicons from '@expo/vector-icons/Ionicons';
import {
  VideoTrack,
  isTrackReference,
  useIsMuted,
  useIsSpeaking,
  type TrackReferenceOrPlaceholder,
} from '@livekit/react-native';
import { Track } from 'livekit-client';
import { useMemo, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CallFace, ControlDock } from '@/components/call/call-ui';
import { LiveBackdrop, LiveGround, useLiveLook } from '@/components/live/live-parts';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import { callGrid } from '@/data/call-grid';
import { iosWindow, windowOf } from '@/data/call-window';
import { t } from '@/i18n';

const GAP = Spacing.sm;
const STRIP_TILE = 112;

const showsVideo = (tr: TrackReferenceOrPlaceholder) =>
  isTrackReference(tr) && tr.publication.kind === Track.Kind.Video && !tr.publication.isMuted;

const identityOf = (tr: TrackReferenceOrPlaceholder) => tr.participant.identity;

/**
 * A call with more than two people, as a room rather than a conversation.
 *
 * Everyone gets a tile, the person using the phone included, so it is clear at a
 * glance who is here. A ring shows who is talking, which is the question a call
 * with several voices keeps asking. Tapping a tile brings it to the front.
 *
 * The ground is the theme's: here each picture stays inside its own tile.
 */
export function GroupStage({
  title,
  status,
  tiles,
  notice,
  controls,
  photoOf,
  onMinimize,
  onAddPeople,
}: {
  title: string;
  status: string;
  tiles: TrackReferenceOrPlaceholder[];
  notice: ReactNode;
  controls: ReactNode;
  /** Somebody's photo, by their id. Absent: the face they were given. */
  photoOf: (identity: string) => string | undefined;
  onMinimize: () => void;
  onAddPeople: () => void;
}) {
  const look = useLiveLook(false);
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [focused, setFocused] = useState<string | null>(null);

  // The other people first: the tile of the person holding the phone is the
  // least interesting one on it.
  const ordered = useMemo(
    () => [...tiles].sort((a, b) => Number(a.participant.isLocal) - Number(b.participant.isLocal)),
    [tiles],
  );

  // They may have left since being tapped.
  const main = focused ? ordered.find((tr) => identityOf(tr) === focused) : undefined;
  const toggleFocus = (identity: string) => setFocused((f) => (f === identity ? null : identity));

  const onLayout = (e: LayoutChangeEvent) =>
    setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  const grid = callGrid(ordered.length, area.w, area.h, GAP);

  // One at a time: the window is one, whoever has it.
  const [held, setHeld] = useState<string>();
  const seen = main && showsVideo(main) && !main.participant.isLocal ? main : windowOf(ordered.filter(showsVideo), held);
  const out = seen ? identityOf(seen) : undefined;
  if (out !== held) setHeld(out);

  return (
    <LiveGround picture={false}>
    <View style={styles.screen}>
    <LiveBackdrop />
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <RNStatusBar barStyle={look.dark ? 'light-content' : 'dark-content'} />

      <View style={styles.header}>
        <Pressable
          onPress={onMinimize}
          hitSlop={10}
          style={[styles.headerBtn, { backgroundColor: look.chip, borderColor: look.line }]}
          accessibilityRole="button"
          accessibilityLabel={t('call.minimize')}
        >
          <Ionicons name="contract-outline" size={22} color={look.text} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: look.text }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.status, { color: look.soft }]} numberOfLines={1}>
            {status}
          </Text>
        </View>
        <Pressable
          onPress={onAddPeople}
          hitSlop={10}
          style={[styles.headerBtn, { backgroundColor: look.chip, borderColor: look.line }]}
          accessibilityRole="button"
          accessibilityLabel={t('call.add_people')}
        >
          <Ionicons name="person-add" size={19} color={look.text} />
        </Pressable>
      </View>

      {notice}

      <View style={styles.stage} onLayout={onLayout}>
        {area.w === 0 ? null : main ? (
          <View style={styles.focus}>
            <Tile tile={main} photoOf={photoOf} style={styles.focusMain} large onPress={toggleFocus} out={identityOf(main) === out} />
            {ordered.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.stripRow}
                contentContainerStyle={styles.strip}
              >
                {ordered
                  .filter((tr) => identityOf(tr) !== focused)
                  .map((tr) => (
                    <Tile key={identityOf(tr)} tile={tr} photoOf={photoOf} style={styles.stripTile} onPress={toggleFocus} out={identityOf(tr) === out} />
                  ))}
              </ScrollView>
            ) : null}
          </View>
        ) : (
          <ScrollView scrollEnabled={grid.scrolls} showsVerticalScrollIndicator={false} contentContainerStyle={styles.grid}>
            {ordered.map((tr, i) => {
              const last = grid.spanLast && i === ordered.length - 1;
              return (
                <Tile
                  key={identityOf(tr)}
                  tile={tr}
                  photoOf={photoOf}
                  large={grid.columns === 1 || last}
                  style={{ width: last ? area.w : grid.tileWidth, height: grid.tileHeight }}
                  onPress={toggleFocus}
                  out={identityOf(tr) === out}
                />
              );
            })}
          </ScrollView>
        )}
      </View>

      <ControlDock>{controls}</ControlDock>
    </SafeAreaView>
    </View>
    </LiveGround>
  );
}

function Tile({
  tile,
  photoOf,
  style,
  large,
  onPress,
  out,
}: {
  tile: TrackReferenceOrPlaceholder;
  photoOf: (identity: string) => string | undefined;
  style: StyleProp<ViewStyle>;
  large?: boolean;
  onPress: (identity: string) => void;
  /** The one that stays in a small window when the app is left (iPhone). */
  out?: boolean;
}) {
  const look = useLiveLook();
  const { participant } = tile;
  const speaking = useIsSpeaking(participant);
  const muted = useIsMuted({ participant, source: Track.Source.Microphone });
  const name = participant.isLocal
    ? t('call.you')
    : participant.name || participant.identity;

  return (
    <Pressable
      onPress={() => onPress(participant.identity)}
      style={[styles.tile, { backgroundColor: look.chip, borderColor: look.line }, style]}
      accessibilityRole="button"
      accessibilityLabel={speaking ? `${name}. ${t('call.speaking')}` : name}
    >
      {showsVideo(tile) && isTrackReference(tile) ? (
        <VideoTrack
          trackRef={tile}
          style={StyleSheet.absoluteFillObject}
          objectFit="cover"
          mirror={participant.isLocal}
          iosPIP={out ? iosWindow(tile) : undefined}
        />
      ) : (
        <View style={styles.tileCenter}>
          <CallFace
            person={{ id: participant.identity, name: participant.name || participant.identity, uri: photoOf(participant.identity) }}
            size={large ? 120 : 84}
          />
          <Text style={[styles.centerName, { color: look.text }]} numberOfLines={1}>
            {name}
          </Text>
        </View>
      )}

      {/* Without a picture the name is already under the avatar. */}
      {showsVideo(tile) || muted ? (
        <View style={styles.nameTag}>
          {muted ? <Ionicons name="mic-off" size={12} color={CameraColors.onStage} /> : null}
          {showsVideo(tile) ? (
            <Text style={styles.nameText} numberOfLines={1}>
              {name}
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* Over the picture and never touched: a border on the tile itself would
          resize its contents each time someone drew breath. */}
      {speaking ? <View pointerEvents="none" style={[styles.speakingRing, { borderColor: look.speaking }]} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  headerText: { flex: 1, alignItems: 'center' },
  title: { ...Typography.h3 },
  status: { ...Typography.callout, fontVariant: ['tabular-nums'] },
  headerBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  stage: { flex: 1, marginHorizontal: Spacing.sm, marginTop: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  focus: { flex: 1, gap: GAP },
  focusMain: { flex: 1 },
  stripRow: { flexGrow: 0, height: STRIP_TILE },
  strip: { gap: GAP },
  stripTile: { width: STRIP_TILE, height: STRIP_TILE },
  tile: { borderRadius: Radii.lg, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  centerName: { ...Typography.h3, marginTop: Spacing.md, paddingHorizontal: Spacing.sm },
  tileCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  nameTag: {
    position: 'absolute',
    left: Spacing.sm,
    bottom: Spacing.sm,
    maxWidth: '85%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radii.sm,
    backgroundColor: CameraColors.scrim,
  },
  nameText: { ...Typography.micro, color: CameraColors.onStage, fontWeight: '600' },
  speakingRing: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: Radii.lg,
    borderWidth: 3,
  },
});
