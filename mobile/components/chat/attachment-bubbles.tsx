import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { BubbleColors, Palette, Radii, Spacing, Typography } from '@/constants/theme';
import { bubbleInk, type BubbleInk } from '@/data/bubble-ink';
import { contactCardRoute } from '@/data/contact-card';
import { BowlingCard } from '@/components/game/bowling/bowling-card';
import { ChatGameCard } from '@/components/play/chat-game-card';
import { StickerSoundButton } from '@/components/chat/sticker-sound-button';
import { WebGameCard } from '@/components/web-games/card';
import { AskBubble } from '@/components/whatsapp/ask-bubble';
import { STICKER_BUBBLE_SIZE } from '@/data/message-map';
import type { MessageAttachment } from '@/data/mock';
import { isVideoWink } from '@/data/custom-wink';
import { winkById } from '@/data/msn-fun';
import { BOWLING_ID } from '@/data/bowling/match';
import { GAME_ID, LEGACY_GAME_ID } from '@/data/game';
import type { GameId } from '@/data/api/play';
import { readGameId } from '@/data/play-model';
import { webPlayOf } from '@/data/web-games/model';
import * as Sharing from 'expo-sharing';

import { LocationMap } from '@/components/chat/location-map';
import { EventCard } from '@/components/chat/event-card';
import { CachedImage } from '@/components/ui/cached-image';
import { readEvent } from '@/data/event-time';
import { useLiveShares } from '@/data/live-location';
import { isValidPosition, liveState, mapsUrl, minutesAgo, minutesLeft } from '@/data/location-share';
import { ensureLocal, mediaIdFromURL, useCacheState } from '@/data/media-cache';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

function extColor(ext: string): string {
  const e = ext.toLowerCase();
  if (e === 'pdf') return '#EF4444';
  if (['doc', 'docx', 'txt'].includes(e)) return '#3B82F6';
  if (['xls', 'xlsx', 'csv'].includes(e)) return '#22C55E';
  if (['ppt', 'pptx'].includes(e)) return '#F97316';
  if (['zip', 'rar', '7z'].includes(e)) return '#A855F7';
  if (['mp3', 'wav', 'm4a'].includes(e)) return '#EC4899';
  if (['png', 'jpg', 'jpeg', 'gif'].includes(e)) return '#0EA5E9';
  return '#64748B';
}

/** Renders the rich body for a message attachment, inside the chat bubble. */
export function AttachmentBubble({
  attachment,
  mine,
  onVote,
  onPlay,
  onTable,
  onAnswerImport,
  onLongPress,
  messageId,
  row,
  senderName,
  onStopLive,
  chatId,
}: {
  attachment: MessageAttachment;
  /** The chat it is read in, which is where a game sent to it is played. */
  chatId?: string;
  mine: boolean;
  /** The message this body belongs to, so a live share can tell if it is the running one. */
  messageId?: string;
  /** What the list knows the message by, which stays when it is sent. */
  row?: string;
  /** Who sent it, in a group. */
  senderName?: string;
  /** Stops the live share this person is running in this chat. */
  onStopLive?: () => void;
  onVote?: (optionId: string) => void;
  /** Game invite — open the game room. */
  onPlay?: () => void;
  /** Someone sat at a table from a game's card. */
  onTable?: (game: GameId, opened: boolean) => void;
  /** Whether an imported conversation is ours too. */
  onAnswerImport?: (ours: boolean) => void;
  /** Forwarded so a child Pressable does not swallow the bubble's menu. */
  onLongPress?: () => void;
}) {
  const { colors, chat } = useTheme();
  const ink = bubbleInk(colors, chat, mine);
  const tint = ink.text;
  const subtle = ink.soft;

  if (attachment.kind === 'document') {
    return (
      <DocumentRow
        attachment={attachment}
        ink={ink}
        onLongPress={onLongPress}
      />
    );
  }

  if (attachment.kind === 'location') {
    return (
      <LocationCard
        attachment={attachment}
        messageId={messageId}
        tint={tint}
        subtle={subtle}
        onLongPress={onLongPress}
        onStopLive={onStopLive}
      />
    );
  }

  if (attachment.kind === 'sticker') {
    // Falls back to the shared size so old messages match new ones.
    const w = attachment.width ?? STICKER_BUBBLE_SIZE;
    const h = attachment.height ?? STICKER_BUBBLE_SIZE;
    return (
      <View style={styles.stickerWrap}>
        {attachment.audioUri ? <StickerSoundButton uri={attachment.audioUri} /> : null}
        <CachedImage
          url={attachment.uri}
          mediaKey={attachment.key}
          style={[styles.sticker, { width: w, height: h }]}
          contentFit="contain"
          mime="image/webp"
          transition={120}
          onLongPress={onLongPress}
        />
      </View>
    );
  }

  if (attachment.kind === 'contact') {
    const initial = attachment.name.charAt(0).toUpperCase();
    // The card leads to the person, whose profile has the Message button (#563).
    const route = contactCardRoute(attachment);
    return (
      <Pressable
        onPress={route ? () => router.push(route as never) : undefined}
        onLongPress={onLongPress}
        disabled={!route && !onLongPress}
        accessibilityRole={route ? 'button' : undefined}
        accessibilityLabel={route ? `${t('chat.contact_view')}: ${attachment.name}` : undefined}
        style={styles.card}>
        <View style={styles.contactRow}>
          {attachment.avatarUri ? (
            <Avatar uri={attachment.avatarUri} username={attachment.name} size={46} style={styles.contactAvatar} />
          ) : (
            <View style={[styles.contactAvatar, styles.contactInitial, { backgroundColor: ink.fill }]}>
              <Text style={[styles.contactInitialText, { color: tint }]}>{initial}</Text>
            </View>
          )}
          <View style={styles.contactText}>
            <Text style={[styles.contactName, { color: tint }]} numberOfLines={1}>
              {attachment.name}
            </Text>
            <Text style={[styles.contactDetail, { color: subtle }]} numberOfLines={1}>
              {route ? `@${attachment.detail.replace(/^@/, '')}` : attachment.detail}
            </Text>
          </View>
        </View>
        <View style={[styles.contactDivider, { backgroundColor: ink.line }]} />
        <View style={styles.contactAction}>
          <Ionicons name="person-circle-outline" size={17} color={ink.accent} />
          <Text style={[styles.contactActionText, { color: ink.accent }]}>
            {t('chat.contact_view')}
          </Text>
        </View>
      </Pressable>
    );
  }

  if (attachment.kind === 'poll') {
    const total = attachment.options.reduce((s, o) => s + o.votes, 0);
    return (
      <View style={styles.card}>
        <View style={styles.pollLabelRow}>
          <Ionicons name="stats-chart" size={12} color={subtle} />
          <Text style={[styles.pollLabel, { color: subtle }]}>{t('chat.poll_label')}</Text>
        </View>
        <Text style={[styles.pollQuestion, { color: tint }]}>{attachment.question}</Text>
        <View style={styles.pollOptions}>
          {attachment.options.map((opt) => {
            const pct = total > 0 ? opt.votes / total : 0;
            return (
              <Pressable
                key={opt.id}
                onPress={onVote ? () => onVote(opt.id) : undefined}
                onLongPress={onLongPress}
                accessibilityRole="radio"
                accessibilityState={{ checked: !!opt.voted }}
                style={styles.pollOption}
              >
                <View style={[styles.pollFill, { backgroundColor: ink.fill }]} />
                <View
                  style={[
                    styles.pollFill,
                    {
                      width: `${Math.round(pct * 100)}%`,
                      backgroundColor: ink.fillStrong,
                    },
                  ]}
                />
                <View style={styles.pollOptionRow}>
                  <View
                    style={[
                      styles.pollRadio,
                      opt.voted
                        ? { backgroundColor: ink.accent, borderColor: ink.accent }
                        : { borderColor: ink.soft },
                    ]}
                  >
                    {opt.voted ? (
                      <Ionicons name="checkmark" size={11} color={ink.onAccent} />
                    ) : null}
                  </View>
                  <Text style={[styles.pollOptionText, { color: tint }]} numberOfLines={2}>
                    {opt.text}
                  </Text>
                  <Text style={[styles.pollOptionPct, { color: opt.voted ? tint : subtle }]}>
                    {Math.round(pct * 100)}%
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.pollTotal, { color: subtle }]}>
          {total > 0 ? t('chat.poll_votes', { count: total }) : t('chat.poll_no_votes')}
        </Text>
      </View>
    );
  }

  if (attachment.kind === 'event') {
    const event = readEvent(attachment);
    if (event) return <EventCard event={event} chatId={chatId} messageId={messageId} ink={ink} onLongPress={onLongPress} />;
    // From before events had times of their own.
    return (
      <View style={styles.card}>
        <View style={styles.eventRow}>
          <View style={[styles.calBlock, { backgroundColor: ink.fill }]}>
            <View style={[styles.calTop, { backgroundColor: ink.accent }]}>
              <Text style={[styles.calMonth, { color: ink.onAccent }]}>{attachment.month.toUpperCase()}</Text>
            </View>
            <Text style={[styles.calDay, { color: tint }]}>{attachment.day}</Text>
          </View>
          <View style={styles.eventText}>
            <Text style={[styles.eventLabel, { color: subtle }]}>{t('chat.event_label')}</Text>
            <Text style={[styles.eventTitle, { color: tint }]} numberOfLines={2}>
              {attachment.title}
            </Text>
            <View style={styles.eventMetaRow}>
              <Ionicons name="time-outline" size={13} color={subtle} />
              <Text style={[styles.eventMeta, { color: subtle }]} numberOfLines={1}>
                {attachment.weekday} · {attachment.time}
              </Text>
            </View>
            {attachment.location ? (
              <View style={styles.eventMetaRow}>
                <Ionicons name="location-outline" size={13} color={subtle} />
                <Text style={[styles.eventMeta, { color: subtle }]} numberOfLines={1}>
                  {attachment.location}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>
    );
  }

  // A nudge is drawn as a row of its own (NudgeRow), never inside a bubble.
  if (attachment.kind === 'nudge') return null;

  // "Is this conversation yours?" (#771)
  if (attachment.kind === 'import_request') {
    return (
      <AskBubble attachment={attachment} chatId={chatId} mine={mine} senderName={senderName} ink={ink} onAnswer={onAnswerImport} onLongPress={onLongPress} />
    );
  }

  // A wink (#126): what it was, and the way to see it again. It played once
  // when it arrived; after that it is a card that remembers it.
  // A wink someone made (#680): what kind of file it is, its name, and the
  // way to play it again. The file is fetched when it plays, not before.
  if (attachment.kind === 'wink' && attachment.custom) {
    return <CustomWinkCard attachment={attachment} mine={mine} ink={ink} onPlay={onPlay} onLongPress={onLongPress} />;
  }

  if (attachment.kind === 'wink' && attachment.wink) {
    const wink = winkById(attachment.wink);
    const name = t(`chat.wink_${wink.id}`);
    return (
      <View style={styles.card}>
        <View style={styles.gameRow}>
          <View style={[styles.winkTile, { backgroundColor: `${Palette.accent[wink.accent]}33` }]}>
            <Text style={styles.winkEmoji}>{wink.emoji}</Text>
          </View>
          <View style={styles.gameText}>
            <Text style={[styles.gameLabel, { color: subtle }]}>{t('chat.wink_label')}</Text>
            <Text style={[styles.gameName, { color: tint }]} numberOfLines={1}>
              {name}
            </Text>
          </View>
        </View>
        <Pressable
          style={({ pressed }) => [
            styles.gamePlay,
            mine ? { backgroundColor: ink.fill } : { backgroundColor: ink.accent },
            pressed && { opacity: 0.75 },
          ]}
          onPress={onPlay}
          onLongPress={onLongPress}
          disabled={!onPlay}
          accessibilityRole="button"
          accessibilityLabel={`${t('chat.wink_replay')}: ${name}`}
        >
          <Ionicons name="play" size={14} color={mine ? ink.text : ink.onAccent} />
          <Text style={[styles.gamePlayText, { color: mine ? ink.text : ink.onAccent }]}>{t('chat.wink_replay')}</Text>
        </Pressable>
      </View>
    );
  }

  const tableGame = attachment.kind === 'game' ? readGameId(attachment.game) : null;
  if (tableGame) return <ChatGameCard chatId={chatId} game={tableGame} tell={onTable} onLongPress={onLongPress} />;
  const webPlay = webPlayOf(attachment);
  if (webPlay) return <WebGameCard chatId={chatId} play={webPlay} row={row ?? messageId ?? ''} mine={mine} from={senderName} onLongPress={onLongPress} />;
  if (attachment.kind === 'game' && attachment.game === BOWLING_ID) {
    return <BowlingCard chatId={chatId} gameId={attachment.match?.gameId} onPress={onPlay} onLongPress={onLongPress} />;
  }

  // game — messages of the previous game (Truth or Dare) stay readable but
  // cannot be played any more. Nor can one from a newer version of the app,
  // which says so under the name it came with.
  const legacyGame = attachment.game === LEGACY_GAME_ID;
  const newerGame = !legacyGame && !!attachment.game && attachment.game !== GAME_ID;
  return (
    <View style={styles.card}>
      <View style={styles.gameRow}>
        <View style={[styles.gameTile, { backgroundColor: attachment.color }]}>
          <Ionicons name={attachment.icon as keyof typeof Ionicons.glyphMap} size={28} color={BubbleColors.onMedia} />
        </View>
        <View style={styles.gameText}>
          <Text style={[styles.gameLabel, { color: subtle }]}>{t('chat.game_invite')}</Text>
          <Text style={[styles.gameName, { color: tint }]} numberOfLines={1}>
            {attachment.name}
          </Text>
          <Text style={[styles.gameTagline, { color: subtle }]} numberOfLines={newerGame ? 3 : 1}>
            {legacyGame ? t('game.legacy') : newerGame ? t('play.update_app') : attachment.tagline}
          </Text>
        </View>
      </View>
      {legacyGame || newerGame ? null : (
      <Pressable
        style={[
          styles.gamePlay,
          mine ? { backgroundColor: ink.fill } : { backgroundColor: ink.accent },
        ]}
        onPress={onPlay}
        disabled={!onPlay}
        accessibilityRole="button"
        accessibilityLabel={t('chat.game_play')}
      >
        <Ionicons name="play" size={14} color={mine ? ink.text : ink.onAccent} />
        <Text style={[styles.gamePlayText, { color: mine ? ink.text : ink.onAccent }]}>{t('chat.game_play')}</Text>
      </Pressable>
      )}
    </View>
  );
}

function CustomWinkCard({
  attachment,
  mine,
  ink,
  onPlay,
  onLongPress,
}: {
  attachment: Extract<MessageAttachment, { kind: 'wink' }>;
  mine: boolean;
  ink: BubbleInk;
  onPlay?: () => void;
  onLongPress?: () => void;
}) {
  const custom = attachment.custom!;
  const state = useCacheState(mediaIdFromURL(custom.url) ?? undefined);
  // Gone from the server (delivered and swept, or refused for its size) and
  // not on this phone: there is nothing left to play.
  const gone = !attachment.localUri && state.status === 'failed' && state.reason !== 'network';
  const icon = isVideoWink(custom.mime) ? 'videocam' : custom.mime === 'image/gif' ? 'film-outline' : 'image';
  const name = custom.name || t('chat.wink_custom');
  return (
    <View style={styles.card}>
      <View style={styles.gameRow}>
        <View style={[styles.winkTile, { backgroundColor: `${Palette.accent.purple}33` }]}>
          <Ionicons name={icon} size={26} color={Palette.accent.purple} />
        </View>
        <View style={styles.gameText}>
          <Text style={[styles.gameLabel, { color: ink.soft }]}>{t('chat.wink_label')}</Text>
          <Text style={[styles.gameName, { color: ink.text }]} numberOfLines={1}>
            {name}
          </Text>
          {gone ? (
            <Text style={[styles.gameTagline, { color: ink.soft }]} numberOfLines={2}>
              {t('chat.wink_unavailable')}
            </Text>
          ) : null}
        </View>
      </View>
      {gone ? null : (
        <Pressable
          style={({ pressed }) => [
            styles.gamePlay,
            mine ? { backgroundColor: ink.fill } : { backgroundColor: ink.accent },
            pressed && { opacity: 0.75 },
          ]}
          onPress={onPlay}
          onLongPress={onLongPress}
          disabled={!onPlay || state.status === 'downloading'}
          accessibilityRole="button"
          accessibilityLabel={`${t('chat.wink_replay')}: ${name}`}
        >
          {state.status === 'downloading' ? (
            <ActivityIndicator size="small" color={mine ? ink.text : ink.onAccent} />
          ) : (
            <Ionicons name="play" size={14} color={mine ? ink.text : ink.onAccent} />
          )}
          <Text style={[styles.gamePlayText, { color: mine ? ink.text : ink.onAccent }]}>{t('chat.wink_replay')}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { minWidth: 234, gap: Spacing.xs },

  // Wink
  winkTile: {
    width: 52,
    height: 52,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  winkEmoji: { fontSize: 32, lineHeight: 40 },

  // Document
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minWidth: 230,
    paddingVertical: 2,
  },
  docIcon: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docText: { flex: 1, gap: 2 },
  docName: { ...Typography.label },
  docMeta: { ...Typography.micro },

  // Location
  locText: { gap: 2, paddingHorizontal: 2, paddingTop: Spacing.xs },
  locPlace: { ...Typography.label },
  locAddress: { ...Typography.micro, lineHeight: 15 },
  liveBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  liveDot: { width: 7, height: 7, borderRadius: Radii.pill, backgroundColor: '#FFFFFF' },
  liveBadgeText: { ...Typography.micro, color: '#FFFFFF', fontWeight: '700', letterSpacing: 0.5 },
  stopButton: {
    alignSelf: 'flex-start',
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  stopText: { ...Typography.micro, fontWeight: '700' },

  // Sticker — sits inside the bubble with transparent background; the bubble
  // wrapping is invisible because we strip its padding/bg in Bubble itself.
  stickerWrap: { alignItems: 'flex-start', position: 'relative' },
  sticker: { backgroundColor: 'transparent' },

  // Contact
  contactRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 2 },
  contactAvatar: { width: 46, height: 46, borderRadius: Radii.pill },
  contactInitial: { alignItems: 'center', justifyContent: 'center' },
  contactInitialText: { ...Typography.body, fontWeight: '700' },
  contactText: { flex: 1, gap: 2 },
  contactName: { ...Typography.label },
  contactDetail: { ...Typography.micro },
  contactDivider: { height: StyleSheet.hairlineWidth, marginVertical: 2 },
  contactAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 4,
  },
  contactActionText: { ...Typography.label },

  // Poll
  pollLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pollLabel: {
    ...Typography.micro,
    fontWeight: '700',
  },
  pollQuestion: { ...Typography.caption, fontWeight: '700', lineHeight: 19 },
  pollOptions: { gap: 6, marginTop: 2 },
  pollOption: {
    minHeight: 38,
    borderRadius: Radii.sm,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  pollFill: { ...StyleSheet.absoluteFillObject, borderRadius: Radii.sm },
  pollOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 7,
  },
  pollRadio: {
    width: 18,
    height: 18,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pollOptionText: { ...Typography.caption, flex: 1 },
  pollOptionPct: { ...Typography.micro, fontWeight: '700' },
  pollTotal: { ...Typography.micro, marginTop: 2 },

  // Event
  eventRow: { flexDirection: 'row', gap: Spacing.sm, paddingVertical: 2 },
  calBlock: {
    width: 48,
    borderRadius: Radii.md,
    overflow: 'hidden',
    alignItems: 'center',
  },
  calTop: { width: '100%', alignItems: 'center', paddingVertical: 3 },
  calMonth: { ...Typography.micro, fontWeight: '800', fontSize: 11, lineHeight: 14 },
  calDay: { ...Typography.h3, fontWeight: '800', paddingVertical: 4 },
  eventText: { flex: 1, gap: 2 },
  eventLabel: {
    ...Typography.micro,
    fontWeight: '700',
  },
  eventTitle: { ...Typography.caption, fontWeight: '700', lineHeight: 19 },
  eventMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  eventMeta: { ...Typography.micro },

  // Game
  gameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  gameTile: {
    width: 52,
    height: 52,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gameText: { flex: 1, gap: 1 },
  gameLabel: {
    ...Typography.micro,
    fontWeight: '700',
  },
  gameName: { ...Typography.label },
  gameTagline: { ...Typography.micro },
  gamePlay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    marginTop: 2,
  },
  gamePlayText: { ...Typography.label },
});

/**
 * Document row: shows size before anything is fetched, downloads on tap,
 * then hands the file to whatever app can open it.
 *
 * Rendering documents in-app would need a viewer per format; handing off to
 * the system covers every type the phone already knows, which is what other
 * messengers do for anything that is not a PDF.
 */
function DocumentRow({
  attachment,
  ink,
  onLongPress,
}: {
  attachment: Extract<MessageAttachment, { kind: 'document' }>;
  ink: BubbleInk;
  onLongPress?: () => void;
}) {
  const color = extColor(attachment.ext);
  const id = attachment.url ? mediaIdFromURL(attachment.url) : null;
  const state = useCacheState(id ?? undefined);

  const open = async () => {
    // One that never left this phone is opened where it is.
    const here = attachment.url?.startsWith('file:') ? attachment.url : null;
    if (!id && !here) return;
    const uri =
      here ??
      (state.status === 'ready'
        ? state.uri
        : await ensureLocal(id!, { key: attachment.key, mime: attachment.mime }));
    if (!uri) return;
    try {
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: attachment.mime, UTI: attachment.mime });
      }
    } catch {
      /* user dismissed the sheet */
    }
  };

  const icon =
    state.status === 'downloading'
      ? 'ellipsis-horizontal'
      : state.status === 'ready'
        ? 'open-outline'
        : 'arrow-down-circle';

  return (
    <Pressable
      onPress={open}
      onLongPress={onLongPress}
      delayLongPress={260}
      style={styles.docRow}
    >
      <View style={[styles.docIcon, { backgroundColor: color }]}>
        <Ionicons name="document-text" size={22} color={BubbleColors.onMedia} />
      </View>
      <View style={styles.docText}>
        <Text style={[styles.docName, { color: ink.text }]} numberOfLines={2}>
          {attachment.name}
        </Text>
        <Text style={[styles.docMeta, { color: ink.soft }]} numberOfLines={1}>
          {[attachment.sizeLabel, attachment.ext?.toUpperCase(), state.status === 'ready' ? t('media.open') : '']
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
      {state.status === 'downloading' ? (
        <ActivityIndicator size="small" color={ink.accent} />
      ) : (
        <Ionicons name={icon} size={22} color={ink.accent} />
      )}
    </Pressable>
  );
}

/**
 * A place in a chat: a map, where it is, and for a live share how long it runs.
 *
 * Tapping opens the platform's own map app, so directions and street view are
 * one tap away and none of that is rebuilt here. A live share the person is
 * running themselves carries the way to stop it, because the button is wanted
 * exactly where the share is.
 */
function LocationCard({
  attachment,
  messageId,
  tint,
  subtle,
  onLongPress,
  onStopLive,
}: {
  attachment: Extract<MessageAttachment, { kind: 'location' }>;
  messageId?: string;
  tint: string;
  subtle: string;
  onLongPress?: () => void;
  onStopLive?: () => void;
}) {
  const { colors } = useTheme();
  const now = useMinuteClock();
  const shares = useLiveShares();

  const point = isValidPosition(attachment) ? { lat: attachment.lat, lng: attachment.lng } : null;
  const state = liveState(attachment, now);
  const running = !!messageId && Object.values(shares).some((s) => String(s.messageId) === messageId);

  const status =
    state === 'ended'
      ? t('location.live_ended')
      : state === 'live' || state === 'stale'
        ? state === 'stale'
          ? t('location.live_updated', { minutes: Math.max(1, minutesAgo(attachment.updatedAt, now)) })
          : attachment.expiresAt
            ? t('location.live_left', { minutes: minutesLeft(attachment.expiresAt, now) ?? 0 })
            : t('location.live_until_off')
        : null;

  const open = () => {
    if (!point) return;
    void Linking.openURL(mapsUrl(point, attachment.place, Platform.OS)).catch(() => {});
  };

  return (
    <Pressable
      onPress={open}
      onLongPress={onLongPress}
      disabled={!point}
      accessibilityRole="button"
      accessibilityLabel={`${attachment.place}. ${attachment.address}. ${t('location.open_in_maps')}`}
      style={styles.card}
    >
      {point ? (
        <LocationMap point={point} height={150}>
          {state === 'live' || state === 'stale' ? (
            <View style={[styles.liveBadge, { backgroundColor: state === 'live' ? colors.danger : colors.textMuted }]}>
              <View style={styles.liveDot} />
              <Text style={styles.liveBadgeText}>{t('location.live_badge')}</Text>
            </View>
          ) : null}
        </LocationMap>
      ) : null}
      <View style={styles.locText}>
        <Text style={[styles.locPlace, { color: tint }]} numberOfLines={1}>
          {attachment.place}
        </Text>
        <Text style={[styles.locAddress, { color: subtle }]} numberOfLines={2}>
          {attachment.address}
        </Text>
        {status ? (
          <Text style={[styles.locAddress, { color: subtle }]} numberOfLines={1}>
            {status}
          </Text>
        ) : null}
        {running && state !== 'ended' && onStopLive ? (
          <Pressable
            onPress={onStopLive}
            hitSlop={8}
            accessibilityRole="button"
            style={[styles.stopButton, { backgroundColor: colors.danger }]}
          >
            <Text style={[styles.stopText, { color: colors.onPrimary }]}>{t('location.stop')}</Text>
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Re-renders once a minute, which is as fine as a countdown in minutes needs. */
function useMinuteClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(tick);
  }, []);
  return now;
}
