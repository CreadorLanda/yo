import Ionicons from '@expo/vector-icons/Ionicons';
import {
  RecordingPresets,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  useAudioRecorder,
} from 'expo-audio';
import { BlurView } from 'expo-blur';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { allowScreenCaptureAsync, preventScreenCaptureAsync } from 'expo-screen-capture';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  AppState,
  Dimensions,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
  type ViewToken,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { renderFormatted } from '@/components/formatted-text';
import { setAppAudioMode } from '@/data/audio-mode';
import { useHoldCapture } from '@/data/capture-hold';
import { eraseAt, insertAt } from '@/data/composer-emoji';
import { loadEmojiRecents } from '@/data/emoji-recents';
import { wrapSelection } from '@/data/formatting';
import { AttachmentBubble } from '@/components/chat/attachment-bubbles';
import { DayPill } from '@/components/chat/day-pill';
import { MessageMeta, metaParts } from '@/components/chat/message-meta';
import { REACTION_OVERLAP, ReactionPills } from '@/components/chat/reaction-pills';
import { ReplyQuote } from '@/components/chat/reply-quote';
import { VoiceMessage } from '@/components/chat/voice-message';
import { MediaEditor, type EditorAsset, type EditorResult } from '@/components/chat/media-editor';
import { AnimatedWallpaper } from '@/components/chat/animated-wallpaper';
import { Avatar } from '@/components/ui/avatar';
import { GlassSurface } from '@/components/ui/glass-surface';
import { KEEP_KEYBOARD, Modal, closeKeyboard } from '@/components/ui/keyboard-away';
import { openKeyboard } from '@/components/ui/open-keyboard';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text, TextInput, type TextInputHandle } from '@/components/ui/text';
import { answeringOf, barOf, sendOf } from '@/data/chat-wears';
import { withAlpha, isLiquidLayout } from '@/data/theme-model';
import { appAlert } from '@/data/dialog-store';
import { recordingStart } from '@/data/voice-record-start';
import { ApiError } from '@/data/api/client';
import { CALL_ACTIONS } from '@/data/call-actions';
import { filterChatMessages, type ChatSearchFilter } from '@/data/chat-search';
import { AppIcon } from '@/components/ui/app-icon';
import { CachedImage, Still } from '@/components/ui/cached-image';
import { ForwardPicker } from '@/components/chat/forward-picker';
import { forwardAll } from '@/data/forward';
import { copyText, forwardBody } from '@/data/forward-body';
import { FORWARD_MAX_TARGETS } from '@/data/forward-targets';
import type { GifHit } from '@/data/gif/klipy';
import { gifMedia, isGifLink, type GifLink } from '@/data/gif/link';
import { gifFileUri, keepGif, type MyGif } from '@/data/gif/my-gifs';
import { readGif, type GifFile } from '@/data/gif/read-gif';
import { GifTooBig, preparePicked } from '@/data/picked-photo';
import { MediaViewer, photoKey, type ViewerItem } from '@/components/chat/media-viewer';
import { ViewOnceViewer } from '@/components/chat/view-once-viewer';
import { MessageInfoSheet } from '@/components/chat/message-info';
import { AttachPanel } from '@/components/chat/attach-panel';
import { DockPages, type DockPage } from '@/components/chat/dock-pages';
import { EmojiPage, TrayHead, TrayPages, type Tray } from '@/components/chat/emoji-tray';
import { GifPage } from '@/components/chat/gif-page';
import { AwayOnTap, FIELD_ID, KeyboardLift, THREAD_DRAG, useDock } from '@/components/chat/keyboard-lift';
import { KeyboardGlyph, SwapIcon } from '@/components/chat/swap-icon';
import { OneByOne, Unfold, cornerOf, useMenuMotion } from '@/components/chat/menu-motion';
import { SendEntrance, useThreadSlide } from '@/components/chat/send-entrance';
import { StickerPicker } from '@/components/chat/sticker-picker';
import { encodeStickerContent, stickerMediaIds } from '@/data/sticker-audio';
import { StoryReplyQuote } from '@/components/chat/story-reply-quote';
import { ensureStory } from '@/data/story-store';
import { AttachmentComposer } from '@/components/chat/attachment-composer';
import { NudgeRow } from '@/components/chat/nudge-row';
import { CustomWinkOverlay, type LocalWink } from '@/components/chat/custom-wink-overlay';
import { WinkOverlay } from '@/components/chat/wink-overlay';
import {
  CUSTOM_WINK_MAX_BYTES,
  WINK_COOLDOWN_MS,
  customWinkBody,
  type CustomWinkRef,
  type SavedWink,
} from '@/data/custom-wink';
import { winkFileUri } from '@/data/custom-wink-store';
import {
  isFreshEffect,
  nextWinkToPlay,
  nudgeCooldownLeft,
  SHAKE_STEP_MS,
  SHAKE_STEPS,
  type WinkId,
  type WinkPlay,
} from '@/data/msn-fun';
import { phoneIsSilent } from '@/data/wink-sound';
import { bootstrapWinkPrefs, getWinkAutoplay, markWinksPlayed, wasWinkPlayed } from '@/data/wink-prefs';
import { playNudgeFeedback } from '@/data/nudge-feedback';
import { Pop } from '@/components/motion/pop';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import {
  GameRoom,
  type GameChatMessage,
  type GamePlayer,
} from '@/components/game/game-room';
import { BOWLING_ID, extractMatchEvents, type MatchEvent } from '@/data/bowling/match';
import { clearGameBridge, setGameBridge } from '@/data/game-bridge';
import { extractGamePayloads, isHiddenGameEvent, MAX_ROUNDS, type GameMessagePayload } from '@/data/game';
import { EmptyState } from '@/components/ui/empty-state';
import { StateTransition } from '@/components/ui/state-transition';
import { BubbleColors, Fonts, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { applyPresence, getCachedChat, markChatRead, refreshChats, upsertChat, useChat } from '@/data/chat-store';
import type { StickerDTO } from '@/data/api/stickers';
import { bootstrapStickers, createStickerFromImage, noteStickerUsed, refreshStickerPacks, useStickerPacks } from '@/data/sticker-store';
import { StickerPrepareError } from '@/data/sticker-from-image';
import { removeSticker, saveSticker } from '@/data/api/stickers';
import { showToast } from '@/data/toast-store';
import { MAX_REACTIONS_PER_ITEM } from '@/data/reactions';
import { refreshGroup, useGroup } from '@/data/group-store';
import { groupEventTargetName, groupMemberRemovalLabel } from '@/data/group-membership-policy';
import { openInApp, prepareLink } from '@/data/browser';
import {
  encodeTextBody,
  MAX_REPLY_QUOTES,
  firstLink,
  textOfBody,
  type LinkPreview,
  type StoryReplyRef,
} from '@/data/link-preview';
import { fetchLinkPreview } from '@/data/link-preview-fetch';
import { DraftLinkPreview, LinkPreviewCard } from '@/components/chat/link-preview-card';
import { CreationLinkCard } from '@/components/chat/creation-link-card';
import { GroupInviteCard } from '@/components/chat/group-invite-card';
import { findOfficialLink } from '@/data/link-policy';
import { BotBadge } from '@/components/bots/bot-badge';
import { CommandPopover } from '@/components/bots/command-popover';
import { CommandSheet } from '@/components/bots/command-sheet';
import { ModEffects } from '@/components/mods/effects';
import { glyph } from '@/components/mods/glyph';
import { ModsInChat, useDrawnByMod } from '@/components/mods/in-chat';
import { ModMessage } from '@/components/mods/mod-message';
import { useChatMods } from '@/components/mods/use-chat-mods';
import { InteractiveMessage, type InteractMember, type InteractValues } from '@/components/bots/interactive-message';
import { sendInteraction } from '@/data/bot-interactions';
import { buildInvocation, isAmbiguous, matchCommands, typedCommand, type ChatCommand } from '@/data/bot-commands';
import { chatCommands, invalidateChatBots } from '@/data/bot-store';
import {
  encodeMediaContent,
  mediaFileURL,
  uploadEncryptedMedia,
} from '@/data/api/media';
import {
  acceptChat,
  addReaction,
  blockChat,
  createChat,
  deleteMessage as apiDeleteMessage,
  editMessage as apiEditMessage,
  hideMessages,
  listMessages,
  openLimitedMessage,
  setDisappearing,
  DISAPPEAR_OPTIONS,
  votePoll,
  type PollTally,
  markRead,
  postReceipts,
  removeReaction,
  sendMessage as apiSendMessage,
  setMessageStarred,
  setTyping as apiSetTyping,
  type ChatDTO,
  type MessageDTO,
  type RealtimeEvent,
  type ReactionDTO,
} from '@/data/api/messages';
import { displayChatName } from '@/data/chat-identity';
import {
  type ChatPreview,
  type MediaAttachment,
  type Message,
  type MessageAttachment,
} from '@/data/mock';
import {
  collapseReactions,
  decryptMessageContent,
  mapApiMessage,
  STICKER_BUBBLE_SIZE,
  formatMsgTime,
  serverMessageId,
} from '@/data/message-map';
import { appendLinked, linkReplies, quotesOf } from '@/data/reply-link';
import { quoteOf, replyIcon, replySnippet } from '@/data/reply-preview';
import {
  groupThread,
  mediaBox,
  metaWidth,
  soloEmoji,
  soloEmojiSize,
  timeFitsInline,
  timeSpacer,
  type ThreadMessage as GroupedMessage,
} from '@/data/bubble-layout';
import { bubbleInk } from '@/data/bubble-ink';
import { personColor } from '@/data/person-color';
import { ensureLocal, mediaIdFromURL } from '@/data/media-cache';
import {
  deleteCachedMessage,
  listPendingSends,
  loadCachedMessages,
  loadCachedMessagesBefore,
  markCachedMessageOpened,
  removeCachedMessages,
  saveCachedMessages,
  setCachedExpiry,
  trimCachedChat,
} from '@/data/db/messages';
import { useActiveCall } from '@/data/active-call';
import {
  expiredIds,
  fetchWithGapFill,
  mergeThread,
  nextExpiryAt,
  reusableBody,
  sameThread,
  staleCachedIds,
  PENDING_TEXT,
} from '@/data/message-sync';
import { keepRealtime } from '@/data/realtime-socket';
import { peekThread, rememberThread } from '@/data/thread-cache';
import { useOpenedOnce, useStableCallback } from '@/hooks/use-stable-callback';
import { LiveLocationError, startLiveShare, stopLiveShare } from '@/data/live-location';
import { landSent, rowKey } from '@/data/land-sent';
import { jobBubble, landed, waitingBubble } from '@/data/waiting-bubble';
import type { Wear } from '@/data/lens/look';
import { discardSend, queueMediaMessage, queueTextMessage, retrySend, subscribeOutbox } from '@/data/outbox';
import { putBack, withoutMessages } from '@/data/message-delete';
import type { MediaJob } from '@/data/outbox-media';
import {
  decryptFromPeer,
  E2EEUnavailable,
  encryptForGroup,
  encryptForPeerOrFail,
  ensureKeysPublished,
  ensurePeerIdentityCurrent,
  groupEpoch,
  invalidateGroupEpoch,
  isGroupEnvelope,
  offerOwnKey,
  syncGroupKeys,
} from '@/data/crypto';
import { MemberSheet } from '@/components/mentions/member-sheet';
import { MentionPopover } from '@/components/mentions/mention-popover';
import { memberActions, type MemberAction } from '@/data/member-actions';
import {
  activeMention,
  EVERYONE_HANDLES,
  everyoneSuggestion,
  afterMention,
  insertMention,
  matchMentionables,
  mentionsMe,
  type Mentionable,
} from '@/data/mentions';
import { mentionsInPage } from '@/data/activity-entries';
import { markMissedCallsRead, recordMentionActivity } from '@/data/activity-store';
import { acknowledgeKnownMissedCalls, useUnreadMissedInChat } from '@/data/call-missed-store';
import { clearMentions } from '@/data/mention-store';
import { CallRow } from '@/components/chat/call-row';
import { callHistory, type CallLogEntry } from '@/data/api/calls';
import { getOpenChat, setOpenChat } from '@/data/notification-builder';
import { createReadGate } from '@/data/read-gate';
import { noteDelivered } from '@/data/delivery-ack';
import { applyReceipt } from '@/data/receipts';
import { lastSeenWhen } from '@/data/last-seen';
import { reportE2EEBlocked } from '@/data/e2ee-blocked';
import { getGroup, removeGroupMember, setGroupMemberRole, type GroupMemberDTO } from '@/data/api/groups';
import { bootstrapChatPrefs, chatPrefsReady, useChatPrefs } from '@/data/chat-prefs';
import { canOpenChat } from '@/data/chat-lock-policy';
import { unlockWithCode, useRevealedChats } from '@/data/chat-lock';
import { bubbleRadii } from '@/data/theme-store';
import { useSpot, type ZoomOpen } from '@/hooks/use-zoom-from';
import { useTheme } from '@/hooks/use-theme';
import { useCurrentUser } from '@/data/auth-store';
import { handleCallEvent, subscribeToCallEnded } from '@/data/incoming-call';
import { handleLiveEvent } from '@/data/live-store';
import { gamesDoor, roomAbove, sendsCard } from '@/data/games-door';
import { peopleIn } from '@/data/play-list';
import { gameNameKey, gameWord, readGameId } from '@/data/play-model';
import { webPlayOf, type WebPlay } from '@/data/web-games/model';
import { webGame } from '@/data/web-games/store';
import { GAME_FLAT } from '@/data/play-theme';
import type { GameId } from '@/data/api/play';
import { RECEDES } from '@/components/play/games-corner';
import { NoContactBanner } from '@/components/chat/no-contact-banner';
import { ChatGames, useThreadWatch, type ChatGamesHandle } from '@/components/chat/chat-games';
import { SealedMessagesBanner } from '@/components/chat/sealed-messages-banner';
import { EmojiGrid } from '@/components/ui/emoji-grid';
import { SheetModal } from '@/components/ui/sheet';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { VerificationBadge, badgeKind } from '@/components/ui/verification-badge';
import { handleNoContactEvent, useNoContact } from '@/data/no-contact';
import { hearShared, syncShared } from '@/data/mods/crew';
import { setInSight } from '@/data/mods/in-sight';
import type { ModRef } from '@/data/mods/message';
import { getLocale, t } from '@/i18n';

const CHAT_REACTIONS = ['❤️', '👍', '😂', '😮', '😢', '🙏'];
const REACTION_BAR_HEIGHT = 56;
const MENU_ITEM_HEIGHT = 48;
/** What mods add to the menu of a message: it has to stay a menu that fits. */
const MOD_ACTIONS_MOST = 3;
const MENU_GAP = 10;
const REPLY_THRESHOLD = 56;
const LOCK_THRESHOLD = 78;
const CANCEL_THRESHOLD = 96;

/**
 * Message type sent for each rich attachment. The schema has accepted
 * these since the first messages migration; nothing was ever sending them.
 */
const ATTACHMENT_WIRE_TYPE: Record<string, string | undefined> = {
  location: 'location',
  contact: 'contact',
  poll: 'poll',
  event: 'event',
  sticker: 'sticker',
  game: 'game', // two-truths; server schema accepts it (migration 0033)
  wink: 'wink', // #126, migration 0098
  nudge: 'nudge', // #126, migration 0098
};

/**
 * When this phone last sent a nudge, per chat (#126). Module-level so leaving
 * the conversation and coming back does not reset the button's rest.
 */
const lastNudgeAt = new Map<string, number>();
/** When this phone last sent a wink to each chat (#680), to say how long to wait. */
const lastWinkAt = new Map<string, number>();

/** Emojis or stickers: whichever was open last, in the next conversation too. */
let lastTray: Tray = 'emojis';

/** What was picked, and what it is when it moves. */
type PickedAsset = ImagePicker.ImagePickerAsset & { gif?: GifFile };

/**
 * Turn whatever was thrown into something reportable.
 *
 * Media sends were failing before any network call and the catch blocks
 * discarded the reason, so the only symptom was a bubble that disappeared.
 */
/**
 * Does this body have to be decrypted before it can be mapped?
 *
 * Both call sites tested `startsWith('soc1.')`, which silently excluded group
 * envelopes — they carry the `soc1g.` prefix, so a group message would have
 * been mapped straight from its ciphertext.
 */
/** Messages read per open. Disk is asked for twice this to judge what went stale. */
const HISTORY_PAGE = 50;

function needsDecrypt(content?: string | null): boolean {
  return !!content && (content.startsWith('soc1.') || isGroupEnvelope(content));
}

function formatDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

type ReactionEntry = { emoji: string; count: number; mine: boolean };

const NO_REACTIONS: ReactionEntry[] = [];

/** The header is the same height in every chat: measured once, it costs no redraw. */
let lastHeaderH = 0;

type MenuTarget = {
  msg: GroupedMessage;
  rect: { x: number; y: number; width: number; height: number };
  mine: boolean;
};

/** Written as the server's will be, so the bubble does not change when it answers. */
const nowTime = () => formatMsgTime(new Date().toISOString());

/**
 * Hops after which a message reads as "forwarded many times".
 *
 * Matches the threshold people already know from other messengers. The exact
 * number is arbitrary; what matters is that there is a point where the label
 * stops being neutral and starts being a warning.
 */
const FORWARD_MANY = 5;

const readGate = createReadGate(
  () => AppState.currentState === 'active',
  (chatId, messageId) => {
    // Once the server has it, the list's badge goes too. Opening the chat
    // clears it at once, but the list fetched on the way in can land after
    // that with the count from before the read, and put it back.
    markRead(chatId, messageId)
      .then(() => markChatRead(chatId))
      .catch(() => {});
    postReceipts(chatId, [messageId], 'read').catch(() => {});
  },
);

/**
 * Open a page of messages, oldest first. Sequential, not Promise.all.
 * Decryption is not independent per message: the first envelope carrying a
 * handshake is what creates the session the rest need. Run in parallel, every
 * message races that one and loses, so an entire thread comes back
 * undecryptable even though the material to read it was right there.
 */
async function decryptOrdered(
  ordered: MessageDTO[],
  cachedById: Map<number, MessageDTO>,
  meId: string,
  peerId: string | undefined,
  mentionsIn: (text: string) => string[],
): Promise<{ dto: MessageDTO; body: string; msg: Message }[]> {
  const decrypted: { dto: MessageDTO; body: string; msg: Message }[] = [];
  const openOne = async (m: MessageDTO): Promise<{ dto: MessageDTO; body: string; msg: Message }> => {
    // Already opened once: the page is only here for what changed around
    // it (receipts, reactions), so the body comes from disk and only new
    // or edited messages pay for a decrypt.
    const known = reusableBody(m, cachedById.get(m.id));
    if (known != null) {
      const plainDTO = { ...m, content: known };
      const mapped = mapApiMessage(plainDTO, meId);
      const mentions = mentionsIn(textOfBody(known));
      return { dto: plainDTO, body: known, msg: mentions.length > 0 ? { ...mapped, mentions } : mapped };
    }
    const base = mapApiMessage(m, meId);
    if (base.text === PENDING_TEXT || needsDecrypt(m.content)) {
      const plain = await decryptMessageContent(m, meId, peerId);
      // Re-map from the decrypted body rather than patching `text`.
      // The cache replays mapApiMessage over exactly this plaintext,
      // so mapping it any other way here would make a reloaded
      // thread render differently from a freshly fetched one — and
      // an encrypted media envelope would surface as raw JSON.
      const plainDTO = { ...m, content: plain };
      const mapped = mapApiMessage(plainDTO, meId);
      return { dto: plainDTO, body: plain, msg: { ...mapped, mentions: mentionsIn(textOfBody(plain)) } };
    }
    return { dto: m, body: m.content, msg: base };
  };
  for (const m of ordered) {
    try {
      decrypted.push(await openOne(m));
    } catch (err) {
      // One message that cannot be read must not cost the whole thread. It
      // used to: the load failed, was swallowed as "offline", and the chat
      // opened empty but for what arrived afterwards over the socket.
      console.warn('[chat] could not open message', m.id, err);
      const sealed = { ...m, content: '[encrypted]' };
      try {
        decrypted.push({ dto: m, body: sealed.content, msg: mapApiMessage(sealed, meId) });
      } catch {
        // Not even its outline maps: leave it out rather than lose the rest.
      }
    }
  }

  return decrypted;
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string; game?: string }>();
  const chatPrefs = useChatPrefs(id);
  const revealed = useRevealedChats();
  const [prefsReady, setPrefsReady] = useState(chatPrefsReady);
  const [prefsFailed, setPrefsFailed] = useState(false);

  useEffect(() => {
    if (prefsReady) return;
    let cancelled = false;
    void bootstrapChatPrefs().then((ok) => {
      if (cancelled) return;
      setPrefsReady(ok);
      setPrefsFailed(!ok);
    });
    return () => {
      cancelled = true;
    };
  }, [prefsReady]);

  if (!prefsReady) {
    if (prefsFailed) return <ChatLockUnavailable onBack={() => router.replace('/(tabs)')} />;
    return <SafeAreaView style={styles.safe} />;
  }

  const lockedIds = chatPrefs.locked ? new Set([id]) : new Set<string>();
  if (!canOpenChat(id, lockedIds, revealed)) return <ChatLockGate chatId={id} />;
  return <ChatScreenContent />;
}

function ChatLockGate({ chatId }: { chatId: string }) {
  const { colors } = useTheme();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrongCode, setWrongCode] = useState(false);

  const unlock = async () => {
    setBusy(true);
    const ok = await unlockWithCode(code, [chatId]).catch(() => false);
    setBusy(false);
    if (ok) return;
    setCode('');
    setWrongCode(true);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.lockGate}>
        <Ionicons name="lock-closed-outline" size={36} color={colors.primary} />
        <Text style={[styles.lockGateTitle, { color: colors.text }]}>{t('chat_info.lock_enter_code')}</Text>
        <Text style={[styles.lockGateHint, { color: colors.textSecondary }]}>{t('chat_info.lock_code_hint')}</Text>
        <TextInput
          value={code}
          onChangeText={(value) => { setCode(value); setWrongCode(false); }}
          placeholder={t('chat_info.lock_code_placeholder')}
          placeholderTextColor={colors.textMuted}
          secureTextEntry
          keyboardType="number-pad"
          autoFocus
          style={[styles.lockGateInput, { color: colors.text, backgroundColor: colors.surfaceMuted }]}
          accessibilityLabel={t('chat_info.lock_enter_code')}
        />
        {wrongCode ? <Text style={[styles.lockGateError, { color: colors.danger }]}>{t('chat_info.lock_wrong_code')}</Text> : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => void unlock()}
          disabled={busy || !code.trim()}
          style={[styles.lockGateButton, { backgroundColor: colors.primary }, (busy || !code.trim()) && styles.disabled]}
        >
          <Text style={[styles.lockGateButtonText, { color: colors.onPrimary }]}>{t('common.confirm')}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.replace('/(tabs)')}>
          <Text style={[styles.lockGateCancel, { color: colors.textSecondary }]}>{t('common.cancel')}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function ChatLockUnavailable({ onBack }: { onBack: () => void }) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.lockGate}>
        <Text style={[styles.lockGateHint, { color: colors.textSecondary }]}>{t('chat_info.lock_storage_error')}</Text>
        <Pressable accessibilityRole="button" onPress={onBack}>
          <Text style={[styles.lockGateCancel, { color: colors.primary }]}>{t('common.cancel')}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function ChatScreenContent() {
  // `message` scrolls to that message once it is loaded: a mention opened
  // from the activity tab (#547).
  const { id, game: openGame, table: gameTable, message: focusMessage } = useLocalSearchParams<{
    id: string;
    game?: string;
    /** The table of that game, when it runs in a page. */
    table?: string;
    message?: string;
  }>();
  const chatPrefs = useChatPrefs(id);
  // This chat, not the list. Every refresh of the list used to redraw the whole
  // thread, and opening a chat triggers several of them.
  const apiChatInfo = useChat(id);
  // Undefined while the chat is still unknown — the distinction the load
  // effect depends on. A group has no single peer and must not wait for one
  // that never arrives.
  const chatType = apiChatInfo?.type;
useEffect(() => {
  void refreshChats({ archived: true });
}, []);

  const chat = useMemo<ChatPreview | undefined>(() => {
    if (!apiChatInfo) return undefined;
    return {
      id: apiChatInfo.id,
      name: (apiChatInfo.type === 'direct' && !apiChatInfo.is_self && chatPrefs.nickname) ||
        displayChatName(apiChatInfo, t('chats.saved_messages'), 'Chat'),
      username: apiChatInfo.peer_username
        ? `@${apiChatInfo.peer_username.replace(/^@/, '')}`
        : '',
      avatarUri: apiChatInfo.avatar_url ?? '',
      lastMessage: '',
      timestamp: '',
      unreadCount: apiChatInfo.unread_count,
      online: !!apiChatInfo.peer_online,
      isGroup: apiChatInfo.type === 'group',
      isPending: apiChatInfo.status === 'pending',
      isSelf: apiChatInfo.is_self,
      pinned: !!apiChatInfo.pinned_at,
      muted: !!apiChatInfo.muted_until,
    };
  }, [apiChatInfo, chatPrefs.nickname]);
  const isGroup = !!chat?.isGroup || apiChatInfo?.type === 'group';
  const group = useGroup(isGroup ? id : undefined);
  const mentionUser = useCurrentUser();
  const mentionIdentifiers = useMemo(() => {
    // A direct chat has two people to mention (#374).
    if (!isGroup) {
      return [apiChatInfo?.peer_username, mentionUser?.username]
        .map((u) => (u ?? '').replace(/^@/, ''))
        .filter(Boolean);
    }
    return [
      'admins',
      'moderators',
      // Drawn as a mention, like a name (#549).
      ...EVERYONE_HANDLES,
      ...(group?.members ?? []).map((member) => member.username.replace(/^@/, '')).filter(Boolean),
    ];
  }, [isGroup, group?.members, apiChatInfo?.peer_username, mentionUser?.username]);
  // Mentions of me in this group, for the activity tab: a push may never have
  // shown them, with notifications off or an iPhone that was asleep. In a ref,
  // or a new group title would load the thread again.
  const noteMentions = useRef<(page: { dto: MessageDTO; body: string }[]) => void>(() => {});
  useEffect(() => {
    noteMentions.current = (page) => {
      if (!id || !isGroup || !mentionUser) return;
      const read = getOpenChat() === id;
      for (const row of mentionsInPage({ id, title: apiChatInfo?.title ?? '' }, page, mentionUser)) {
        recordMentionActivity(row, read);
      }
    };
  });
  const mentionsIn = useCallback((text: string) => {
    const lower = text.toLowerCase();
    return mentionIdentifiers.filter((identifier) => lower.includes(`@${identifier.toLowerCase()}`));
  }, [mentionIdentifiers]);
  // From memory when it can be, so the first frame already has the thread.
  const [messages, setMessages] = useState<Message[]>(() => peekThread(id)?.messages ?? []);
  // Bumped when the realtime socket comes back after a gap: reloads the
  // latest page, so nothing sent meanwhile is missing (#544).
  const [resyncTick, setResyncTick] = useState(0);
  const [draft, setDraft] = useState('');
  // The card for the first link in the draft (#353), and the link whose card
  // the person dismissed, so it does not come back while they keep typing.
  const [draftPreview, setDraftPreview] = useState<{
    url: string;
    preview: LinkPreview | null;
    loading: boolean;
  } | null>(null);
  const [dismissedPreviewUrl, setDismissedPreviewUrl] = useState<string | null>(null);
  // Slash commands of the bots here (#324), and the one being filled in.
  const [commands, setCommands] = useState<ChatCommand[]>([]);
  const [activeCommand, setActiveCommand] = useState<ChatCommand | null>(null);
  const [searchMode, setSearchMode] = useState(false);
  const [query, setQuery] = useState('');
  const [searchFilter, setSearchFilter] = useState<ChatSearchFilter>('all');
  const [reactionsMap, setReactionsMap] = useState<Record<string, ReactionEntry[]>>(
    () => peekThread(id)?.reactions ?? {},
  );
  const [menuTarget, setMenuTarget] = useState<MenuTarget | null>(null);
  // What the next message answers, in the conversation's order (#377).
  const [replyTargets, setReplyTargets] = useState<Message[]>([]);
  // Only words can answer several messages at once. A photo or a voice note sent
  // meanwhile goes without a quote, and the quotes wait for the text.
  const replyTarget = replyTargets.length === 1 ? replyTargets[0] : null;
  const clearSingleReply = () => setReplyTargets((prev) => (prev.length > 1 ? prev : []));
  // What "+" and the stickers open in the keyboard's place.
  const dock = useDock();
  const [panel, setPanel] = useState<DockPage | null>(null);
  const [tray, setTray] = useState<Tray>(() => lastTray);
  // The last emojis used are known by the time they are asked for.
  useEffect(() => void loadEmojiRecents(), []);
  const { packs: stickerPacks } = useStickerPacks();
  const [viewerStart, setViewerStart] = useState<number | null>(null);
  const [infoMessageId, setInfoMessageId] = useState<number | null>(null);

  /**
   * Every photo and video in the thread, so the viewer can page through
   * them instead of showing only the one that was tapped.
   */
  const galleryItems = useMemo<ViewerItem[]>(
    () =>
      messages
        // Never a view-once: swiping to it here opened it as often as you
        // liked, without spending a view.
        .filter((m) => m.media && m.media.type !== 'audio' && !m.deletedAt && !m.viewOnce)
        .map((m) => ({
          id: m.id,
          uri: m.media!.uri,
          type: m.media!.type === 'video' ? 'video' : 'image',
          senderName: m.fromMe ? t('chat.you') : m.senderName || chat?.name,
          timestamp: m.timestamp,
          mediaKey: m.media!.key,
          mime: m.media!.mime,
        })),
    [messages, chat?.name],
  );
  const [editorAsset, setEditorAsset] = useState<EditorAsset | null>(null);
  const [editorMode, setEditorMode] = useState<'send' | 'sticker'>('send');
  /** Kept so the edited file can reuse the original asset's metadata. */
  const [pendingAsset, setPendingAsset] = useState<PickedAsset | null>(null);
  const [composeKind, setComposeKind] = useState<string | null>(null);

  // Nudges and winks (#126). A nudge shakes the whole screen, with a buzz and
  // a sound; a wink plays over the thread. Both only for what has just
  // arrived: history never shakes anything.
  const reduceMotion = useReduceMotion();
  const shakeX = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shakeX.value }] }));
  const [activeWink, setActiveWink] = useState<{ id: WinkId; key: number; announce?: string } | null>(null);
  // A wink someone made (#680) plays in its own overlay, from its file here.
  const [activeCustomWink, setActiveCustomWink] = useState<
    { wink: LocalWink; key: number; soundOn: boolean; announce?: string } | null
  >(null);
  const [freshNudgeId, setFreshNudgeId] = useState<string | null>(null);
  const shakeScreen = useCallback(() => {
    if (reduceMotion) return;
    shakeX.value = withSequence(...SHAKE_STEPS.map((x) => withTiming(x, { duration: SHAKE_STEP_MS })));
  }, [reduceMotion, shakeX]);
  const playWink = useCallback((wink: WinkId, announce?: string) => {
    setActiveWink((prev) => ({ id: wink, key: (prev?.key ?? 0) + 1, announce }));
  }, []);
  const endWink = useCallback(() => setActiveWink(null), []);
  const endCustomWink = useCallback(() => setActiveCustomWink(null), []);
  /**
   * Play a made wink (#680): its file is fetched and opened first, unless this
   * phone already has it (the sender's does). A file larger than a wink may be
   * is never kept or played, whatever the other phone sent.
   */
  const playCustomWink = useCallback(async (ref: CustomWinkRef, localUri?: string, announce?: string) => {
    let uri = localUri ?? null;
    if (!uri) {
      const mediaId = mediaIdFromURL(ref.url);
      if (!mediaId) return;
      uri = await ensureLocal(mediaId, {
        key: { key: ref.key, nonce: ref.nonce },
        mime: ref.mime,
        maxBytes: CUSTOM_WINK_MAX_BYTES,
      });
    }
    if (!uri) return;
    const silent = ref.mime === 'video/mp4' ? await phoneIsSilent() : true;
    const local: LocalWink = { uri, mime: ref.mime, w: ref.w, h: ref.h, ms: ref.ms };
    setActiveCustomWink((prev) => ({
      wink: local,
      key: (prev?.key ?? 0) + 1,
      soundOn: ref.mime === 'video/mp4' && silent === false,
      announce,
    }));
  }, []);
  const playAnyWink = useCallback(
    (play: WinkPlay & { localUri?: string }, announce?: string) => {
      if (play.custom) void playCustomWink(play.custom, play.localUri, announce);
      else playWink(play.wink, announce);
    },
    [playCustomWink, playWink],
  );
  // Read from inside the realtime handler, which outlives a render.
  const funRef = useRef({
    nudge: (_messageId: string, _from: string) => {},
    wink: (_wink: WinkPlay, _from: string) => {},
  });
  funRef.current = {
    nudge: (messageId, from) => {
      setFreshNudgeId(messageId);
      playNudgeFeedback();
      shakeScreen();
      AccessibilityInfo.announceForAccessibility(t('chat.nudge_received', { name: from || t('chat.nudge_someone') }));
    },
    wink: (wink, from) => playAnyWink(wink, from ? `${from}, ${t('chat.wink_label')}` : t('chat.wink_label')),
  };

  /** What has just come, for the mods (use-chat-mods.ts). */
  const hearInMods = useRef<ReturnType<typeof useChatMods>['heard']>(() => {});

  // A wink someone sent plays when it is read, not when it arrives: once its
  // row is on screen with the app in front. Until then it waits here, by
  // message id. Turned off in Settings, it never waits and never plays by
  // itself; "Play again" still works.
  const pendingWinks = useRef(new Map<string, { wink: WinkPlay; from: string }>());
  const visibleIds = useRef<string[]>([]);
  const playReadWinks = useRef(() => {});
  playReadWinks.current = () => {
    if (pendingWinks.current.size === 0 || AppState.currentState !== 'active') return;
    if (!getWinkAutoplay()) {
      pendingWinks.current.clear();
      return;
    }
    const kinds = new Map([...pendingWinks.current].map(([mid, p]) => [mid, p.wink] as const));
    const { play, seen } = nextWinkToPlay(visibleIds.current, kinds);
    if (!play) return;
    const from = pendingWinks.current.get(play.id)?.from ?? '';
    for (const mid of seen) pendingWinks.current.delete(mid);
    markWinksPlayed(seen);
    funRef.current.wink(play.wink, from);
  };
  const waitForRead = (msg: Message) => {
    if (msg.fromMe || msg.deletedAt || msg.attachment?.kind !== 'wink') return;
    if (!getWinkAutoplay() || wasWinkPlayed(msg.id) || !/^\d+$/.test(msg.id)) return;
    const a = msg.attachment;
    const play: WinkPlay | null = a.custom ? { custom: a.custom } : a.wink ? { wink: a.wink } : null;
    if (play) pendingWinks.current.set(msg.id, { wink: play, from: msg.senderName ?? '' });
  };
  useEffect(() => {
    void bootstrapWinkPrefs();
  }, []);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [forwardTargets, setForwardTargets] = useState<Message[]>([]);
  /** Some of what was chosen stays: the list of chats says so. */
  const [forwardSome, setForwardSome] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const selectionMode = selectedIds.size > 0;
  /** Peer typing from realtime backend. */
  // What the other person is doing, or null. Two states rather than a
  // boolean: holding the mic and typing look identical from here otherwise,
  // and they mean very different things to whoever is waiting.
  const [peerActivity, setPeerActivity] = useState<'typing' | 'recording' | null>(null);
  const peerTyping = peerActivity !== null;
  const peerTypingClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingSentRef = useRef(false);
  const currentUser = useCurrentUser();
  const meId = currentUser?.id;
  // Mentions (#374): where the cursor is, and the person whose card is open.
  const [composerCursor, setComposerCursor] = useState<number | null>(null);
  const [composerSelection, setComposerSelection] = useState<{ start: number; end: number } | null>(null);
  /** Puts other words in the field: the cursor goes where it is said, or to the end, and never stays where the old ones had it. */
  const write = (text: string, start: number | null = null, end = start) => {
    setDraft(text);
    setComposerSelection(start === null || end === null ? null : { start, end });
    setComposerCursor(end);
  };
  const [sheetPerson, setSheetPerson] = useState<Mentionable | null>(null);
  const { colors, isDark, chat: themeChrome, layout: themeLayout } = useTheme();
  const chrome = useMemo(() => {
    const wallpaper = chatPrefs.wallpaper;
    if (!wallpaper) return themeChrome;
    return {
      ...themeChrome,
      wallpaper: wallpaper.color ?? themeChrome.wallpaper,
      wallpaperImage: wallpaper.imageUri ?? '',
    };
  }, [chatPrefs.wallpaper, themeChrome]);
  const layout = useMemo(() => {
    const wallpaper = chatPrefs.wallpaper;
    if (!wallpaper) return themeLayout;
    return {
      ...themeLayout,
      wallpaperDim: wallpaper.dim,
      wallpaperBlur: wallpaper.blur,
      wallpaperAnimation: wallpaper.animation,
    };
  }, [chatPrefs.wallpaper, themeLayout]);

  const bar = useMemo(() => barOf(chrome, colors, layout), [chrome, colors, layout]);
  const sends = useMemo(() => sendOf(chrome, colors, layout), [chrome, colors, layout]);
  const answered = useMemo(() => answeringOf(chrome, colors), [chrome, colors]);
  const topInset = useSafeAreaInsets().top;
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [recordPhase, setRecordPhase] = useState<'idle' | 'recording' | 'locked'>('idle');
  // A live of mine still on the air must not hear it.
  useHoldCapture('microphone', recordPhase !== 'idle');
  // A voice message the other side can play only once (#498). Chosen while the
  // recording is locked, before sending; every recording starts without it.
  const [voiceOnce, setVoiceOnce] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const recordStartRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordPermRef = useRef(false);
  const [openedAt] = useState(() => Date.now());
  const listRef = useRef<FlatList<GroupedMessage>>(null);
  // Measured, not assumed — see the header block in the tree below.
  const [headerH, setHeaderHeight] = useState(lastHeaderH);
  // The composer floats over the thread, as the header does: the list runs
  // underneath and is padded by its measured height.
  const [composerH, setComposerH] = useState(0);
  const bottomInset = useSafeAreaInsets().bottom;
  const setHeaderH = useCallback((height: number) => {
    lastHeaderH = height;
    setHeaderHeight(height);
  }, []);
  const composerInputRef = useRef<TextInputHandle>(null);
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const recOriginX = useSharedValue(0);
  const recOriginY = useSharedValue(0);
  const recActive = useSharedValue(false);
  const recLocked = useSharedValue(false);
  const recCancelled = useSharedValue(false);
  const micScale = useSharedValue(1);
  const micHalo = useSharedValue(0);
  const recExit = useSharedValue(0);

  const micStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: dragX.value },
      { translateY: dragY.value },
      { scale: micScale.value },
    ],
  }));

  useEffect(() => {
    // The microphone is asked for by beginRecording, when someone goes to record.
    // Asking here put a system dialog over every chat that was merely opened.
    setAppAudioMode({ playsInSilentMode: true }).catch(() => {});
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Paint from disk. Separate from the network effect and keyed only on the
  // chat, so it runs once: cached bodies are already decrypted and need
  // nothing the peer would provide.
  useEffect(() => {
    if (!id || !meId) return;
    let cancelled = false;
    Promise.all([loadCachedMessages(id, HISTORY_PAGE), listPendingSends(id)])
      .then(([cached, pending]) => {
        // Seed only: if the network already painted, its result is newer.
        // Pending sends are the exception, since nothing else will ever
        // paint them: the server has never heard of them.
        if (cancelled || (cached.length === 0 && pending.length === 0)) return;
        // Quotes reconstructed here too: the cache stores the decrypted DTO,
        // which carries reply_to_id but no quoted text.
        const cachedMapped = cached.map((m) => mapApiMessage(m, meId));
        const pendingMapped: Message[] = pending.map((p) => {
          const replyToMsg = p.replyToId
            ? cachedMapped.find((m) => serverMessageId(m.id) === Number(p.replyToId))
            : undefined;
          return {
            ...waitingBubble(p),
            id: p.id,
            fromMe: true,
            timestamp: formatMsgTime(p.createdAt),
            status: p.status === 'failed' ? 'failed' : 'sending',
            replyTo: replyToMsg
              ? quoteOf(replyToMsg)
              : undefined,
          };
        });
        setMessages((prev) => {
          if (prev.length === 0) return linkReplies([...cachedMapped, ...pendingMapped]);
          const missing = pendingMapped.filter((p) => !prev.some((m) => m.id === p.id));
          return missing.length > 0 ? linkReplies([...prev, ...missing]) : prev;
        });
        setReactionsMap((prev) => {
          const next = { ...prev };
          for (const m of cached) {
            if (m.reactions?.length && !next[String(m.id)]) {
              next[String(m.id)] = collapseReactions(m.reactions, meId);
            }
          }
          return sameThread(Object.entries(prev), Object.entries(next)) ? prev : next;
        });
      })
      .catch((err) => {
        // Loud on purpose. Swallowing this is how a completely dead local
        // database looks exactly like a working one that happens to be
        // empty — every read falls through to the network and the only
        // symptom is that nothing is ever faster.
        console.warn('[db] local cache read failed:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [id, meId]);

  // Reconcile the outbox: a queued send lands, retries, or gives up, on its
  // own schedule — this only paints whatever it decided. Matched against
  // the bubble already on screen rather than the DTO's own id, since the
  // whole point of the optimistic id is that the server has never seen it.
  useEffect(() => {
    if (!id) return;
    return subscribeOutbox(id, (event) => {
      if (event.outcome === 'discarded') return;
      if (event.outcome === 'worn') {
        // The video with its filter takes the place of the one that waited for it.
        const { uri, width, height } = event.job;
        setMessages((prev) => prev.map((m) => (m.id === event.messageId && m.media ? { ...m, media: { ...m.media, uri, width, height } } : m)));
        return;
      }
      if (event.outcome !== 'sent') {
        const nextStatus = event.outcome === 'gave_up' ? 'failed' : 'sending';
        setMessages((prev) =>
          prev.map((m) => (m.id === event.messageId ? { ...m, status: nextStatus } : m)),
        );
        return;
      }
      setMessages((prev) => {
        const existing = prev.find((m) => m.id === event.messageId);
        const mapped = landed(mapApiMessage(event.dto, meId), existing, event.uploaded);
        if (existing || prev.some((m) => m.id === mapped.id)) return landSent(prev, event.messageId, mapped);
        return [...prev, mapped];
      });
    });
  }, [id, meId]);

  // Reconcile with the API.
  useEffect(() => {
    if (!id || !meId) return;
    let cancelled = false;

    // Wait until the chat is known at all, not merely until it is known to
    // be direct. `isDirect` is false while apiChatInfo is still null, so
    // guarding on it alone let the first run through anyway — the exact
    // fetch-without-a-peer this is meant to prevent.
    //
    // Without the peer, our own outbound messages decrypt to nothing and
    // that gets written into the cache; the re-run once it lands refetches
    // and repaints the whole thread, which is the reload being complained
    // about.
    if (!chatType) return;
    if (chatType === 'direct' && !apiChatInfo?.peer_user_id) return;

    // The page, plus anything between it and the newest message already on
    // disk: more than a page can arrive while the socket is down.
    loadCachedMessages(id, HISTORY_PAGE * 2)
      .catch(() => [] as MessageDTO[])
      .then((cached) =>
        fetchWithGapFill(
          {
            newest: () => listMessages(id, HISTORY_PAGE),
            after: (afterId) => listMessages(id, HISTORY_PAGE, undefined, afterId),
          },
          cached.length > 0 ? cached[cached.length - 1].id : 0,
          HISTORY_PAGE,
        ).then((apiMsgs) => [apiMsgs, cached] as const),
      )
      .then(async ([apiMsgs, cached]) => {
        if (cancelled || !apiMsgs) return;
        // Whatever the server stopped returning goes from disk and screen, or
        // a message deleted while this chat was closed would come back on
        // every open.
        const stale = staleCachedIds(cached, apiMsgs, HISTORY_PAGE);
        removeCachedMessages(stale).catch(() => {});
        if (apiMsgs.length === 0) {
          if (stale.length > 0) setMessages((prev) => mergeThread(prev, [], stale));
          return;
        }
        const cachedById = new Map(cached.map((c) => [c.id, c]));
        // API returns newest-first; UI expects chronological (oldest first).
        const ordered = [...apiMsgs].reverse();
        const peerId = apiChatInfo?.peer_user_id;
        // Sequential, not Promise.all. Decryption is not independent per
        // message: the first envelope carrying a handshake is what creates
        // the session the rest need. Run in parallel, every message races
        // that one and loses, so an entire thread comes back undecryptable
        // even though the material to read it was right there.
        const decrypted = await decryptOrdered(ordered, cachedById, meId, peerId, mentionsIn);
        noteMentions.current(decrypted);

        // Reactions come with the history now. Without this the map started
        // empty on every open and only a live websocket event could fill it,
        // which is why a reaction vanished the moment you left the chat.
        setReactionsMap((prev) => {
          const next = { ...prev };
          for (const m of ordered) {
            if (m.reactions?.length) {
              next[String(m.id)] = collapseReactions(m.reactions, meId);
            }
          }
          return sameThread(Object.entries(prev), Object.entries(next)) ? prev : next;
        });
        if (cancelled) return;
        const mapped = decrypted.map((d) => d.msg);
        // Nothing new means nothing to paint: the thread from disk stays put.
        setMessages((prev) => {
          const next = linkReplies(mergeThread(prev, mapped, stale, HISTORY_PAGE));
          return sameThread(prev, next) ? prev : next;
        });

        // Write through in the background: the screen is already correct, so
        // a slow disk must not hold it up, and a failure here costs only the
        // next open's speed.
        saveCachedMessages(
          id,
          decrypted.map(({ dto, body }) => ({ dto, body })),
        )
          .then(() => trimCachedChat(id))
          .catch(() => {});

        // Ack delivery for what is new, then mark the latest as read. Anything
        // already on disk was acked when it arrived.
        const inboundIds = ordered
          .filter((m) => m.sender_id !== meId && !m.deleted_at)
          .map((m) => m.id);
        if (inboundIds.length > 0) {
          const unacked = inboundIds.filter((mid) => !cachedById.has(mid));
          if (unacked.length > 0) {
            noteDelivered(id, unacked);
            postReceipts(id, unacked, 'delivered').catch(() => {});
          }
          const last = inboundIds[inboundIds.length - 1];
          readGate.readOrDefer(id, last);
        }
      })
      .catch((err) => {
        // Offline keeps what is on screen. Anything else is worth seeing in
        // the logs: a thread that opens empty is otherwise silent.
        console.warn('[chat] history load failed', err);
      });
    return () => {
      cancelled = true;
    };
  }, [id, meId, apiChatInfo?.peer_user_id, chatType, mentionsIn, resyncTick]);

  // Load chat info from the API + ensure E2EE keys are ready.
  useEffect(() => {
    if (!id) return;
    // Swallowing this hid a total failure: no PRNG meant no keys were ever
    // published and every message silently fell back to plaintext.
    ensureKeysPublished().catch((err) => {
      console.warn('[crypto] key publication failed:', err);
    });
    // The store owns the chat list; opening a chat also clears its badge.
    void refreshChats();
    markChatRead(id);
    // The @ in the list goes with the unread count (#385). The button below
    // keeps its own list, from the messages that were unread on opening.
    clearMentions(id);
  }, [id]);

  // Re-key when the peer's identity has changed under us.
  //
  // Encryption against a stale session keeps succeeding locally, so nothing
  // here fails — the peer just sees "missing keys" on every message while
  // this side looks healthy. Checking costs one request and consumes no
  // one-time key, and dropping the session makes the next send re-establish.
  useEffect(() => {
    const peerId = apiChatInfo?.peer_user_id;
    const peerName = apiChatInfo?.peer_username;
    if (!peerId || !peerName) return;
    ensurePeerIdentityCurrent(peerId, peerName).catch(() => {});
  }, [apiChatInfo?.peer_user_id, apiChatInfo?.peer_username]);

  // Disappearing messages leave the screen and the disk when their deadline
  // passes, without a reopen. The server sweeps its copy on its own clock;
  // until this, an open chat kept showing the message after it was gone.
  // Wakes at the next deadline, or each minute so the countdown stays true.
  const [expiryTick, setExpiryTick] = useState(0);
  useEffect(() => {
    const next = nextExpiryAt(messages);
    if (next === null) return;
    const wait = Math.min(Math.max(next - Date.now(), 0), 60_000);
    const timer = setTimeout(() => {
      const gone = expiredIds(messages);
      if (gone.length > 0) {
        const goneSet = new Set(gone);
        setMessages((prev) => prev.filter((m) => !goneSet.has(m.id)));
        removeCachedMessages(gone.filter((mid) => /^\d+$/.test(mid)).map(Number)).catch(() => {});
      } else {
        setExpiryTick((n) => n + 1);
      }
    }, wait + 50);
    return () => clearTimeout(timer);
  }, [messages, expiryTick]);

  // Realtime WebSocket — message / typing / receipt / reaction fan-out.
  //
  // The handler and the socket live apart. The handler is rebuilt whenever
  // what it reads changes — in a group that includes the member list, which
  // every refresh replaces. When the socket shared those deps it was closed
  // and reopened each time, and whatever arrived in between was lost until
  // the chat was opened again.
  const realtimeHandlerRef = useRef<(ev: RealtimeEvent) => void>(() => {});
  useEffect(() => {
    if (!id || !meId) return;
    const handleEvent = (ev: RealtimeEvent) => {
        // A call can arrive on any screen; the store decides what to show.
        if (handleCallEvent(ev.type, ev.payload)) return;
        // A broadcast likewise: it starts, ends and changes size on any screen.
        if (handleLiveEvent(ev.type, ev.payload)) return;
        // A report puts a no-contact period on this chat, for both people.
        if (handleNoContactEvent(ev.type, ev.payload)) return;
      if (ev.chat_id && ev.chat_id !== id) return;
      const payload = ev.payload as Record<string, unknown> | null | undefined;

      if ((ev.type === 'group.members.changed' || ev.type === 'group.updated') && isGroup) {
        // A bot added, removed or re-scoped changes who is sent what (#322).
        invalidateChatBots(id);
        refreshGroup(id).catch(() => {});
        void listMessages(id, 20).then((dtos) => {
          const systemMessages = (dtos ?? [])
            .filter((dto) => dto.message_type === 'system')
            .reverse()
            .map((dto) => mapApiMessage(dto, meId));
          setMessages((prev) => {
            const known = new Set(prev.map((message) => message.id));
            return [...prev, ...systemMessages.filter((message) => !known.has(message.id))];
          });
        }).catch(() => {});
        syncGroupKeys(id).catch(() => {});
        return;
      }

      if (ev.type === 'message.new' && payload) {
        const dto = payload as unknown as MessageDTO;
        if (String(dto.chat_id) !== id && ev.chat_id !== id) return;
        const peerId = apiChatInfo?.peer_user_id;
        void (async () => {
          // A system message in a group is how a membership change reaches
          // us when someone else made it. The server has already rotated the
          // key epoch; re-syncing here is what stops us carrying on with the
          // generation the departing member still holds.
          if (isGroup && dto.message_type === 'system') {
            syncGroupKeys(id).catch(() => {});
            refreshGroup(id).catch(() => {});
          }
          let mapped = mapApiMessage(dto, meId);
          let plainBody = dto.content;
          if (mapped.text === PENDING_TEXT || needsDecrypt(dto.content)) {
            // Re-mapped from the decrypted body, not patched. Assigning to
            // `text` alone left everything else derived from the envelope, so
            // an encrypted attachment arriving live rendered as a message
            // with no attachment — while the same message rendered correctly
            // after a reload, which is the history path a few lines up.
            const plain = await decryptMessageContent(dto, meId, peerId);
            plainBody = plain;
            mapped = { ...mapApiMessage({ ...dto, content: plain }, meId), mentions: mentionsIn(textOfBody(plain)) };
          }
          // On disk straight away, so it is there on the next open with no
          // decrypt and no network. Our own sends are the outbox's to record.
          if (!mapped.fromMe) {
            saveCachedMessages(id, [{ dto: { ...dto, content: plainBody }, body: plainBody }]).catch(() => {});
            noteMentions.current([{ dto, body: plainBody }]);
          }
          setMessages((prev) => {
            if (prev.some((m) => m.id === mapped.id)) return prev;
            // Drop the optimistic bubble this echo stands for. Only a text
            // message can be matched by its text, and only one bubble: photos,
            // voice notes, polls and game moves all have empty text, so matching
            // on it removed every bubble still uploading the moment any of them
            // echoed back, and those messages vanished. The send that owns a
            // media bubble swaps it out itself once the server answers.
            if (mapped.fromMe && mapped.text && !mapped.media && !mapped.attachment) {
              const i = prev.findIndex(
                (m) =>
                  m.fromMe && m.id.startsWith('tmp_') && !m.media && !m.attachment && m.text === mapped.text,
              );
              // On the row it had, so its way up is not cut short.
              if (i >= 0) {
                return appendLinked([...prev.slice(0, i), ...prev.slice(i + 1)], { ...mapped, rowId: rowKey(prev[i]) });
              }
            }
            return appendLinked(prev, mapped);
          });
          // Only what has just arrived shakes: a nudge delivered after an hour
          // offline is history, and history does not shake (#126).
          if (!mapped.fromMe && !mapped.deletedAt && isFreshEffect(dto.created_at)) {
            if (mapped.attachment?.kind === 'nudge') funRef.current.nudge(mapped.id, mapped.senderName || '');
            else if (!mapped.media && !mapped.attachment) hearInMods.current({ text: mapped.text, senderId: mapped.senderId ?? '', senderName: mapped.senderName ?? '', at: Date.parse(dto.created_at) || 0, mine: false, mod: mapped.mod });
          }
          // A wink waits until its row is on screen, then plays (#126). A
          // moment later as well as on the next scroll: the row is drawn after
          // this, and the list only reports what is visible when it changes.
          waitForRead(mapped);
          setTimeout(() => playReadWinks.current(), 400);
          if (!mapped.fromMe && !mapped.deletedAt) {
            const mid = Number(mapped.id);
            if (Number.isFinite(mid)) {
              noteDelivered(id, [mid]);
              postReceipts(id, [mid], 'delivered').catch(() => {});
              readGate.readOrDefer(id, mid);
            }
          }
        })();
        return;
      }

      if (ev.type === 'chat.shared') {
        hearShared(id, payload);
        return;
      }

      if (ev.type === 'message.edited' && payload) {
        const dto = payload as unknown as MessageDTO;
        // Decrypted like a new message: an edit arrives sealed too, and mapped as it
        // came it showed as a lock until the chat was reopened. A live location is
        // nothing but edits, so it would never have moved.
        void (async () => {
          let mapped = mapApiMessage(dto, meId);
          let plain = dto.content;
          if (mapped.text === PENDING_TEXT || needsDecrypt(dto.content)) {
            plain = await decryptMessageContent(dto, meId, apiChatInfo?.peer_user_id);
            mapped = { ...mapApiMessage({ ...dto, content: plain }, meId), mentions: mentionsIn(textOfBody(plain)) };
          }
          saveCachedMessages(id, [{ dto: { ...dto, content: plain }, body: plain }]).catch(() => {});
          setMessages((prev) => prev.map((m) => (m.id === mapped.id ? { ...m, ...mapped, mod: mapped.mod } : m)));
        })();
        return;
      }

      // A bot's reply to this person alone (#325): opened with the bot's
      // pairwise session, shown here and never stored.
      if (ev.type === 'bot.ephemeral' && payload) {
        const p = payload as unknown as { id: string; bot_id: string; content: string; created_at: string };
        void (async () => {
          let body = '';
          try {
            body = await decryptFromPeer(p.bot_id, p.content);
          } catch {
            return;
          }
          const bot = (group?.members ?? []).find((m) => m.id === p.bot_id);
          const mapped = mapApiMessage(
            {
              id: 0,
              chat_id: id,
              sender_id: p.bot_id,
              sender_name: bot?.name ?? apiChatInfo?.title ?? '',
              sender_is_bot: true,
              content: body,
              message_type: 'text',
              created_at: p.created_at,
            } as unknown as MessageDTO,
            meId,
          );
          setMessages((prev) => [...prev, { ...mapped, id: `eph_${p.id}`, ephemeral: true }]);
        })();
        return;
      }

      if (ev.type === 'message.deleted' && payload) {
        const dto = payload as unknown as MessageDTO;
        const mid = String(dto.id);
        deleteCachedMessage(mid).catch(() => {});
        setMessages((prev) =>
          prev.map((m) =>
            m.id === mid
              ? { ...m, deletedAt: dto.deleted_at ?? new Date().toISOString(), text: '' }
              : m,
          ),
        );
        return;
      }

      // Deleted for me, here or on another of my devices: it just goes.
      if (ev.type === 'message.hidden' && payload) {
        const ids = (payload as { message_ids?: number[] }).message_ids ?? [];
        removeCachedMessages(ids).catch(() => {});
        setMessages((prev) => withoutMessages(prev, ids.map(String)));
        return;
      }

      // A read started disappearing clocks: on whichever side, show the
      // countdown now and keep it on disk, so the message goes on time here
      // too and not only on the server.
      if (ev.type === 'message.expiry' && payload) {
        const list = (payload as { messages?: { message_id?: number; expires_at?: string }[] }).messages ?? [];
        const due = new Map<string, string>();
        for (const e of list) {
          if (e.message_id != null && e.expires_at) due.set(String(e.message_id), e.expires_at);
        }
        if (due.size === 0) return;
        setCachedExpiry([...due].map(([mid, at]) => ({ serverId: Number(mid), expiresAt: at }))).catch(() => {});
        setMessages((prev) =>
          prev.map((m) => (due.has(m.id) ? { ...m, expiresAt: due.get(m.id) } : m)),
        );
        return;
      }

      if (ev.type === 'message.starred' && payload) {
        const star = payload as { message_id?: number; user_id?: string; is_starred?: boolean };
        if (star.user_id === meId && star.message_id != null) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === String(star.message_id) ? { ...m, isStarred: !!star.is_starred } : m,
            ),
          );
        }
        return;
      }

      // Delivery ticks used to need a reopen — the server published these
      // all along, the chat just never listened.
      if (ev.type === 'presence' && payload) {
        const p = payload as { user_id?: string; online?: boolean; last_seen_at?: string };
        if (p.user_id) applyPresence(p.user_id, !!p.online, p.last_seen_at);
        return;
      }

      if (ev.type === 'receipt' && payload) {
        const r = payload as { message_id?: number; status?: string };
        if (r.message_id && r.status) {
          setMessages((prev) =>
            prev.map((m) => (m.id === String(r.message_id) ? applyReceipt(m, r) : m)),
          );
        }
        return;
      }

      if (ev.type === 'message.reaction' && payload) {
        const r = payload as { message_id?: number; reactions?: ReactionDTO[] };
        if (r.message_id) {
          setReactionsMap((prev) => ({
            ...prev,
            [String(r.message_id)]: collapseReactions(r.reactions ?? [], meId),
          }));
        }
        return;
      }

      if (ev.type === 'typing' && payload) {
        const uid = String(payload.user_id ?? '');
        if (uid && uid === meId) return;
        const typing = !!payload.typing;
        const kind = payload.kind === 'recording' ? 'recording' : 'typing';
        setPeerActivity(typing ? kind : null);
        if (peerTypingClearRef.current) clearTimeout(peerTypingClearRef.current);
        if (typing) {
          // Clears itself. An indicator stuck because someone closed the app
          // mid-word is worse than none — it says "they are still there" when
          // they are not. Recording gets longer: a voice note takes a while,
          // and a bar that vanishes mid-recording reads as them giving up.
          peerTypingClearRef.current = setTimeout(
            () => setPeerActivity(null),
            kind === 'recording' ? 12000 : 4000,
          );
        }
        return;
      }

      if (ev.type === 'message.reaction' && payload) {
        const mid = String(payload.message_id ?? '');
        const reactions = payload.reactions as
          | { message_id: number; user_id: string; emoji: string; created_at: string }[]
          | undefined;
        if (!mid || !reactions) return;
        setReactionsMap((prev) => ({
          ...prev,
          [mid]: collapseReactions(reactions, meId),
        }));
      }
    };

    realtimeHandlerRef.current = handleEvent;
  }, [id, meId, isGroup, apiChatInfo?.peer_user_id, mentionsIn]);

  // Scrolling back. What is already on disk comes first, then the server a page
  // at a time; the list ends when the server has nothing older.
  const olderRef = useRef({ loading: false, done: false });
  const loadOlder = async () => {
    const state = olderRef.current;
    if (!id || !meId || searchMode || state.loading || state.done) return;
    const oldestId = messages.reduce(
      (min, m) => (/^\d+$/.test(m.id) ? Math.min(min, Number(m.id)) : min),
      Infinity,
    );
    if (!Number.isFinite(oldestId)) return;
    state.loading = true;
    try {
      let older: Message[] = [];
      const cached = await loadCachedMessagesBefore(id, oldestId, HISTORY_PAGE).catch(() => []);
      if (cached.length > 0) {
        older = cached.map((m) => mapApiMessage(m, meId));
      } else {
        const page = await listMessages(id, HISTORY_PAGE, oldestId);
        if (page.length < HISTORY_PAGE) state.done = true;
        if (page.length > 0) {
          const decrypted = await decryptOrdered(
            [...page].reverse(),
            new Map(),
            meId,
            apiChatInfo?.peer_user_id,
            mentionsIn,
          );
          older = decrypted.map((d) => d.msg);
          saveCachedMessages(id, decrypted.map(({ dto, body }) => ({ dto, body }))).catch(() => {});
        }
      }
      if (older.length === 0) return;
      setMessages((prev) => {
        const have = new Set(prev.map((m) => m.id));
        return linkReplies([...older.filter((m) => !have.has(m.id)), ...prev]);
      });
    } catch {
      /* offline: the next scroll to the top tries again */
    } finally {
      state.loading = false;
    }
  };

  // One socket per open chat, kept alive across drops and the background
  // (#544). Each reconnect refetches the latest page, which is how a message
  // sent while the socket was down reaches the screen without a reopen.
  useEffect(() => {
    if (!id || !meId) return;
    const stop = keepRealtime(
      (ev) => realtimeHandlerRef.current(ev),
      () => {
        setResyncTick((n) => n + 1);
        if (id) syncShared(id);
      },
    );
    return () => {
      stop();
      if (peerTypingClearRef.current) clearTimeout(peerTypingClearRef.current);
      // Stop typing on leave.
      apiSetTyping(id, false).catch(() => {});
    };
  }, [id, meId]);

  // What the next open of this chat starts from.
  useEffect(() => {
    if (id) rememberThread(id, messages, reactionsMap);
  }, [id, messages, reactionsMap]);

  // Keep the latest message (and typing bubble) in view. The thread is inverted,
  // so offset 0 is the end, and a chat that has just opened is already there.
  const landedRef = useRef(false);
  useEffect(() => {
    if (searchMode) return;
    if (!landedRef.current) {
      landedRef.current = true;
      return;
    }
    const tId = setTimeout(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }), 80);
    return () => clearTimeout(tId);
  }, [messages.length, peerTyping, searchMode]);

  // Android can enforce this with FLAG_SECURE through expo-screen-capture.
  // iOS and web do not provide an equivalent guarantee, so this is best
  // effort and the setting screen states that limitation explicitly.
  useEffect(() => {
    const key = id ? `chat:${id}` : undefined;
    if (!key || !apiChatInfo?.privacy?.screenshot_protection_enabled) return;
    void preventScreenCaptureAsync(key).catch(() => {});
    return () => {
      void allowScreenCaptureAsync(key).catch(() => {});
    };
  }, [id, apiChatInfo?.privacy?.screenshot_protection_enabled]);
  // Tell the notification builder which conversation is on screen, so it stays
  // quiet about this one. The server pushes to connected clients now; only the
  // client knows what the reader is actually looking at.
  //
  // Only while the app is in front. In the background the socket can stay up on
  // Android, and a chat that still counted as open swallowed its notification
  // and had its messages marked read unseen. Coming back marks what waited.
  useEffect(() => {
    const show = () => {
      setOpenChat(id ?? null);
      if (id) readGate.flush(id);
      // A wink that arrived while the app was in the background is read now.
      playReadWinks.current();
    };
    if (AppState.currentState === 'active') show();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') show();
      else setOpenChat(null);
    });
    return () => {
      sub.remove();
      setOpenChat(null);
    };
  }, [id]);

  // The calls missed from here are rows in this chat: seen here, they leave the
  // badge on the phone icon and the activity tab. Not behind another screen, nor
  // with the app in the background.
  const missedHere = useUnreadMissedInChat(id);
  useFocusEffect(
    useCallback(() => {
      if (!id || !meId || missedHere === 0) return;
      const seen = () => {
        if (AppState.currentState !== 'active') return;
        void acknowledgeKnownMissedCalls(meId, id);
        markMissedCallsRead(id);
      };
      seen();
      const sub = AppState.addEventListener('change', seen);
      return () => sub.remove();
    }, [id, meId, missedHere]),
  );

  useEffect(() => {
    if (!isGroup || !id) return;
    // Pull the sender keys other members sealed for us, and the current
    // epoch, before anything needs them. The decrypt path can fetch on
    // demand, but doing it here means the first message of a session opens
    // immediately instead of after a round trip.
    syncGroupKeys(id).catch(() => {});
    // And hand ours to anyone who still lacks it, for the case where they
    // asked while this device was offline (#584).
    refreshGroup(id)
      .then((g) =>
        g
          ? offerOwnKey(
              id,
              g.members.map((m) => ({ user_id: m.id, username: m.username.replace(/^@/, '') })),
            )
          : undefined,
      )
      .catch(() => {});
  }, [isGroup, id]);
  const isPending = apiChatInfo?.status === 'pending';
  const isBlocked = apiChatInfo?.status === 'blocked';
  const isSelf = !!apiChatInfo?.is_self;
  // A report keeps two people apart for a while. One-to-one only: a group is
  // not two people, and the server never starts a period for one.
  const noContactUntil = useNoContact(isGroup || isSelf ? undefined : id);
  const iSentRequest = isPending && apiChatInfo?.created_by === currentUser?.id;
  // Requester may send one intro message while pending; recipient only accept/block.
  const hasMyIntro = messages.some((m) => m.fromMe);
  const meIsGroupAdmin = !!group?.members.some(
    (member) => member.id === currentUser?.id && member.role === 'admin',
  );
  const canMessageByPolicy =
    !apiChatInfo?.privacy ||
    apiChatInfo.privacy.who_can_message === 'everyone' ||
    !isGroup ||
    meIsGroupAdmin;
  const canCompose =
    !isBlocked &&
    !noContactUntil &&
    canMessageByPolicy &&
    (!isPending || (iSentRequest && !hasMyIntro));
  const canCallByPolicy =
    !isPending && // pending contact requests cannot be called (#506)
    !isBlocked &&
    (!apiChatInfo?.privacy ||
      apiChatInfo.privacy.who_can_call === 'everyone' ||
      !isGroup ||
      meIsGroupAdmin);
  const isMessageTypeAllowed = (messageType: string) =>
    !apiChatInfo?.privacy?.allowed_message_types?.length ||
    apiChatInfo.privacy.allowed_message_types.includes(messageType);

  const refuseMessageType = (messageType: string): boolean => {
    if (isMessageTypeAllowed(messageType)) return false;
    appAlert(t('chat.privacy_restricted_title'), t('chat.privacy_message_type_body'));
    return true;
  };

  const handleLinkPress = (url: string) => {
    const open = () => void openInApp(url).catch(() => {});
    if (apiChatInfo?.privacy?.links_require_confirmation) {
      appAlert(t('chat.privacy_link_title'), t('chat.privacy_link_body'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('chat.privacy_link_open'), onPress: open },
      ]);
      return;
    }
    open();
  };

  // The card for the first link in the draft, built on this device (#353).
  // Not in chats that ask before opening links — fetching the page would be
  // opening it — and not while editing.
  const previewLink =
    !id || editingMsgId || apiChatInfo?.privacy?.links_require_confirmation
      ? null
      : firstLink(draft);
  const activePreviewLink = previewLink && previewLink !== dismissedPreviewUrl ? previewLink : null;
  useEffect(() => {
    if (!activePreviewLink) {
      setDraftPreview(null);
      return;
    }
    let cancelled = false;
    setDraftPreview((prev) =>
      prev?.url === activePreviewLink ? prev : { url: activePreviewLink, preview: null, loading: true },
    );
    // Debounced: typing a URL letter by letter should not fetch every prefix.
    const timer = setTimeout(() => {
      void fetchLinkPreview(activePreviewLink).then((preview) => {
        if (!cancelled) setDraftPreview({ url: activePreviewLink, preview, loading: false });
      });
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activePreviewLink]);

  // The bots' commands, for `/` in groups and in a direct chat with a bot.
  const hasBots = isGroup || !!apiChatInfo?.peer_is_bot;
  const botCount = (group?.members ?? []).filter((m) => m.isBot).length;
  useEffect(() => {
    if (!id || !hasBots) return;
    let live = true;
    void chatCommands(id).then((list) => {
      if (live) setCommands(list);
    });
    return () => {
      live = false;
    };
  }, [id, hasBots, botCount]);
  const chatPeople = useMemo(() => {
    const me = currentUser ? [{ id: currentUser.id, name: currentUser.display_name || currentUser.username, username: currentUser.username, avatar: currentUser.avatar_uri }] : [];
    if (isGroup) return (group?.members ?? []).filter((m) => !m.isBot).map((m) => ({ id: m.id, name: m.name, username: m.username.replace(/^@/, ''), avatar: m.avatarUri }));
    const peer = apiChatInfo?.peer_user_id;
    if (!peer || peer === currentUser?.id || apiChatInfo.peer_is_bot) return me;
    return [...me, { id: peer, name: chat?.name ?? apiChatInfo.peer_username ?? '', username: apiChatInfo.peer_username, avatar: apiChatInfo.avatar_url }];
  }, [currentUser, isGroup, group?.members, apiChatInfo?.peer_user_id, apiChatInfo?.peer_username, apiChatInfo?.peer_is_bot, apiChatInfo?.avatar_url, chat?.name]);
  // Not in a locked chat: a mod would know who is in it.
  const modsMay = !!id && !!meId && !isPending && !isBlocked && !chatPrefs.locked;
  const mods = useChatMods({
    on: modsMay,
    chat: id ? { id, kind: isGroup ? 'group' : 'direct', name: chat?.name ?? '', canSend: canCompose && isMessageTypeAllowed('text') } : null,
    people: chatPeople,
    send: (text, mod) => sendBody(text, { mod }),
    insert: (words) => write(draft && !/\s$/.test(draft) ? `${draft} ${words}` : draft + words),
    shake: shakeScreen,
  });
  hearInMods.current = mods.heard;
  const typedSlash = editingMsgId ? null : typedCommand(draft);
  const allCommands = useMemo(() => [...commands, ...mods.commands], [commands, mods.commands]);
  const commandMatches = typedSlash !== null && allCommands.length > 0 ? matchCommands(allCommands, typedSlash) : [];
  const commandMembers = (group?.members ?? [])
    .filter((m) => !m.isBot && m.username)
    .map((m) => ({ id: m.id, name: m.name, username: m.username.replace(/^@/, ''), avatarUri: m.avatarUri }));

  const sendCommand = (command: ChatCommand, values: Record<string, string | number | undefined>) => {
    if (command.mod) mods.run(command, values);
    else submitText(buildInvocation(command, values, isAmbiguous(commands, command)));
    write('');
    setActiveCommand(null);
  };

  const pickCommand = (command: ChatCommand) => {
    Haptics.selectionAsync().catch(() => {});
    if (command.options.length === 0) sendCommand(command, {});
    else setActiveCommand(command);
  };

  // ── Mentions (#374) ──
  // Who can be mentioned here: the group's members, or the person in a direct chat.
  const mentionables = useMemo<Mentionable[]>(() => {
    if (isGroup) {
      return (group?.members ?? []).map((m) => ({
        id: m.id,
        name: m.name,
        username: m.username.replace(/^@/, ''),
        avatarUri: m.avatarUri,
        role: m.role,
        ...(m.isBot ? { isBot: true } : {}),
      }));
    }
    if (!apiChatInfo?.peer_user_id || !apiChatInfo.peer_username) return [];
    return [
      {
        id: apiChatInfo.peer_user_id,
        name: chat?.name ?? apiChatInfo.peer_username,
        username: apiChatInfo.peer_username.replace(/^@/, ''),
        avatarUri: apiChatInfo.avatar_url ?? '',
        ...(apiChatInfo.peer_is_bot ? { isBot: true } : {}),
      },
    ];
  }, [isGroup, group?.members, apiChatInfo?.peer_user_id, apiChatInfo?.peer_username, apiChatInfo?.avatar_url, apiChatInfo?.peer_is_bot, chat?.name]);
  const typingMention = editingMsgId || typedSlash !== null ? null : activeMention(draft, composerCursor ?? draft.length);
  const mentionPeople = typingMention
    ? matchMentionables(mentionables.filter((p) => p.id !== meId), typingMention.query)
    : [];
  // A group can be mentioned as a whole, offered first (#549).
  const everyoneMatch =
    typingMention && isGroup
      ? everyoneSuggestion(typingMention.query, t('mentions.everyone_handle'), t('mentions.everyone'))
      : null;
  const mentionMatches = everyoneMatch ? [everyoneMatch, ...mentionPeople] : mentionPeople;
  const pickMention = (person: Mentionable) => {
    if (!typingMention) return;
    Haptics.selectionAsync().catch(() => {});
    write(insertMention(draft, typingMention, person.username), afterMention(typingMention, person.username));
  };

  const myRole = mentionables.find((p) => p.id === meId)?.role;
  const openPerson = (person: Mentionable | undefined) => {
    if (!person) return;
    Haptics.selectionAsync().catch(() => {});
    setSheetPerson(person);
  };
  const stableMentionPress = useStableCallback((username: string) => {
    const u = username.toLowerCase();
    const known = mentionables.find((p) => p.username.toLowerCase() === u);
    if (known) return openPerson(known);
    if (currentUser && currentUser.username?.toLowerCase() === u) {
      openPerson({ id: currentUser.id, name: currentUser.display_name || currentUser.username, username: currentUser.username, avatarUri: currentUser.avatar_uri ?? '' });
    }
  });
  const stableSenderPress = useStableCallback((userId: string) => openPerson(mentionables.find((p) => p.id === userId)));
  const sheetActions: MemberAction[] =
    sheetPerson && isGroup ? memberActions({ myRole, myId: meId, target: sheetPerson }) : [];
  const messagePerson = (person: Mentionable) => {
    setSheetPerson(null);
    if (!isGroup && person.id === apiChatInfo?.peer_user_id) return; // already here
    createChat(person.id)
      .then((res) => {
        // The new chat has to be in the store first, or it opens titled "Chat".
        upsertChat(res.chat);
        router.push(`/chat/${res.chat_id}`);
      })
      .catch(() => appAlert(t('chats.action_failed_title'), t('chats.action_failed_body')));
  };
  const runMemberAction = (action: MemberAction) => {
    const person = sheetPerson;
    if (!person || !id) return;
    const failed = () => appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
    setSheetPerson(null);
    if (action === 'remove') {
      appAlert(t('mentions.remove_title', { name: person.name }), t('mentions.remove_body'), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('mentions.action_remove'),
          style: 'destructive',
          onPress: () =>
            void removeGroupMember(id, person.id)
              .then(() => {
                // The key epoch moved: the removed person must not read what comes next.
                invalidateGroupEpoch(id);
                return refreshGroup(id);
              })
              .catch(failed),
        },
      ]);
      return;
    }
    const role = action === 'make_admin' ? 'admin' : action === 'make_moderator' ? 'moderator' : 'member';
    void setGroupMemberRole(id, person.id, role)
      .then(() => refreshGroup(id))
      .catch(failed);
  };

  // Broadcast typing while the user is composing.
  useEffect(() => {
    if (!id || !canCompose) return;
    const hasText = draft.trim().length > 0;
    if (hasText && !typingSentRef.current) {
      typingSentRef.current = true;
      apiSetTyping(id, true).catch(() => {});
    }
    if (!hasText && typingSentRef.current) {
      typingSentRef.current = false;
      apiSetTyping(id, false).catch(() => {});
    }
    const stop = setTimeout(() => {
      if (typingSentRef.current) {
        typingSentRef.current = false;
        apiSetTyping(id, false).catch(() => {});
      }
    }, 3000);
    return () => clearTimeout(stop);
  }, [draft, id, canCompose]);

  // Apply the group's history settings: hide pre-join messages when history is
  // off, and cap how many of them a new member can see.
  const visible = useMemo<Message[]>(() => {
    // Game moves (votes, statements…) are state, not conversation: only the
    // invite shows up in the thread.
    const shown = messages.filter((m) => !isHiddenGameEvent(m.attachment));
    if (!isGroup || !group) return shown;
    const historical = shown.filter((m) => m.historical);
    const rest = shown.filter((m) => !m.historical);
    if (!group.historyEnabled) return rest;
    const shownHistory =
      group.historyLimit === Infinity ? historical : historical.slice(-group.historyLimit);
    return [...shownHistory, ...rest];
  }, [messages, isGroup, group]);

  const trimmedQuery = query.trim();
  const searching = searchMode && trimmedQuery.length > 0;
  const hasSearchCriteria = trimmedQuery.length > 0 || searchFilter !== 'all';
  const searchActive = searchMode && hasSearchCriteria;
  const searchFilterOptions: { value: ChatSearchFilter; label: string }[] = [
    { value: 'all', label: t('chat.search_filter_all') },
    { value: 'unread', label: t('chats.filter_unread') },
    { value: 'starred', label: t('chat.search_filter_starred') },
    { value: 'media', label: t('chat.search_filter_media') },
    { value: 'documents', label: t('chat.search_filter_documents') },
    { value: 'links', label: t('chat.search_filter_links') },
    { value: 'audio', label: t('chat.search_filter_audio') },
  ];

  const filtered = useMemo<Message[]>(() => {
    if (!searchActive) return visible;
    return filterChatMessages(visible, trimmedQuery, searchFilter);
  }, [visible, searchActive, trimmedQuery, searchFilter]);

  const grouped = useMemo(() => groupThread(filtered), [filtered]);
  // Newest first for the inverted thread. Drawing from the end means a chat
  // opens on its last messages, and older ones are only built as they scroll in.
  const newestFirst = useMemo(() => [...grouped].reverse(), [grouped]);

  // Mentions of you among the messages that were unread when the chat opened
  // (#385), oldest first. The @ button walks through them, and one that comes
  // on screen counts as read, so a mention in plain view never needs a tap.
  const myUsername = currentUser?.username;
  const unreadMentionIds = useMemo(
    () =>
      myUsername
        ? messages
            .filter((m) => !m.fromMe && m.isUnread && mentionsMe(m.text ?? '', myUsername, { group: isGroup }))
            .map((m) => m.id)
        : [],
    [messages, myUsername, isGroup],
  );
  const [seenMentions, setSeenMentions] = useState<ReadonlySet<string>>(() => new Set());
  const pendingMentions = useMemo(
    () => unreadMentionIds.filter((mid) => !seenMentions.has(mid)),
    [unreadMentionIds, seenMentions],
  );
  const markMentionsSeen = useCallback((ids: string[]) => {
    setSeenMentions((prev) => {
      if (ids.every((mid) => prev.has(mid))) return prev;
      const next = new Set(prev);
      ids.forEach((mid) => next.add(mid));
      return next;
    });
  }, []);
  const seeVisibleMentions = useRef<(ids: string[]) => void>(() => {});
  seeVisibleMentions.current = (ids) => {
    const hits = ids.filter((mid) => unreadMentionIds.includes(mid));
    if (hits.length) markMentionsSeen(hits);
  };
  // FlatList wants these two stable for its whole life.
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const ids = viewableItems.map((v) => (v.item as GroupedMessage).id);
    seeVisibleMentions.current(ids);
    visibleIds.current = ids;
    setInSight(viewableItems.map((v) => rowKey(v.item as GroupedMessage)));
    playReadWinks.current();
  }).current;
  // Winks that were unread when the chat opened wait to be read too (#126).
  useEffect(() => {
    // After the stored list is read, so a wink played before a restart
    // does not play again.
    void bootstrapWinkPrefs().then(() => {
      let added = false;
      for (const m of messages) {
        if (m.isUnread && m.attachment?.kind === 'wink' && !pendingWinks.current.has(m.id)) {
          const before = pendingWinks.current.size;
          waitForRead(m);
          added ||= pendingWinks.current.size > before;
        }
      }
      if (added) playReadWinks.current();
    });
  }, [messages]);
  /**
   * Tap on a reply's quote: bring the original into view and flash it.
   *
   * A quote is only drawn when the message it points at is loaded (see
   * linkReplies), so the target is normally in the list; if it has gone
   * meanwhile (deleted, expired) the tap says so instead of doing nothing.
   */
  const [flashId, setFlashId] = useState<string | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (flashTimer.current) clearTimeout(flashTimer.current);
  }, []);
  const jumpToMessage = (targetId: string) => {
    const rows = searchMode ? grouped : newestFirst;
    const index = rows.findIndex((item) => item.id === targetId);
    if (index === -1) {
      showToast(t('chat.reply_original_gone'));
      return;
    }
    listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true });
    if (flashTimer.current) clearTimeout(flashTimer.current);
    setFlashId(null);
    // A frame later, so a second tap on the same quote flashes again.
    requestAnimationFrame(() => setFlashId(targetId));
    flashTimer.current = setTimeout(() => setFlashId(null), 1800);
  };

  const jumpedTo = useRef<string | null>(null);
  const jumpRef = useRef(jumpToMessage);
  jumpRef.current = jumpToMessage;
  const focusLoaded = !!focusMessage && focusMessage !== '0' && newestFirst.some((item) => item.id === focusMessage);
  useEffect(() => {
    if (!focusLoaded || !focusMessage || jumpedTo.current === focusMessage) return;
    jumpedTo.current = focusMessage;
    // After the first layout, or scrollToIndex has nothing to measure.
    const timer = setTimeout(() => jumpRef.current(focusMessage), 300);
    return () => clearTimeout(timer);
  }, [focusLoaded, focusMessage]);

  const jumpToMention = () => {
    const target = pendingMentions[0];
    if (!target) return;
    markMentionsSeen([target]);
    const index = newestFirst.findIndex((item) => item.id === target);
    if (index !== -1) listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true });
  };

  /**
   * Retries for sends that do not go through the outbox (photos, videos, voice
   * notes, rich attachments). A failed one keeps its bubble marked failed, and
   * tapping it runs the same send again.
   */
  const localRetries = useRef(new Map<string, () => void>());
  const markSendFailed = (tempId: string, retry: () => void) => {
    localRetries.current.set(tempId, retry);
    setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, status: 'failed' } : m)));
  };

  const appendMessage = (
    msg: Omit<Message, 'id' | 'timestamp' | 'fromMe' | 'status'> & {
      id?: string;
      status?: Message['status'];
    },
  ) => {
    setMessages((prev) => [
      ...prev,
      {
        id: msg.id ?? `tmp_${Date.now()}`,
        fromMe: true,
        timestamp: nowTime(),
        sentAt: new Date().toISOString(),
        // A clock until the server has it. Defaulting to 'sent' showed a tick
        // on bubbles that never left the phone, which then vanished on reload.
        status: 'sending',
        ...msg,
      },
    ]);
  };

  // ── Voice recording ──────────────────────────────────────────────────────
  const resetRecordingValues = () => {
    dragX.value = 0;
    dragY.value = 0;
    recActive.value = false;
    recLocked.value = false;
    recCancelled.value = false;
    micScale.value = withTiming(1, { duration: 150 });
    micHalo.value = 0;
    recExit.value = 0;
  };

  const stopTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  };

  const beginRecording = async () => {
    if (refuseMessageType('audio')) return;
    if (!recordPermRef.current) {
      const current = await getRecordingPermissionsAsync().catch(() => null);
      recordPermRef.current = !!current?.granted;
    }
    // A press that had to ask cannot be a hold, see recordingStart.
    let askedNow = false;
    if (!recordPermRef.current) {
      // Let go of the gesture before the dialog opens, so the lift it causes
      // does not finish a recording that has not started.
      recActive.value = false;
      const r = await requestRecordingPermissionsAsync().catch(() => null);
      recordPermRef.current = !!r?.granted;
      const start = recordingStart({ alreadyGranted: false, grantedNow: recordPermRef.current });
      if (start === 'refused') return;
      askedNow = start === 'locked';
    }
    try {
      await setAppAudioMode({ allowsRecording: true, playsInSilentMode: true });
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
    } catch {
      recActive.value = false;
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    recordStartRef.current = Date.now();
    setElapsedSec(0);
    setRecordPhase('recording');
    // The other side sees "recording audio" rather than the typing dots.
    if (id) apiSetTyping(id, true, 'recording').catch(() => {});
    micScale.value = withTiming(1.7, { duration: 160 });
    micHalo.value = withRepeat(withTiming(1, { duration: 1100 }), -1, false);
    // Nobody is holding after the dialog: carry on locked, with send and
    // cancel in reach, the same state a swipe up reaches.
    if (askedNow) {
      recLocked.value = true;
      lockRecording();
    }
    stopTimer();
    timerRef.current = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - recordStartRef.current) / 1000));
    }, 300);
  };

  const lockRecording = () => {
    setRecordPhase('locked');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    micScale.value = withTiming(1, { duration: 150 });
    micHalo.value = 0;
  };

  const finishRecording = async () => {
    stopTimer();
    const duration = Math.round((Date.now() - recordStartRef.current) / 1000);
    const once = voiceOnce;
    setVoiceOnce(false);
    setRecordPhase('idle');
    resetRecordingValues();
    // Cleared on every way out — sent, cancelled or abandoned. A recording
    // indicator that outlives the recording is the failure this guards.
    if (id) apiSetTyping(id, false, 'recording').catch(() => {});
    try {
      await audioRecorder.stop();
      await setAppAudioMode({ allowsRecording: false, playsInSilentMode: true });
      const uri = audioRecorder.uri;
      if (uri && duration >= 1) {
        const tempId = `tmp_${Date.now()}`;
        appendMessage({
          id: tempId,
          text: '',
          media: { type: 'audio', uri, durationSec: duration },
          ...(once ? { viewOnce: true } : {}),
          replyTo: replyTarget
            ? quoteOf(replyTarget)
            : undefined,
        });
        if (id && meId) {
          queueMediaMessage({
            id: tempId,
            chatId: id,
            senderId: meId,
            job: {
              kind: 'audio',
              uri,
              mimeType: 'audio/mp4',
              name: `voice-${Date.now()}.m4a`,
              durationMs: duration * 1000,
              caption: '',
              // One view per recipient, counted by the server (#498).
              viewLimit: once ? 1 : null,
            },
          });
        }
      }
    } catch {
      /* discard on failure */
    }
    clearSingleReply();
  };

  const cancelRecording = async () => {
    stopTimer();
    setVoiceOnce(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid).catch(() => {});
    recExit.value = withTiming(1, { duration: 260 });
    dragX.value = withTiming(0, { duration: 200 });
    dragY.value = withTiming(0, { duration: 200 });
    micScale.value = withTiming(1, { duration: 200 });
    micHalo.value = 0;
    try {
      await audioRecorder.stop();
      await setAppAudioMode({ allowsRecording: false, playsInSilentMode: true });
    } catch {
      /* nothing to discard */
    }
    setTimeout(() => {
      setRecordPhase('idle');
    // Cleared on every way out — sent, cancelled or abandoned. A recording
    // indicator that outlives the recording is the failure this guards.
    if (id) apiSetTyping(id, false, 'recording').catch(() => {});
      resetRecordingValues();
    }, 280);
  };

  const recordGesture = Gesture.LongPress()
    .minDuration(220)
    .maxDistance(100000)
    .shouldCancelWhenOutside(false)
    .onStart((e) => {
      recOriginX.value = e.absoluteX;
      recOriginY.value = e.absoluteY;
      dragX.value = 0;
      dragY.value = 0;
      recActive.value = true;
      recLocked.value = false;
      recCancelled.value = false;
      recExit.value = 0;
      runOnJS(beginRecording)();
    })
    .onTouchesMove((e) => {
      if (!recActive.value || recLocked.value || recCancelled.value) return;
      const touch = e.allTouches[0];
      if (!touch) return;
      const dx = Math.min(0, touch.absoluteX - recOriginX.value);
      const dy = Math.min(0, touch.absoluteY - recOriginY.value);
      if (dy < -LOCK_THRESHOLD) {
        recLocked.value = true;
        dragX.value = withTiming(0);
        dragY.value = withTiming(0);
        runOnJS(lockRecording)();
        return;
      }
      if (dx < -CANCEL_THRESHOLD) {
        recCancelled.value = true;
        runOnJS(cancelRecording)();
        return;
      }
      dragX.value = dx;
      dragY.value = dy;
    })
    .onEnd(() => {
      const wasActive = recActive.value;
      recActive.value = false;
      if (!wasActive || recLocked.value || recCancelled.value) return;
      runOnJS(finishRecording)();
    });

  const openMenu = (target: MenuTarget) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setMenuTarget(target);
  };

  const closeMenu = () => setMenuTarget(null);

  const handleReact = (msgId: string, emoji: string) => {
    const mid = serverMessageId(msgId);
    const existing = reactionsMap[msgId] ?? [];
	const mine = existing.filter((r) => r.mine).map((r) => r.emoji);
	const removing = mine.includes(emoji);
	if (!removing && mine.length >= MAX_REACTIONS_PER_ITEM) {
	  appAlert(t('stories.reactions'), t('stories.reaction_limit'));
	  return;
	}

    // Optimistic UI
    setReactionsMap((prev) => {
      const list = [...(prev[msgId] ?? [])];
	  const mineIdx = list.findIndex((r) => r.mine && r.emoji === emoji);
	  if (mineIdx >= 0) {
	    if (list[mineIdx].count <= 1) list.splice(mineIdx, 1);
	    else list[mineIdx] = { ...list[mineIdx], count: list[mineIdx].count - 1, mine: false };
	    return { ...prev, [msgId]: list };
	  }

      const idx = list.findIndex((r) => r.emoji === emoji);
      if (idx >= 0) list[idx] = { ...list[idx], count: list[idx].count + 1, mine: true };
      else list.push({ emoji, count: 1, mine: true });

      return { ...prev, [msgId]: list };
    });

    if (layout.hapticsOnReact) {
      Haptics.selectionAsync().catch(() => {});
    }
    if (id && mid != null) {
      const req = removing
        ? removeReaction(id, mid, emoji)
        : addReaction(id, mid, emoji);
      req
        .then((rows) => {
          setReactionsMap((prev) => ({
            ...prev,
            [msgId]: collapseReactions(rows, meId),
          }));
        })
        .catch(() => {
          /* keep optimistic */
        });
    }
  };

  const reactFromMenu = (emoji: string) => {
    if (!menuTarget) return;
    handleReact(menuTarget.msg.id, emoji);
    Haptics.selectionAsync().catch(() => {});
  };

  const toggleStarFromMenu = () => {
    const msg = menuTarget?.msg;
    const mid = msg ? serverMessageId(msg.id) : null;
    if (!id || !msg || mid == null) return;
    const wasStarred = !!msg.isStarred;
    const isStarred = !wasStarred;
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, isStarred } : m)));
    setMessageStarred(id, mid, isStarred).catch(() => {
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, isStarred: wasStarred } : m)));
      appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
    });
  };

  const replyFromMenu = () => {
    if (menuTarget) setReplyTargets([menuTarget.msg]);
  };

  const copyFromMenu = () => {
    const words = menuTarget && copyText(menuTarget.msg);
    if (words) Clipboard.setStringAsync(words).catch(() => {});
  };

  /** Opens the list of chats for what may leave this one; what may not is said, and stays. */
  const chooseForward = useCallback(
    (list: Message[]) => {
      if (apiChatInfo?.privacy?.forwarding_disabled) {
        appAlert(t('chat.privacy_restricted_title'), t('chat.privacy_forwarding_body'));
        return;
      }
      const can = list.filter((m) => forwardBody(m));
      if (can.length === 0) showToast(t('chat.forward_none'));
      setForwardSome(can.length < list.length);
      setForwardTargets(can);
    },
    [apiChatInfo?.privacy?.forwarding_disabled],
  );

  const forwardFromMenu = () => {
    if (menuTarget) chooseForward([menuTarget.msg]);
  };

  const editFromMenu = () => {
    if (!menuTarget) return;
    const msg = menuTarget.msg;
    setEditingMsgId(msg.id);
    write(msg.text);
    setReplyTargets([]);
    openKeyboard(() => composerInputRef.current);
  };

  const deleteFromMenu = () => {
    if (menuTarget) askDelete([menuTarget.msg]);
  };

  const cancelEdit = () => {
    setEditingMsgId(null);
    write('');
  };

  /**
   * A sticker in the thread is identified by its media URL, which is what
   * the saved pack stores too — so this works for stickers I sent and for
   * ones I received.
   */
  const savedStickerFor = (msg: Message) => {
    const uri = msg.attachment?.kind === 'sticker' ? msg.attachment.uri : null;
    if (!uri) return null;
    for (const pack of stickerPacks) {
      const hit = pack.stickers?.find((s) => mediaFileURL(s.url) === uri);
      if (hit) return hit;
    }
    return null;
  };

  const isStickerSaved = (msg: Message) => !!savedStickerFor(msg);

  const toggleSavedSticker = async () => {
    const msg = menuTarget?.msg;
    closeMenu();
    if (!msg || msg.attachment?.kind !== 'sticker') return;
    const existing = savedStickerFor(msg);
    try {
      if (existing) {
        await removeSticker(existing.id);
        showToast(t('stickers.removed'));
      } else {
        // The message carries a media URL; recover the id from it.
        const mediaId = msg.attachment.uri.match(/media\/([0-9a-f-]{36})\/file/i)?.[1];
        if (!mediaId) return;
        const audioId = msg.attachment.audioUri ? mediaIdFromURL(msg.attachment.audioUri) : null;
        await saveSticker({ media_id: mediaId, ...(audioId ? { audio_media_id: audioId } : {}) });
        showToast(t('stickers.saved'));
      }
      await refreshStickerPacks();
    } catch {
      appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
    }
  };

  /** Open the gallery positioned on the tapped item. */
  const openViewer = useCallback(
    (msg: Message) => {
      const i = galleryItems.findIndex((g) => g.id === msg.id);
      if (i >= 0) setViewerStart(i);
    },
    [galleryItems],
  );

  const replyFromViewer = useCallback(
    (msgId: string) => {
      const msg = messages.find((m) => m.id === msgId);
      setViewerStart(null);
      if (msg) setReplyTargets([msg]);
    },
    [messages],
  );

  const forwardFromViewer = useCallback(
    (msgId: string) => {
      const msg = messages.find((m) => m.id === msgId);
      setViewerStart(null);
      if (msg) chooseForward([msg]);
    },
    [chooseForward, messages],
  );

  // ── Multi-select ─────────────────────────────────────────────────────────
  const startSelection = (msg: Message) => {
    setSelectedIds(new Set([msg.id]));
    Haptics.selectionAsync().catch(() => {});
  };

  const toggleSelect = (msgId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(msgId)) next.delete(msgId);
      else next.add(msgId);
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const selectFromMenu = () => {
    if (menuTarget) startSelection(menuTarget.msg);
  };

  // Resolve currently-selected (and not-deleted) messages — used by bulk actions.
  const selectedMessages = (): Message[] =>
    visible.filter((m) => selectedIds.has(m.id) && !m.deletedAt);

  // One reply to all of them (#377), quoted in the order they were said.
  const bulkReply = () => {
    const list = selectedMessages();
    // A quote points at the server's id, which one still on its way out lacks.
    const sent = list.length > 1 ? list.filter((m) => serverMessageId(m.id) != null) : list;
    if (sent.length === 0) return;
    if (sent.length > MAX_REPLY_QUOTES) {
      showToast(t('chat.reply_too_many', { count: MAX_REPLY_QUOTES }));
      return;
    }
    if (editingMsgId) cancelEdit();
    setReplyTargets(sent);
    clearSelection();
    openKeyboard(() => composerInputRef.current);
  };

  const bulkForward = () => {
    const list = selectedMessages();
    if (list.length > 0) chooseForward(list);
  };

  const bulkDelete = () => {
    const list = selectedMessages();
    if (list.length === 0) return;
    askDelete(list);
  };

  const bulkCopy = () => {
    const txt = selectedMessages()
      .map(copyText)
      .filter(Boolean)
      .join('\n\n');
    if (txt) Clipboard.setStringAsync(txt).catch(() => {});
    clearSelection();
  };

  // "For everyone" is only offered when every one of them is mine. A message
  // that has not gone out has no "everyone" yet: there is one way to delete it.
  const askDelete = (targets: Message[]) => {
    const count = targets.length;
    const sent = targets.some((m) => serverMessageId(m.id) != null);
    appAlert(count > 1 ? t('chat.delete_count_title', { count }) : t('chat.delete_confirm_title'), undefined, [
      ...(sent && targets.every((m) => m.fromMe)
        ? [{ text: t('chat.delete_for_everyone'), style: 'destructive' as const, onPress: () => confirmDelete(targets, 'all') }]
        : []),
      {
        text: sent ? t('chat.delete_for_me') : t('chat.delete'),
        style: 'destructive',
        onPress: () => confirmDelete(targets, 'me'),
      },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  // Apply the delete action chosen in the dialog: one message (from the
  // context menu) or many (from selection mode). Both show at once and are
  // undone, with a word, if the server does not take them.
  const confirmDelete = (targets: Message[], scope: 'me' | 'all') => {
    if (!id) return;
    const before = messages;
    const failed = () => appAlert(t('chat.delete_failed'), t('chats.action_failed_body'));
    const sent = targets.filter((m) => serverMessageId(m.id) != null);
    // Not on the server yet, so there is nothing to ask it: out of the queue.
    const local = targets.filter((m) => serverMessageId(m.id) == null).map((m) => m.id);
    if (local.length > 0) {
      setMessages((prev) => withoutMessages(prev, local));
      for (const tempId of local) discardSend(id, tempId).catch(() => {});
    }
    Haptics.impactAsync(
      scope === 'all' ? Haptics.ImpactFeedbackStyle.Rigid : Haptics.ImpactFeedbackStyle.Light,
    ).catch(() => {});
    clearSelection();
    if (sent.length === 0) return;

    if (scope === 'me') {
      const ids = sent.map((m) => m.id);
      const serverIds = ids.map(Number);
      setMessages((prev) => withoutMessages(prev, ids));
      hideMessages(id, serverIds)
        .then(() => removeCachedMessages(serverIds).catch(() => {}))
        .catch(() => {
          setMessages((prev) => putBack(prev, before, ids));
          failed();
        });
      return;
    }

    // For everyone: the message is emptied and leaves a line saying so.
    const deletedAt = new Date().toISOString();
    const ids = new Set(sent.map((m) => m.id));
    setMessages((prev) => prev.map((m) => (ids.has(m.id) ? { ...m, deletedAt, text: '' } : m)));
    void Promise.allSettled(sent.map((m) => apiDeleteMessage(id, Number(m.id)))).then((results) => {
      const refused = new Set(sent.filter((_, i) => results[i].status === 'rejected').map((m) => m.id));
      const kept = new Map(before.filter((m) => refused.has(m.id)).map((m) => [m.id, m]));
      removeCachedMessages(sent.filter((m) => !kept.has(m.id)).map((m) => Number(m.id))).catch(() => {});
      if (kept.size === 0) return;
      setMessages((prev) => prev.map((m) => kept.get(m.id) ?? m));
      failed();
    });
  };

  // Forward for real: one POST per message into the destination chat,
  // encrypted for that chat's peer (not this one's). This used to append
  // to the in-memory MESSAGES fixture, so forwards vanished on reload.
  /**
   * Send one message on to your story.
   *
   * Opens the normal composer prefilled rather than publishing straight
   * away: a story carries a caption, a duration and an audience, and
   * publishing on a single tap would decide all three for you.
   *
   * One at a time — a story is a single frame, so a multi-select forward has
   * no meaning here and the option is hidden for it.
   */
  /**
   * Change the disappearing timer from inside the conversation.
   *
   * Either side may, including turning off what the other turned on: it is a
   * property of this conversation and both people live with it. It applies
   * only here — one chat's timer says nothing about any other.
   */
  const pickDisappearing = () => {
    if (!id) return;
    const current = apiChatInfo?.disappear_seconds ?? 0;
    appAlert(
      t('chat_info.disappearing'),
      t('chat_info.disappearing_hint'),
      DISAPPEAR_OPTIONS.map((sec) => ({
        text: sec === 0 ? t('chat_info.off') : t(`chat_info.disappear_${sec}` as never),
        selected: sec === current,
        onPress: () => {
          setDisappearing(id, sec).catch(() => {
            appAlert(t('chat.edit_failed'), t('chats.action_failed_body'));
          });
        },
      })),
    );
  };

  const forwardToStory = () => {
    const msg = forwardTargets[0];
    if (!msg) return;
    if (apiChatInfo?.privacy?.forwarding_disabled) {
      appAlert(t('chat.privacy_restricted_title'), t('chat.privacy_forwarding_body'));
      return;
    }
    setForwardTargets([]);
    clearSelection();

    const media = msg.media;
    const params = new URLSearchParams();
    if (media?.uri) {
      params.set('forwardMedia', media.uri);
      params.set('forwardKind', media.type === 'video' ? 'video' : 'image');
    }
    if (msg.text) params.set('forwardText', msg.text);
    // The story carries a "forwarded" sign at the top, apart from the caption;
    // the person can take it off before publishing.
    params.set('forwarded', '1');
    router.push(`/camera?${params.toString()}`);
  };

  const forwardTo = async (destChatIds: string[]) => {
    if (forwardTargets.length === 0 || destChatIds.length === 0) return;
    if (apiChatInfo?.privacy?.forwarding_disabled) {
      appAlert(t('chat.privacy_restricted_title'), t('chat.privacy_forwarding_body'));
      return;
    }
    const toSend = [...forwardTargets];

    Haptics.selectionAsync().catch(() => {});
    setForwardTargets([]);
    clearSelection();

    const { failed, blocked } = await forwardAll(toSend, destChatIds.slice(0, FORWARD_MAX_TARGETS), async (destChatId, msg, out) => {
      // Forwarding is not exempt: a message that was encrypted in one
      // conversation must not leave in the clear from another, and an
      // unknown destination is not a licence to send in the clear.
      const payload = await encryptForChat(destChatId, getCachedChat(destChatId), out.body);
      // Carry the hop count and, for a forwarded channel post, the way
      // back to it. Without this the label never appears, because the
      // server only ever saw a first-hand message.
      await apiSendMessage(destChatId, payload, out.type, undefined, null, {
        // The count this message already carried; the server adds the hop.
        forwardCount: msg.forwardCount ?? 0,
        sourceChannelId: msg.sourceChannelId,
        sourcePostId: msg.sourcePostId,
        sourceChatId: msg.sourceChatId ?? id,
        sourceMessageId: msg.sourceMessageId ?? serverMessageId(msg.id) ?? undefined,
        mediaIds: out.mediaIds,
      });
    });
    if (blocked) reportE2EEBlocked(blocked);
    else if (failed) appAlert(t('chats.action_failed_title'), t('chat.forward_failed', { count: failed }));
    await refreshChats().catch(() => {});
  };

  const replyFromSwipe = (msg: Message) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setReplyTargets([msg]);
  };

  /** Re-arm a message the outbox gave up on. Flips back to the clock icon
   * immediately — waiting for the retry itself to resolve would leave the
   * tap looking like it did nothing. */
  const handleRetry = (msgId: string) => {
    if (!id) return;
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, status: 'sending' } : m)));
    const local = localRetries.current.get(msgId);
    if (local) {
      localRetries.current.delete(msgId);
      local();
      return;
    }
    retrySend(id, msgId);
  };

  /** Absolute media URL back to the stored server path. */
  const stripApiBase = (uri: string) =>
    uri.startsWith('http') ? uri.replace(/^https?:\/\/[^/]+/, '') : uri;

  /** Wraps the selected text from the formatting bar (#434). */
  const applyFormattingMarker = (marker: string) => {
    const fallback = composerCursor ?? draft.length;
    const sel = composerSelection ?? { start: fallback, end: fallback };
    const wrapped = wrapSelection(draft, sel.start, sel.end, marker);
    write(wrapped.text, wrapped.selectionStart, wrapped.selectionEnd);
  };

  // Offered while text is selected, so the field keeps the platform's own
  // long-press (cursor loupe, selection) and edit menu (paste, spelling
  // replacements) that a long-press menu used to take away on iOS (#543).
  const hasComposerSelection =
    canCompose && !!composerSelection && composerSelection.end > composerSelection.start;

  const submitText = (text: string) => {
    if (!text) return;
    if (!canCompose || refuseMessageType('text')) return;
    // If we're editing an existing message, update it in place and bail out.
    if (editingMsgId) {
      const editId = editingMsgId;
      // The card stays while its link does; editing the link out drops it.
      const edited = messages.find((m) => m.id === editId)?.linkPreview;
      const keptPreview = edited && firstLink(text) === edited.url ? edited : undefined;
      setMessages((prev) =>
        prev.map((m) => (m.id === editId ? { ...m, text, edited: true, linkPreview: keptPreview } : m)),
      );
      setEditingMsgId(null);
      const mid = serverMessageId(editId);
      if (id && mid != null) {
        // A media message stores its payload (url, key, caption) in the
        // body. Sending bare text would overwrite it and lose the file for
        // good, so edit the caption inside the payload instead.
        const target = messages.find((m) => m.id === editId);
        const isMedia = !!target?.media;
        const body = isMedia
          ? encodeMediaContent(
              stripApiBase(target!.media!.uri),
              text,
              target!.media!.key ?? null,
              {
                w: target!.media!.width,
                h: target!.media!.height,
                ms: target!.media!.durationSec ? target!.media!.durationSec * 1000 : undefined,
                gif: target!.media!.gif,
              },
            )
          : encodeTextBody(text, keptPreview, target?.storyReply, target?.moreReplyIds);

        // Sealed like a new message: the server takes only an E2EE envelope,
        // and plaintext came back as a 400 that left the edit on this screen
        // alone (#356).
        encryptBody(body)
          .then((sealed) => apiEditMessage(id, mid, sealed))
          .then((dto) => {
            // Mapped from what was written, not from the envelope that came back.
            const plainDTO = { ...dto, content: body };
            const mapped = { ...mapApiMessage(plainDTO, meId), mentions: mentionsIn(text) };
            // Keep the resolved media we already have; the round-trip only
            // needs to confirm the edit.
            if (isMedia && target?.media) mapped.media = { ...target.media };
            // Linked again: the answer carries what it quotes only as ids.
            setMessages((prev) => linkReplies(prev.map((m) => (m.id === editId ? mapped : m))));
            saveCachedMessages(id, [{ dto: plainDTO, body }]).catch(() => {});
          })
          .catch(() => {
            // Put back what the server still holds, and say the edit failed:
            // a silent optimistic edit is how this went unnoticed.
            if (target) setMessages((prev) => prev.map((m) => (m.id === editId ? target : m)));
            appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
          });
      }
      return;
    }
    // The draft's card goes only if it is for this text's link and has
    // finished loading; a send never waits for a page (#353).
    const linkPreview =
      draftPreview?.preview && !draftPreview.loading && firstLink(text) === draftPreview.url
        ? draftPreview.preview
        : undefined;
    sendBody(text, { linkPreview });
  };

  /** Words, or a GIF from the search (#751), which goes as a link where the words go. */
  const sendBody = (text: string, { linkPreview, gif, mod }: { linkPreview?: LinkPreview; gif?: GifLink; mod?: ModRef }) => {
    const tempId = `tmp_${Date.now()}`;
    const [reply, ...moreReplies] = replyTargets.map(quoteOf);
    const moreReplyIds = moreReplies.flatMap((r) => serverMessageId(r.id) ?? []);
    // Queued (not 'sent') for anything that goes through the outbox: the
    // bubble is on screen but the network has not confirmed it yet, and
    // WhatsApp's clock icon — not a checkmark — is what that means.
    appendMessage({
      id: tempId,
      text,
      ...(linkPreview ? { linkPreview } : {}),
      ...(gif ? { media: gifMedia(gif) } : {}),
      ...(mod ? { mod } : {}),
      mentions: mentionsIn(text),
      replyTo: reply,
      ...(moreReplies.length ? { moreReplies, moreReplyIds } : {}),
      status: id ? 'sending' : 'sent',
    });
    setReplyTargets([]);
    if (id) {
      // Persist first, network after: this is the whole fix for a message
      // that used to vanish if the app closed before the send finished.
      // Direct and group chats are end-to-end encrypted or they do not send.
      // Encryption itself happens inside the outbox, at the moment
      // of actual send, not here: sealing now would spend a ratchet step on
      // a message that has not even tried the network yet.
      const replyTo = reply ? serverMessageId(reply.id) ?? undefined : undefined;
      queueTextMessage({
        id: tempId,
        chatId: id,
        senderId: meId ?? '',
        // The card is sealed with the words, inside the same envelope.
        text: encodeTextBody(text, linkPreview, null, moreReplyIds, gif, mod),
        replyToId: replyTo,
      });
    }
    mods.heard({ text, senderId: meId ?? '', senderName: currentUser?.display_name || currentUser?.username || '', at: Date.now(), mine: true, mod });
  };

  const sendFoundGif = ({ send }: GifHit) => {
    if (!canCompose || refuseMessageType('text') || refuseMessageType('image')) return;
    sendBody('', { gif: send });
  };

  const handleSend = () => {
    const text = draft.trim();
    if (!text || !canCompose) return;
    const own = editingMsgId ? null : mods.written(text, commands);
    if (own) {
      write('');
      mods.run(own.command, own.values, own.words);
      return;
    }
    if (mods.compose && !editingMsgId) void mods.compose(text).then(submitText);
    else submitText(text);
    write('');
    setDismissedPreviewUrl(null);
    typingSentRef.current = false;
    if (id) apiSetTyping(id, false).catch(() => {});
  };

  /**
   * Send a sticker. It goes as message_type 'sticker' carrying the media
   * URL, so it is not E2EE-wrapped like text — the bytes already live on
   * the server as a media object either way.
   */
  const sendSticker = async (sticker: StickerDTO) => {
    if (!canCompose || !id || refuseMessageType('sticker')) return;
    noteStickerUsed(sticker);

    const tempId = `tmp-${Date.now()}`;
    const uri = mediaFileURL(sticker.url);
    const audioUri = sticker.audio_url ? mediaFileURL(sticker.audio_url) : undefined;
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        text: '',
        fromMe: true,
        timestamp: nowTime(),
        sentAt: new Date().toISOString(),
        status: 'sending',
        attachment: { kind: 'sticker', uri, audioUri, width: STICKER_BUBBLE_SIZE, height: STICKER_BUBBLE_SIZE },
      },
    ]);

    try {
      const dto = await apiSendMessage(
        id,
        await encryptBody(encodeStickerContent(sticker.url, sticker.audio_url)),
        'sticker',
        undefined,
        undefined,
        // Both files are linked to the message: that is what lets the people in
        // this chat fetch them, and nobody else.
        { mediaIds: stickerMediaIds(sticker), clientMsgId: tempId },
      );
      setMessages((prev) => {
        const mapped = mapApiMessage(dto, meId);
        mapped.attachment = { kind: 'sticker', uri, audioUri, width: STICKER_BUBBLE_SIZE, height: STICKER_BUBBLE_SIZE };
        if (!prev.some((m) => m.id === tempId || m.id === mapped.id)) return [...prev, mapped];
        return landSent(prev, tempId, mapped);
      });
      await refreshChats();
    } catch {
      // Kept as a failed bubble with a retry, as every other send is. The
      // retry reuses the id, so a send that did land is not written twice.
      markSendFailed(tempId, () => {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        void sendSticker(sticker);
      });
    }
  };

  const addAsset = async (
    asset: Pick<PickedAsset, 'uri' | 'type' | 'width' | 'height' | 'duration' | 'mimeType' | 'gif'> & { wear?: Wear },
    captionOverride?: string,
    viewLimit?: number | null,
    /** What is being written has nothing to do with it, and stays. */
    keepDraft = false,
  ) => {
    if (!canCompose || refuseMessageType(asset.type === 'video' ? 'video' : 'image')) return;
    // The editor hands its caption in directly. Reading `draft` here would
    // see the value from before setDraft landed — React state is async, so
    // the caption was always empty on the first send.
    const caption = (captionOverride ?? draft).trim();
    const kind = asset.type === 'video' ? 'video' : 'image';
    const localUri = asset.uri;
    const media: MediaAttachment = {
      type: kind,
      uri: localUri,
      durationSec: asset.duration ? Math.round(asset.duration / 1000) : undefined,
      width: asset.width,
      height: asset.height,
      ...(asset.gif ? { mime: asset.gif.mime, gif: true } : {}),
    };
    const tempId = `tmp_${Date.now()}`;
    const replyTo = replyTarget ? serverMessageId(replyTarget.id) : null;
    appendMessage({
      id: tempId,
      text: caption,
      media,
      replyTo: replyTarget
        ? quoteOf(replyTarget)
        : undefined,
    });
    if (!keepDraft) write('');
    clearSingleReply();
    if (asset.gif) keepGif(localUri, asset.gif);
    if (!id) return;
    if (!meId) return;
    queueMediaMessage({
      id: tempId,
      chatId: id,
      senderId: meId,
      replyToId: replyTo ?? undefined,
      job: {
        kind,
        uri: localUri,
        mimeType: asset.mimeType ?? (kind === 'video' ? 'video/mp4' : 'image/jpeg'),
        width: asset.width,
        height: asset.height,
        durationMs: asset.duration ? Math.round(asset.duration) : undefined,
        caption,
        viewLimit,
        gif: asset.gif ? true : undefined,
        wear: asset.wear,
      },
    });
  };

  /** One of the GIFs sent from this phone before (#751). */
  const sendMyGif = (gif: MyGif) => {
    const uri = gifFileUri(gif);
    if (uri) void addAsset({ uri, type: 'image', width: gif.w, height: gif.h, mimeType: gif.mime, gif }, '', undefined, true);
  };

  /** Keeps a GIF someone sent with the person's own, to send it again. */
  const keepReceivedGif = async (msg: Message) => {
    const mediaId = msg.media && mediaIdFromURL(msg.media.uri);
    const uri = mediaId ? await ensureLocal(mediaId, { key: msg.media?.key, mime: msg.media?.mime }) : null;
    const gif = uri ? await readGif(uri) : null;
    showToast(t(uri && gif && keepGif(uri, gif) ? 'gifs.kept' : 'gifs.keep_failed'));
  };

  const handleAcceptRequest = async () => {
    if (!id) return;
    try {
      await acceptChat(id);
      await refreshChats();
    } catch {
      // stay pending; user can retry
    }
  };

  const handleDeclineRequest = async () => {
    if (!id) return;
    try {
      await blockChat(id);
      await refreshChats();
    } catch {
      // stay pending
    }
  };

  const pickFromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      // The file as it is, so that a GIF still moves: `preparePicked` makes a photo lighter.
      quality: 1,
    });
    if (!result.canceled && result.assets[0]) await openPicked(result.assets[0]);
  };

  /** A GIF from the phone (#751). On Android its library has them mixed with the photos. */
  const pickGif = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (!result.canceled && result.assets[0]) await openPicked(result.assets[0]);
  };

  const openPicked = async (asset: ImagePicker.ImagePickerAsset) => {
    try {
      openEditor(await preparePicked(asset));
    } catch (err) {
      if (err instanceof GifTooBig) appAlert(t('gifs.too_big_title'), t('gifs.too_big_body'));
      else appAlert(t('chats.action_failed_title'), t('stickers.create_failed_unreadable'));
    }
  };

  const openCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      // Camera denial must not discard the attachment flow. The gallery is a
      // safe, explicit fallback and keeps the same encrypted send path.
      await pickFromLibrary();
      return;
    }
    // No camera hardware (an emulator) makes the system picker throw rather
    // than cancel. The gallery is the way to attach something on that device.
    let result: ImagePicker.ImagePickerResult;
    try {
      result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images', 'videos'],
        quality: 0.8,
        videoMaxDuration: 60,
      });
    } catch {
      await pickFromLibrary();
      return;
    }
    if (!result.canceled && result.assets[0]) openEditor(result.assets[0]);
  };

  /**
   * Every image and video goes through the editor before sending, so crop,
   * draw, text and stickers are always one step away.
   */
  const openEditor = (asset: PickedAsset) => {
    setPendingAsset(asset);
    setEditorAsset({ uri: asset.uri, type: asset.type === 'video' ? 'video' : 'image', moving: !!asset.gif });
    setEditorMode('send');
  };

  /** Pick a photo or video and open the editor in sticker mode. */
  const pickForSticker = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      quality: 1,
    });
    if (!result.canceled && result.assets[0]) makeSticker(result.assets[0]);
  };

  /** Turn the picked media into a sticker instead of sending it. */
  const makeSticker = (asset: ImagePicker.ImagePickerAsset) => {
    setPendingAsset(asset);
    setEditorAsset({ uri: asset.uri, type: asset.type === 'video' ? 'video' : 'image' });
    setEditorMode('sticker');
  };

  const handleEditorDone = async (res: EditorResult) => {
    const original = pendingAsset;
    setEditorAsset(null);
    setPendingAsset(null);

    if (editorMode === 'sticker') {
      try {
        await createStickerFromImage(res.uri);
        showToast(t('stickers.saved'));
      } catch (err) {
        const reason = err instanceof StickerPrepareError ? err.reason : 'upload';
        appAlert(t('stickers.create_failed_title'), t(`stickers.create_failed_${reason}`));
      }
      return;
    }

    // Reuse the existing upload+send path, with the edited file swapped in.
    if (original) {
      addAsset(
        { ...original, uri: res.uri, type: res.type === 'video' ? 'video' : 'image', ...(res.edited ? { mimeType: res.mime } : {}), wear: res.wear },
        res.caption,
        res.viewLimit,
      );
    }
  };

  /**
   * Send a rich attachment (location, contact, poll, event…).
   *
   * This used to only append locally, so nothing ever left the device —
   * the bubble vanished on reload. The payload is JSON in the message
   * body, using the message_type the schema already allowed.
   */
  const sendAttachment = async (attachment: MessageAttachment, { quiet = false, tempId = `tmp_${Date.now()}` }: { quiet?: boolean; tempId?: string } = {}) => {
    const wireType = ATTACHMENT_WIRE_TYPE[attachment.kind];
    if (wireType && refuseMessageType(wireType)) return;
    if (attachment.kind === 'wink' && waitBeforeWink()) return;
    // The sender sees their own wink play: half the fun is watching it go.
    if (attachment.kind === 'wink' && attachment.wink) playWink(attachment.wink);
    const reply = replyTarget;
    appendMessage({
      id: tempId,
      text: '',
      attachment,
      replyTo: reply
        ? quoteOf(reply)
        : undefined,
    });
    clearSingleReply();
    setComposeKind(null);

    // Documents upload their bytes separately and are sent there.
    if (!id || attachment.kind === 'document') return;

    if (!wireType) return;
    const chatId = id;
    const send = async () => {
      try {
        const dto = await apiSendMessage(
          chatId,
          await encryptBody(JSON.stringify(attachment)),
          wireType,
          reply ? serverMessageId(reply.id) ?? undefined : undefined,
          undefined,
          { clientMsgId: tempId },
        );
        // The bubble becomes the server's message. It used to stay a temp
        // bubble, waiting for the realtime echo to clear it by matching empty
        // text, which also cleared any photo still uploading.
        const mapped = { ...mapApiMessage(dto, meId), attachment };
        setMessages((prev) => {
          const sent = prev.find((m) => m.id === tempId);
          return landSent(prev, tempId, { ...sent, ...mapped });
        });
        await refreshChats();
      } catch (err) {
        // Too soon after the last wink: the moment has passed, so the row
        // goes and the wait is said, as for a nudge (#680).
        if (attachment.kind === 'wink' && err instanceof ApiError && err.status === 429) {
          setMessages((prev) => prev.filter((m) => m.id !== tempId));
          sayWinkWait(chatId);
          return;
        }
        markSendFailed(tempId, () => void send());
        // `quiet`: the screen has moved on, and the bubble keeps the retry.
        if (!quiet) appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
      }
    };
    await send();
  };

  /** How long until another wink may go to this chat; says so and returns true when it is too soon. */
  const waitBeforeWink = (): boolean => {
    if (!id) return false;
    const last = lastWinkAt.get(id);
    const left = last ? last + WINK_COOLDOWN_MS - Date.now() : 0;
    if (left > 0) {
      appAlert(t('chat.wink_wait_title'), t('chat.wink_wait_body', { seconds: Math.ceil(left / 1000) }));
      return true;
    }
    lastWinkAt.set(id, Date.now());
    return false;
  };
  const sayWinkWait = (chatId: string) => {
    lastWinkAt.set(chatId, Date.now());
    appAlert(t('chat.wink_wait_title'), t('chat.wink_wait_body', { seconds: Math.ceil(WINK_COOLDOWN_MS / 1000) }));
  };

  /**
   * Send one of the person's own winks (#680).
   *
   * The file is encrypted with a key of its own and uploaded fresh each time,
   * like a photo: the server lets a file go once everyone has it, so a copy
   * cannot be reused for the next chat. The key rides in the encrypted body,
   * and the file is named in the message so the other person may fetch it.
   */
  const sendCustomWink = async (saved: SavedWink) => {
    if (!id || refuseMessageType('wink') || waitBeforeWink()) return;
    const uri = winkFileUri(saved);
    if (!uri) return;
    const chatId = id;
    const tempId = `tmp_${Date.now()}`;
    const reply = replyTarget;
    const placeholder: CustomWinkRef = {
      url: '/api/media/00000000-0000-0000-0000-000000000000/file',
      key: '',
      nonce: '',
      mime: saved.mime,
      w: saved.w,
      h: saved.h,
      ms: saved.ms,
      bytes: saved.bytes,
      ...(saved.name ? { name: saved.name } : {}),
    };
    appendMessage({
      id: tempId,
      text: '',
      attachment: { kind: 'wink', custom: placeholder, localUri: uri },
      replyTo: reply
        ? quoteOf(reply)
        : undefined,
    });
    clearSingleReply();
    setComposeKind(null);
    // The sender sees it play from the file already here.
    void playCustomWink(placeholder, uri);

    const send = async () => {
      try {
        const { object, key } = await uploadEncryptedMedia({
          uri,
          mimeType: saved.mime,
          width: saved.w,
          height: saved.h,
          ...(saved.ms > 0 ? { durationMs: saved.ms } : {}),
        });
        const ref: CustomWinkRef = { ...placeholder, url: object.url, key: key.key, nonce: key.nonce };
        const dto = await apiSendMessage(
          chatId,
          await encryptBody(customWinkBody(ref)),
          'wink',
          reply ? serverMessageId(reply.id) ?? undefined : undefined,
          undefined,
          { clientMsgId: tempId, mediaIds: [object.id] },
        );
        const attachment: MessageAttachment = { kind: 'wink', custom: ref, localUri: uri };
        const mapped = { ...mapApiMessage(dto, meId), attachment };
        setMessages((prev) => {
          const sent = prev.find((m) => m.id === tempId);
          return landSent(prev, tempId, { ...sent, ...mapped });
        });
        void refreshChats();
      } catch (err) {
        if (err instanceof ApiError && err.status === 429) {
          setMessages((prev) => prev.filter((m) => m.id !== tempId));
          sayWinkWait(chatId);
          return;
        }
        if (err instanceof ApiError && err.status === 413) {
          setMessages((prev) => prev.filter((m) => m.id !== tempId));
          appAlert(t('chat.wink_too_large_title'), t('chat.wink_too_large_body'));
          return;
        }
        markSendFailed(tempId, () => void send());
        appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
      }
    };
    await send();
  };

  /**
   * Send a nudge (#126).
   *
   * Not through sendAttachment, because a nudge is refused in ways nothing
   * else is: too soon after the last one, or in a chat where it cannot go
   * at all. A refused nudge is not a failed message to retry later — the
   * moment has passed — so its row is taken back out and the reason shown.
   */
  const sendNudge = async () => {
    if (!id || refuseMessageType('nudge')) return;
    if (isGroup || isPending || apiChatInfo?.is_self) {
      appAlert(t('chat.nudge_not_allowed_title'), t('chat.nudge_not_allowed_body'));
      return;
    }
    const wait = nudgeCooldownLeft(lastNudgeAt.get(id));
    if (wait > 0) {
      appAlert(t('chat.nudge_wait_title'), t('chat.nudge_wait_body', { seconds: Math.ceil(wait / 1000) }));
      return;
    }
    const chatId = id;
    lastNudgeAt.set(chatId, Date.now());
    const tempId = `tmp_${Date.now()}`;
    appendMessage({ id: tempId, text: '', attachment: { kind: 'nudge' } });
    // The sender's screen rattles too, quietly: MSN shook both windows.
    playNudgeFeedback({ sound: false });
    shakeScreen();
    try {
      const dto = await apiSendMessage(
        chatId,
        await encryptBody(JSON.stringify({ kind: 'nudge' })),
        'nudge',
        undefined,
        undefined,
        { clientMsgId: tempId },
      );
      const mapped: Message = { ...mapApiMessage(dto, meId), attachment: { kind: 'nudge' } };
      setMessages((prev) => {
        const sent = prev.find((m) => m.id === tempId);
        return landSent(prev, tempId, { ...sent, ...mapped });
      });
      void refreshChats();
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      if (err instanceof ApiError && err.status === 429) {
        const left = Math.max(1, Math.ceil(nudgeCooldownLeft(lastNudgeAt.get(chatId)) / 1000));
        appAlert(t('chat.nudge_wait_title'), t('chat.nudge_wait_body', { seconds: left }));
        return;
      }
      lastNudgeAt.delete(chatId);
      if (err instanceof ApiError && err.code === 'nudge_not_allowed') {
        appAlert(t('chat.nudge_not_allowed_title'), t('chat.nudge_not_allowed_body'));
        return;
      }
      appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
    }
  };

  /**
   * Share a live position. The message is sent and then kept up to date by
   * data/live-location.ts, which works whether or not this screen is open.
   */
  const shareLive = async (durationMs: number | null) => {
    if (!id || refuseMessageType('location')) return;
    try {
      const { dto, attachment } = await startLiveShare(id, durationMs);
      setComposeKind(null);
      setMessages((prev) =>
        prev.some((m) => m.id === String(dto.id))
          ? prev
          : [...prev, mapApiMessage({ ...dto, content: JSON.stringify(attachment) }, meId)],
      );
      void refreshChats();
    } catch (err) {
      if (err instanceof LiveLocationError) {
        const key = err.reason === 'permission' ? 'permission' : err.reason === 'services' ? 'services' : 'error';
        appAlert(t(`location.${key}_title`), t(`location.${key}_body`));
      } else {
        appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
      }
    }
  };

  const pickDocument = async () => {
    if (refuseMessageType('document')) return;
    const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    const dot = asset.name.lastIndexOf('.');
    const ext = dot >= 0 ? asset.name.slice(dot + 1) : 'file';
    const bytes = asset.size ?? 0;
    const sizeLabel =
      bytes >= 1024 * 1024
        ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
        : bytes > 0
          ? `${Math.max(1, Math.round(bytes / 1024))} KB`
          : '—';
    if (!id || !meId || !asset.uri) return;
    const tempId = `tmp_${Date.now()}`;
    const reply = replyTarget;
    const job: MediaJob = {
      kind: 'document',
      uri: asset.uri,
      mimeType: asset.mimeType ?? 'application/octet-stream',
      name: asset.name,
      caption: '',
      doc: { ext, sizeLabel },
    };
    appendMessage({
      id: tempId,
      text: '',
      ...jobBubble(job),
      replyTo: reply
        ? quoteOf(reply)
        : undefined,
    });
    clearSingleReply();
    queueMediaMessage({
      id: tempId,
      chatId: id,
      senderId: meId,
      replyToId: reply ? serverMessageId(reply.id) ?? undefined : undefined,
      job,
    });
  };

  const handleAttachPick = (key: string) => {
    dock.close();
    if (key === 'gallery') pickFromLibrary();
    else if (key === 'camera') openCamera();
    else if (key === 'make_sticker') pickForSticker();
    else if (key === 'document') pickDocument();
    else setComposeKind(key);
  };

  /**
   * Send a game to the chat. The card opens a table for whoever taps it, so
   * nothing starts until someone does. The words travel with it for versions
   * of the app that do not know these games.
   */
  const sendGameCard = (game: GameId, how?: { quiet: boolean }) => {
    dock.close();
    void sendAttachment(
      {
        kind: 'game',
        game,
        name: t(gameNameKey(game)),
        tagline: t(`play.about_${gameWord(game)}`),
        color: GAME_FLAT[game],
        icon: 'game-controller',
      },
      how,
    );
  };

  const handleVote = (msgId: string, optionId: string) => {
    let updated: MessageAttachment | null = null;
    setMessages((prev) =>
      prev.map((m) => {
        const att = m.attachment;
        if (m.id !== msgId || !att || att.kind !== 'poll') return m;
        const options = att.options.map((o) => {
          if (o.id === optionId) {
            return { ...o, voted: !o.voted, votes: o.votes + (o.voted ? -1 : 1) };
          }
          if (!att.multi && o.voted) {
            return { ...o, voted: false, votes: o.votes - 1 };
          }
          return o;
        });
        updated = { ...att, options };
        return { ...m, attachment: updated };
      }),
    );

    // Votes are their own record on the server, not an edit of the message.
    // Editing is the author's alone, so persisting a vote that way returned
    // 403 on every poll the user did not create themselves.
    const mid = serverMessageId(msgId);
    if (id && mid != null && updated) {
      const chosen = (updated as Extract<MessageAttachment, { kind: 'poll' }>).options
        .filter((o) => o.voted)
        .map((o) => o.id);
      votePoll(id, mid, chosen)
        .then((tally) => applyPollTally(msgId, tally))
        .catch(() => {
          appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
        });
    }
  };

  /**
   * Replace a poll's counts with the server's, which is the only place they
   * are authoritative — the optimistic update above only knows about this
   * user's own click.
   */
  const applyPollTally = (msgId: string, tally: PollTally) => {
    setMessages((prev) =>
      prev.map((m) => {
        const att = m.attachment;
        if (m.id !== msgId || !att || att.kind !== 'poll') return m;
        return {
          ...m,
          attachment: {
            ...att,
            options: att.options.map((o) => ({
              ...o,
              votes: tally.counts[o.id] ?? 0,
              voted: tally.mine.includes(o.id),
            })),
          },
        };
      }),
    );
  };

  /**
   * Call outcomes, keyed by call id.
   *
   * The row a call leaves in the thread carries only the call id: whether it
   * was answered, missed, or is still running changes after the row is
   * written, so baking it into the message would make the thread lie.
   *
   * Fetched once per chat open. Cheap, and the alternative — a request per
   * call row — is not. And again when a call ends, also one this phone was not
   * in: whoever declined would keep a button to join a call that is over.
   */
  const callRunning = !!useActiveCall();
  const [callsEnded, setCallsEnded] = useState(0);
  useEffect(() => subscribeToCallEnded(() => setCallsEnded((n) => n + 1)), []);
  const [callLog, setCallLog] = useState<Record<string, CallLogEntry>>({});
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    callHistory()
      .then((rows) => {
        if (cancelled) return;
        const map: Record<string, CallLogEntry> = {};
        for (const r of rows ?? []) map[r.id] = r;
        setCallLog(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // A call keeps running while this screen is open, so its row is only final
    // once the call ends.
  }, [id, messages.length, callRunning, callsEnded]);

  // ── Verdade ou mentira room ───────────────────────────────────────────────────
  const [gameOpen, setGameOpen] = useState(false);

  /**
   * Who is at the table.
   *
   * A one-to-one chat used to yield nobody, so the game entry in that chat's
   * info screen led to a refusal — and the engine never needed a group in the
   * first place. It takes a list of ids, derives the turn from
   * (seed, round, ids), and rides the same encrypted message channel a pair
   * already shares. Two people are a game.
   */
  const gamePlayers = useMemo<GamePlayer[]>(() => {
    if (isGroup) {
      if (!group?.members?.length) return [];
      return group.members.map((m) => ({
        id: m.id,
        name: m.name || m.username,
        // The store keeps the handle with its @; the room adds its own.
        username: m.username?.replace(/^@/, '') || undefined,
        avatarUri: m.avatarUri,
      }));
    }
    const peerId = apiChatInfo?.peer_user_id;
    if (!peerId || !currentUser?.id) return [];
    // Ordered by id so both phones build the same list — the roulette is
    // derived from the order, and two different orders are two different games.
    return [
      {
        id: currentUser.id,
        name: currentUser.display_name || currentUser.username || '',
        username: currentUser.username?.replace(/^@/, '') || undefined,
        avatarUri: currentUser.avatar_uri ?? undefined,
      },
      {
        id: peerId,
        name: apiChatInfo?.title || apiChatInfo?.peer_username || '',
        username: apiChatInfo?.peer_username?.replace(/^@/, '') || undefined,
        avatarUri: apiChatInfo?.avatar_url ?? undefined,
      },
    ].sort((a, b) => a.id.localeCompare(b.id));
  }, [isGroup, group, apiChatInfo, currentUser]);

  const gamePayloads = useMemo<GameMessagePayload[]>(
    () => extractGamePayloads(messages),
    [messages],
  );

  /**
   * The group's ordinary conversation, for the room's chat strip.
   *
   * Game events and system notices are dropped: the room already renders the
   * game, and repeating it as chat lines would be the same information twice.
   * Everything here has been decrypted by the chat screen already — the room
   * never sees ciphertext, and never sends any either.
   */
  const gameChat = useMemo<GameChatMessage[]>(
    () =>
      messages
        .filter((m) => !m.system && !m.attachment && !m.deletedAt && m.text)
        .slice(-60)
        .map((m) => ({
          id: m.id,
          text: m.text,
          fromMe: m.fromMe,
          senderName: m.fromMe ? t('game.chat_you') : m.senderName ?? '',
          // Matched by id, not by name: two members can share a display name,
          // which in a game about whose turn it is would be the worst place
          // to guess.
          senderUsername: gamePlayers.find((p) => p.id === m.senderId)?.username,
        })),
    [messages, gamePlayers],
  );

  /**
   * Opened straight from the room, via `?game=1`.
   *
   * The game runs on this screen's message stream, so the room cannot host it
   * — it would need a second, unsynchronised copy. It sends people here
   * instead.
   *
   * Waits for the players: arriving before the chat has loaded would refuse a
   * game that is perfectly playable a second later. Once the chat is known and
   * still cannot seat two, say so — the route was a promise of a game, and
   * doing nothing at all is how the old games failed.
   */
  const gameRouteHandled = useRef(false);
  useEffect(() => {
    // A web game that lost the chat under it: it is played alone, and only needs the way back.
    if (openGame?.startsWith('web:') && !gameRouteHandled.current) {
      if (!apiChatInfo) return;
      gameRouteHandled.current = true;
      router.push({ pathname: '/games/web/[id]', params: { id: openGame.slice(4), chat: id, ...(gameTable ? { table: gameTable } : {}) } });
      return;
    }
    if ((openGame !== '1' && openGame !== BOWLING_ID) || gameRouteHandled.current) return;
    if (gamePlayers.length >= 2) {
      gameRouteHandled.current = true;
      if (openGame === BOWLING_ID) router.push(`/games/bowling?chat=${id}`);
      else setGameOpen(true);
      return;
    }
    if (!apiChatInfo) return; // chat not loaded yet
    if (isGroup && !group) return; // members still arriving
    gameRouteHandled.current = true;
    appAlert(t(openGame === BOWLING_ID ? 'bowling.title' : 'game.title'), t('game.need_two'));
  }, [id, openGame, gameTable, gamePlayers.length, apiChatInfo, isGroup, group]);

  const sendGame = (payload: GameMessagePayload) => {
    // The invite bubble and the engine share the same message shape; the
    // engine payload already carries kind/game plus its action fields.
    sendAttachment({
      ...payload,
      name: t('game.title'),
      tagline: t('game.round_of', { round: 1, max: MAX_ROUNDS }),
      color: '#6366F1',
      icon: 'help-circle',
    });
  };

  const bowlingEvents = useMemo(() => extractMatchEvents(messages, meId ?? null), [messages, meId]);
  const sendBowling = useStableCallback((match: MatchEvent) => {
    void sendAttachment({
      kind: 'game',
      game: BOWLING_ID,
      action: match.action,
      match,
      name: t('bowling.row'),
      tagline: t('bowling.invite'),
      color: GAME_FLAT.bowling,
      icon: 'bowling-ball',
    });
  });

  /** What was done in a web game, as a card. The game that sent it goes back into it. */
  const sendWeb = useStableCallback((play: WebPlay): string => {
    const tempId = `tmp_${Date.now()}`;
    games.current?.leave();
    void sendAttachment(
      {
        kind: 'game',
        game: 'web',
        web: play,
        name: webGame(play.id)?.name ?? '',
        tagline: play.text ?? '',
        color: GAME_FLAT.bowling,
        icon: 'game-controller',
      },
      { tempId },
    );
    return tempId;
  });
  const canSendWeb = canCompose && isMessageTypeAllowed('game');

  // Lets the call screen play this same game over this chat (see data/game-bridge.ts).
  const bridgeSend = useStableCallback((payload: GameMessagePayload) => sendGame(payload));
  const bridgeSendText = useStableCallback((text: string) => submitText(text));
  const bridgeOwner = useRef({}).current;
  useEffect(() => {
    if (!id) return;
    setGameBridge({
      chatId: id,
      players: gamePlayers,
      payloads: gamePayloads,
      chat: gameChat,
      meId: meId ?? null,
      send: bridgeSend,
      sendText: bridgeSendText,
      bowling: bowlingEvents,
      sendBowling,
      title: chat?.name ?? '',
      avatar: chat?.avatarUri,
      group: isGroup,
      sendWeb: canSendWeb ? sendWeb : undefined,
    }, bridgeOwner);
  }, [bridgeOwner, id, gamePlayers, gamePayloads, gameChat, meId, bridgeSend, bridgeSendText, bowlingEvents, sendBowling, chat?.name, chat?.avatarUri, isGroup, canSendWeb, sendWeb]);
  useEffect(() => {
    if (!id) return;
    return () => clearGameBridge(id, bridgeOwner);
  }, [bridgeOwner, id]);

  const handlePlayGame = (msg?: Message) => {
    // A wink's button plays it again (#126).
    if (msg?.attachment?.kind === 'wink') {
      const a = msg.attachment;
      if (a.custom) void playCustomWink(a.custom, a.localUri);
      else if (a.wink) playWink(a.wink);
      return;
    }
    const bowling = msg?.attachment?.kind === 'game' && msg.attachment.game === BOWLING_ID;
    if (gamePlayers.length < 2) {
      appAlert(t(bowling ? 'bowling.title' : 'game.title'), t('game.need_two'));
      return;
    }
    if (bowling) router.push(`/games/bowling?chat=${id}`);
    else setGameOpen(true);
  };

  // Mark a view-once message as opened. On a real backend this would also
  // fire an event to the bridge so the sender sees "Opened".
  /**
   * Open a limited-view message, consuming one of its opens.
   *
   * This used to flip a local flag and nothing else, so reopening the chat
   * showed the message sealed again and the limit meant nothing. The server
   * is the only place that can count: a client that tracks its own opens is
   * a client that can decide not to.
   */
  /**
   * Encrypt a message body for this conversation, or refuse to send it.
   *
   * Every kind of message goes through here, not just text. Media was the
   * worse case: uploadEncryptedMedia encrypts the file bytes with a per-file
   * key and that key travels inside the body — so a body sent in the clear
   * handed the server the ciphertext and the key to it in the same request.
   * Two comments in the codebase asserted the body was "itself E2E encrypted
   * for the peer"; it was not, and 10 of 23 media messages in the database
   * had a readable file key.
   *
   * Groups take the sender-key path: one symmetric key per member, sealed to
   * the others over the pairwise session. See data/crypto/group-session.
   */
  const encryptForChat = async (
    chatId: string,
    chat: ChatDTO | null | undefined,
    body: string,
  ): Promise<string> => {
    // Cheap after the first call: publishing is gated on when it last
    // succeeded. It used to run in full on every send, which is where the
    // delay before a direct message moved came from.
    await ensureKeysPublished();

    if (chat?.type === 'group') {
      // Forwarding targets a chat other than the one on screen, so the
      // members cannot be taken from the loaded group.
      const members =
        chatId === id && group?.members?.length
          ? group.members.map((m) => ({
              user_id: m.id,
              username: m.username.replace(/^@/, ''),
            }))
          : ((await getGroup(chatId)).members ?? []).map((m: GroupMemberDTO) => ({
              user_id: m.user_id,
              username: m.username,
            }));
      if (members.length === 0) throw new E2EEUnavailable('peer_unknown');
      return encryptForGroup(chatId, body, members, await groupEpoch(chatId));
    }

    if (!chat?.peer_user_id) throw new E2EEUnavailable('peer_unknown');
    return encryptForPeerOrFail(chat.peer_user_id, body, {
      peerUsername: chat.peer_username,
    });
  };

  const encryptBody = (body: string): Promise<string> =>
    encryptForChat(id ?? '', apiChatInfo, body);

  /**
   * The view-once message open right now, in its own protected viewer.
   *
   * It used to be revealed inline and stay revealed for the whole visit, so a
   * single view could be looked at, and reopened full screen, as often as you
   * liked. One tap is one view now, and closing the viewer ends it.
   */
  const [viewOnceOpen, setViewOnceOpen] = useState<Message | null>(null);

  const handleViewOnce = (msgId: string) => {
    const msg = messages.find((m) => m.id === msgId);
    if (!msg) return;
    const serverId = serverMessageId(msgId);
    if (!id || serverId == null) {
      setViewOnceOpen(msg);
      return;
    }
    openLimitedMessage(id, serverId)
      .then(({ views_left }) => {
        // Opened first, then marked spent: the tap has to show something.
        setViewOnceOpen(msg);
        void markCachedMessageOpened(msgId, views_left ?? 0);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msgId
              ? { ...m, viewed: (views_left ?? 0) <= 0, viewsLeft: views_left ?? 0 }
              : m,
          ),
        );
      })
      .catch((err) => {
        // 410 means it was already used up — show it as spent rather than
        // as an error, because that is what happened.
        const code = err instanceof ApiError ? err.code : '';
        if (code === 'views_exhausted') {
          setMessages((prev) =>
            prev.map((m) => (m.id === msgId ? { ...m, viewed: true, viewsLeft: 0 } : m)),
          );
          appAlert(t('chat.view_once_spent_title'), t('chat.view_once_spent_body'));
          return;
        }
        appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
      });
  };

  const hasDraft = draft.trim().length > 0;
  const memberCount = group?.members.length ?? (chat?.memberCount ?? 0);
  // The line under the name. For a person it is real presence or nothing:
  // "last seen recently" used to show for everyone, always, whether or not
  // they had opened the app in days, so it said something false.
  const presenceLine = (() => {
    if (!apiChatInfo) return null;
    if (apiChatInfo.is_self) return t('chats.saved_messages_hint');
    if (apiChatInfo.type === 'group') return t('group.members_count', { count: memberCount });
    if (apiChatInfo.peer_online) return t('chats.online');
    const when = apiChatInfo.peer_last_seen_at ? lastSeenWhen(apiChatInfo.peer_last_seen_at) : null;
    if (!when) return null;
    if (when.kind === 'today') return t('chats.last_seen_today', { time: when.time });
    if (when.kind === 'yesterday') return t('chats.last_seen_yesterday', { time: when.time });
    return t('chats.last_seen_on', { date: when.date });
  })();

  const closeSearch = () => {
    setSearchMode(false);
    setQuery('');
    setSearchFilter('all');
  };

  /** Opens a panel where the keyboard is, or gives the place back to the keyboard. */
  const openPanel = (which: DockPage) => {
    Haptics.selectionAsync().catch(() => {});
    if (dock.shown && panel === which) {
      dock.leaveToKeyboard();
      composerInputRef.current?.focus();
      return;
    }
    // The stickers are being read by the time someone turns to them.
    if (which === 'tray') void bootstrapStickers();
    setPanel(which);
    dock.open();
  };
  const out = dock.shown ? panel : null;
  const keys = <KeyboardGlyph size={24} color={colors.text} />;

  // The panels are not drawn again with every letter that is written.
  const stableAttachPick = useStableCallback(handleAttachPick);
  const stableGameCard = useStableCallback((game: GameId) => sendGameCard(game));
  const stableEmoji = useStableCallback((emoji: string) => {
    const now = insertAt(draft, composerSelection, emoji);
    write(now.text, now.cursor);
  });
  const stableSticker = useStableCallback((sticker: StickerDTO) => void sendSticker(sticker));
  const stableWink = useStableCallback((wink: WinkId) => void sendAttachment({ kind: 'wink', wink }));
  const stableCustomWink = useStableCallback((wink: SavedWink) => void sendCustomWink(wink));
  const stableNudge = useStableCallback(() => void sendNudge());
  const stablePickGif = useStableCallback(() => void pickGif());
  const stableMyGif = useStableCallback(sendMyGif);
  const stableFoundGif = useStableCallback(sendFoundGif);
  // Writing in the search brought the keyboard, which took the tray's place.
  const stableBackToTray = useStableCallback(() => dock.open());

  /**
   * The attach button, which the theme can put on either side of the input.
   * Hidden while typing, as on Instagram, so the text has the room.
   */
  const attachControls =
    canCompose ? (
      <Pressable
        hitSlop={8}
        style={styles.composerIconBtn}
        onPress={() => openPanel('attach')}
        accessibilityRole="button"
        accessibilityLabel={t(out === 'attach' ? 'chat.keyboard' : 'chat.attach')}
      >
        <SwapIcon on={out === 'attach'} off={<AppIcon slot="attach" size={22} color={colors.text} />} active={keys} />
      </Pressable>
    ) : null;

  const trayToggle = (
    <Pressable
      hitSlop={8}
      style={styles.composerIconBtn}
      onPress={() => openPanel('tray')}
      accessibilityRole="button"
      accessibilityLabel={t(out === 'tray' ? 'chat.keyboard' : 'chat.emojis_and_stickers')}
    >
      <SwapIcon on={out === 'tray'} off={<Ionicons name="happy-outline" size={23} color={colors.text} />} active={keys} />
    </Pressable>
  );

  // In the composer row, not above it: the platform's edit menu opens just
  // above a selection and would cover a bar there (#543).
  const formatControls = (
    <View style={styles.formatGroup}>
      {FORMAT_ACTIONS.map((action) => (
        <Pressable
          key={action.marker}
          onPress={() => applyFormattingMarker(action.marker)}
          accessibilityRole="button"
          accessibilityLabel={t(action.labelKey)}
          hitSlop={4}
          style={({ pressed }) => [styles.formatBtn, pressed && { backgroundColor: colors.surfaceMuted }]}
        >
          <Text style={[styles.formatGlyph, action.glyphStyle, { color: colors.textSecondary }]}>{action.glyph}</Text>
        </Pressable>
      ))}
    </View>
  );

  const sealedCount = useMemo(() => messages.filter((m) => m.sealed).length, [messages]);

  const threadNotice = (
    <View style={styles.threadHeader}>
      {isGroup && group ? (
        <HistoryBanner
          enabled={group.historyEnabled}
          viewOnly={group.historyMode === 'view-only'}
          shown={visible.filter((m) => m.historical).length}
          limit={group.historyLimit}
        />
      ) : null}
      <View style={[styles.e2eNotice, { backgroundColor: chrome.systemBg || colors.surface }]}>
        <Ionicons name="lock-closed" size={12} color={chrome.systemText || colors.textSecondary} />
        <Text style={[styles.e2eNoticeText, { color: chrome.systemText || colors.textSecondary }]}>
          {t('chat.encrypted_notice')}
        </Text>
      </View>
    </View>
  );
  const typingRow =
    peerTyping && layout.showTypingDots !== false ? (
      <TypingBubble recording={peerActivity === 'recording'} />
    ) : null;


  // Stable, so a memoised bubble keeps its props and only redraws when the
  // message itself changes. Otherwise every keystroke redraws the whole thread.
  const stableOpenViewer = useStableCallback(openViewer);
  const stableToggleSelect = useStableCallback(toggleSelect);
  const stableOpenMenu = useStableCallback(openMenu);
  const stableReact = useStableCallback(handleReact);
  const stableReply = useStableCallback(replyFromSwipe);
  const stableVote = useStableCallback(handleVote);
  const stablePlay = useStableCallback(handlePlayGame);
  const stableViewOnce = useStableCallback(handleViewOnce);
  const stableRetry = useStableCallback(handleRetry);
  const stableLinkPress = useStableCallback(handleLinkPress);
  const stableQuotePress = useStableCallback(jumpToMessage);
  // The story a private reply answers (#522): open it while it is still up.
  const stableStoryPress = useStableCallback(async (ref: StoryReplyRef, open: ZoomOpen) => {
    const story = await ensureStory(ref.id);
    if (!story) {
      showToast(t('chat.story_reply_gone'));
      return;
    }
    void open('/story/[id]', { id: ref.id });
  });
  // A click on a bot's button, menu or form goes to that bot alone (#325).
  const stableBotInteract = useStableCallback(
    async (target: Message, componentId: string, values?: InteractValues) => {
      if (!id || !target.senderId) return;
      const bot =
        (group?.members ?? []).find((m) => m.id === target.senderId)?.username.replace(/^@/, '') ??
        apiChatInfo?.peer_username ??
        '';
      await sendInteraction({
        chatId: id,
        botId: target.senderId,
        botUsername: bot,
        messageId: target.id,
        componentId,
        values,
      });
    },
  );
  const interactMembers = useMemo<InteractMember[]>(
    () =>
      (group?.members ?? [])
        .filter((m) => !m.isBot)
        .map((m) => ({ id: m.id, name: m.name, username: m.username.replace(/^@/, ''), avatarUri: m.avatarUri })),
    [group?.members],
  );
  const stableStopLive = useStableCallback(() => {
    if (id) void stopLiveShare(id);
  });

  // Closed sheets stay out of the first render. The editor alone was a quarter
  // of a second of every chat open, with nothing to edit.
  const editorOpened = useOpenedOnce(!!editorAsset);
  const infoOpened = useOpenedOnce(infoMessageId != null);
  const commandOpened = useOpenedOnce(activeCommand != null);
  const forwardOpened = useOpenedOnce(forwardTargets.length > 0);
  // The games of this conversation: a corner of cloth in a group, an icon one to one.
  const gameAllowed = isMessageTypeAllowed('game');
  const door = gamesDoor({
    group: isGroup,
    channel: false,
    self: !!apiChatInfo?.is_self,
    bot: !!apiChatInfo?.peer_is_bot,
    canCall: canCallByPolicy,
    gameAllowed,
  });
  // Whoever opens a table, from the list or from a card, tells the chat. They
  // are at it by now, so a card that cannot be sent says nothing over it.
  const tellOfTable = useStableCallback((game: GameId, opened: boolean) => {
    if (sendsCard({ opened, canWrite: canCompose, gameAllowed })) sendGameCard(game, { quiet: true });
  });
  const games = useRef<ChatGamesHandle>(null);
  const gamesIcon = useRef<View>(null);
  const [gamesIconX, setGamesIconX] = useState<number>();
  const [gamesOut, setGamesOut] = useState(false);
  const thread = useThreadWatch();
  const slide = useThreadSlide();
  const gamesOver = useSharedValue(0);
  const recede = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - gamesOver.value * RECEDES.size }],
    // Under the whole cloth, a page has to be told that this cannot be reached.
    ...(Platform.OS === 'web' ? { visibility: gamesOver.value === 1 ? 'hidden' : 'visible' } : null),
  }));

  /** How much of what is in the tray is under the edge of the screen. */
  const underEdge = (dock.grown ? 0 : dock.tall - dock.rest) + bottomInset;
  // Blocked or taken out of the group meanwhile, there is nothing to send it to.
  const { shown: dockShown, close: closeDock } = dock;
  useEffect(() => {
    if (!canCompose && dockShown) closeDock();
  }, [canCompose, dockShown, closeDock]);

  const attachLeft = recordPhase === 'idle' && layout.attachSide === 'left' && canCompose;
  // While the finger is on the mic, words left in the field do not swap it.
  const sendShown = recordPhase === 'locked' || (recordPhase === 'idle' && hasDraft);
  const quoting = recordPhase === 'idle' && !!(editingMsgId || replyTargets.length);
  const composeOpened = useOpenedOnce(composeKind != null);

  return (
    <ModsInChat.Provider value={modsMay ? id : null}>
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.background }]}
      // The composer makes its own room at the bottom, over the wallpaper.
      edges={searchMode ? ['bottom'] : []}
    >
      <StatusBar style={bar.light ? 'light' : 'dark'} />
      {/* Everything in it moves together when a nudge arrives (#126). */}
      <Animated.View style={[styles.flex, shakeStyle]}>

      {/* Selection-mode header replaces both the normal and the search header
          while messages are selected. Search and selection are mutually
          exclusive — entering selection cancels search. */}
      {/*
        The header floats over the thread rather than sitting above it.

        Glass is only worth anything over something that moves: a blur of a
        flat colour is that same flat colour. So the messages scroll
        underneath, and the list is padded by the height measured here —
        which has to be measured rather than assumed, because the search and
        selection headers are not the same height as the normal one.

        The layout is the same whether or not glass is on. When it is off the
        backdrop is opaque and covers the thread exactly as the old in-flow
        header did, which is what keeps this one code path instead of two.
      */}
      <View
        // The floating header is positioned absolutely, which ignores the padding of its
        // parent, so the room for the status bar is its own rather than the parent's.
        style={[styles.headerFloat, { paddingTop: topInset }]}
        onLayout={(e) => setHeaderH(e.nativeEvent.layout.height)}
      >
        <GlassSurface
          color={bar.ground}
          least={bar.least}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
          overText
        />
        {selectionMode ? (
          <View style={[styles.header, { borderBottomColor: bar.line }]}>
            <Pressable
              onPress={clearSelection}
              hitSlop={12}
              style={({ pressed }) => [styles.backBtn, pressed && { backgroundColor: bar.pressed }]}
              accessibilityLabel={t('chat.cancel')}
            >
              <Ionicons name="close" size={22} color={bar.ink} />
            </Pressable>
            <Text style={[styles.peerName, { color: bar.ink, flex: 1 }]} numberOfLines={1}>
              {t('chat.selected_count', { count: selectedIds.size })}
            </Text>
            <View style={styles.headerActions}>
              {canCompose ? (
                <Pressable
                  hitSlop={8}
                  style={styles.iconBtn}
                  onPress={bulkReply}
                  accessibilityRole="button"
                  accessibilityLabel={t('chat.reply')}
                >
                  <Ionicons name="arrow-undo-outline" size={20} color={bar.ink} />
                </Pressable>
              ) : null}
              <Pressable
                hitSlop={8}
                style={styles.iconBtn}
                onPress={bulkCopy}
                accessibilityLabel={t('chat.copy')}
              >
                <Ionicons name="copy-outline" size={20} color={bar.ink} />
              </Pressable>
              <Pressable
                hitSlop={8}
                style={styles.iconBtn}
                onPress={bulkForward}
                accessibilityLabel={t('chat.forward')}
              >
                <Ionicons name="arrow-redo-outline" size={20} color={bar.ink} />
              </Pressable>
              <Pressable
                hitSlop={8}
                style={styles.iconBtn}
                onPress={bulkDelete}
                accessibilityLabel={t('chat.delete')}
              >
                <Ionicons name="trash-outline" size={20} color={bar.danger} />
              </Pressable>
            </View>
          </View>
        ) : (
        <StateTransition transitionKey={searchMode}>
        {searchMode ? (
          <View style={[styles.searchHeader, { borderBottomColor: bar.line }]}>
            <View style={styles.searchHeaderRow}>
              <Pressable
                onPress={closeSearch}
                hitSlop={12}
                style={styles.backBtn}
                accessibilityLabel={t('chat.close_search')}
              >
                <Ionicons name="chevron-back" size={24} color={bar.ink} />
              </Pressable>
              <View style={[styles.searchField, { backgroundColor: colors.surfaceMuted }]}>
                <Ionicons name="search" size={16} color={colors.textMuted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t('chat.search_placeholder')}
                  placeholderTextColor={colors.textMuted}
                  autoFocus
                  style={[styles.searchInput, { color: colors.text }]}
                />
                {trimmedQuery.length > 0 ? (
                  <Pressable onPress={() => setQuery('')} hitSlop={8}>
                    <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                  </Pressable>
                ) : null}
              </View>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.searchFilters}
              keyboardShouldPersistTaps="handled"
            >
              {searchFilterOptions.map((option) => {
                const selected = searchFilter === option.value;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => setSearchFilter(option.value)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[
                      styles.searchFilterChip,
                      { backgroundColor: selected ? colors.primary : colors.surfaceMuted },
                    ]}
                  >
                    <Text
                      style={[
                        styles.searchFilterText,
                        { color: selected ? colors.onPrimary : colors.textSecondary },
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : (
          <View style={[styles.header, { borderBottomColor: bar.line }]}>
            <Pressable
              onPress={() => router.back()}
              hitSlop={12}
              style={({ pressed }) => [
                styles.backBtn,
                pressed && [styles.iconBtnPressed, { backgroundColor: bar.pressed }],
              ]}
            >
              <Ionicons name="chevron-back" size={24} color={bar.ink} />
            </Pressable>

            <Pressable
              style={styles.peer}
              hitSlop={6}
              onPress={() => router.push(`/chat-info/${id!}`)}
              accessibilityRole="button"
              accessibilityLabel={isGroup ? t('chat_info.group_title') : t('chat_info.title')}
            >
              <View>
                <Avatar
                  uri={chat?.avatarUri || apiChatInfo?.avatar_url}
                  id={apiChatInfo?.peer_user_id ?? apiChatInfo?.id}
                  username={chat?.name || apiChatInfo?.title}
                  size={40}
                />
                {chat?.online && layout.showOnlineDot && !isGroup ? (
                  <View
                    style={[
                      styles.peerOnlineDot,
                      { backgroundColor: bar.online, borderColor: bar.ground },
                    ]}
                  />
                ) : null}
              </View>
              <View style={styles.peerInfo}>
                <View style={styles.peerNameRow}>
                  <Text style={[styles.peerName, { color: bar.ink, flexShrink: 1 }]} numberOfLines={1}>
                    {chat?.name || apiChatInfo?.title || 'Chat'}
                  </Text>
                  {apiChatInfo?.peer_is_bot ? <BotBadge /> : null}
                  <VerificationBadge
                    kind={badgeKind({ verification: apiChatInfo?.is_self ? undefined : apiChatInfo?.peer_verification })}
                    size={15}
                    interactive={false}
                  />
                </View>
                {presenceLine != null ? (
                  <View style={styles.peerStatusRow}>
                    <Text style={[styles.peerStatus, { color: bar.soft }]} numberOfLines={1}>
                      {presenceLine}
                    </Text>
                  </View>
                ) : null}
              </View>
            </Pressable>

            <View style={styles.headerActions}>
              <Pressable
                hitSlop={8}
                style={styles.iconBtn}
                onPress={() => {
                  // The search has a keyboard of its own.
                  if (dock.shown) dock.leaveToKeyboard();
                  setSearchMode(true);
                }}
                accessibilityLabel={t('chat.search')}
              >
                <Ionicons name="search" size={20} color={bar.ink} />
              </Pressable>
              {canCallByPolicy
                ? CALL_ACTIONS.map((action) => (
                    <Pressable
                      key={action.mode}
                      hitSlop={8}
                      style={styles.iconBtn}
                      onPress={() => router.push(`/call/${id!}?mode=${action.mode}`)}
                      accessibilityLabel={t(action.labelKey)}
                    >
                      <Ionicons name={action.icon} size={action.mode === 'video' ? 22 : 20} color={bar.ink} />
                    </Pressable>
                  ))
                : null}
              {door === 'icon' ? (
                <Pressable
                  ref={gamesIcon}
                  hitSlop={8}
                  style={styles.iconBtn}
                  onPress={() => games.current?.open()}
                  // The cloth comes down from under it.
                  onLayout={() => gamesIcon.current?.measureInWindow((x, _y, w) => setGamesIconX(x + w / 2))}
                  accessibilityRole="button"
                  aria-expanded={gamesOut}
                  accessibilityLabel={t('play.open_games')}
                >
                  <Ionicons name="game-controller-outline" size={21} color={bar.ink} />
                </Pressable>
              ) : null}
              {isGroup ? (
                <Pressable
                  hitSlop={8}
                  style={styles.iconBtn}
                  onPress={() => router.push(`/chat-info/${id!}`)}
                  accessibilityLabel={t('chat_info.group_title')}
                >
                  <Ionicons name="ellipsis-vertical" size={20} color={bar.ink} />
                </Pressable>
              ) : null}
            </View>
          </View>
        )}

        </StateTransition>
        )}
      </View>

      <KeyboardLift
        style={recede}
        inset={bottomInset}
        bar={composerH}
        dock={dock}
        grows={panel === 'tray'}
        head={
          panel === 'tray' ? (
            <TrayHead
              tray={tray}
              onTray={(to) => {
                lastTray = to;
                setTray(to);
              }}
              onErase={() => {
                const now = eraseAt(draft, composerSelection);
                write(now.text, now.cursor);
              }}
            />
          ) : null
        }
        panel={
          panel ? (
            <DockPages
              page={panel}
              draw={(page) =>
                page === 'attach' ? (
                  <AttachPanel
                    shown={out === 'attach'}
                    below={dock.tall - dock.rest + bottomInset}
                    onPick={stableAttachPick}
                    onGame={door ? stableGameCard : undefined}
                    mods={mods.mods}
                  />
                ) : (
                  <TrayPages
                    tray={tray}
                    emojis={<EmojiPage shown={out === 'tray'} below={underEdge} onPick={stableEmoji} />}
                    gifs={
                      <Still value={out !== 'tray' || tray !== 'gifs'}>
                        <GifPage
                          shown={out === 'tray' && tray === 'gifs'}
                          below={underEdge}
                          onPickPhone={stablePickGif}
                          onMine={stableMyGif}
                          onFound={stableFoundGif}
                          onSearchLeft={stableBackToTray}
                        />
                      </Still>
                    }
                    stickers={
                      <Still value={out !== 'tray' || tray !== 'stickers'}>
                        <StickerPicker
                          visible
                          docked={underEdge}
                          onPick={stableSticker}
                          // Winks and the nudge have their own tab in the tray (#126).
                          onWink={stableWink}
                          onCustomWink={stableCustomWink}
                          onNudge={isGroup || isPending || apiChatInfo?.is_self ? undefined : stableNudge}
                        />
                      </Still>
                    }
                  />
                )
              }
            />
          ) : null
        }
        accessibilityElementsHidden={gamesOut}
        importantForAccessibility={gamesOut ? 'no-hide-descendants' : 'auto'}
        backdrop={
          <View style={[StyleSheet.absoluteFill, { backgroundColor: chrome.wallpaper || colors.surfaceMuted }]}>
            {chrome.wallpaperImage ? (
              <Image
                source={{ uri: chrome.wallpaperImage }}
                style={StyleSheet.absoluteFillObject}
                contentFit="cover"
                blurRadius={layout.wallpaperBlur ? 12 : 0}
              />
            ) : null}
            {/* Over the photo, under the dim: the movement is part of the
                wallpaper, so it gets darkened along with it. `info` is the
                second hue on purpose — it is a token a pack can set, which is
                the only handle a theme author has on what the aurora does. */}
            <AnimatedWallpaper
              animation={layout.wallpaperAnimation}
              tint={colors.primary}
              accent={colors.info}
              base={chrome.wallpaper || colors.surfaceMuted}
              dark={isDark}
            />
            {chrome.wallpaperImage || layout.wallpaperDim > 0 ? (
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFillObject,
                  {
                    backgroundColor: `rgba(0,0,0,${
                      chrome.wallpaperImage ? layout.wallpaperDim / 100 : 0
                    })`,
                  },
                ]}
              />
            ) : null}
          </View>
        }
      >
        <AwayOnTap dock={dock} top={headerH} bottom={composerH} style={styles.thread}>
          {searchMode ? null : <SealedMessagesBanner count={sealedCount} top={headerH} beside={door === 'corner'} />}
          <StateTransition transitionKey={searchMode} style={styles.flex}>
          <FlatList
            keyboardDismissMode={THREAD_DRAG}
            ref={listRef}
            data={searchMode ? grouped : newestFirst}
            inverted={!searchMode}
            initialNumToRender={10}
            // Rows off screen are built a few at a time. In one big batch they
            // block everything else a chat does in its first seconds.
            maxToRenderPerBatch={3}
            updateCellsBatchingPeriod={120}
            windowSize={5}
            keyExtractor={rowKey}
            onEndReached={searchMode ? undefined : loadOlder}
            onEndReachedThreshold={0.5}
            renderItem={({ item }) => {
              const row = item.call ? (
                // A call is neither a bubble nor a divider: it is a row you
                // can act on, and while the call is running that action is
                // "join" rather than "call back".
                <CallRow
                  chatId={id!}
                  callId={item.call.callId}
                  mode={item.call.mode}
                  entry={callLog[item.call.callId]}
                  fromMe={item.fromMe}
                  timestamp={item.timestamp}
                />
              ) : item.attachment?.kind === 'nudge' ? (
                // A nudge is a line in the middle, not a bubble (#126).
                <NudgeRow
                  mine={item.fromMe}
                  name={item.fromMe ? chat?.name ?? '' : item.senderName ?? chat?.name ?? ''}
                  timestamp={item.timestamp}
                  fresh={item.id === freshNudgeId}
                />
              ) : item.system ? (
                <SystemDivider
                  msg={item}
                  mine={item.fromMe}
                  peerName={chat?.name ?? ''}
                  groupMembers={group?.members ?? []}
                  onPressDisappearing={pickDisappearing}
                />
              ) : (
                // Just sent: rises from the composer instead of landing in place.
                // Just arrived: the same, from closer.
                <SendEntrance id={item.id} mine={item.fromMe} sentAt={item.sentAt} openedAt={openedAt} shift={slide.shift}>
                <Bubble
                  msg={item}
                  isGroup={isGroup}
                  query={searching ? trimmedQuery : ''}
                  reactions={reactionsMap[item.id] ?? NO_REACTIONS}
                  onOpenMedia={stableOpenViewer}
                  selectionMode={selectionMode}
                  selected={selectedIds.has(item.id)}
                  onToggleSelect={stableToggleSelect}
                  onOpenMenu={stableOpenMenu}
                  onReact={stableReact}
                  onReply={stableReply}
                  onVote={stableVote}
                  onPlay={stablePlay}
                  onTable={tellOfTable}
                  chatId={id!}
                  onViewOnce={stableViewOnce}
                  onRetry={stableRetry}
                  onLinkPress={stableLinkPress}
                  onStopLive={stableStopLive}
                  onBotInteract={stableBotInteract}
                  interactMembers={interactMembers}
                  onMentionPress={stableMentionPress}
                  onSenderPress={isGroup ? stableSenderPress : undefined}
                  onQuotePress={stableQuotePress}
                  flash={flashId === item.id}
                  onStoryPress={stableStoryPress}
                  onBubble={thread.bubble}
                />
                </SendEntrance>
              );
              return (
                <Animated.View style={slide.style}>
                  {item.dayStart ? <DayPill at={item.dayStart} /> : null}
                  {row}
                </Animated.View>
              );
            }}
            contentContainerStyle={[
              styles.threadContent,
              // Inverted, top and bottom swap: this keeps the first message
              // clear of the header either way.
              searchMode
                ? { paddingTop: headerH + Spacing.md }
                : { paddingTop: composerH + Spacing.sm, paddingBottom: headerH + Math.max(Spacing.md, roomAbove(door)) },
            ]}
            keyboardShouldPersistTaps="handled"
            onScroll={searchMode ? undefined : thread.onScroll}
            scrollEventThrottle={64}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={MENTION_VIEWABILITY}
            // Rows have no fixed height, so a far jump lands short first: get
            // close by the average row, then aim again once they are built.
            onScrollToIndexFailed={(info) => {
              listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: true });
              setTimeout(
                () => listRef.current?.scrollToIndex({ index: info.index, viewPosition: 0.5, animated: true }),
                250,
              );
            }}
            // Inverted, the list header sits at the bottom, by the newest message.
            ListHeaderComponent={searchMode ? null : typingRow}
            ListFooterComponent={searchMode ? typingRow : threadNotice}
            ListEmptyComponent={
              searchActive ? (
                <EmptyState
                  icon="search-outline"
                  title={t('chat.search_empty_title')}
                  description={
                    trimmedQuery
                      ? t('chat.search_empty', { query: trimmedQuery })
                      : t('chat.search_filter_empty')
                  }
                />
              ) : null
            }
          />
          </StateTransition>
          {!searchMode && pendingMentions.length ? (
            <Pressable
              onPress={jumpToMention}
              style={[styles.mentionFab, { backgroundColor: colors.primary, bottom: composerH + Spacing.md }]}
              accessibilityRole="button"
              accessibilityLabel={t('chat.jump_to_mention', { count: pendingMentions.length })}
            >
              <Text style={[styles.mentionFabText, { color: colors.onPrimary }]}>@</Text>
              {pendingMentions.length > 1 ? (
                <View style={[styles.mentionFabCount, { backgroundColor: colors.surface, borderColor: colors.primary }]}>
                  <Text style={[styles.mentionFabCountText, { color: colors.text }]}>{pendingMentions.length}</Text>
                </View>
              ) : null}
            </Pressable>
          ) : null}
        </AwayOnTap>

        {searchMode ? null : (
          <Animated.View
            onLayout={(e) => setComposerH(e.nativeEvent.layout.height)}
            // Over the thread: the negative margin lets the wallpaper and the
            // messages carry on behind it.
            style={[styles.composerWrap, { marginTop: -composerH, paddingBottom: bottomInset }]}
            {...KEEP_KEYBOARD}
          >
            {/* Only the `flat` composer style keeps a bar behind it. */}
            {layout.composerStyle === 'flat' ? (
              <GlassSurface
                color={chrome.composerBg || colors.surfaceMuted}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              />
            ) : null}
            {/* Pending / blocked friend-request banner */}
            {noContactUntil ? (
              <NoContactBanner until={noContactUntil} />
            ) : isBlocked ? (
              <View style={[styles.pendingBanner, { backgroundColor: colors.surface, borderTopColor: colors.divider }]}>
                <Ionicons name="ban-outline" size={18} color={colors.danger} />
                <Text style={[styles.pendingText, { color: colors.textSecondary }]} numberOfLines={2}>
                  {t('friend_request.declined')}
                </Text>
              </View>
            ) : isPending ? (
              <View style={[styles.pendingBanner, { backgroundColor: colors.surface, borderTopColor: colors.divider }]}>
                <Ionicons name="time-outline" size={18} color={colors.warning} />
                <Text style={[styles.pendingText, { color: colors.textSecondary }]} numberOfLines={2}>
                  {iSentRequest
                    ? hasMyIntro
                      ? t('friend_request.sent_waiting')
                      : // The chat row exists the moment it is opened, but
                        // nothing has reached the other person until an intro
                        // message is sent. Claiming "request sent" before that
                        // announced something that had not happened.
                        t('friend_request.write_intro')
                    : t('friend_request.pending_for_you')}
                </Text>
                {!iSentRequest ? (
                  <View style={styles.pendingActions}>
                    <Pressable
                      onPress={handleDeclineRequest}
                      style={({ pressed }) => [
                        styles.acceptBtn,
                        { backgroundColor: colors.surfaceMuted },
                        pressed && { opacity: 0.85 },
                      ]}
                    >
                      <Text style={[styles.acceptBtnText, { color: colors.text }]}>
                        {t('friend_request.decline')}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={handleAcceptRequest}
                      style={({ pressed }) => [
                        styles.acceptBtn,
                        { backgroundColor: colors.primary },
                        pressed && { opacity: 0.85 },
                      ]}
                    >
                      <Text style={[styles.acceptBtnText, { color: colors.onPrimary }]}>
                        {t('friend_request.accept')}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* `/` lists the bots' commands (#324) */}
            {commandMatches.length > 0 && recordPhase === 'idle' ? (
              <CommandPopover commands={commandMatches} onPick={pickCommand} />
            ) : null}

            {/* `@` lists who can be mentioned (#374) */}
            {mentionMatches.length > 0 && recordPhase === 'idle' ? (
              <MentionPopover people={mentionMatches} onPick={pickMention} />
            ) : null}

            {/* The draft's link card (#353) — X sends the message without it */}
            {!editingMsgId && draftPreview && recordPhase === 'idle' ? (
              <DraftLinkPreview
                preview={draftPreview.preview}
                loading={draftPreview.loading}
                onDismiss={() => setDismissedPreviewUrl(draftPreview.url)}
              />
            ) : null}

            {/* Composer row, as WhatsApp lays it out on iPhone: attach in a
                circle of its own, the field as a translucent pill with
                stickers and camera inside, and the mic (send, once there is
                text) in a circle on the right. The mic stays the same element
                while it records, so the gesture is not cut. */}
            <View style={styles.composerRow}>
              {attachLeft && !quoting ? (
                <View style={styles.composerCircle}>
                  <Frost color={chrome.inputBg || colors.surface} dark={isDark} />
                  <Pressable
                    onPress={() => openPanel('attach')}
                    style={({ pressed }) => [styles.composerCircleHit, pressed && styles.sendBtnPressed]}
                    accessibilityRole="button"
                    accessibilityLabel={t(out === 'attach' ? 'chat.keyboard' : 'chat.attach')}
                  >
                    <SwapIcon on={out === 'attach'} off={<Ionicons name="add" size={26} color={colors.text} />} active={keys} />
                  </Pressable>
                </View>
              ) : null}
              <View style={[styles.composer, { borderRadius: layout.inputRadius }]}>
                <Frost color={chrome.inputBg || colors.surface} dark={isDark} radius={layout.inputRadius} />
                {/* What is being edited or answered sits inside the field. */}
            {/* Editing bar — mutually exclusive with reply */}
            {editingMsgId && recordPhase === 'idle' ? (
              <View style={[styles.replyBar, { backgroundColor: answered.ground }]}>
                <Ionicons name="create-outline" size={18} color={answered.accent} />
                <View style={styles.replyBarContent}>
                  <Text style={[styles.replyBarName, { color: answered.accent }]} numberOfLines={1}>
                    {t('chat.editing')}
                  </Text>
                </View>
                <Pressable onPress={cancelEdit} hitSlop={10}>
                  <Ionicons name="close" size={18} color={answered.soft} />
                </Pressable>
              </View>
            ) : null}

            {/* Reply preview bar — hidden while recording or editing */}
            {!editingMsgId && replyTargets.length > 0 && recordPhase === 'idle' ? (
              <View style={[styles.replyBars, { backgroundColor: answered.ground }]}>
                {replyTargets.length > 1 ? (
                  <View style={styles.replyBarsHead}>
                    <Text style={[styles.replyBarName, styles.replyBarsCount, { color: answered.ink }]} numberOfLines={1}>
                      {t('chat.replying_to_count', { count: replyTargets.length })}
                    </Text>
                    <Pressable
                      onPress={() => setReplyTargets([])}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={t('chat.reply_cancel')}
                    >
                      <Text style={[styles.replyBarName, { color: answered.accent }]}>{t('chat.cancel')}</Text>
                    </Pressable>
                  </View>
                ) : null}
                <ScrollView style={styles.replyBarsList} keyboardShouldPersistTaps="handled">
                  {/* The bar around takes loose touches, and on Android whoever
                      takes one stops the lists inside it: here the rows take
                      it, so the list still scrolls. */}
                  <View {...KEEP_KEYBOARD}>
                    {replyTargets.map((target) => (
                      <View key={target.id} style={styles.replyBar}>
                        <View style={[styles.replyBarStripe, { backgroundColor: answered.accent }]} />
                        <View style={styles.replyBarContent}>
                          <Text style={[styles.replyBarName, { color: answered.accent }]} numberOfLines={1}>
                            {target.fromMe ? t('chat.you') : target.senderName ?? chat?.name ?? apiChatInfo?.title ?? 'Chat'}
                          </Text>
                          <View style={styles.replyBarLine}>
                            {replyIcon(target) ? (
                              <Ionicons name={replyIcon(target) as keyof typeof Ionicons.glyphMap} size={13} color={answered.soft} />
                            ) : null}
                            <Text style={[styles.replyBarText, { color: answered.soft }]} numberOfLines={1}>
                              {replySnippet(target)}
                            </Text>
                          </View>
                        </View>
                        <Pressable
                          onPress={() => setReplyTargets((prev) => prev.filter((m) => m.id !== target.id))}
                          hitSlop={10}
                          accessibilityRole="button"
                          accessibilityLabel={t('chat.reply_remove_quote')}
                        >
                          <Ionicons name="close" size={18} color={answered.soft} />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                </ScrollView>
              </View>
            ) : null}

                <View style={styles.composerField}>
                {/* Answering or editing, one outline holds the quote and the
                    whole line under it, attach included. Same spot as the
                    circle, so nothing moves when the quote appears. */}
                {attachLeft && quoting ? (
                  <Pressable
                    onPress={() => openPanel('attach')}
                    hitSlop={4}
                    style={({ pressed }) => [styles.composerIconBtn, styles.composerAttachIn, pressed && styles.sendBtnPressed]}
                    accessibilityRole="button"
                    accessibilityLabel={t(out === 'attach' ? 'chat.keyboard' : 'chat.attach')}
                  >
                    <SwapIcon on={out === 'attach'} off={<Ionicons name="add" size={26} color={colors.text} />} active={keys} />
                  </Pressable>
                ) : null}
                {recordPhase === 'idle' ? (
                  <>
                    {/* A plain field: selecting text shows the formatting bar
                        in the pill instead of taking over the long-press (#434, #543). */}
                    <TextInput
                      ref={composerInputRef}
                      nativeID={FIELD_ID}
                      onFocus={() => {
                        if (dock.shown) dock.leaveToKeyboard();
                      }}
                      value={draft}
                      onChangeText={setDraft}
                      onSelectionChange={(e) => {
                        // An emoji from the panel says itself where it left the cursor.
                        if (dock.shown && !composerInputRef.current?.isFocused()) return;
                        const sel = e.nativeEvent.selection;
                        setComposerSelection({ start: sel.start, end: sel.end });
                        setComposerCursor(sel.end);
                      }}
                      placeholder={
                        !canCompose
                          ? noContactUntil
                            ? t('report.paused_placeholder')
                            : iSentRequest
                            ? t('friend_request.waiting_placeholder')
                            : isBlocked
                              ? t('friend_request.declined')
                              : t('friend_request.pending_for_you')
                          : isPending && iSentRequest
                            ? t('friend_request.introduce_placeholder')
                            : t('chat.composer_placeholder')
                      }
                      placeholderTextColor={colors.textMuted}
                      multiline
                      {...COMPOSER_ROWS}
                      editable={canCompose}
                      style={[styles.composerInput, COMPOSER_WEB, { color: canCompose ? colors.text : colors.textMuted }]}
                    />
                    {hasComposerSelection && !dock.shown ? formatControls : null}
                    {/* Written over, these fade where they stand and the text takes their room. */}
                    <Pop show={canCompose && !hasDraft && !hasComposerSelection} style={styles.composerIcons} away={styles.composerIconsAway}>
                      {layout.attachSide === 'right' ? attachControls : null}
                      <Pressable
                        hitSlop={8}
                        onPress={openCamera}
                        style={styles.composerIconBtn}
                        accessibilityRole="button"
                        accessibilityLabel={t('chat.camera')}
                      >
                        <AppIcon slot="camera" size={22} color={colors.text} />
                      </Pressable>
                    </Pop>
                    {/* The last in the field, so it stays where it is while the text comes and goes. */}
                    {canCompose && (dock.shown || !hasComposerSelection) ? trayToggle : null}
                  </>
                ) : (
                  <RecordingStrip
                    phase={recordPhase}
                    elapsedSec={elapsedSec}
                    dragX={dragX}
                    recExit={recExit}
                    onTrashPress={cancelRecording}
                    once={voiceOnce}
                    onToggleOnce={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setVoiceOnce((v) => !v);
                    }}
                  />
                )}
                </View>
              </View>

              {canCompose ? (
                <View style={[styles.micWrap, { width: sends.width }]}>
                  {/* The mic never leaves: the finger recording on it would be cut. */}
                  <Pop show={!sendShown} style={[styles.endSlot, { width: sends.width }]}>
                    {recordPhase === 'recording' ? <MicHalo halo={micHalo} /> : null}
                    {recordPhase === 'recording' ? <LockIndicator dragY={dragY} /> : null}
                    <GestureDetector gesture={recordGesture}>
                      <Animated.View
                        accessibilityLabel={t('chat.record_voice')}
                        style={[
                          styles.sendBtn,
                          { width: sends.width, backgroundColor: withAlpha(chrome.inputBg || colors.surface, 0.9) },
                          recordPhase === 'recording' && { backgroundColor: colors.primary },
                          micStyle,
                        ]}
                      >
                        <AppIcon
                          slot="mic"
                          size={recordPhase === 'recording' ? 18 : 23}
                          color={recordPhase === 'recording' ? colors.onPrimary : colors.text}
                        />
                      </Animated.View>
                    </GestureDetector>
                  </Pop>
                  <Pop show={sendShown} style={[styles.endSlot, { width: sends.width }]}>
                    <Pressable
                      onPress={recordPhase === 'locked' ? finishRecording : handleSend}
                      style={({ pressed }) => [
                        styles.sendBtn,
                        { width: sends.width, backgroundColor: sends.ground ?? withAlpha(chrome.inputBg || colors.surface, 0.9) },
                        pressed && styles.sendBtnPressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={t('chat.send')}
                    >
                      <AppIcon slot="send" size={recordPhase === 'locked' ? 18 : sends.ground ? 20 : 24} color={sends.ink} />
                    </Pressable>
                  </Pop>
                </View>
              ) : null}
            </View>

            {/* Full-screen editor for any picked photo or video */}
            {editorOpened ? (
              <MediaEditor
                // Another picture begins with nothing drawn, written or worn from the last one.
                key={editorAsset?.uri ?? 'none'}
                asset={editorAsset}
                mode={editorMode}
                onCancel={() => {
                  setEditorAsset(null);
                  setPendingAsset(null);
                }}
                onDone={handleEditorDone}
              />
            ) : null}
          </Animated.View>
        )}
      </KeyboardLift>

      {door && headerH > 0 ? (
        <ChatGames
          ref={games}
          chatId={id!}
          door={door}
          headerH={headerH}
          people={isGroup ? peopleIn(group?.members) : 2}
          canWrite={canCompose}
          watch={thread}
          newest={newestFirst[0]?.id}
          searching={searchMode}
          selecting={selectionMode}
          pill={sealedCount > 0}
          icon={gamesIcon}
          iconX={gamesIconX}
          over={gamesOver}
          tell={tellOfTable}
          onTruths={() => handlePlayGame()}
          onBowling={() => router.push(`/games/bowling?chat=${id}`)}
          onOpenChange={(open) => {
            setGamesOut(open);
            if (open) dock.close();
          }}
        />
      ) : null}

      {/* iOS-style reaction & context menu */}
      {menuTarget ? (
        <ReactionMenu
          target={menuTarget}
          isGroup={isGroup}
          reactions={reactionsMap[menuTarget.msg.id] ?? []}
          onReact={reactFromMenu}
          onReply={replyFromMenu}
          onCopy={copyFromMenu}
          onForward={forwardFromMenu}
          onEdit={editFromMenu}
          onDelete={deleteFromMenu}
          onSelect={selectFromMenu}
          onToggleStar={toggleStarFromMenu}
          starred={!!menuTarget.msg.isStarred}
          onSaveSticker={toggleSavedSticker}
          canKeepGif={!apiChatInfo?.privacy?.forwarding_disabled}
          onKeepGif={() => void keepReceivedGif(menuTarget.msg)}
          stickerSaved={isStickerSaved(menuTarget.msg)}
          onInfo={() => {
            const mid = serverMessageId(menuTarget.msg.id);
            closeMenu();
            if (mid) setInfoMessageId(mid);
          }}
          modActions={mods.actions}
          onMod={(mod, action) => {
            const { msg } = menuTarget;
            void mods.act(mod, action, {
              id: msg.id,
              text: msg.text,
              senderId: msg.fromMe ? (meId ?? '') : (msg.senderId ?? apiChatInfo?.peer_user_id ?? ''),
              senderName: msg.fromMe ? (currentUser?.display_name ?? '') : (msg.senderName ?? chat?.name ?? ''),
              at: Date.parse(msg.sentAt ?? '') || 0,
              mine: msg.fromMe,
            });
          }}
          onReportWink={() => {
            // A wink someone made is a file they chose (#680): it can be
            // reported on its own, and goes as proof only on a yes there.
            const mid = serverMessageId(menuTarget.msg.id);
            closeMenu();
            if (id && mid) router.push({ pathname: '/report/[id]', params: { id, wink: String(mid) } });
          }}
          onClose={closeMenu}
        />
      ) : null}

      <ViewOnceViewer message={viewOnceOpen} onClose={() => setViewOnceOpen(null)} />

      {/* Fullscreen photo / video */}
      {viewerStart !== null ? (
        <MediaViewer
          items={galleryItems}
          startIndex={viewerStart}
          onClose={() => setViewerStart(null)}
          onReply={replyFromViewer}
          onForward={forwardFromViewer}
        />
      ) : null}

      {/* Who received and read this message */}
      {id && infoOpened ? (
        <MessageInfoSheet
          chatId={id}
          messageId={infoMessageId}
          onClose={() => setInfoMessageId(null)}
        />
      ) : null}

      {/* Verdade ou mentira room — fullscreen game layered over the chat */}
      <GameRoom
          visible={gameOpen}
          onClose={() => setGameOpen(false)}
          players={gamePlayers}
          payloads={gamePayloads}
          meId={meId ?? null}
          onSend={sendGame}
          chat={gameChat}
          // The room's composer is the chat's composer. Same path, same
          // encryption — the game adds no way to send anything in the clear.
          onSendText={submitText}
        />

      {/* A bot command's options (#324) */}
      {id && commandOpened ? (
        <CommandSheet
          command={activeCommand}
          chatId={id}
          members={commandMembers}
          onCancel={() => setActiveCommand(null)}
          onSubmit={(values) => activeCommand && sendCommand(activeCommand, values)}
        />
      ) : null}

      <MemberSheet
        person={sheetPerson}
        isMe={!!sheetPerson && sheetPerson.id === meId}
        actions={sheetActions}
        onMessage={sheetPerson ? () => messagePerson(sheetPerson) : undefined}
        onAction={runMemberAction}
        onClose={() => setSheetPerson(null)}
      />

      {/* Forward to another chat */}
      {forwardOpened ? (
        <ForwardPicker
          count={forwardTargets.length}
          note={forwardSome ? t('chat.forward_some') : undefined}
          excludeChatId={id}
          onClose={() => setForwardTargets([])}
          onPick={(destId) => void forwardTo([destId])}
          onPickMany={(ids) => void forwardTo(ids)}
          // The search's rules leave out copies, and a story is one.
          onPickStory={forwardTargets.length === 1 && !isGifLink(forwardTargets[0].media?.uri ?? '') ? forwardToStory : undefined}
        />
      ) : null}

      {/* Attachment compose sheets */}
      {composeOpened ? (
        <AttachmentComposer
          kind={composeKind}
          onClose={() => setComposeKind(null)}
          onSend={sendAttachment}
          onShareLive={shareLive}
        />
      ) : null}
      </Animated.View>

      {/* Over the thread and outside the shake, so a wink holds still (#126). */}
      <WinkOverlay
        wink={activeWink?.id ?? null}
        playKey={activeWink?.key ?? 0}
        announce={activeWink?.announce}
        onDone={endWink}
      />
      <CustomWinkOverlay
        wink={activeCustomWink?.wink ?? null}
        playKey={activeCustomWink?.key ?? 0}
        soundOn={activeCustomWink?.soundOn ?? false}
        announce={activeCustomWink?.announce}
        onDone={endCustomWink}
      />
      <ModEffects effect={mods.effect?.it ?? null} playKey={mods.effect?.key ?? 0} by={mods.effect?.by} onDone={mods.endEffect} />
    </SafeAreaView>
    </ModsInChat.Provider>
  );
}

/**
 * A centred notice about the conversation itself.
 *
 * It used to render one hardcoded string regardless of the message, so every
 * system event in every chat read "you joined".
 *
 * The disappearing notice is tappable, and says so. Announcing a change to
 * what happens to everything written afterwards, while making the person go
 * hunting through a settings screen to answer it, is only half a message.
 */
function SystemDivider({
  msg,
  mine,
  peerName,
  groupMembers,
  onPressDisappearing,
}: {
  msg: GroupedMessage;
  mine: boolean;
  peerName: string;
  groupMembers: { id: string; name: string }[];
  onPressDisappearing?: () => void;
}) {
  const { colors, chat, layout } = useTheme();
  const noticeBg = layout.systemMsgStyle === 'plain' ? 'transparent' : chat.systemBg || colors.surface;
  const noticeText = chat.systemText || colors.textSecondary;
  const ev = msg.systemEvent;

  if (ev?.kind === 'nickname') {
    const who = mine ? t('chat.you') : peerName;
    return (
      <View style={styles.systemRow}>
        <View style={[styles.systemPill, { backgroundColor: noticeBg }]}>
          <Ionicons name="person-outline" size={13} color={noticeText} />
          <Text style={[styles.systemText, { color: noticeText }]}>
            {t('chat.nickname_notice', { name: who })}
          </Text>
        </View>
      </View>
    );
  }

  if (ev?.kind === 'disappearing') {
    const who = mine ? t('chat.you') : peerName;
    const label =
      ev.seconds === 0
        ? t('chat.disappearing_off_notice', { name: who })
        : t('chat.disappearing_on_notice', {
            name: who,
            duration: t(`chat_info.disappear_${ev.seconds}` as never),
          });
    return (
      <Pressable onPress={onPressDisappearing} style={styles.systemRow}>
        <View style={[styles.systemPill, { backgroundColor: noticeBg }]}>
          <Ionicons name="timer-outline" size={13} color={colors.primary} />
          <Text style={[styles.systemText, { color: noticeText }]}>
            {label}{' '}
            <Text style={{ color: colors.primary }}>{t('chat.tap_to_change')}</Text>
          </Text>
        </View>
      </Pressable>
    );
  }

  if (ev?.kind === 'bot') {
    const actor =
      ev.actorId === msg.senderId && mine
        ? t('chat.you')
        : groupMembers.find((member) => member.id === ev.actorId)?.name ?? t('chat.deleted_user');
    // A removed bot is no longer a member, so its name may be gone too.
    const bot = groupMembers.find((member) => member.id === ev.botId)?.name ?? t('bots.a_bot');
    const label =
      ev.event === 'added'
        ? t('bots.system_added', { actor, bot })
        : ev.event === 'removed'
          ? t('bots.system_removed', { actor, bot })
          : ev.event === 'moderate'
            ? ev.on
              ? t('bots.system_moderate_on', { actor, bot })
              : t('bots.system_moderate_off', { actor, bot })
            : ev.on
              ? t('bots.system_read_all_on', { actor, bot })
              : t('bots.system_read_all_off', { actor, bot });
    return (
      <View style={styles.systemRow}>
        <View style={[styles.systemPill, { backgroundColor: noticeBg }]}>
          <Ionicons
            name={ev.event === 'read_all' && ev.on ? 'eye-outline' : ev.event === 'moderate' ? 'shield-outline' : 'hardware-chip-outline'}
            size={13}
            color={(ev.event === 'read_all' || ev.event === 'moderate') && ev.on ? colors.warning : noticeText}
          />
          <Text style={[styles.systemText, { color: noticeText }]}>{label}</Text>
        </View>
      </View>
    );
  }

  if (ev?.kind === 'group') {
    const nameFor = (id: string | undefined) =>
      id === msg.senderId && mine
        ? t('chat.you')
        : groupMembers.find((member) => member.id === id)?.name ?? t('chat.deleted_user');
    const actor = nameFor(ev.actorId);
    const target = groupEventTargetName(
      { id: ev.targetId, snapshotName: ev.targetName, isYou: mine && ev.targetId === msg.senderId },
      nameFor,
      t('chat.you'),
    );
    const targets = (ev.targetIds ?? []).map(nameFor).join(', ');
    let label = t('chat.group_changed');
    if (ev.event === 'created') label = t('chat.group_created', { actor });
    if (ev.event === 'members_added') label = t('chat.group_members_added', { actor, members: targets });
    if (ev.event === 'joined_via_link') label = t('chat.group_joined_via_link', { actor });
    if (ev.event === 'member_removed') {
      label = groupMemberRemovalLabel(ev.actorId, ev.targetId ?? '', actor, target, t);
    }
    if (ev.event === 'role_changed') label = t('chat.group_role_changed', { actor, member: target, role: ev.role ?? '' });
    if (ev.event === 'admin_handoff') label = t('chat.group_admin_handoff', { oldAdmin: actor, newAdmin: target });
    if (ev.event === 'achievement_created') label = t('chat.group_achievement_created', { actor });
    if (ev.event === 'achievement_awarded') label = t('chat.group_achievement_awarded', { actor, member: target });
    // Moderation (#333).
    if (ev.event === 'member_muted') {
      const until = ev.until ? new Date(ev.until * 1000).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }) : '';
      label = t('chat.group_member_muted', { actor, member: target, until });
    }
    if (ev.event === 'member_unmuted') label = t('chat.group_member_unmuted', { actor, member: target });
    if (ev.event === 'member_banned') label = t('chat.group_member_banned', { actor, member: target });
    if (ev.event === 'member_unbanned') label = t('chat.group_member_unbanned', { actor, member: target });
    // The group's name, photo, description or rules changed (#587).
    if (ev.event === 'renamed') label = t('chat.group_renamed', { actor });
    if (ev.event === 'description_changed') label = t('chat.group_description_changed', { actor });
    if (ev.event === 'photo_changed') label = t('chat.group_photo_changed', { actor });
    if (ev.event === 'permissions_changed') label = t('chat.group_permissions_changed', { actor });
    return (
      <View style={styles.systemRow}>
        <View style={[styles.systemPill, { backgroundColor: noticeBg }]}>
          <Ionicons name="people-outline" size={13} color={noticeText} />
          <Text style={[styles.systemText, { color: noticeText }]}>{label}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.systemRow}>
      <View style={[styles.systemPill, { backgroundColor: noticeBg }]}>
        <Ionicons name="person-add" size={13} color={noticeText} />
        <Text style={[styles.systemText, { color: noticeText }]}>
          {t('chat.joined')}
        </Text>
      </View>
    </View>
  );
}

function HistoryBanner({
  enabled,
  viewOnly,
  shown,
  limit,
}: {
  enabled: boolean;
  viewOnly: boolean;
  shown: number;
  limit: number;
}) {
  const { colors, chat } = useTheme();
  if (!enabled) {
    return (
      <View style={[styles.historyBanner, { backgroundColor: chat.systemBg || colors.surface }]}>
        <Ionicons name="eye-off-outline" size={13} color={chat.systemText || colors.textSecondary} />
        <Text style={[styles.historyBannerText, { color: chat.systemText || colors.textSecondary }]}>
          {t('chat.history_off')}
        </Text>
      </View>
    );
  }
  const allShown = limit === Infinity;
  // Nothing from before I joined is here, so there is nothing to explain.
  if (!allShown && shown === 0) return null;
  return (
    <View style={[styles.historyBanner, { backgroundColor: chat.systemBg || colors.surface }]}>
      <Ionicons name="time-outline" size={13} color={chat.systemText || colors.textSecondary} />
      <Text style={[styles.historyBannerText, { color: chat.systemText || colors.textSecondary }]}>
        {allShown
          ? t('chat.history_banner_all')
          : t('chat.history_banner', { count: shown })}
        {viewOnly ? `  ·  ${t('chat.history_view_only')}` : ''}
      </Text>
    </View>
  );
}

function HighlightedText({
  text,
  query,
  mentions,
  style,
  highlight,
  mentionColor,
  linkColor,
  onLinkPress,
  onMentionPress,
  tail,
  underline = true,
}: {
  text: string;
  query: string;
  mentions?: string[];
  /** Blank room after the last word, for the time. */
  tail?: { text: string; size: number };
  underline?: boolean;
  style: StyleProp<TextStyle>;
  highlight: string;
  mentionColor?: string;
  linkColor?: string;
  onLinkPress?: (url: string) => void;
  /** A tapped @mention, without the @ (#374). */
  onMentionPress?: (username: string) => void;
}) {
  const q = (query ?? '').trim().toLowerCase();
  const hasMentions = !!mentions && mentions.length > 0;

  // `www.` links too: openInApp adds the scheme (#348). Our own app-scheme
  // links (an invite, a profile) open their screen (#565).
  const linkRe = /(?:https?:\/\/|www\.|zwosocial:\/\/)[^\s]+/gi;

  // Mentions first, then search matches, then links, per plain run. Applied
  // inside every formatting run (bold/italic/strike/code…) by renderFormatted.
  const renderLeaf = (value: string, key: string): ReactNode => {
    if (!value) return null;

    // 1) Split by mentions first so each "@user" is its own segment we won't recolor.
    const mentionRe = hasMentions ? new RegExp(`@(?:${mentions!.join('|')})\\b`, 'gi') : null;
    type Tok = { text: string; mention?: boolean };
    const tokens: Tok[] = [];
    if (mentionRe) {
      let last = 0;
      let m: RegExpExecArray | null;
      while ((m = mentionRe.exec(value)) !== null) {
        if (m.index > last) tokens.push({ text: value.slice(last, m.index) });
        tokens.push({ text: m[0], mention: true });
        last = m.index + m[0].length;
      }
      if (last < value.length) tokens.push({ text: value.slice(last) });
    } else {
      tokens.push({ text: value });
    }

    // 2) Within plain tokens, split by search-query matches.
    type Part = { text: string; kind: 'plain' | 'match' | 'mention' };
    const parts: Part[] = [];
    for (const tok of tokens) {
      if (tok.mention) {
        parts.push({ text: tok.text, kind: 'mention' });
        continue;
      }
      if (!q) {
        parts.push({ text: tok.text, kind: 'plain' });
        continue;
      }
      const lower = tok.text.toLowerCase();
      let last = 0;
      let i = lower.indexOf(q, last);
      while (i !== -1) {
        if (i > last) parts.push({ text: tok.text.slice(last, i), kind: 'plain' });
        parts.push({ text: tok.text.slice(i, i + q.length), kind: 'match' });
        last = i + q.length;
        i = lower.indexOf(q, last);
      }
      if (last < tok.text.length) parts.push({ text: tok.text.slice(last), kind: 'plain' });
    }

    const renderText = (val: string, k: string | number, sty?: TextStyle) => {
      if (!onLinkPress) return <Text key={k} style={sty}>{val}</Text>;
      const chunks = val.split(linkRe);
      const matches = val.match(linkRe) ?? [];
      return (
        <Text key={k} style={sty}>
          {chunks.map((chunk, index) => (
            <Text key={`${k}-${index}`}>
              {chunk}
              {matches[index] ? (
                <Text
                  onPressIn={() => prepareLink(matches[index])}
                  onPress={() => onLinkPress(matches[index])}
                  style={[underline && styles.link, linkColor ? { color: linkColor } : null]}
                >
                  {matches[index]}
                </Text>
              ) : null}
            </Text>
          ))}
        </Text>
      );
    };

    return (
      <Fragment key={key}>
        {parts.map((p, i) =>
          p.kind === 'mention' ? (
            <Text
              key={`${key}.${i}`}
              style={{ color: mentionColor, fontWeight: '700' }}
              onPress={onMentionPress ? () => onMentionPress(p.text.slice(1)) : undefined}
              suppressHighlighting
            >
              {p.text}
            </Text>
          ) : p.kind === 'match' ? (
            <Text key={`${key}.${i}`} style={{ backgroundColor: highlight, fontWeight: '700' }}>
              {p.text}
            </Text>
          ) : (
            renderText(p.text, `${key}.${i}`)
          ),
        )}
      </Fragment>
    );
  };

  return (
    <Text style={style}>
      {renderFormatted(text, renderLeaf)}
      {tail ? <Text style={[styles.timeRoom, { fontSize: tail.size }]}>{tail.text}</Text> : null}
    </Text>
  );
}

// Short remaining-time label for ephemeral / live-location countdowns.
function MediaContent({
  id,
  media,
  corners,
  onOpen,
  onLongPress,
}: {
  id: string;
  media: MediaAttachment;
  corners: ViewStyle;
  onOpen?: () => void;
  /**
   * The bubble's long-press. A child Pressable swallows the gesture, so
   * without forwarding it the context menu never opened on media.
   */
  onLongPress?: () => void;
}) {
  const { colors } = useTheme();
  const calm = useReduceMotion();
  const box = { ...usePictureBox(media), ...corners };
  // Where the viewer lets it out of, and where it comes back to.
  const spot = useSpot(photoKey(id), Number(corners.borderTopLeftRadius ?? 0));
  if (media.type === 'video') {
    return (
      <Pressable
        ref={spot}
        onPress={onOpen}
        onLongPress={onLongPress}
        delayLongPress={260}
        style={[styles.media, box, { backgroundColor: colors.surfaceMuted }]}
      >
        {/* Video posters would mean downloading the clip, which defeats
            tap-to-download; show a dark plate with the size instead. */}
        <View style={[styles.mediaImage, { backgroundColor: colors.surfaceMuted }]} />
        <View style={styles.videoScrim}>
          <View style={styles.playButton}>
            <Ionicons name="play" size={26} color={BubbleColors.onMedia} style={styles.playNudge} />
          </View>
        </View>
        <View style={styles.videoBadge}>
          <Ionicons name="videocam" size={12} color={BubbleColors.onMedia} />
          <Text style={styles.videoBadgeText}>
            {media.durationSec != null
              ? `${Math.floor(media.durationSec / 60)}:${String(media.durationSec % 60).padStart(2, '0')}`
              : t('chat.video')}
          </Text>
        </View>
      </Pressable>
    );
  }
  return (
    <Pressable
      ref={spot}
      onPress={onOpen}
      onLongPress={onLongPress}
      delayLongPress={260}
      style={[styles.media, box, { backgroundColor: colors.surfaceMuted }]}
    >
      <CachedImage
        url={media.uri}
        mediaKey={media.key}
        mime={media.mime}
        sizeBytes={media.sizeBytes}
        style={styles.mediaImage}
        contentFit="cover"
        paused={calm}
        onLongPress={onLongPress}
      />
      {/* It stands still here, and moves once it is opened. */}
      {calm && media.gif ? (
        <View style={styles.videoBadge}>
          <Text style={styles.videoBadgeText}>GIF</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

// Pulsing halo behind the mic while recording.
function MicHalo({ halo }: { halo: SharedValue<number> }) {
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(halo.value, [0, 0.7, 1], [0.4, 0.12, 0], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(halo.value, [0, 1], [1, 2.5]) }],
  }));
  return <Animated.View pointerEvents="none" style={[styles.micHalo, { backgroundColor: colors.primary }, style]} />;
}

// Lock hint pill above the mic — fills as the finger drags up.
function LockIndicator({ dragY }: { dragY: SharedValue<number> }) {
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(dragY.value, [-32, 0], [1, 0.5], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(dragY.value, [-LOCK_THRESHOLD, 0], [-10, 0], Extrapolation.CLAMP) },
      { scale: interpolate(dragY.value, [-LOCK_THRESHOLD, 0], [1.16, 1], Extrapolation.CLAMP) },
    ],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.lockIndicator, { backgroundColor: colors.surface, borderColor: colors.border }, style]}
    >
      <Ionicons name="lock-closed" size={15} color={colors.textSecondary} />
      <Ionicons name="chevron-up" size={11} color={colors.textMuted} />
    </Animated.View>
  );
}

// Recording strip — replaces the input pill while recording or locked.
function RecordingStrip({
  phase,
  elapsedSec,
  dragX,
  recExit,
  onTrashPress,
  once,
  onToggleOnce,
}: {
  phase: 'recording' | 'locked';
  elapsedSec: number;
  dragX: SharedValue<number>;
  recExit: SharedValue<number>;
  onTrashPress: () => void;
  once: boolean;
  onToggleOnce: () => void;
}) {
  const { colors } = useTheme();
  const dot = useSharedValue(1);

  useEffect(() => {
    dot.value = withRepeat(withTiming(0.2, { duration: 550 }), -1, true);
  }, [dot]);

  const dotStyle = useAnimatedStyle(() => ({ opacity: dot.value }));
  const stripStyle = useAnimatedStyle(() => ({
    opacity: 1 - recExit.value,
    transform: [{ translateX: -recExit.value * 90 }],
  }));
  const hintStyle = useAnimatedStyle(() => ({
    opacity: interpolate(dragX.value, [-CANCEL_THRESHOLD, -10, 0], [0, 0.5, 0.7], Extrapolation.CLAMP),
    transform: [{ translateX: Math.max(dragX.value, -70) }],
  }));

  return (
    <Animated.View style={[styles.recStrip, stripStyle]}>
      {phase === 'locked' ? (
        <Pressable onPress={onTrashPress} hitSlop={10} style={styles.recTrash}>
          <Ionicons name="trash-outline" size={21} color={colors.danger} />
        </Pressable>
      ) : null}
      <Animated.View style={[styles.recDot, { backgroundColor: colors.danger }, dotStyle]} />
      <Text style={[styles.recTimer, { color: colors.text }]}>{formatDuration(elapsedSec)}</Text>
      {phase === 'recording' ? (
        <Animated.View style={[styles.recHint, hintStyle]}>
          <Ionicons name="chevron-back" size={16} color={colors.textSecondary} />
          <Text style={[styles.recHintText, { color: colors.textSecondary }]} numberOfLines={1}>
            {t('chat.slide_to_cancel')}
          </Text>
        </Animated.View>
      ) : (
        <Text style={[styles.recHintText, { color: colors.textSecondary, marginLeft: Spacing.sm }]}>
          {t('chat.recording')}
        </Text>
      )}
      {phase === 'locked' ? (
        <Pressable
          onPress={onToggleOnce}
          hitSlop={10}
          style={[styles.recOnce, { backgroundColor: once ? colors.primary : colors.surfaceMuted }]}
          accessibilityRole="switch"
          accessibilityState={{ checked: once }}
          accessibilityLabel={t('chat.voice_once')}
        >
          <Ionicons name={once ? 'eye' : 'eye-outline'} size={16} color={once ? colors.onPrimary : colors.textSecondary} />
          {once ? <Text style={[styles.recOnceText, { color: colors.onPrimary }]}>1</Text> : null}
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

// Animated dot for the peer typing indicator.
function TypingDot({ index }: { index: number }) {
  const { colors, chat } = useTheme();
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(index * 160, withRepeat(withTiming(1, { duration: 480 }), -1, true));
  }, [v, index]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.35 + v.value * 0.65,
    transform: [{ translateY: -3 * v.value }],
  }));
  return <Animated.View style={[styles.typingDot, { backgroundColor: chat.typingDot || colors.textMuted }, style]} />;
}

/**
 * Shown while the other side is composing.
 *
 * `recording` swaps the three dots for a mic and a word. Holding the mic looks
 * identical to typing from here otherwise, and the two mean very different
 * things to whoever is waiting: typing resolves in seconds, a voice note can
 * take a minute.
 */
function TypingBubble({ recording = false }: { recording?: boolean }) {
  const { colors, chat, layout } = useTheme();
  const mineEnd = layout.myBubbleSide === 'right';
  const radii = bubbleRadii(layout, false, true, layout.myBubbleSide);
  return (
    <View
      style={[
        styles.bubbleRow,
        {
          justifyContent: mineEnd ? 'flex-start' : 'flex-end',
          marginBottom: 6,
        },
      ]}
    >
      <View
        style={[
          styles.bubble,
          styles.typingBubble,
          {
            backgroundColor: chat.bubbleTheirs || colors.surface,
            ...radii,
          },
        ]}
      >
        {recording ? (
          <View style={styles.recordingHint}>
            <Ionicons name="mic" size={14} color={colors.danger} />
            <Text style={[styles.recordingHintText, { color: colors.textSecondary }]}>
              {t('chat.recording_audio')}
            </Text>
          </View>
        ) : (
          <View style={styles.typingDots}>
            <TypingDot index={0} />
            <TypingDot index={1} />
            <TypingDot index={2} />
          </View>
        )}
      </View>
    </View>
  );
}

/** What kind of bubble a message gets. */
function bubbleKind(msg: Message, query: string) {
  const gone = !!msg.deletedAt;
  const sealed = !!msg.viewOnce && !gone;
  const sticker = !gone && !sealed && msg.attachment?.kind === 'sticker';
  const game = !gone && msg.attachment?.kind === 'game' && (!!readGameId(msg.attachment.game) || !!webPlayOf(msg.attachment));
  // The picture or the clip itself, edge to edge in its bubble.
  const picture = !gone && !sealed && !!msg.media && msg.media.type !== 'audio';
  // Only emoji, said on its own: drawn big, with nothing behind it.
  const plain =
    !gone && !sealed && !msg.media && !msg.attachment && !msg.replyTo && !msg.moreReplies && !msg.storyReply && !msg.interactive && !msg.mod &&
    !msg.forwardCount && !msg.forwarded && !msg.sourceChannelId && !msg.ephemeral && !query;
  const solo = plain ? soloEmoji(msg.text) : 0;
  return { gone, sticker, game, picture, solo, bare: sticker || solo > 0 };
}

/** The bubble's corners seen from inside its frame, and nearly square where words follow. */
function pictureCorners(bubble: ReturnType<typeof bubbleRadii>, above: boolean, below: boolean): ViewStyle {
  const inner = (r: number, words: boolean) => (words ? 8 : Math.max(3, r - PICTURE_FRAME));
  return {
    borderTopLeftRadius: inner(bubble.borderTopLeftRadius, above),
    borderTopRightRadius: inner(bubble.borderTopRightRadius, above),
    borderBottomLeftRadius: inner(bubble.borderBottomLeftRadius, below),
    borderBottomRightRadius: inner(bubble.borderBottomRightRadius, below),
  };
}

/** A photo's box on this screen: a bubble cannot be wider than its share of it. */
function usePictureBox(media?: MediaAttachment) {
  const { metrics } = useTheme();
  const { width } = useWindowDimensions();
  const room = Math.floor(((width - BESIDE_BUBBLE) * metrics.maxWidthPct) / 100) - PICTURE_FRAME * 2;
  return mediaBox(media?.width, media?.height, room);
}

/**
 * The bubble's own box: ground, corners and room inside. The long-press menu
 * draws the pressed message again above the blur, and takes the same one, or
 * it changes colour and shape in the hand.
 */
function useBubbleBox(msg: GroupedMessage, query: string, reacted: boolean) {
  const { colors, chat, layout, metrics } = useTheme();
  const mine = msg.fromMe;
  // A mod draws in the colours of the theme, and the ones of your own bubble would swallow them.
  const drawn = useDrawnByMod(msg.mod);
  const kind = bubbleKind(msg, query);
  const tight = kind.picture || kind.game;
  const picture = usePictureBox(msg.media);
  const style: ViewStyle = {
    // No wider than its photo: a long caption wraps under it.
    ...(kind.picture ? { width: picture.width + PICTURE_FRAME * 2 } : {}),
    backgroundColor: kind.bare
      ? 'transparent'
      : mine && !kind.gone && !drawn
        ? chat.bubbleMine || colors.primary
        : chat.bubbleTheirs || colors.surface,
    ...bubbleRadii(layout, mine, msg.isLastInGroup, layout.myBubbleSide, msg.isFirstInGroup),
    paddingHorizontal: kind.bare ? 0 : tight ? PICTURE_FRAME : metrics.bubblePaddingH,
    paddingTop: kind.bare ? 0 : tight ? PICTURE_FRAME : metrics.bubblePaddingV,
    paddingBottom:
      (kind.bare ? 0 : tight ? PICTURE_FRAME : metrics.bubblePaddingV) + (reacted && !kind.bare ? REACTION_OVERLAP / 2 : 0),
    opacity: !mine && layout.dimIncoming ? 0.88 : 1,
    ...(layout.bubbleShadow && !kind.bare
      ? {
          shadowColor: '#000',
          shadowOpacity: metrics.shadowOpacity,
          shadowRadius: 5,
          shadowOffset: { width: 0, height: 1 },
          elevation: layout.bubbleShadowStrength > 0.3 ? 2 : 0,
        }
      : { shadowOpacity: 0, elevation: 0 }),
  };
  return { kind, style };
}

// Inner content of a chat bubble — shared by the live bubble and the menu clone.
function BubbleBody({
  msg,
  mine,
  isGroup,
  query,
  onVote,
  onPlay,
  onTable,
  chatId,
  onViewOnce,
  onOpenMedia,
  onLongPressMedia,
  onRetry,
  onLinkPress,
  onStopLive,
  onBotInteract,
  interactMembers,
  onMentionPress,
  onSenderPress,
  onQuotePress,
  onStoryPress,
}: {
  msg: GroupedMessage;
  mine: boolean;
  isGroup: boolean;
  query: string;
  onMentionPress?: (username: string) => void;
  onSenderPress?: (userId: string) => void;
  onQuotePress?: (msgId: string) => void;
  onStoryPress?: (story: StoryReplyRef, open: ZoomOpen) => void;
  onVote?: (optionId: string) => void;
  onPlay?: () => void;
  onTable?: (game: GameId, opened: boolean) => void;
  /** Absent in a preview, where nothing can be opened. */
  chatId?: string;
  onViewOnce?: (msgId: string) => void;
  onOpenMedia?: (msg: Message) => void;
  onLongPressMedia?: () => void;
  onRetry?: (msgId: string) => void;
  onLinkPress?: (url: string) => void;
  onStopLive?: () => void;
  onBotInteract?: (msg: Message, componentId: string, values?: InteractValues) => Promise<void>;
  interactMembers?: InteractMember[];
}) {
  const { colors, chat, metrics, layout, isDark } = useTheme();
  const drawn = useDrawnByMod(msg.mod);
  /** It has the colours of your own bubbles. */
  const own = mine && !drawn;
  const ink = bubbleInk(colors, chat, own);
  const kind = bubbleKind(msg, query);
  const isAudio = msg.media?.type === 'audio';
  const hasText = msg.text.trim().length > 0;
  // A group invite link becomes the group's card (#581), in place of the web preview.
  const invite = useMemo(() => (hasText ? findOfficialLink(msg.text, 'invite') : null), [hasText, msg.text]);
  // A link to something of the gallery becomes a card of it.
  const made = useMemo(() => (hasText && !invite ? findOfficialLink(msg.text, 'creation') : null), [hasText, invite, msg.text]);
  const retry = () => onRetry?.(msg.id);

  // Deleted: a quiet line in a neutral bubble, whoever wrote it.
  if (kind.gone) {
    return (
      <View style={styles.deletedRow}>
        <Ionicons name="ban-outline" size={15} color={colors.textSecondary} />
        <Text style={[styles.deletedText, { color: colors.textSecondary }]}>
          {mine ? t('chat.deleted_self') : t('chat.deleted_other')}
        </Text>
        <Text style={[styles.deletedTime, { color: colors.textSecondary }]}>{msg.timestamp}</Text>
      </View>
    );
  }

  // View-once gate.
  //
  // The content shows only while the message is open in this session. It used
  // to be gated on `viewed` alone, which inverted the whole feature: once the
  // view had been spent the flag stayed true, so the message displayed its
  // contents from then on, on every reload, forever. A spent one is closed
  // for good and says so.
  if (msg.viewOnce) {
    const spent = !!msg.viewed;
    const body = (
      <>
        <View style={[styles.viewOnceIcon, { backgroundColor: ink.fill }]}>
          <Ionicons name={spent ? 'eye-off-outline' : 'eye-outline'} size={20} color={spent ? ink.soft : ink.accent} />
        </View>
        <View style={styles.viewOnceText}>
          <Text style={[styles.viewOnceTitle, { color: spent ? ink.soft : ink.text }]}>
            {spent ? t('chat.view_once_opened') : t('chat.view_once')}
          </Text>
          <Text style={[styles.viewOnceHint, { color: ink.soft }]}>
            {spent ? t('chat.view_once_opened_hint') : t('chat.view_once_tap')}
          </Text>
        </View>
        <MessageMeta msg={msg} onRetry={retry} />
      </>
    );
    // Nothing to tap once it is spent: an affordance that only ever produces
    // "already opened" is an invitation to be disappointed.
    if (spent) return <View style={styles.viewOnceRow}>{body}</View>;
    return (
      <Pressable
        onPress={onViewOnce ? () => onViewOnce(msg.id) : undefined}
        style={styles.viewOnceRow}
        accessibilityRole="button"
        accessibilityLabel={t('chat.view_once_tap')}
      >
        {body}
      </Pressable>
    );
  }

  const showSender = isGroup && !mine && msg.isFirstInGroup && !!msg.senderName;
  const forwards = msg.forwardCount ?? 0;
  // On what I forward myself the label only shows once it has a count: I know.
  const forwarded = forwards > 0 || (!!msg.forwarded && !mine);
  const fromPost = !!msg.sourceChannelId && !!msg.sourcePostId;
  const quotes = quotesOf(msg);
  const hasHead = showSender || forwarded || fromPost || !!msg.storyReply || quotes.length > 0 || !!msg.ephemeral;

  // Above the content: who, where it came from, and what it answers.
  const head = hasHead ? (
    <View style={(kind.picture || kind.game) && styles.headOnPicture}>
      {showSender ? (
        <Pressable
          style={[
            styles.senderRow,
            kind.bare && [styles.senderFloat, { backgroundColor: chat.datePillBg || colors.surface }],
          ]}
          disabled={!onSenderPress || !msg.senderId}
          onPress={() => msg.senderId && onSenderPress?.(msg.senderId)}
          accessibilityRole="button"
          hitSlop={6}
        >
          <Text
            style={[
              styles.senderName,
              { color: personColor(msg.senderId ?? msg.senderName, isDark), fontWeight: layout.groupSenderBold ? '700' : '500' },
            ]}
            numberOfLines={1}
          >
            {msg.senderName}
          </Text>
          {msg.senderIsBot ? <BotBadge /> : null}
        </Pressable>
      ) : null}

      {/* What follows is not this person's words. "Many times" is a separate
          label rather than a count: the number is not actionable, the fact
          that it has been round the block is. One arrow, or two. */}
      {forwarded ? (
        <View style={styles.forwardedRow}>
          <Ionicons name="arrow-redo-outline" size={13} color={ink.soft} />
          {forwards >= FORWARD_MANY ? (
            <Ionicons name="arrow-redo-outline" size={13} style={styles.secondArrow} color={ink.soft} />
          ) : null}
          <Text style={[styles.forwardedText, { color: ink.soft }]}>
            {forwards >= FORWARD_MANY ? t('chat.forwarded_many') : t('chat.forwarded')}
          </Text>
        </View>
      ) : null}

      {/* A forwarded channel post keeps a way back to where it came from.
          Without it, "forwarded" is a dead end: you can see something was
          passed along and have no way to check the source. */}
      {fromPost ? (
        <Pressable
          onPress={() => router.push(`/channel/${msg.sourceChannelId}?post=${msg.sourcePostId}`)}
          hitSlop={6}
          style={styles.forwardedRow}
          accessibilityRole="link"
        >
          <Ionicons name="megaphone-outline" size={13} color={ink.accent} />
          <Text style={[styles.forwardedText, styles.sourceText, { color: ink.accent }]}>{t('chat.open_source_post')}</Text>
        </Pressable>
      ) : null}

      {msg.ephemeral ? (
        <View style={styles.forwardedRow}>
          <Ionicons name="eye-off-outline" size={13} color={ink.soft} />
          <Text style={[styles.forwardedText, { color: ink.soft }]}>{t('bots.ui_only_you')}</Text>
        </View>
      ) : null}

      {msg.storyReply ? <StoryReplyQuote story={msg.storyReply} mine={own} onPress={onStoryPress} /> : null}
      {quotes.map((quote) => (
        <ReplyQuote
          key={quote.id}
          reply={quote}
          mine={own}
          group={isGroup}
          onPress={onQuotePress ? () => onQuotePress(quote.id) : undefined}
        />
      ))}
    </View>
  ) : null;

  if (kind.solo) {
    const size = soloEmojiSize(kind.solo, metrics.emojiScale);
    return (
      <>
        {head}
        <Text style={{ fontSize: size, lineHeight: Math.round(size * 1.2) }}>{msg.text.trim()}</Text>
        <MessageMeta msg={msg} place="float" onRetry={retry} />
      </>
    );
  }

  // A bot's components (#325): after its words, before the time.
  const interactiveView = msg.interactive ? (
    <InteractiveMessage
      interactive={msg.interactive}
      members={interactMembers ?? []}
      onInteract={
        msg.senderIsBot || msg.ephemeral
          ? (componentId, values) => onBotInteract?.(msg, componentId, values) ?? Promise.resolve()
          : undefined
      }
      onOpenLink={(url) => onLinkPress?.(url)}
    />
  ) : null;

  // After the last word when it fits there, on a line of its own when not.
  const inline = layout.timestampInside && !invite && timeFitsInline(msg);
  const room = inline
    ? { text: timeSpacer(metaWidth(metaParts(msg), metrics.metaSize), metrics.metaSize), size: metrics.metaSize }
    : undefined;
  const under = <MessageMeta msg={msg} place={kind.sticker ? 'float' : 'row'} onRetry={retry} />;

  return (
    <>
      {head}

      {kind.picture ? (
        <MediaContent
          id={msg.id}
          media={msg.media!}
          corners={pictureCorners(
            bubbleRadii(layout, mine, msg.isLastInGroup, layout.myBubbleSide, msg.isFirstInGroup),
            hasHead,
            hasText,
          )}
          onOpen={() => onOpenMedia?.(msg)}
          onLongPress={onLongPressMedia}
        />
      ) : null}

      {isAudio ? (
        <VoiceMessage
          uri={msg.media!.uri}
          mediaKey={msg.media!.key}
          mime={msg.media!.mime}
          durationSec={msg.media!.durationSec ?? 0}
          mine={mine}
          meta={hasText || msg.interactive ? null : under}
        />
      ) : null}

      {msg.attachment ? (
        <AttachmentBubble
          attachment={msg.attachment}
          chatId={chatId}
          mine={mine}
          messageId={msg.id}
          row={rowKey(msg)}
          senderName={msg.senderName}
          onStopLive={onStopLive}
          onVote={onVote}
          onPlay={onPlay}
          onTable={onTable}
          onLongPress={onLongPressMedia}
        />
      ) : null}

      {msg.mod ? (
        <ModMessage
          row={rowKey(msg)}
          mod={msg.mod}
          mine={mine}
          senderId={msg.senderId ?? ''}
          senderName={msg.senderName ?? ''}
          at={Date.parse(msg.sentAt ?? '') || 0}
          ink={ink}
          // As near to the edge of the bubble as a photo is.
          edge={{ side: metrics.bubblePaddingH - PICTURE_FRAME, top: hasHead ? 0 : metrics.bubblePaddingV - PICTURE_FRAME }}
          words={
            <HighlightedText
              text={msg.text}
              query={query}
              highlight={colors.warning}
              mentionColor={ink.accent}
              linkColor={ink.link}
              underline={layout.linkUnderline}
              style={[styles.bubbleText, { color: ink.text, fontSize: metrics.fontSize, lineHeight: metrics.lineHeight, letterSpacing: metrics.letterSpacing }]}
              onLinkPress={onLinkPress}
            />
          }
          meta={<MessageMeta msg={msg} plain={drawn} onRetry={retry} />}
          onHold={onLongPressMedia}
        />
      ) : hasText ? (
        <View style={[kind.picture && styles.captionWrap, msg.sealed && styles.sealedRow]}>
          {msg.sealed ? <Ionicons name="lock-closed-outline" size={metrics.fontSize} color={ink.text} /> : null}
          <View style={msg.sealed && styles.sealedText}>
            <HighlightedText
              text={msg.text}
              query={query}
              mentions={msg.mentions}
              highlight={colors.warning}
              mentionColor={ink.accent}
              linkColor={ink.link}
              underline={layout.linkUnderline}
              tail={room}
              style={[
                styles.bubbleText,
                {
                  color: ink.text,
                  fontSize: metrics.fontSize,
                  lineHeight: metrics.lineHeight,
                  letterSpacing: metrics.letterSpacing,
                  fontWeight: mine && layout.boldOutgoing ? '700' : '400',
                },
              ]}
              onLinkPress={onLinkPress}
              onMentionPress={onMentionPress}
            />
            {inline ? (
              <View style={styles.timeCorner}>
                <MessageMeta msg={msg} onRetry={retry} />
              </View>
            ) : null}
          </View>
          {invite ? (
            <GroupInviteCard code={invite.id} url={invite.url} mine={mine} onOpen={(url) => onLinkPress?.(url)} />
          ) : made ? (
            <CreationLinkCard id={made.id} url={made.url} mine={mine} onOpen={(url) => onLinkPress?.(url)} />
          ) : msg.linkPreview ? (
            <LinkPreviewCard preview={msg.linkPreview} mine={mine} onOpen={(url) => onLinkPress?.(url)} />
          ) : null}
          {interactiveView}
          {inline ? null : <View style={styles.timeUnder}>{under}</View>}
        </View>
      ) : (
        <>
          {interactiveView}
          {kind.picture ? (
            <MessageMeta msg={msg} place="media" onRetry={retry} />
          ) : msg.attachment || msg.interactive ? (
            <View
              style={[
                styles.timeUnder,
                kind.game && styles.timeUnderGame,
                msg.attachment?.kind === 'poll' && !msg.interactive && styles.timeBesideVotes,
                msg.attachment?.kind === 'document' && !msg.interactive && styles.timeUnderFile,
              ]}
            >
              {under}
            </View>
          ) : null}
        </>
      )}
    </>
  );
}

type BubbleProps = Parameters<typeof BubbleView>[0];

/**
 * Handlers are stable, so the props only differ when something on the row does.
 * `msg` is compared by value: grouping rebuilds every object whenever one
 * message changes, and identity alone would redraw the whole thread.
 */
const Bubble = memo(BubbleView, (a: BubbleProps, b: BubbleProps) => {
  for (const key of Object.keys(b) as (keyof BubbleProps)[]) {
    if (key !== 'msg' && a[key] !== b[key]) return false;
  }
  return a.msg === b.msg || JSON.stringify(a.msg) === JSON.stringify(b.msg);
});

function BubbleView({
  msg,
  isGroup,
  query,
  reactions,
  selectionMode,
  selected,
  onToggleSelect,
  onOpenMenu,
  onReact,
  onReply,
  onVote,
  onPlay,
  onTable,
  chatId,
  onViewOnce,
  onOpenMedia,
  onRetry,
  onLinkPress,
  onStopLive,
  onBotInteract,
  interactMembers,
  onMentionPress,
  onSenderPress,
  onQuotePress,
  flash = false,
  onStoryPress,
  onBubble,
}: {
  msg: GroupedMessage;
  isGroup: boolean;
  query: string;
  /** The bubble itself, while it is there: what hangs over the thread asks where it is. */
  onBubble?: (msgId: string, view: View | null) => void;
  onMentionPress?: (username: string) => void;
  onSenderPress?: (userId: string) => void;
  onQuotePress?: (msgId: string) => void;
  /** Briefly lit up: the message a tapped quote pointed at. */
  flash?: boolean;
  onStoryPress?: (story: StoryReplyRef, open: ZoomOpen) => void;
  reactions: ReactionEntry[];
  selectionMode: boolean;
  selected: boolean;
  onToggleSelect: (msgId: string) => void;
  onOpenMenu: (target: MenuTarget) => void;
  onReact: (msgId: string, emoji: string) => void;
  onReply: (msg: GroupedMessage) => void;
  onVote: (msgId: string, optionId: string) => void;
  onPlay?: (msg: Message) => void;
  onTable?: (game: GameId, opened: boolean) => void;
  chatId: string;
  onViewOnce: (msgId: string) => void;
  onOpenMedia: (msg: Message) => void;
  onRetry?: (msgId: string) => void;
  onLinkPress?: (url: string) => void;
  onStopLive?: () => void;
  onBotInteract?: (msg: Message, componentId: string, values?: InteractValues) => Promise<void>;
  interactMembers?: InteractMember[];
}) {
  const { colors, chat: chrome, layout, metrics } = useTheme();
  const mine = msg.fromMe;
  const { kind, style: box } = useBubbleBox(msg, query, reactions.length > 0);
  const showAvatar =
    layout.avatarPosition !== 'hidden' && isGroup && !mine;
  const bubbleRef = useRef<View>(null);
  const translateX = useSharedValue(0);

  const mineEnd = layout.myBubbleSide === 'right';
  // Mine aligns to myBubbleSide; theirs to the opposite.
  const alignEnd = mine ? mineEnd : !mineEnd;
  const checkOnLeft = layout.selectionCheckSide === 'left';

  // Only a bubble on the right can lie under the corner of the games.
  const { id: msgId } = msg;
  useEffect(() => {
    if (!alignEnd || !onBubble) return;
    onBubble(msgId, bubbleRef.current);
    return () => onBubble(msgId, null);
  }, [alignEnd, msgId, onBubble]);

  // Swipe right to reply — drag the bubble, release past the threshold.
  // Disabled in selection mode (taps toggle selection instead).
  const pan = Gesture.Pan()
    .enabled(!selectionMode && layout.swipeReply)
    .activeOffsetX(14)
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      translateX.value = Math.min(Math.max(e.translationX, 0), 84);
    })
    .onEnd((e) => {
      if (e.translationX > REPLY_THRESHOLD) runOnJS(onReply)(msg);
      translateX.value = withSpring(0, { damping: 18, stiffness: 220 });
    });

  const swipeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));
  // The row lights up and fades when a quote brings it into view.
  const flashLevel = useSharedValue(0);
  useEffect(() => {
    if (!flash) return;
    flashLevel.value = withSequence(withTiming(1, { duration: 180 }), withDelay(700, withTiming(0, { duration: 600 })));
  }, [flash, flashLevel]);
  const flashStyle = useAnimatedStyle(() => ({ opacity: flashLevel.value }));

  const replyIconStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [12, REPLY_THRESHOLD], [0, 1], Extrapolation.CLAMP),
    transform: [
      { scale: interpolate(translateX.value, [12, REPLY_THRESHOLD], [0.4, 1], Extrapolation.CLAMP) },
    ],
  }));

  const handleLongPress = () => {
    if (msg.deletedAt) return;
    // On the page, not in the window: on Android the window starts under the
    // status bar, and the copy in the menu stood that much above its bubble.
    bubbleRef.current?.measure((_x, _y, width, height, x, y) => {
      if (width > 0 && height > 0) {
        onOpenMenu({ msg, rect: { x, y, width, height }, mine });
      }
    });
  };

  const selectCheck = selectionMode ? (
    <View style={styles.selectCheck}>
      <Ionicons
        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
        size={22}
        color={selected ? colors.primary : colors.textMuted}
      />
    </View>
  ) : null;

  const avatarNode = showAvatar ? (
    msg.isLastInGroup ? (
      <Pressable
        disabled={!onSenderPress || !msg.senderId}
        onPress={() => msg.senderId && onSenderPress?.(msg.senderId)}
        accessibilityRole="button"
        accessibilityLabel={msg.senderName}
      >
        <Avatar
          uri={msg.senderAvatarUri}
          id={msg.senderId}
          username={msg.senderName}
          size={styles.senderAvatar.width}
        />
      </Pressable>
    ) : (
      <View style={styles.senderAvatarSpacer} />
    )
  ) : null;

  return (
    <GestureDetector gesture={pan}>
      <Pressable
        onPress={selectionMode ? () => onToggleSelect(msg.id) : undefined}
        style={[
          styles.bubbleRow,
          {
            justifyContent: alignEnd ? 'flex-end' : 'flex-start',
            marginBottom: msg.isLastInGroup ? metrics.rowGap : metrics.groupedGap,
          },
          selectionMode && styles.bubbleRowSelectable,
          selected &&
            layout.selectionHighlight && {
              backgroundColor: chrome.selectionBg || `${colors.primary}14`,
            },
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: `${colors.primary}40` }, flashStyle]}
        />
        {checkOnLeft ? selectCheck : null}
        {layout.avatarPosition !== 'right' ? avatarNode : null}

        <Animated.View
          style={[
            styles.bubbleGroup,
            {
              alignItems: alignEnd ? 'flex-end' : 'flex-start',
              maxWidth: `${metrics.maxWidthPct}%`,
            },
            swipeStyle,
          ]}
        >
          {/* Swipe-to-reply icon — revealed as the bubble slides right */}
          {layout.swipeReply ? (
            <Animated.View style={[styles.swipeReplyIcon, replyIconStyle]} pointerEvents="none">
              <View style={[styles.swipeReplyCircle, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Ionicons name="arrow-undo" size={15} color={colors.primary} />
              </View>
            </Animated.View>
          ) : null}

          <Pressable
            ref={bubbleRef}
            onLongPress={selectionMode ? undefined : handleLongPress}
            onPress={
              selectionMode
                ? () => onToggleSelect(msg.id)
                : // A sticker has no text to select, so a plain tap opens its
                  // actions (save / remove) rather than doing nothing.
                  kind.sticker
                  ? handleLongPress
                  : // Nothing to open in it: the tap is a way out of the keyboard.
                    closeKeyboard
            }
            delayLongPress={260}
            style={[styles.bubble, box]}
          >
            <BubbleBody
              msg={msg}
              mine={mine}
              isGroup={isGroup}
              query={query}
              onVote={(optId) => onVote(msg.id, optId)}
              onPlay={onPlay ? () => onPlay(msg) : undefined}
              onTable={onTable}
              chatId={chatId}
              onViewOnce={onViewOnce}
              onOpenMedia={onOpenMedia}
              onLongPressMedia={handleLongPress}
              onRetry={onRetry}
              onLinkPress={onLinkPress}
              onStopLive={onStopLive}
              onBotInteract={onBotInteract}
              interactMembers={interactMembers}
              onMentionPress={onMentionPress}
              onSenderPress={onSenderPress}
              onQuotePress={onQuotePress}
              onStoryPress={onStoryPress}
            />
          </Pressable>

          {reactions.length > 0 ? (
            <View style={[styles.reactions, kind.bare && styles.reactionsUnder]}>
              <ReactionPills reactions={reactions} onReact={(emoji) => onReact(msg.id, emoji)} />
            </View>
          ) : null}
        </Animated.View>

        {layout.avatarPosition === 'right' ? avatarNode : null}
        {!checkOnLeft ? selectCheck : null}
      </Pressable>
    </GestureDetector>
  );
}

// iOS-style focused context menu: blurs the screen, keeps only the tapped
// message crisp, with a reaction bar above and an action menu below.
function ReactionMenu({
  target,
  isGroup,
  reactions,
  onReact,
  onReply,
  onCopy,
  onForward,
  onEdit,
  onDelete,
  onSelect,
  onToggleStar,
  starred,
  onSaveSticker,
  canKeepGif,
  onKeepGif,
  stickerSaved,
  onInfo,
  modActions,
  onMod,
  onReportWink,
  onClose,
}: {
  target: MenuTarget;
  isGroup: boolean;
  reactions: ReactionEntry[];
  onReact: (emoji: string) => void;
  onReply: () => void;
  onCopy: () => void;
  onForward: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onSelect: () => void;
  onToggleStar: () => void;
  starred: boolean;
  onSaveSticker: () => void;
  /** Keeping one is so that it can be sent to others, which a chat may not allow. */
  canKeepGif: boolean;
  onKeepGif: () => void;
  stickerSaved: boolean;
  onInfo: () => void;
  /** What the mods here do with a message (docs/tech/creators.md, `message.selected`). */
  modActions: { id: string; icon?: string; label: { pt: string; en: string }; mod: string; by: string }[];
  onMod: (mod: string, action: string) => void;
  onReportWink: () => void;
  onClose: () => void;
}) {
  const { colors, isDark, layout } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screenW, height: screenH } = Dimensions.get('window');
  const { msg, rect, mine } = target;

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  // Out of the bubble and back into it.
  const { p, close, closeThen } = useMenuMotion(onClose);

  const hasText = msg.text.trim().length > 0;
  const { style: box } = useBubbleBox(msg, '', reactions.length > 0);
  // Visibility rules — match WhatsApp's conventions.
  const showReply = true;
  const showForward = !!forwardBody(msg);
  const showCopy = !!copyText(msg).trim();
  // Forwarded messages cannot be edited — even if they're mine, the canonical
  // content lives on the original sender's side.
  const showEdit = mine && hasText && !msg.forwarded && !msg.mod;
  const showSelect = true;
  const showStar = !msg.deletedAt && /^\d+$/.test(msg.id);
  const showDelete = true;
  // Saving works both ways: a sticker someone sent me, and one I sent.
  const showSticker = msg.attachment?.kind === 'sticker';
  // One from the search has no file of ours to keep.
  const showKeepGif = canKeepGif && !!msg.media?.gif && !mine && !msg.viewOnce && !msg.deletedAt && !isGifLink(msg.media.uri);
  // Only the sender can see who read a message, so only offer it there.
  const showInfo = mine && !msg.deletedAt && /^\d+$/.test(msg.id);
  // A wink someone else made from their own file (#680).
  const showReportWink = !mine && !msg.deletedAt && /^\d+$/.test(msg.id) && msg.attachment?.kind === 'wink' && !!msg.attachment.custom;
  // Words are all that a mod is given of a message.
  const ofMods = hasText && !msg.deletedAt && !msg.viewOnce && !msg.sealed ? modActions.slice(0, MOD_ACTIONS_MOST) : [];
  const menuItems =
    ofMods.length +
    Number(showReply) +
    Number(showForward) +
    Number(showCopy) +
    Number(showEdit) +
    Number(showSelect) +
    Number(showStar) +
    Number(showSticker) +
    Number(showKeepGif) +
    Number(showInfo) +
    Number(showReportWink) +
    Number(showDelete);
  const menuH = menuItems * MENU_ITEM_HEIGHT;
  const menuW = 230;
  const barW = (CHAT_REACTIONS.length + 1) * 46 + 14;

  // Vertical placement — shift the bubble so the bar and menu stay on-screen.
  const topSafe = insets.top + 8;
  const botSafe = screenH - insets.bottom - 8;
  const minTop = topSafe + REACTION_BAR_HEIGHT + MENU_GAP;
  const maxTop = botSafe - menuH - MENU_GAP - rect.height;
  let bubbleTop = rect.y;
  if (bubbleTop < minTop) bubbleTop = minTop;
  if (bubbleTop > maxTop) bubbleTop = Math.max(minTop, maxTop);
  const shift = bubbleTop - rect.y;

  const clampX = (x: number, w: number) => Math.max(8, Math.min(screenW - w - 8, x));
  const barLeft = clampX(mine ? rect.x + rect.width - barW : rect.x, barW);
  const menuLeft = clampX(mine ? rect.x + rect.width - menuW : rect.x, menuW);
  const barTop = bubbleTop - MENU_GAP - REACTION_BAR_HEIGHT;
  const menuTop = bubbleTop + rect.height + MENU_GAP;

  const bubbleStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: shift * p.value }, { scale: 1 + 0.03 * p.value }],
  }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value) }));

  const myEmojis = new Set(reactions.filter((r) => r.mine).map((r) => r.emoji));
  /** One more is answered with a dialog. */
  const full = myEmojis.size >= MAX_REACTIONS_PER_ITEM;

  return (
    <Modal transparent statusBarTranslucent animationType="none" visible onRequestClose={close}>
      {/* Frosted backdrop, as on iOS: the conversation behind is clearly
          blurred and only lightly dimmed, and the pressed message stays sharp
          above it. Android needs `dimezisBlurView` to blur at all; without it
          expo-blur draws a flat translucent tint and a heavy black layer on
          top was all that was left of the "blur". */}
      <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
        <BlurView
          intensity={100}
          tint={isDark ? 'dark' : 'light'}
          experimentalBlurMethod="dimezisBlurView"
          blurReductionFactor={2}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: isDark ? 'rgba(0,0,0,0.28)' : 'rgba(0,0,0,0.12)' },
          ]}
        />
      </Animated.View>
      <Pressable style={StyleSheet.absoluteFill} onPress={close} />

      {/* Reaction bar */}
      <Unfold
        p={p}
        from={cornerOf({ mine, above: true })}
        style={[
          styles.menuBar,
          { top: barTop, left: barLeft, width: barW },
          isLiquidLayout(layout) && { elevation: 0 },
        ]}
      >
        <SheetGlass color={colors.surface} />
        {CHAT_REACTIONS.map((emoji, i) => {
          const active = myEmojis.has(emoji);
          return (
            <OneByOne key={emoji} at={i}>
              <Pressable
                onPress={() => {
                  if (full && !active) return closeThen(() => onReact(emoji));
                  onReact(emoji);
                  close();
                }}
                style={({ pressed }) => [
                  styles.menuBarBtn,
                  active && { backgroundColor: `${colors.primary}22` },
                  pressed && { transform: [{ scale: 1.22 }] },
                ]}
              >
                <Text style={styles.menuBarEmoji}>{emoji}</Text>
              </Pressable>
            </OneByOne>
          );
        })}
        <OneByOne at={CHAT_REACTIONS.length}>
          <Pressable onPress={() => setPickerOpen(true)} style={styles.menuBarBtn} accessibilityLabel="More reactions">
            <Ionicons name="add" size={22} color={colors.text} />
          </Pressable>
        </OneByOne>
      </Unfold>

      <SheetModal visible={pickerOpen} onRequestClose={() => setPickerOpen(false)}>
        <KeyboardAvoidingView behavior="padding" style={styles.emojiPickerFill}>
          <Pressable style={styles.emojiPickerScrim} onPress={() => setPickerOpen(false)}>
            <Pressable style={styles.emojiPicker} onPress={closeKeyboard}>
              <SheetGlass color={colors.surface} />
              <Text style={[styles.emojiPickerTitle, { color: colors.text }]}>{t('reactions.picker_title')}</Text>
              <TextInput
                value={pickerQuery}
                onChangeText={setPickerQuery}
                placeholder={t('reactions.picker_search')}
                placeholderTextColor={colors.textSecondary}
                style={[styles.emojiPickerSearch, { color: colors.text, borderColor: colors.border }]}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <EmojiGrid query={pickerQuery}>
                {(emoji) => (
                  <Pressable
                    onPress={() => {
                      if (full && !myEmojis.has(emoji)) return closeThen(() => onReact(emoji));
                      onReact(emoji);
                      if (!myEmojis.has(emoji)) setPickerOpen(false);
                    }}
                    style={[styles.emojiPickerCell, myEmojis.has(emoji) && { backgroundColor: `${colors.primary}22` }]}
                  >
                    <Text style={styles.emojiPickerEmoji}>{emoji}</Text>
                  </Pressable>
                )}
              </EmojiGrid>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </SheetModal>

      {/* Cloned message bubble — stays crisp above the blur */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.bubble,
          box,
          // As wide as the words make it, as in the thread: held to the width
          // measured there, a rounding was enough to send the time to a line of
          // its own, and the copy stood taller than the bubble.
          { position: 'absolute', left: rect.x, top: rect.y, minWidth: rect.width, maxWidth: rect.width + 1 },
          bubbleStyle,
        ]}
      >
        {/* Lifted off the dimmed screen, where a dark bubble gets lost. Laid
            under the words, since a border of the bubble's own would take room
            and wrap them again. */}
        {mine || bubbleKind(msg, '').bare ? null : (
          <View
            style={[
              StyleSheet.absoluteFill,
              bubbleRadii(layout, mine, msg.isLastInGroup, layout.myBubbleSide, msg.isFirstInGroup),
              isDark && { backgroundColor: withAlpha(colors.text, 0.08) },
              { borderWidth: StyleSheet.hairlineWidth, borderColor: withAlpha(colors.text, 0.16) },
            ]}
          />
        )}
        <BubbleBody msg={msg} mine={mine} isGroup={isGroup} query="" />
      </Animated.View>

      {/* Context menu */}
      <Unfold
        p={p}
        from={cornerOf({ mine, above: false })}
        style={[
          styles.menuCard,
          { top: menuTop, left: menuLeft, width: menuW },
          isLiquidLayout(layout) && { elevation: 0 },
        ]}
      >
        <SheetGlass color={colors.surface} />
        {(
          [
            { show: showReply, label: t('chat.reply'), icon: 'arrow-undo-outline', onPress: onReply, destructive: false },
            { show: showForward, label: t('chat.forward'), icon: 'arrow-redo-outline', onPress: onForward, after: true, destructive: false },
            { show: showCopy, label: t('chat.copy'), icon: 'copy-outline', onPress: onCopy, destructive: false },
            { show: showEdit, label: t('chat.edit'), icon: 'create-outline', onPress: onEdit, after: true, destructive: false },
            { show: showSelect, label: t('chat.select'), icon: 'checkmark-circle-outline', onPress: onSelect, destructive: false },
            ...ofMods.map((a) => ({
              show: true,
              label: a.label[getLocale() === 'pt' ? 'pt' : 'en'],
              by: a.by,
              icon: glyph(a.icon) ?? 'extension-puzzle-outline',
              onPress: () => onMod(a.mod, a.id),
              after: true,
              destructive: false,
            })),
            {
              show: showStar,
              label: starred ? t('chat.unstar_message') : t('chat.star_message'),
              icon: starred ? 'star' : 'star-outline',
              onPress: onToggleStar,
              destructive: false,
            },
            {
              show: showSticker,
              label: stickerSaved ? t('stickers.remove_sticker') : t('stickers.save_sticker'),
              icon: stickerSaved ? 'heart-dislike-outline' : 'heart-outline',
              onPress: onSaveSticker,
              destructive: false,
            },
            { show: showKeepGif, label: t('gifs.keep'), icon: 'heart-outline', onPress: onKeepGif, destructive: false },
            {
              show: showInfo,
              label: t('chat.message_info'),
              icon: 'information-circle-outline',
              onPress: onInfo,
              after: true,
              destructive: false,
            },
            {
              show: showReportWink,
              label: t('chat.report_wink'),
              icon: 'flag-outline',
              onPress: onReportWink,
              after: true,
              destructive: true,
            },
            { show: showDelete, label: t('chat.delete'), icon: 'trash-outline', onPress: onDelete, after: true, destructive: true },
          ] as const
        )
          .filter((it) => it.show)
          .map((it, i, arr) => (
            <View key={'by' in it ? `${it.by} ${it.label}` : it.label}>
              <Pressable
                onPress={() => {
                  if ('after' in it) return closeThen(it.onPress);
                  it.onPress();
                  close();
                }}
                style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceMuted }]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.menuItemText,
                    { color: it.destructive ? colors.danger : colors.text },
                  ]}
                >
                  {it.label}
                  {'by' in it ? <Text style={[styles.menuItemBy, { color: colors.textSecondary }]}>{`  ${it.by}`}</Text> : null}
                </Text>
                <Ionicons
                  name={it.icon as keyof typeof Ionicons.glyphMap}
                  size={18}
                  color={it.destructive ? colors.danger : colors.text}
                />
              </Pressable>
              {i < arr.length - 1 ? (
                <View style={[styles.menuSep, { backgroundColor: colors.divider }]} />
              ) : null}
            </View>
          ))}
      </Unfold>
    </Modal>
  );
}

// Sheet to pick a destination chat for one or more forwarded messages.

const MENTION_VIEWABILITY = { itemVisiblePercentThreshold: 50 };

/** The formatting bar's buttons, in the order WhatsApp users expect (#434). */
const FORMAT_ACTIONS = [
  { marker: '*', glyph: 'B', labelKey: 'formatting.bold', glyphStyle: { fontWeight: '800' } },
  { marker: '_', glyph: 'I', labelKey: 'formatting.italic', glyphStyle: { fontStyle: 'italic' } },
  { marker: '~', glyph: 'S', labelKey: 'formatting.strikethrough', glyphStyle: { textDecorationLine: 'line-through' } },
  { marker: '```', glyph: '</>', labelKey: 'formatting.monospace', glyphStyle: { fontFamily: Fonts.mono } },
] as const;

// A browser's text area starts two lines tall, does not grow by itself and
// draws its own frame on focus. The phone does the right thing without help.
const COMPOSER_ROWS = Platform.OS === 'web' ? { rows: 1 } : null;
const COMPOSER_WEB = Platform.OS === 'web' ? ({ outlineStyle: 'none', fieldSizing: 'content' } as object) : null;

/** The translucent fill of the composer's floating shapes. */
function Frost({ color, dark, radius = Radii.xl }: { color: string; dark: boolean; radius?: number }) {
  return (
    <View pointerEvents="none" style={[styles.frost, { borderRadius: radius }]}>
      <BlurView intensity={40} tint={dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(color, 0.72) }]} />
    </View>
  );
}

/** The line of bubble around a photo. */
const PICTURE_FRAME = 3;
/** The thread's margins and, in a group, the column of avatars. */
const BESIDE_BUBBLE = Spacing.md * 2 + 40;

const styles = StyleSheet.create({
  link: { textDecorationLine: 'underline' },
  timeRoom: { color: 'transparent' },
  // On the baseline of the last line, a touch lower, as a footnote sits.
  timeCorner: { position: 'absolute', right: 0, bottom: -1 },
  timeUnder: { marginTop: 3 },
  // The count of votes is short, and leaves the end of its line free.
  timeBesideVotes: { marginTop: -16 },
  timeUnderFile: { marginTop: -7 },
  timeUnderGame: { paddingHorizontal: 9, paddingBottom: 4 },
  headOnPicture: { paddingHorizontal: 9, paddingTop: 5, paddingBottom: 5 },
  secondArrow: { marginLeft: -8 },
  sourceText: { fontWeight: '600' },
  senderFloat: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radii.pill },
  // At the start of the bubble: the time is at its end.
  reactions: { alignSelf: 'flex-start' },
  reactionsUnder: { marginTop: REACTION_OVERLAP + 4 },
  playNudge: { marginLeft: 3 },
  deletedTime: { ...Typography.micro, fontVariant: ['tabular-nums'] },
  mentionFab: {
    position: 'absolute',
    right: Spacing.md,
    bottom: Spacing.md,
    width: 44,
    height: 44,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.md,
  },
  mentionFabText: { ...Typography.h3, fontWeight: '700' },
  mentionFabCount: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mentionFabCountText: { ...Typography.micro, fontWeight: '700', fontVariant: ['tabular-nums'] },
  safe: { flex: 1 },
  flex: { flex: 1 },
  fallback: { ...Typography.body, padding: Spacing.xl },
  lockGate: { flex: 1, justifyContent: 'center', alignItems: 'stretch', padding: Spacing.xl, gap: Spacing.md },
  lockGateTitle: { ...Typography.body, fontWeight: '700', textAlign: 'center' },
  lockGateHint: { ...Typography.caption, textAlign: 'center' },
  lockGateInput: { ...Typography.body, padding: Spacing.md, borderRadius: Radii.md, textAlign: 'center' },
  lockGateError: { ...Typography.caption, textAlign: 'center' },
  lockGateButton: { alignItems: 'center', justifyContent: 'center', minHeight: 48, borderRadius: Radii.md },
  lockGateButtonText: { ...Typography.body, fontWeight: '700' },
  lockGateCancel: { ...Typography.body, textAlign: 'center', padding: Spacing.sm },
  disabled: { opacity: 0.55 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingRight: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.xs,
    borderBottomWidth: 1,
  },
  searchHeader: {
    paddingHorizontal: Spacing.sm,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
    gap: Spacing.sm,
    borderBottomWidth: 1,
  },
  searchHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  searchFilters: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingRight: Spacing.sm,
  },
  searchFilterChip: {
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  searchFilterText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnPressed: { opacity: 0.6 },
  peer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  peerAvatar: {
    width: 40,
    height: 40,
    borderRadius: Radii.pill,
  },
  peerOnlineDot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 11,
    height: 11,
    borderRadius: Radii.pill,
    borderWidth: 2,
  },
  peerInfo: { flex: 1 },
  peerNameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  peerName: { ...Typography.bodyStrong, fontSize: 16 },
  peerStatus: { ...Typography.caption },
  peerStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  headerActions: { flexDirection: 'row', gap: 2 },

  searchField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    height: 40,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
    fontSize: 15,
    padding: 0,
  },

  headerFloat: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    // Above the thread, which is declared after it in the tree.
    zIndex: 10,
  },
  thread: { flex: 1 },
  threadContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.lg,
  },
  threadHeader: {
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  e2eNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.lg,
    maxWidth: '88%',
  },
  e2eNoticeText: { ...Typography.micro, flexShrink: 1 },
  historyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.md,
    maxWidth: '92%',
  },
  historyBannerText: {
    ...Typography.micro,
    flex: 1,
  },

  systemRow: {
    alignItems: 'center',
    marginVertical: Spacing.sm,
  },
  systemPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  systemText: {
    ...Typography.micro,
    fontWeight: '600',
  },

  bubbleRow: {
    flexDirection: 'row',
    marginBottom: 6,
    alignItems: 'flex-end',
    gap: 6,
  },
  bubbleGroup: { alignItems: 'flex-start', maxWidth: '82%' },

  swipeReplyIcon: {
    position: 'absolute',
    left: -44,
    top: 0,
    bottom: 0,
    width: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swipeReplyCircle: {
    width: 34,
    height: 34,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },


  menuBar: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: REACTION_BAR_HEIGHT,
    borderRadius: Radii.pill,
    paddingHorizontal: 6,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  menuBarBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBarEmoji: { fontSize: 27 },
	 emojiPickerFill: { flex: 1 },
	 emojiPickerScrim: { flex: 1, justifyContent: 'flex-end' },
	 emojiPicker: { height: '70%', borderTopLeftRadius: Radii.xl, borderTopRightRadius: Radii.xl, padding: Spacing.lg, overflow: 'hidden' },
	 emojiPickerTitle: { ...Typography.h3, marginBottom: Spacing.sm },
	 emojiPickerSearch: { height: 42, borderWidth: 1, borderRadius: Radii.md, paddingHorizontal: Spacing.md, marginBottom: Spacing.md },
	 emojiPickerCell: { width: 44, height: 44, borderRadius: Radii.sm, alignItems: 'center', justifyContent: 'center' },
	 emojiPickerEmoji: { fontSize: 25 },

  menuCard: {
    position: 'absolute',
    borderRadius: Radii.lg,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    height: MENU_ITEM_HEIGHT,
  },
  menuItemText: { ...Typography.body, flexShrink: 1 },
  menuItemBy: { ...Typography.caption },
  menuSep: { height: StyleSheet.hairlineWidth },

  senderAvatar: {
    width: 26,
    height: 26,
    borderRadius: Radii.pill,
  },
  senderAvatarSpacer: { width: 26 },
  // Everything about its box comes from the theme (useBubbleBox).
  bubble: {},
  replyBarLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  senderName: { ...Typography.label, flexShrink: 1 },
  senderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 3,
  },
  bubbleText: {
    ...Typography.body,
    // A browser lets a long link push the bubble off the screen unless told
    // that it may break anywhere. The phones already do.
    ...(Platform.OS === 'web' ? ({ wordBreak: 'break-word' } as object) : {}),
    lineHeight: 21,
  },
  sealedRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  sealedText: { flexShrink: 1 },
  captionWrap: {
    paddingHorizontal: 9,
    paddingTop: 7,
    paddingBottom: 4,
  },

  // Deleted message placeholder.
  deletedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
  },
  deletedText: { ...Typography.caption, fontStyle: 'italic', flexShrink: 1 },

  // View-once sealed UI.
  recOnce: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  recOnceText: { ...Typography.micro, fontWeight: '700' },
  viewOnceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: 4,
    minWidth: 200,
  },
  viewOnceIcon: {
    width: 38,
    height: 38,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewOnceText: { flex: 1, gap: 1 },
  viewOnceTitle: { ...Typography.label },
  viewOnceHint: { ...Typography.micro },

  media: {
    overflow: 'hidden',
    alignSelf: 'center',
  },
  mediaImage: { width: '100%', height: '100%' },
  videoScrim: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  playButton: {
    width: 54,
    height: 54,
    borderRadius: Radii.pill,
    backgroundColor: BubbleColors.mediaScrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoBadge: {
    position: 'absolute',
    left: 8,
    top: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  videoBadgeText: {
    ...Typography.micro,
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },

  composerWrap: {
    flexDirection: 'column',
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginBottom: 4,
    borderRadius: Radii.lg,
  },
  // The quotes being answered: three fit, more scroll, so the field stays put.
  replyBars: { marginBottom: 4, borderRadius: Radii.lg, overflow: 'hidden' },
  replyBarsHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
  },
  replyBarsCount: { flex: 1 },
  replyBarsList: { maxHeight: 168, flexGrow: 0 },
  replyBarStripe: {
    width: 3,
    height: 34,
    borderRadius: Radii.pill,
    flexShrink: 0,
  },
  replyBarContent: { flex: 1, gap: 2 },
  replyBarName: { ...Typography.label },
  replyBarText: { ...Typography.caption, flex: 1 },
  // The field: a pill that floats, its controls on the last line of text.
  composer: {
    flex: 1,
    borderRadius: Radii.xl,
    paddingHorizontal: 4,
    paddingVertical: 4,
    minHeight: 44,
  },
  composerField: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  composerIcons: { flexDirection: 'row', gap: 2 },
  // Beside the way to the emojis, which does not move.
  composerIconsAway: { position: 'absolute', right: 38, bottom: 0 },
  frost: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  composerCircle: { width: 44, height: 44, borderRadius: Radii.pill },
  // Lines the field's text up with where it is beside the circle.
  composerAttachIn: { marginRight: 14 },
  composerCircleHit: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  composerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formatGroup: { flexDirection: 'row', alignItems: 'center' },
  formatBtn: {
    minWidth: 30,
    height: 38,
    paddingHorizontal: 2,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formatGlyph: { ...Typography.bodyStrong },
  composerInput: {
    flex: 1,
    minHeight: 36,
    maxHeight: 120,
    paddingTop: 7,
    paddingBottom: 7,
    paddingHorizontal: 8,
    ...Typography.body,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The composer stays still under the finger: it dims, it does not bounce.
  sendBtnPressed: { opacity: 0.7 },
  endSlot: { position: 'absolute', width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  // ── Voice recording ──────────────────────────────────────────────────────────
  micWrap: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micHalo: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
  },
  lockIndicator: {
    position: 'absolute',
    bottom: 50,
    width: 38,
    height: 52,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 6,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  // Inside the composer pill, which gives it its background.
  recStrip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    minHeight: 36,
  },
  recTrash: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recDot: {
    width: 9,
    height: 9,
    borderRadius: Radii.pill,
  },
  recTimer: {
    ...Typography.body,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    minWidth: 42,
  },
  recHint: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  recHintText: {
    ...Typography.caption,
  },

  // ── Typing indicator ────────────────────────────────────────────────────────
  typingBubble: {
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  recordingHint: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  recordingHintText: { ...Typography.caption },
  typingDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  typingDot: {
    width: 7,
    height: 7,
    borderRadius: Radii.pill,
  },
  // ── Selection mode ──────────────────────────────────────────────────────────
  bubbleRowSelectable: { paddingLeft: 4, paddingRight: 4, borderRadius: Radii.md },
  selectCheck: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },

  // ── Forwarded indicator ─────────────────────────────────────────────────────
  forwardedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginBottom: 2,
  },
  forwardedText: {
    ...Typography.micro,
    fontStyle: 'italic',
  },

  pendingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    borderTopWidth: 1,
  },
  pendingText: {
    ...Typography.caption,
    flex: 1,
  },
  pendingActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  acceptBtn: {
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radii.pill,
  },
  acceptBtnText: {
    ...Typography.label,
  },
});
