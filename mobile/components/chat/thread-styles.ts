import { StyleSheet } from 'react-native';

import { Radii, Spacing, Typography } from '@/constants/theme';

/**
 * How a conversation is laid out: its header, its messages and what is written
 * under them. One sheet for every kind of conversation, so they stay alike.
 */
export const threadStyles = StyleSheet.create({
  thread: { flex: 1 },
  headerFloat: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    // Above the thread, which is declared after it in the tree.
    zIndex: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingRight: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.xs,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  peer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  peerInfo: { flex: 1 },
  peerNameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  peerName: { ...Typography.bodyStrong, fontSize: 16 },
  peerStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  peerStatus: { ...Typography.caption },
  headerActions: { flexDirection: 'row', gap: 2 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnPressed: { opacity: 0.6 },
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
  senderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 3,
  },
  senderName: { ...Typography.label, flexShrink: 1 },
  senderFloat: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radii.pill },
  headOnPicture: { paddingHorizontal: 9, paddingTop: 5, paddingBottom: 5 },
  captionWrap: {
    paddingHorizontal: 9,
    paddingTop: 7,
    paddingBottom: 4,
  },
  timeUnder: { marginTop: 3 },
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
  composerCircle: { width: 44, height: 44, borderRadius: Radii.pill },
  composerCircleHit: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // The field: a pill that floats, its controls on the last line of text.
  composer: {
    flex: 1,
    borderRadius: Radii.xl,
    paddingHorizontal: 4,
    paddingVertical: 4,
    minHeight: 44,
  },
  composerField: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  composerInput: {
    flex: 1,
    minHeight: 36,
    maxHeight: 120,
    paddingTop: 7,
    paddingBottom: 7,
    paddingHorizontal: 8,
    ...Typography.body,
  },
  composerIcons: { flexDirection: 'row', gap: 2 },
  // Beside the way to the emojis, which does not move.
  composerIconsAway: { position: 'absolute', right: 38, bottom: 0 },
  composerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Lines the field's text up with where it is beside the circle.
  composerAttachIn: { marginRight: 14 },
  // The quotes being answered: three fit, more scroll, so the field stays put.
  replyBars: { marginBottom: 4, borderRadius: Radii.lg, overflow: 'hidden' },
  replyBarsList: { maxHeight: 168, flexGrow: 0 },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginBottom: 4,
    borderRadius: Radii.lg,
  },
  replyBarStripe: {
    width: 3,
    height: 34,
    borderRadius: Radii.pill,
    flexShrink: 0,
  },
  replyBarContent: { flex: 1, gap: 2 },
  replyBarName: { ...Typography.label },
  replyBarLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  replyBarText: { ...Typography.caption, flex: 1 },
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
  micWrap: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  endSlot: { position: 'absolute', width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The composer stays still under the finger: it dims, it does not bounce.
  sendBtnPressed: { opacity: 0.7 },
});
