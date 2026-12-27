import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

import { StoryMentionSuggest } from '@/components/story/story-mention-suggest';
import { PanelGlass, usePanel, usePanelStyles, type PanelColors } from '@/components/story/story-panel';
import { Avatar } from '@/components/ui/avatar';
import { DRAG_AWAY, KEEP_KEYBOARD, closeKeyboard } from '@/components/ui/keyboard-away';
import { ReactionTray } from '@/components/ui/reaction-tray';
import { FlatList, ScrollView, SheetModal } from '@/components/ui/sheet';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { appAlert } from '@/data/dialog-store';
import type { Story, StoryComment } from '@/data/mock';
import { nextVisibleCommentCount, visibleCommentBatch } from '@/data/story-comment-pagination';
import { t } from '@/i18n';

const SHEET_EMOJIS = ['❤️', '🔥', '😂', '👏', '😮', '🙌', '💯', '✨'];

/** A story, or a post: what its author lets people write. */
export type CommentedOn = Pick<Story, 'id' | 'isOwn' | 'allowComments' | 'allowAnonymousReplies' | 'commentsPrivate'>;

/** What people wrote on a story or a post, with a box to write in. */
export function CommentsSheet({
  visible,
  about,
  words = 'stories',
  comments,
  state,
  onRetry,
  bottomInset,
  onClose,
  onReply,
  replyTo,
  onReplyTo,
  onCancelReplyTo,
  canModerate,
  onDeleteComment,
  onReact,
}: {
  visible: boolean;
  about: CommentedOn;
  /** Which words say what this is. */
  words?: 'stories' | 'posts';
  comments: StoryComment[];
  /** Still on their way, or did not come. Absent once they are here. */
  state?: 'loading' | 'failed';
  onRetry?: () => void;
  bottomInset: number;
  onClose: () => void;
  onReply: (text: string, anonymous: boolean) => void;
  /** Set while composing a reply to a specific comment. */
  replyTo: { id: number; author: string } | null;
  onReplyTo: (id: number, author: string) => void;
  onCancelReplyTo: () => void;
  /** You are its author, so you may remove anyone's comment. */
  canModerate: boolean;
  onDeleteComment: (commentId: number) => void;
  onReact: (commentId: number, emoji: string) => void;
}) {
  const c = usePanel();
  const styles = usePanelStyles(make);
  const [draft, setDraft] = useState('');
  const [anon, setAnon] = useState(false);
  const [visibleCount, setVisibleCount] = useState(5);
  const canAnon = about.allowAnonymousReplies !== false;
  const displayedComments = visibleCommentBatch(comments, visibleCount);

  useEffect(() => {
    if (visible) setVisibleCount(5);
  }, [visible, about.id]);

  return (
    // The keyboard used to open over the comment box: a Modal is its own
    // window, so nothing outside it moved the sheet. Lifted from inside, the
    // way the channel comment sheet does it.
    <SheetModal visible={visible} onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={styles.sheetLift}>
        <Pressable style={styles.sheetBackdrop} onPress={onClose}>
          <Pressable
            style={[styles.commentsSheet, { paddingBottom: bottomInset + Spacing.md }]}
            onPress={(e) => {
              e.stopPropagation();
              closeKeyboard();
            }}
          >
            <PanelGlass />
            <View style={styles.sheetGrip} />
            <View style={styles.sheetHeader}>
              <View>
                <View style={styles.sheetTitleRow}>
                  <Text style={styles.sheetTitle}>{t('stories.comments')}</Text>
                </View>
                <Text style={styles.sheetCount}>
                  {t('stories.comments_count', {
                    count: comments.reduce((total, comment) => total + 1 + (comment.replies?.length ?? 0), 0),
                  })}
                </Text>
              </View>
              <Pressable onPress={onClose} style={styles.sheetClose} hitSlop={10}>
                <Ionicons name="close" size={18} color={c.text} />
              </Pressable>
            </View>

            <FlatList
              keyboardDismissMode={DRAG_AWAY}
              keyboardShouldPersistTaps="handled"
              data={displayedComments}
              keyExtractor={(item) => item.id}
              style={styles.commentList}
              contentContainerStyle={
                comments.length === 0 ? styles.commentEmptyWrap : styles.commentListContent
              }
              ListEmptyComponent={
                state === 'loading' ? (
                  <ActivityIndicator color={c.soft} />
                ) : (
                  <View style={styles.commentEmptyCard}>
                    <Ionicons
                      name={state === 'failed' ? 'cloud-offline-outline' : 'chatbubbles-outline'}
                      size={36}
                      color={c.soft}
                    />
                    <Text style={styles.commentEmpty}>
                      {t(state === 'failed' ? 'stories.comments_failed' : 'stories.no_comments')}
                    </Text>
                    {state === 'failed' && onRetry ? (
                      <Pressable onPress={onRetry} style={styles.moreComments} accessibilityRole="button">
                        <Text style={styles.moreCommentsText}>{t('posts.retry')}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                )
              }
              renderItem={({ item }) => (
                <CommentRow
                  comment={item}
                  onReplyTo={onReplyTo}
                  canModerate={canModerate}
                  removeBody={t(`${words}.remove_comment_body`)}
                  onDelete={onDeleteComment}
                  onReact={onReact}
                />
              )}
              ListFooterComponent={
                displayedComments.length < comments.length ? (
                  <Pressable
                    onPress={() => setVisibleCount((current) => nextVisibleCommentCount(comments.length, current))}
                    style={styles.moreComments}
                    accessibilityRole="button"
                  >
                    <Text style={styles.moreCommentsText}>
                      {t('stories.view_more_comments', { count: comments.length - displayedComments.length })}
                    </Text>
                  </Pressable>
                ) : null
              }
            />

            {about.commentsPrivate && !about.isOwn ? (
              <Text style={styles.privateNote}>{t('stories.comments_private_note')}</Text>
            ) : null}
            {about.allowComments !== false ? (
              <View style={styles.sheetComposer}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.sheetEmojiRow}
                >
                  {SHEET_EMOJIS.map((e) => (
                    <Pressable
                      key={e}
                      onPress={() => setDraft((d) => d + e)}
                      style={styles.sheetEmojiBtn}
                    >
                      <Text style={styles.sheetEmoji}>{e}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
                {canAnon ? (
                  <Pressable onPress={() => setAnon((v) => !v)} style={styles.anonToggle}>
                    <Ionicons
                      name={anon ? 'checkbox' : 'square-outline'}
                      size={16}
                      color={c.text}
                    />
                    <Text style={styles.anonToggleText}>{t('stories.reply_as_anonymous')}</Text>
                  </Pressable>
                ) : null}
                {/* Who the reply is aimed at, with a way out. Without it the
                    composer looks identical whether you are starting a thread
                    or answering one, and the message lands in the wrong place
                    with no warning. */}
                {replyTo ? (
                  <View style={styles.replyBanner}>
                    <Ionicons name="return-down-forward" size={14} color={c.soft} />
                    <Text style={styles.replyBannerText} numberOfLines={1}>
                      {t('stories.replying_to', { name: replyTo.author })}
                    </Text>
                    <Pressable onPress={onCancelReplyTo} hitSlop={8}>
                      <Ionicons name="close" size={16} color={c.soft} />
                    </Pressable>
                  </View>
                ) : null}
                {/* @ suggests people, as in the story editor (#431). */}
                <View style={styles.sheetMentionSuggest}>
                  <StoryMentionSuggest text={draft} onChange={setDraft} />
                </View>
                <View style={styles.sheetInputRow} {...KEEP_KEYBOARD}>
                  <TextInput
                    value={draft}
                    onChangeText={setDraft}
                    placeholder={
                      replyTo
                        ? t('stories.replying_to', { name: replyTo.author })
                        : t('stories.comment_placeholder')
                    }
                    placeholderTextColor={c.soft}
                    style={styles.sheetInput}
                    returnKeyType="send"
                    onSubmitEditing={() => {
                      onReply(draft, anon);
                      setDraft('');
                    }}
                  />
                  <Pressable
                    onPress={() => {
                      onReply(draft, anon);
                      setDraft('');
                    }}
                    style={[styles.sheetSend, { backgroundColor: draft.trim() ? c.main : c.quiet }]}
                  >
                    <Ionicons name="send" size={16} color={draft.trim() ? c.mainInk : c.soft} />
                  </Pressable>
                </View>
              </View>
            ) : (
              <Text style={styles.commentsOff}>{t(`${words}.comments_off`)}</Text>
            )}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </SheetModal>
  );
}

function CommentRow({
  comment,
  onReplyTo,
  canModerate,
  removeBody,
  onDelete,
  onReact,
}: {
  comment: StoryComment;
  onReplyTo: (id: number, author: string) => void;
  canModerate: boolean;
  /** What removing someone else's means, said before it is done. */
  removeBody: string;
  onDelete: (commentId: number) => void;
  onReact: (commentId: number, emoji: string) => void;
}) {
  const c = usePanel();
  const styles = usePanelStyles(make);
  // Optimistic rows carry a `local-…` id the server has never seen; a reply
  // to one would be orphaned, so it cannot be a reply target until it lands.
  const numericId = /^\d+$/.test(comment.id) ? Number(comment.id) : null;
  const [reactionOpen, setReactionOpen] = useState(false);
  const [visibleReplyCount, setVisibleReplyCount] = useState(5);
  const replies = comment.replies ?? [];
  const displayedReplies = visibleCommentBatch(replies, visibleReplyCount);

  /**
   * Long press to delete — the same gesture as a message, and out of the way
   * of a thread people are reading rather than managing.
   *
   * Deleting your own is one confirmation; deleting someone else's from
   * what you published is worded as moderation, because the person who wrote it will
   * simply find it gone.
   */
  const askDelete = (id: number, mine?: boolean) => {
    if (!mine && !canModerate) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    appAlert(
      mine ? t('stories.delete_comment_title') : t('stories.remove_comment_title'),
      mine ? t('stories.delete_comment_body') : removeBody,
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.delete'), style: 'destructive', onPress: () => onDelete(id) },
      ],
    );
  };

  return (
    <View style={styles.commentRow}>
      <Avatar uri={comment.avatarUri} username={comment.author} size={36} style={styles.commentAvatar} />
      <View style={styles.commentBody}>
        <Pressable
          onLongPress={() => (numericId != null ? askDelete(numericId, comment.isMine) : undefined)}
          disabled={numericId == null || (!comment.isMine && !canModerate)}
          style={styles.commentBubble}
        >
          <View style={styles.commentMeta}>
            <Text style={styles.commentAuthor}>
              {comment.isAnonymous ? t('stories.anonymous_author') : comment.author}
            </Text>
            <Text style={styles.commentTime}>{comment.postedAt}</Text>
          </View>
          <Text style={styles.commentText}>{comment.text}</Text>
        </Pressable>
        {numericId != null ? (
          <View style={styles.actions}>
            <Pressable
              onPress={() =>
                onReplyTo(
                  numericId,
                  comment.isAnonymous ? t('stories.anonymous_author') : comment.author,
                )
              }
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={styles.replyBtnText}>{t('stories.reply_to_comment')}</Text>
            </Pressable>
            <Pressable
              onPress={() => setReactionOpen(true)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('stories.reactions')}
            >
              {comment.myReactions?.[0] ? (
                <Text style={styles.myReaction}>{comment.myReactions[0]}</Text>
              ) : (
                <Ionicons name="happy-outline" size={17} color={c.soft} />
              )}
            </Pressable>
          </View>
        ) : null}
        <ReactionTray
          visible={reactionOpen}
          activeEmoji={comment.myReactions?.[0]}
          onSelect={(emoji) => onReact(numericId ?? 0, emoji)}
          onClose={() => setReactionOpen(false)}
        />
        {displayedReplies.map((r) => (
          <View key={r.id} style={styles.nestedReply}>
            <Avatar uri={r.avatarUri} username={r.author} size={24} style={styles.nestedAvatar} />
            <Pressable
              onLongPress={() =>
                /^\d+$/.test(r.id) ? askDelete(Number(r.id), r.isMine) : undefined
              }
              disabled={!/^\d+$/.test(r.id) || (!r.isMine && !canModerate)}
              style={styles.commentBubble}
            >
              <Text style={styles.commentAuthor}>
                {r.isAnonymous ? t('stories.anonymous_author') : r.author}
                <Text style={styles.commentTime}> · {r.postedAt}</Text>
              </Text>
              <Text style={styles.commentText}>{r.text}</Text>
            </Pressable>
          </View>
        ))}
        {displayedReplies.length < replies.length ? (
          <Pressable
            onPress={() => setVisibleReplyCount((current) => nextVisibleCommentCount(replies.length, current))}
            style={styles.moreReplies}
            accessibilityRole="button"
          >
            <Text style={styles.replyBtnText}>
              {t('stories.view_replies', { count: replies.length - displayedReplies.length })}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const make = (c: PanelColors) => StyleSheet.create({
  anonToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
  },
  anonToggleText: { ...Typography.micro, color: c.soft },
  commentsOff: {
    ...Typography.caption,
    color: c.soft,
    textAlign: 'center',
    paddingVertical: Spacing.sm,
  },
  sheetLift: { flex: 1 },
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end', },
  sheetMentionSuggest: { borderRadius: Radii.lg, overflow: 'hidden', marginBottom: Spacing.xs },
  commentsSheet: {
    maxHeight: '78%',
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    overflow: 'hidden',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  sheetGrip: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: c.line,
    marginBottom: Spacing.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  sheetTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sheetTitle: { ...Typography.h3, color: c.text },
  sheetCount: { ...Typography.caption, color: c.soft, marginTop: 2 },
  sheetClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: c.quiet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentList: { maxHeight: 340 },
  commentListContent: { paddingBottom: Spacing.sm, gap: 2 },
  moreComments: { alignSelf: 'center', padding: Spacing.md },
  moreCommentsText: { ...Typography.caption, color: c.soft, fontWeight: '700' },
  privateNote: { ...Typography.caption, color: c.soft, textAlign: 'center', paddingVertical: Spacing.xs },
  commentEmptyWrap: { flexGrow: 1, justifyContent: 'center', paddingVertical: Spacing.xxl },
  commentEmptyCard: { alignItems: 'center', gap: Spacing.sm },
  commentEmpty: { ...Typography.body, color: c.soft, textAlign: 'center' },
  commentRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.sm },
  commentAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.quiet },
  commentBody: { flex: 1, gap: 6 },
  commentBubble: {
    alignSelf: 'flex-start',
    flexShrink: 1,
    backgroundColor: c.quiet,
    borderRadius: 16,
    borderTopLeftRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 2,
  },
  commentMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  commentAuthor: { ...Typography.caption, color: c.text, fontWeight: '700' },
  commentTime: { ...Typography.micro, color: c.soft },
  commentText: { ...Typography.body, color: c.text, fontSize: 14 },
  nestedReply: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginLeft: Spacing.sm,
  },
  nestedAvatar: { width: 24, height: 24, borderRadius: 12 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, minHeight: 24, paddingLeft: Spacing.md },
  myReaction: { fontSize: 15 },
  moreReplies: { paddingVertical: 4, paddingLeft: 4 },
  replyBtnText: { fontSize: 12, fontWeight: '600', color: c.soft },
  replyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  replyBannerText: { flex: 1, fontSize: 12, color: c.soft },
  sheetComposer: {
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: c.line,
  },
  sheetEmojiRow: { gap: 8, paddingVertical: 2 },
  sheetEmojiBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.quiet,
  },
  sheetEmoji: { fontSize: 20 },
  sheetInputRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  sheetInput: {
    flex: 1,
    minHeight: 46,
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.lg,
    backgroundColor: c.quiet,
    color: c.text,
    ...Typography.body,
  },
  sheetSend: {
    width: 46,
    height: 46,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
