import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import {
  AppState,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/empty-state';
import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { AppMark } from '@/components/connections/app-logo';
import { Avatar } from '@/components/ui/avatar';
import { ChatPeekSheet, type PeekTarget } from '@/components/chat/chat-peek-sheet';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Shadows, Sizes, Spacing, Typography } from '@/constants/theme';
import { appAlert } from '@/data/dialog-store';
import { authPinStatus } from '@/data/api/auth';
import { pinReminderStage, type PinReminderStage } from '@/data/pin-pad-policy';
import { getShownPinReminders, markPinReminderShown } from '@/data/pin-reminder';
import { handleSecurityNoticeEvent } from '@/data/security-notice';
import { type ChatDTO } from '@/data/api/messages';
import { answerKeyRequest, onKeysChanged } from '@/data/crypto';
import { settleAsks } from '@/data/imports-store';
import { keepRealtime } from '@/data/realtime-socket';
import { displayChatName } from '@/data/chat-identity';
import { getCurrentUser, useCurrentUser } from '@/data/auth-store';
import { useUnreadMissedByCaller } from '@/data/call-missed-store';
import { canPeek } from '@/data/chat-peek';
import { personCountsByChat, unseenStoriesByAuthor } from '@/data/person-counts';
import { useStories } from '@/data/story-store';
import { ackIncomingEvent } from '@/data/delivery-ack';
import {
  applyPresence,
  applyRealtimeEvent,
  getCachedPreview,
  refreshChats,
  rememberPreview,
  useArchivedChats,
  removeChat,
  setChatSettings,
  useChats,
  getCachedChat,
} from '@/data/chat-store';
import { presentInboxInApp, presentMessageInApp } from '@/data/push';
import { bannerPayloadFromEvent } from '@/data/realtime-banner';
import { getNotifPrefs } from '@/data/api/notifications';
import { noteNotifChoices, noticeWanted } from '@/data/notif-only';
import { hasNotifPrefs, messageNoticesOn } from '@/data/notif-prefs';
import { bootstrapChatPrefs, getChatPrefs, useLockedChatIds } from '@/data/chat-prefs';
import { bootstrapMentions, reconcileMentions, recordMention, useMentionChatIds } from '@/data/mention-store';
import { mentionsMe } from '@/data/mentions';
import { ChannelInvitesSheet } from '@/components/channel/invites-sheet';
import { InboxPerson } from '@/components/inbox/person';
import { ActionSheet } from '@/components/ui/action-sheet';
import { AnonInbox } from '@/components/story/anon-inbox';
import { handleAnonEvent, refreshAnon, useAnonConversations } from '@/data/anon-store';
import { ManageInboxSheet } from '@/components/inbox/manage-sheet';
import type { InboxThreadDTO } from '@/data/api/inbox';
import { inboxHasPlace, inboxRow, mergeRows, threadsInChats, unreadApart } from '@/data/inbox-rows';
import { handleInboxEvent, inboxThread, refreshInbox, useInbox } from '@/data/inbox-store';
import { inboxAppName } from '@/data/inbox-window';
import { listChannelInvites } from '@/data/api/channels';
import { anonInbox, type AnonThread } from '@/data/api/stories';
import { useRevealedChats } from '@/data/chat-lock';
import { textOfBody } from '@/data/link-preview';
import { decryptMessageContent } from '@/data/message-map';
import { isMachineText, mediaCaption, type PreviewIcon, previewShape } from '@/data/message-preview';
import { isSealedBody } from '@/data/message-sync';
import { prefetchThreads } from '@/data/thread-prefetch';
import { syncUnreadThreads } from '@/data/thread-sync';
import { bootstrapGroups } from '@/data/group-store';
import {
  addCustomFilter,
  bootstrapFilters,
  removeCustomFilter,
  useCustomFilters,
  type CustomFilter,
} from '@/data/filter-store';
import type { ChatPreview } from '@/data/mock';
import { ChatRow } from '@/components/chat/chat-row';
import { FilterChip, FilterRow } from '@/components/ui/filter-chips';
import { ScrollView as SheetScroll, SheetModal } from '@/components/ui/sheet';
import { useLast } from '@/hooks/use-last';
import { Tips, tipSpot } from '@/components/guide/tips';
import { FirstSteps, useStepsShown } from '@/components/guide/first-steps';
import { guideUsed } from '@/data/guide-store';
import { useIsFocused } from '@react-navigation/native';
import { useIntroCards, wasMet } from '@/hooks/use-intro-cards';
import { TabTitle, useTabRoom } from '@/components/ui/tab-title';
import { tabScrolled } from '@/data/tab-scroll';
import { withAlpha } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';
import { handleCallEvent } from '@/data/incoming-call';
import { handleLiveEvent } from '@/data/live-store';
import { handleCreationsEvent } from '@/data/creations/events';
import { catchUpPlay, handlePlayEvent } from '@/data/play-store';
import { handleActivityEvent, recordMentionActivity, refreshActivity } from '@/data/activity-store';
import { handleCollabEvent } from '@/data/collab-store';
import { handleNoContactEvent } from '@/data/no-contact';
import { getLocale, t } from '@/i18n';
import { listTime } from '@/data/time-labels';

const BUILTIN_IDS = ['all', 'unread', 'read', 'groups', 'pending'];

export default function ChatsScreen() {
  const { colors, canvas, card } = useTheme();
  const customFilters = useCustomFilters();

  const [activeFilter, setActiveFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [manageTarget, setManageTarget] = useState<ChatPreview | null>(null);
  const [peekTarget, setPeekTarget] = useState<PeekTarget | null>(null);
  useIntroCards(showCreate || !!manageTarget || !!peekTarget);
  // What waits for you from each person: stories and missed calls join the
  // messages in one count per chat (#503).
  const feedStories = useStories();
  const missedByCaller = useUnreadMissedByCaller();
  // Account-PIN reminders on day 3 / day 14 (#585 §1): shown at most once
  // per stage per account on this device, never when a PIN is set.
  const [pinReminder, setPinReminder] = useState<PinReminderStage | null>(null);
  useEffect(() => {
    let cancelled = false;
    const user = getCurrentUser();
    if (!user?.id || !user.created_at) return;
    void (async () => {
      try {
        const [status, shown] = await Promise.all([
          authPinStatus().catch(() => null),
          getShownPinReminders(user.id),
        ]);
        if (cancelled) return;
        const stage = pinReminderStage(user.created_at, status ? status.pinSet : null, shown);
        if (stage) setPinReminder(stage);
      } catch { /* reminders never block the chat list */ }
    })();
    return () => { cancelled = true; };
  }, []);
  const dismissPinReminder = useCallback(() => {
    const user = getCurrentUser();
    const stage = pinReminder;
    setPinReminder(null);
    if (user?.id && stage) void markPinReminderShown(user.id, stage);
  }, [pinReminder]);
  // Message previews arrive as E2EE envelopes; decrypt them off the render path.
  const [previews, setPreviews] = useState<Record<string, RowPreview>>({});

  const { chats: apiChats, loaded: apiLoaded } = useChats();
  // For the first steps of a new account (#816).
  const focused = useIsFocused();
  const steps = useStepsShown();
  const meId = useCurrentUser()?.id;
  const friend = apiChats.find((c) => c.type === 'direct' && c.status !== 'blocked')?.id;
  const wrote = !!meId && apiChats.some((c) => c.last_message?.sender_id === meId);

  const lockedIds = useLockedChatIds();
  const mentionChatIds = useMentionChatIds();
  useEffect(() => {
    void bootstrapFilters();
    void bootstrapMentions();
  }, []);
  // Read on another device: the server's zero unread takes the @ away too.
  useEffect(() => {
    if (apiLoaded) reconcileMentions(apiChats);
  }, [apiChats, apiLoaded]);
  const revealed = useRevealedChats();

  useEffect(() => {
    void refreshChats();
    void bootstrapChatPrefs();
    bootstrapGroups().catch(() => {});
  }, []);

  // The list is the screen you come back to. Without this it keeps
  // whatever it fetched on mount, so a message you just sent never shows.
  useFocusEffect(
    useCallback(() => {
      void refreshChats();
      void refreshAnon();
      void refreshInbox();
    }, []),
  );

  // Realtime: a new message must reorder the list, not wait for a revisit.
  useEffect(() => {
    // The banner from the live connection follows the account's notification
    // switches, as the push does. Settings keeps them current after this.
    const me = getCurrentUser()?.id;
    if (me && !hasNotifPrefs(me)) {
      getNotifPrefs()
        .then((p) => noteNotifChoices(me, p))
        .catch(() => {
          /* offline: announce, as before, until they are known */
        });
    }
  }, []);

  useEffect(() => {
    // Kept alive across drops and the background. A reconnect refetches the
    // list: a message that arrived while the socket was down must still
    // reorder it and raise its badge (#544).
    return keepRealtime(
      (evt) => {
        // A call can arrive while the chat list is on screen; the store
        // decides what to show, this handler only forwards.
        if (handleCallEvent(evt?.type, evt?.payload)) return;
        // A broadcast likewise: it starts, ends and changes size on any screen.
        if (handleLiveEvent(evt?.type, evt?.payload)) return;
        // A game table: moves, invitations, someone wanting to play (#260).
        // The browser hears these at the root instead: see PlayNoticeHost.
        if (Platform.OS !== 'web' && handlePlayEvent(evt?.type, evt?.payload)) return;
        // Something of the gallery was switched off, on every phone (#753).
        if (handleCreationsEvent(evt?.type, evt?.payload)) return;
        // A no-contact period starts for both people wherever they are.
        if (handleNoContactEvent(evt?.type, evt?.payload)) return;
        // Anonymous conversations keep their own list and badge (#514).
        if (handleAnonEvent(evt?.type)) return;
        // Instagram and Facebook messages, in among the chats (#337).
        const inboxHere = (thread: InboxThreadDTO) => {
          if (AppState.currentState === 'active' && messageNoticesOn(getCurrentUser()?.id, false)) presentInboxInApp(thread);
        };
        if (handleInboxEvent(evt?.type, evt?.payload, inboxHere)) return;
        // Replies, mentions and channels: the activity tab and its badge (#547).
        if (handleActivityEvent(evt?.type, evt?.payload)) return;
        // Somebody said whether an imported conversation is theirs (#771).
        if (evt?.type === 'import.answered') {
          void settleAsks().catch(() => {});
          return;
        }
        // Somebody has a new phone: what is sealed for them from now on is for it (#812).
        if (evt?.type === 'keys.changed') {
          const who = (evt.payload as { user_id?: string } | null)?.user_id;
          if (who) onKeysChanged(who);
          return;
        }
        // Collaborative stories refresh their list and invite badge (#654).
        if (handleCollabEvent(evt?.type)) return;
        // A new sign-in elsewhere warns this device (#585 §2).
        if (handleSecurityNoticeEvent(evt?.type, evt?.payload)) return;
        // Arrived on this phone, whichever screen is up: the sender's ticks
        // should not wait for this chat to be opened.
        if (evt?.type === 'message.new') {
          const me = getCurrentUser()?.id;
          ackIncomingEvent(evt, me);
          // The in-app banner, straight from the live connection: it no
          // longer waits for a push that may not come.
          const chatId = (evt as { chat_id?: string }).chat_id
            ?? (evt?.payload as { chat_id?: string } | undefined)?.chat_id;
          const cached = chatId ? getCachedChat(chatId) : undefined;
          const inGroup = cached?.type === 'group';
          const sender = (evt.payload as { sender_id?: string } | undefined)?.sender_id;
          const banner = bannerPayloadFromEvent(evt, me, {
            appState: AppState.currentState,
            mutedUntil: cached?.muted_until,
            noticesOn:
              messageNoticesOn(me, inGroup) &&
              (inGroup
                ? noticeWanted(me, 'groups', { kind: 'group', id: chatId })
                : noticeWanted(me, 'messages', { kind: 'person', id: sender })),
          });
          if (banner) void presentMessageInApp(banner);
        }
        // A member cannot open what we wrote in a group: seal our key to them
        // now, whichever screen is up (#584).
        if (evt?.type === 'group.key_requested') {
          const p = evt.payload as { group_id?: string; requester_id?: string } | undefined;
          if (p?.group_id && p.requester_id) void answerKeyRequest(p.group_id, p.requester_id);
          return;
        }
        if (evt?.type === 'presence') {
          const p = evt.payload as { user_id?: string; online?: boolean; last_seen_at?: string } | undefined;
          if (p?.user_id) applyPresence(p.user_id, !!p.online, p.last_seen_at);
          return;
        }
        applyRealtimeEvent(evt?.type);
      },
      () => {
        void refreshChats();
        void refreshAnon();
        void refreshInbox();
        void refreshActivity();
        if (Platform.OS !== 'web') catchUpPlay();
      },
    );
  }, []);

  /**
   * Non-text messages carry an encoded payload, not something readable.
   * Label them instead — otherwise the list shows raw {"url":…} JSON.
   */
  const previewLabel = useCallback((c: ChatDTO): RowPreview | null => {
    const shape = previewShape(c.last_message?.message_type);
    if (shape.kind === 'text') return null;
    // A photo or video with a caption reads better as the caption itself —
    // "Photos and videos" tells you nothing the icon does not.
    if (shape.kind === 'captioned') {
      const caption = mediaCaption(c.last_message?.content);
      return { icon: shape.icon, text: caption || t(shape.key) };
    }
    return { icon: shape.icon, text: t(shape.key) };
  }, []);

  // The chats at the top are the ones about to be opened: having them in memory
  // is what lets a chat draw its messages on the very first frame.
  useEffect(() => {
    const me = getCurrentUser()?.id;
    if (!me) return;
    const open = apiChats.filter((c) => !lockedIds.has(c.id));
    // Disk first, then the network for the unread ones: the message someone
    // was just notified of is there when they open the chat.
    void prefetchThreads(open.slice(0, 12).map((c) => c.id), me).then(() => syncUnreadThreads(open));
  }, [apiChats, lockedIds]);

  // Decrypt the last-message previews. The server decrypts its own at-rest
  // layer, but client-side E2EE envelopes still arrive as `soc1.…` and
  // would otherwise render as ciphertext in the list.
  useEffect(() => {
    let cancelled = false;
    const me = getCurrentUser()?.id;
    const myUsername = getCurrentUser()?.username;
    // An unread last message that mentions you puts the @ on the row (#385).
    // A mention further back reaches the device as a push instead.
    const noteMention = (c: ChatDTO, text: string) => {
      const lm = c.last_message;
      if (!lm || c.unread_count === 0 || lm.sender_id === me) return;
      const group = c.type === 'group';
      if (!mentionsMe(text, myUsername, { group })) return;
      recordMention(c.id, 0, lm.created_at);
      // An iPhone shows the push without starting the app, so this can be the
      // first time the text is seen here.
      if (group && lm.id) {
        recordMentionActivity({
          chatId: c.id, messageId: lm.id, senderName: '', chatTitle: c.title ?? '', snippet: text, createdAt: lm.created_at,
        });
      }
    };
    (async () => {
      // Decrypt in parallel: awaiting one chat at a time serialised a
      // keystore read per row, which is what made the list crawl.
      const entries = await Promise.all(
        apiChats.map(async (c) => {
          const lm = c.last_message;
          if (!lm?.content) return null;
          // Non-text messages never need decrypting — they get a label.
          const label = previewLabel(c);
          if (label) return [c.id, label] as const;
          const known = getCachedPreview(c.id, lm.content);
          if (known != null) {
            noteMention(c, known);
            return [c.id, { text: known }] as const;
          }
          const text = textOfBody(await decryptMessageContent(
          {
            id: 0,
            chat_id: c.id,
            sender_id: lm.sender_id,
            content: lm.content,
            message_type: 'text',
            created_at: lm.created_at,
          } as never,
            me,
            c.peer_user_id,
            { history: true },
          ));
          // The net. A type this build does not know about, or one added
          // without a case, still must not put a record in front of anybody
          // — which is exactly how {"kind":"poll",…} reached this list once.
          if (isMachineText(text)) return [c.id, { text: t('chat.message') }] as const;
          if (!isSealedBody(text)) rememberPreview(c.id, lm.content, text);
          noteMention(c, text);
          return [c.id, { text }] as const;
        }),
      );
      const next = Object.fromEntries(entries.filter(Boolean) as (readonly [string, RowPreview])[]);
      if (!cancelled) setPreviews((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
    })();
    return () => {
      cancelled = true;
    };
  }, [apiChats, previewLabel]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    // The other apps are asked for what is new too, which must not hold the list.
    void refreshInbox(true);
    await refreshChats();
    setRefreshing(false);
  }, []);

  // Drop back to "All" if the active custom filter gets removed.
  useEffect(() => {
    if (!BUILTIN_IDS.includes(activeFilter) && !customFilters.some((f) => f.id === activeFilter)) {
      setActiveFilter('all');
    }
  }, [customFilters, activeFilter]);

  // Archived chats are fetched here purely for the count on the entry row;
  // the screen itself refetches when opened.
  // Blind threads, for the folder above the list. Counted here rather than
  // inside the sheet so the row can be hidden entirely when there are none.
  const [inviteCount, setInviteCount] = useState(0);
  const [invitesOpen, setInvitesOpen] = useState(false);
  const loadInvites = useCallback(() => {
    listChannelInvites()
      .then((list) => setInviteCount(list?.length ?? 0))
      .catch(() => {});
  }, []);
  useEffect(() => {
    loadInvites();
  }, [loadInvites]);

  const [anonThreads, setAnonThreads] = useState<AnonThread[]>([]);
  const [anonOpen, setAnonOpen] = useState(false);
  const loadAnon = useCallback(() => {
    anonInbox()
      .then((list) => setAnonThreads(list ?? []))
      .catch(() => {});
  }, []);
  useEffect(() => {
    loadAnon();
  }, [loadAnon]);
  const anonCount = anonThreads.length;
  const { inbox } = useInbox();
  // The time left to answer on those apps goes down while the list is open.
  const outside = useMemo(() => threadsInChats(inbox), [inbox]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (outside.length === 0) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, [outside]);
  const [manageInbox, setManageInbox] = useState<InboxThreadDTO | null>(null);
  const { conversations: anonConversations } = useAnonConversations();
  const anonConvUnread = anonConversations.reduce((n, c) => n + (c.me.status === 'invited' ? 1 : c.unread), 0);
  useEffect(() => {
    void refreshAnon();
  }, []);
  const anonUnread = anonThreads.reduce((n, x) => n + (x.unread ?? 0), 0);

  const archivedChats = useArchivedChats();
  const archivedCount = archivedChats.length + (inbox?.threads.filter((x) => x.archived).length ?? 0);
  useEffect(() => {
    void refreshChats({ archived: true });
  }, []);

  // Map API chats to the local ChatPreview type.
  const chats = useMemo(() => {
    if (!apiLoaded) return [] as ChatPreview[];
    const counts = personCountsByChat(
      apiChats.map((c) => ({
        id: c.id,
        peerUserId: c.peer_user_id,
        unreadCount: c.unread_count,
        isGroup: c.type === 'group',
        isSelf: !!c.is_self,
      })),
      unseenStoriesByAuthor(feedStories),
      missedByCaller,
    );
    const combined: ChatPreview[] = apiChats.map((c) => ({
      id: c.id,
      name: (c.type === 'direct' && !c.is_self && getChatPrefs(c.id).nickname) ||
        displayChatName(c, t('chats.saved_messages'), t('chats.unknown')),
      username: c.peer_username ? `@${c.peer_username.replace(/^@/, '')}` : '',
      avatarUri: c.avatar_url ?? '',
      peerUserId: c.peer_user_id,
      verification: c.type === 'direct' && !c.is_self ? c.peer_verification : undefined,
      // Prefer the decrypted preview; the raw value is an E2EE envelope.
      lastMessage: lockedIds.has(c.id)
        ? t('chats.locked_preview')
        : previews[c.id]?.text ?? (c.last_message ? '…' : ''),
      lastMessageIcon: lockedIds.has(c.id) ? 'lock-closed-outline' : previews[c.id]?.icon,
      timestamp: c.last_message
        ? listTime(c.last_message.created_at, new Date(), getLocale(), t('chat.yesterday'))
        : '',
      unreadCount: c.unread_count,
      online: false,
      isPending: c.status === 'pending',
      isSelf: c.is_self,
      isGroup: c.type === 'group',
      pinned: !!c.pinned_at,
      muted: !!c.muted_until,
      hasMention: mentionChatIds.has(c.id),
      counts: counts[c.id],
      at: c.last_message?.created_at ?? c.created_at,
      pinnedAt: c.pinned_at,
    }));

    // Locked chats leave the list entirely rather than showing a dimmed
    // preview. A row that says "locked" still tells anyone holding the phone
    // who you talk to and how often — which is most of what the lock was
    // meant to hide. They come back only through search, with the code.
    const mine = combined.filter((c) => !lockedIds.has(c.id) || revealed.has(c.id));
    // What people write on Instagram and Facebook (#337), each in its place.
    const visible = mergeRows(mine, outside.map((x) => inboxRow(x)));

    if (activeFilter === 'pending') return visible.filter((c) => c.isPending);
    if (activeFilter === 'unread') return visible.filter((c) => c.unreadCount > 0);
    if (activeFilter === 'read') return visible.filter((c) => c.unreadCount === 0);
    if (activeFilter === 'groups') return visible.filter((c) => c.isGroup);
    const custom = customFilters.find((f) => f.id === activeFilter);
    if (custom) return visible.filter((c) => custom.chatIds.includes(c.id));
    return visible;
  }, [activeFilter, customFilters, apiChats, apiLoaded, previews, lockedIds, revealed, mentionChatIds, feedStories, missedByCaller, outside]);

  // What a list of one's own can be made of.
  const pickable = useMemo<PickableChat[]>(
    () => [
      ...apiChats.map((c) => ({
        id: c.id,
        name: displayChatName(c, t('chats.saved_messages'), 'Chat'),
        avatar: <Avatar uri={c.avatar_url} id={c.peer_user_id ?? c.id} username={displayChatName(c, t('chats.saved_messages'), 'Chat')} size={40} />,
      })),
      ...outside.map((x) => {
        const name = x.name || t('inbox.someone');
        return { id: x.id, name, avatar: <InboxPerson id={x.id} name={name} app={x.app} size={40} /> };
      }),
    ],
    [apiChats, outside],
  );
  const apart = inbox?.apps.filter((a) => !a.in_chats || a.refused) ?? [];

  // Long-press management. Every action hits the API through the store,
  // so the state survives leaving the screen.
  const runManage = useCallback(
    async (chat: ChatPreview, action: 'pin' | 'mute' | 'archive' | 'delete' | 'peek') => {
      setManageTarget(null);
      try {
        switch (action) {
          case 'peek':
            // Only for a chat the list itself shows; a locked one has no peek (#500).
            if (canPeek({ locked: lockedIds.has(chat.id), revealed: revealed.has(chat.id) })) {
              setPeekTarget({
                id: chat.id,
                name: chat.name,
                peerUserId: chat.peerUserId,
                isGroup: !!chat.isGroup,
                counts: chat.counts,
              });
            }
            break;
          case 'pin':
            await setChatSettings(chat.id, { pinned: !chat.pinned });
            break;
          case 'mute':
            await setChatSettings(chat.id, { muted: !chat.muted });
            break;
          case 'archive':
            await setChatSettings(chat.id, { archived: true });
            break;
          case 'delete':
            // One stray tap here hid the chat and cleared its history (#391).
            appAlert(t('chats.delete_confirm_title', { name: chat.name }), t('chats.delete_confirm_body'), [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('chats.delete'),
                style: 'destructive',
                onPress: () => {
                  removeChat(chat.id).catch(() =>
                    appAlert(t('chats.action_failed_title'), t('chats.action_failed_body')),
                  );
                },
              },
            ]);
            break;
        }
      } catch {
        appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
      }
    },
    [lockedIds, revealed],
  );

  const handleSaveFilter = (name: string, chatIds: string[]) => {
    // Persisting the list is a database write now, so the id only exists
    // once it lands. Selecting it before then would activate a filter that
    // does not exist yet and show an empty list.
    void addCustomFilter(name, chatIds).then(setActiveFilter);
    setShowCreate(false);
  };

  const askDeleteFilter = (filter: CustomFilter) =>
    appAlert(t('chats.filter_delete_title'), filter.name, [
      { text: t('chats.filter_cancel'), style: 'cancel' },
      { text: t('chats.filter_delete'), style: 'destructive', onPress: () => void removeCustomFilter(filter.id) },
    ]);

  const manageRow = useCallback((item: ChatPreview) => (item.outside ? setManageInbox(inboxThread(item.id) ?? null) : setManageTarget(item)), []);
  const renderRow = useCallback(({ item }: { item: ChatPreview }) => <ChatRow chat={item} now={now} onManage={manageRow} />, [now, manageRow]);

  const room = useTabRoom();
  return (
    <View style={styles.scene}>
      <View style={[styles.container, { backgroundColor: canvas }]}>
        <FlatList
          keyboardDismissMode={DRAG_AWAY}
          keyboardShouldPersistTaps="handled"
          data={chats}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={
            <>
              <TabTitle title={t('tabs.chats')} />
              <Pressable
                onPress={() => router.push('/search')}
                style={({ pressed }) => [styles.searchField, { backgroundColor: withAlpha(colors.text, 0.06) }, pressed && { opacity: 0.7 }]}
                accessibilityRole="search"
                accessibilityLabel={t('common.search')}
              >
                <Ionicons name="search" size={19} color={colors.textSecondary} />
                <Text style={[styles.searchText, { color: colors.textSecondary }]}>{t('common.search')}</Text>
              </Pressable>
              <FilterBar
                active={activeFilter}
                custom={customFilters}
                onSelect={setActiveFilter}
                onCreate={() => setShowCreate(true)}
                onDeleteRequest={askDeleteFilter}
              />
              {/* Only once something is in there. An always-present row for an
                  empty archive is noise at the top of every list. */}
              {/* Requests to help run a channel. Above the rest: it is the
                  only folder here that is waiting on a decision. */}
              {inviteCount > 0 ? (
                <Pressable
                  onPress={() => setInvitesOpen(true)}
                  style={({ pressed }) => [
                    styles.archivedRow,
                    pressed && { backgroundColor: colors.surfaceMuted },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={t('channel_invites.title')}
                >
                  <Ionicons name="mail-unread-outline" size={20} color={colors.primary} />
                  <Text style={[styles.archivedLabel, { color: colors.text }]}>
                    {t('channel_invites.title')}
                  </Text>
                  <View style={[styles.anonBadge, { backgroundColor: colors.primary }]}>
                    <Text style={[styles.anonBadgeText, { color: colors.onPrimary }]}>
                      {inviteCount}
                    </Text>
                  </View>
                </Pressable>
              ) : null}

              {/* Blind threads. A folder rather than rows in the list: they
                  have no name or avatar to render, and mixing nameless
                  entries among named ones reads as data missing rather than
                  data withheld. */}
              {anonCount > 0 ? (
                <Pressable
                  onPress={() => setAnonOpen(true)}
                  style={({ pressed }) => [
                    styles.archivedRow,
                    pressed && { backgroundColor: colors.surfaceMuted },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={t('anon.inbox_title')}
                >
                  <Ionicons name="eye-off-outline" size={20} color={colors.textSecondary} />
                  <Text style={[styles.archivedLabel, { color: colors.text }]}>
                    {t('anon.inbox_title')}
                  </Text>
                  {anonUnread > 0 ? (
                    <View style={[styles.anonBadge, { backgroundColor: colors.primary }]}>
                      <Text style={[styles.anonBadgeText, { color: colors.onPrimary }]}>
                        {anonUnread}
                      </Text>
                    </View>
                  ) : (
                    <Text style={[styles.archivedCount, { color: colors.textSecondary }]}>
                      {anonCount}
                    </Text>
                  )}
                </Pressable>
              ) : null}

              {/* What people write on Instagram and Facebook is among the chats.
                  An app hidden from there, or that needs something, is here. */}
              {inbox && inboxHasPlace(inbox) ? (
                <Pressable
                  onPress={() => router.push({ pathname: '/inbox', params: { app: apart.length === 1 ? apart[0].app : '' } })}
                  style={({ pressed }) => [
                    styles.archivedRow,
                    pressed && { backgroundColor: colors.surfaceMuted },
                  ]}
                  accessibilityRole="button"
                >
                  <View style={styles.marks}>
                    {apart.slice(0, 2).map((a) => (
                      <AppMark key={a.app} app={a.app} size={apart.length > 1 ? 16 : 20} />
                    ))}
                  </View>
                  <Text style={[styles.archivedLabel, { color: colors.text }]}>
                    {apart.length > 1 ? t('inbox.title') : inboxAppName(apart[0].app)}
                  </Text>
                  {unreadApart(inbox) > 0 ? (
                    <View style={[styles.anonBadge, { backgroundColor: colors.primary }]}>
                      <Text style={[styles.anonBadgeText, { color: colors.onPrimary }]}>
                        {unreadApart(inbox)}
                      </Text>
                    </View>
                  ) : (
                    <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                  )}
                </Pressable>
              ) : null}

              {/* Always shown: it is also the only way in to create an
                  anonymous group or join one by link (#514). */}
              <Pressable
                onPress={() => router.push('/anon')}
                style={({ pressed }) => [
                  styles.archivedRow,
                  pressed && { backgroundColor: colors.surfaceMuted },
                ]}
                accessibilityRole="button"
                accessibilityLabel={t('anon_conv.title')}
                accessibilityHint={t('anon_conv.row_hint')}
              >
                <Ionicons name="glasses-outline" size={20} color={colors.textSecondary} />
                <Text style={[styles.archivedLabel, { color: colors.text }]}>
                  {t('anon_conv.title')}
                </Text>
                {anonConvUnread > 0 ? (
                  <View style={[styles.anonBadge, { backgroundColor: colors.primary }]}>
                    <Text style={[styles.anonBadgeText, { color: colors.onPrimary }]}>
                      {anonConvUnread}
                    </Text>
                  </View>
                ) : (
                  <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                )}
              </Pressable>

              <FirstSteps focused={focused} friend={friend} wrote={wrote} />

              {pinReminder && !steps ? (
                // A card with its own margins and corners, like the rest of the
                // app: the archived-row strip ran edge to edge as a dark band
                // and cut the text short (#653).
                <View style={[styles.pinReminderCard, { backgroundColor: card, borderColor: colors.border }]}>
                  <View style={styles.pinReminderHead}>
                    <Ionicons name="keypad-outline" size={20} color={colors.primary} />
                    <Text style={[styles.pinReminderTitle, { color: colors.text }]}>{t('account_pin.reminder_title')}</Text>
                    <Pressable
                      onPress={dismissPinReminder}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={t('account_pin.reminder_dismiss')}
                    >
                      <Ionicons name="close" size={18} color={colors.textMuted} />
                    </Pressable>
                  </View>
                  <Text style={[styles.pinReminderBody, { color: colors.textSecondary }]}>
                    {t('account_pin.reminder_body')}
                  </Text>
                  <Pressable
                    onPress={() => {
                      dismissPinReminder();
                      router.push('/account-pin');
                    }}
                    hitSlop={8}
                    style={styles.pinReminderActionWrap}
                    accessibilityRole="button"
                    accessibilityLabel={t('account_pin.reminder_action')}
                  >
                    <Text style={[styles.pinReminderAction, { color: colors.primary }]}>{t('account_pin.reminder_action')}</Text>
                  </Pressable>
                </View>
              ) : null}

              {archivedCount > 0 ? (
                <Pressable
                  onPress={() => router.push('/archived')}
                  style={({ pressed }) => [
                    styles.archivedRow,
                    pressed && { backgroundColor: colors.surfaceMuted },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={t('chats.archived')}
                >
                  <Ionicons name="archive-outline" size={20} color={colors.textSecondary} />
                  <Text style={[styles.archivedLabel, { color: colors.text }]}>
                    {t('chats.archived')}
                  </Text>
                  <Text style={[styles.archivedCount, { color: colors.textSecondary }]}>
                    {archivedCount}
                  </Text>
                </Pressable>
              ) : null}
            </>
          }
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
          renderItem={renderRow}
          initialNumToRender={10}
          maxToRenderPerBatch={8}
          windowSize={7}
          ItemSeparatorComponent={ChatSeparator}
          ListEmptyComponent={
            <EmptyState
              icon={activeFilter === 'all' ? 'chatbubbles-outline' : 'filter-outline'}
              title={t('chats.filter_empty_title')}
              description={t(activeFilter === 'all' ? 'chats.none_hint' : 'chats.filter_empty_hint')}
            />
          }
          contentContainerStyle={styles.list}
          onScroll={(e) => tabScrolled('index', e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={32}
        />

        {/* New group sits above the new-chat button rather than behind a
            long press: there was no way to create one at all, and a gesture
            nobody is told about would not have fixed that. */}
        <Pressable
          ref={tipSpot('group')}
          onPress={() => {
            guideUsed('group');
            router.push('/group/create');
          }}
          style={({ pressed }) => [
            styles.fabSmall,
            { bottom: room + Spacing.lg + 56 + Spacing.md },
            { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            pressed && styles.fabPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={t('group_create.title')}
        >
          <Ionicons name="people" size={20} color={colors.primary} />
        </Pressable>

        <Pressable
          ref={tipSpot('start')}
          onPress={() => {
            guideUsed('start');
            router.push('/search');
          }}
          style={({ pressed }) => [
            styles.fab,
            { bottom: room + Spacing.lg },
            { backgroundColor: colors.primary },
            pressed && styles.fabPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={t('chats.new_chat')}
        >
          <Ionicons name="create-outline" size={24} color={colors.onPrimary} />
        </Pressable>
      </View>

      <CreateFilterSheet
        visible={showCreate}
        chats={pickable}
        onClose={() => setShowCreate(false)}
        onSave={handleSaveFilter}
      />
      <ManageChatSheet
        chat={manageTarget}
        onClose={() => setManageTarget(null)}
        onAction={runManage}
      />
      <ManageInboxSheet thread={manageInbox} onClose={() => setManageInbox(null)} />
      <ChatPeekSheet
        target={peekTarget}
        onClose={() => setPeekTarget(null)}
        onOpen={(id) => {
          setPeekTarget(null);
          router.push(`/chat/${id}`);
        }}
      />
      <ChannelInvitesSheet
        visible={invitesOpen}
        onClose={() => setInvitesOpen(false)}
        onChanged={loadInvites}
      />

      <AnonInbox
        visible={anonOpen}
        onClose={() => {
          setAnonOpen(false);
          loadAnon();
        }}
      />
      <Tips screen="chats" busy={showCreate || !!manageTarget || !!peekTarget || invitesOpen || anonOpen} ready={wasMet} />
    </View>
  );
}

// ── Long-press chat management ────────────────────────────────────────────────
function ManageChatSheet({
  chat: asked,
  onClose,
  onAction,
}: {
  chat: ChatPreview | null;
  onClose: () => void;
  onAction: (chat: ChatPreview, action: 'pin' | 'mute' | 'archive' | 'delete' | 'peek') => void;
}) {
  const chat = useLast(asked);
  if (!chat) return null;
  return (
    <ActionSheet
      visible={asked != null}
      title={chat.name}
      onClose={onClose}
      onPick={(key) => onAction(chat, key)}
      actions={[
        { key: 'peek', icon: 'eye-outline', label: t('chats.peek') },
        { key: 'pin', icon: chat.pinned ? 'pin' : 'pin-outline', label: chat.pinned ? t('chats.unpin') : t('chats.pin') },
        {
          key: 'mute',
          icon: chat.muted ? 'volume-high-outline' : 'volume-mute-outline',
          label: chat.muted ? t('chats.unmute') : t('chats.mute'),
        },
        { key: 'archive', icon: 'archive-outline', label: t('chats.archive') },
        { key: 'delete', icon: 'trash-outline', label: t('chats.delete'), danger: true },
      ]}
    />
  );
}

// ── Filter chips ──────────────────────────────────────────────────────────────
function FilterBar({
  active,
  custom,
  onSelect,
  onCreate,
  onDeleteRequest,
}: {
  active: string;
  custom: CustomFilter[];
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDeleteRequest: (filter: CustomFilter) => void;
}) {
  const { colors, canvas } = useTheme();
  const builtins = [
    { id: 'all', label: t('chats.filter_all') },
    { id: 'unread', label: t('chats.filter_unread') },
    { id: 'read', label: t('chats.filter_read') },
    { id: 'groups', label: t('chats.filter_groups') },
    { id: 'pending', label: t('chats.filter_pending') },
  ];

  return (
    <View style={[styles.filterWrap, { backgroundColor: canvas }]}>
      <FilterRow>
        {builtins.map((f) => (
          <FilterChip
            key={f.id}
            label={f.label}
            active={active === f.id}
            onPress={() => onSelect(f.id)}
          />
        ))}
        {custom.map((f) => (
          <FilterChip
            key={f.id}
            label={f.name}
            active={active === f.id}
            onPress={() => onSelect(f.id)}
            onLongPress={() => onDeleteRequest(f)}
          />
        ))}
        <Pressable
          onPress={onCreate}
          style={({ pressed }) => [
            styles.addChip,
            { borderWidth: 1, borderColor: withAlpha(colors.text, 0.16) },
            pressed && { opacity: 0.7 },
          ]}
          accessibilityRole="button"
          accessibilityLabel={t('chats.filter_create_title')}
        >
          <Ionicons name="add" size={18} color={colors.textSecondary} />
        </Pressable>
      </FilterRow>
    </View>
  );
}

// ── Create-filter sheet ───────────────────────────────────────────────────────
type PickableChat = { id: string; name: string; avatar: ReactElement };

function CreateFilterSheet({
  visible,
  chats,
  onClose,
  onSave,
}: {
  visible: boolean;
  chats: PickableChat[];
  onClose: () => void;
  onSave: (name: string, chatIds: string[]) => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (visible) {
      setName('');
      setSelected(new Set());
    }
  }, [visible]);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const canSave = name.trim().length > 0 && selected.size > 0;

  return (
    <SheetModal visible={visible} onRequestClose={onClose}>
      <View style={styles.sheetOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <KeyboardAvoidingView behavior="padding">
          <View style={styles.sheet}>
            <SheetGlass color={colors.surfaceElevated} />
            <View style={styles.sheetHandle}>
              <View style={[styles.sheetHandleBar, { backgroundColor: colors.border }]} />
            </View>

            <View style={styles.sheetHeader}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>
                {t('chats.filter_create_title')}
              </Text>
              <Pressable onPress={onClose} hitSlop={12}>
                <Ionicons name="close" size={22} color={colors.text} />
              </Pressable>
            </View>

            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t('chats.filter_name_placeholder')}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.nameInput,
                { backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border },
              ]}
              maxLength={24}
            />

            <Text style={[styles.selectLabel, { color: colors.textSecondary }]}>
              {t('chats.filter_select_chats')}
            </Text>

            <SheetScroll keyboardDismissMode={DRAG_AWAY} keyboardShouldPersistTaps="handled" style={styles.chatSelectScroll} showsVerticalScrollIndicator={false}>
              {chats.map((chat) => {
                const on = selected.has(chat.id);
                return (
                  <Pressable
                    key={chat.id}
                    onPress={() => toggle(chat.id)}
                    style={({ pressed }) => [styles.selectRow, pressed && { backgroundColor: colors.surfaceMuted }]}
                  >
                    {chat.avatar}
                    <Text style={[styles.selectName, { color: colors.text }]} numberOfLines={1}>
                      {chat.name}
                    </Text>
                    <View
                      style={[
                        styles.checkCircle,
                        on
                          ? { backgroundColor: colors.primary, borderColor: colors.primary }
                          : { borderColor: colors.border },
                      ]}
                    >
                      {on ? <Ionicons name="checkmark" size={14} color={colors.onPrimary} /> : null}
                    </View>
                  </Pressable>
                );
              })}
            </SheetScroll>

            <Pressable
              onPress={canSave ? () => onSave(name.trim(), [...selected]) : undefined}
              style={({ pressed }) => [
                styles.saveBtn,
                { backgroundColor: canSave ? colors.primary : colors.surfaceMuted },
                pressed && canSave && { opacity: 0.9 },
                { marginBottom: Math.max(insets.bottom, Spacing.md) },
              ]}
              accessibilityRole="button"
            >
              <Text style={[styles.saveBtnText, { color: canSave ? colors.onPrimary : colors.textMuted }]}>
                {t('chats.filter_save')}
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </View>
    </SheetModal>
  );
}

function ChatSeparator() {
  const { colors, layout } = useTheme();
  const avatar = layout.listAvatarSize || Sizes.listAvatar;
  return (
    <View
      style={[
        styles.separator,
        { backgroundColor: colors.divider, marginLeft: Spacing.lg + avatar + Spacing.md },
      ]}
    />
  );
}

/** What a row shows for its last message. */
type RowPreview = { icon?: PreviewIcon; text: string };

const styles = StyleSheet.create({
  scene: { flex: 1 },
  container: { flex: 1 },

  list: { paddingBottom: 220, flexGrow: 1 },
  searchField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    height: Sizes.hitTarget,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radii.pill,
  },
  searchText: { ...Typography.body, fontWeight: '500' },
  archivedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    // Its icon stands under the faces of the rows, and its name where theirs begin.
    gap: (Sizes.listAvatar - 20) / 2 + Spacing.md,
    paddingLeft: Spacing.lg + (Sizes.listAvatar - 20) / 2,
    paddingRight: Spacing.lg,
    minHeight: Sizes.control,
  },
  archivedLabel: { ...Typography.name, flex: 1 },
  marks: { flexDirection: 'row', gap: Spacing.xs },
  pinReminderCard: {
    marginHorizontal: Spacing.lg,
    marginVertical: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: Spacing.xs,
  },
  pinReminderHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  pinReminderTitle: { ...Typography.bodyStrong, flex: 1 },
  pinReminderBody: { ...Typography.caption },
  pinReminderActionWrap: { alignSelf: 'flex-start', paddingTop: Spacing.xs },
  pinReminderAction: { ...Typography.bodyStrong },
  archivedCount: { ...Typography.micro, fontWeight: '600' },
  anonBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  anonBadgeText: { ...Typography.micro, fontWeight: '700' },
  separator: {
    height: StyleSheet.hairlineWidth,
  },

  // ── Filter chips ─────────────────────────────────────────────────────────────
  filterWrap: {},
  addChip: {
    width: 34,
    height: 34,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Create-filter sheet ──────────────────────────────────────────────────────
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    paddingHorizontal: Spacing.xl,
    overflow: 'hidden',
  },
  sheetHandle: {
    alignItems: 'center',
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  sheetHandleBar: {
    width: 36,
    height: 4,
    borderRadius: Radii.pill,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
  },
  sheetTitle: { ...Typography.h3 },
  nameInput: {
    ...Typography.body,
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.lg,
    height: Sizes.control,
    marginTop: Spacing.xs,
  },
  selectLabel: {
    ...Typography.micro,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: Spacing.lg,
    marginBottom: Spacing.xs,
  },
  chatSelectScroll: {
    maxHeight: 300,
  },
  selectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radii.md,
  },
  selectName: {
    ...Typography.body,
    flex: 1,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    height: Sizes.control,
    borderRadius: Radii.lg,
    marginTop: Spacing.lg,
  },
  saveBtnText: {
    ...Typography.bodyStrong,
  },

  fab: {
    position: 'absolute',
    right: Spacing.lg,
    bottom: Spacing.lg,
    width: 56,
    height: 56,
    // A rounded square rather than a circle: the shape both platforms'
    // current guidelines give a floating action.
    borderRadius: Radii.lg + 2,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.md,
  },
  fabSmall: {
    position: 'absolute',
    right: Spacing.lg + 6,
    // Clear of the main button, which is 56 tall at Spacing.lg from the edge.
    bottom: Spacing.lg + 56 + Spacing.md,
    width: 44,
    height: 44,
    borderRadius: Radii.md + 2,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.sm,
  },
  fabPressed: {
    transform: [{ scale: 0.96 }],
  },
});
