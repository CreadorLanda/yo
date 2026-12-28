import { AppState, Platform } from 'react-native';

import { deleteMessage, sendMessage as apiSendMessage, type MessageDTO } from '@/data/api/messages';
import { encodeMediaContent, uploadEncryptedMedia } from '@/data/api/media';
import { withQuoted } from '@/data/quoted';
import { bodyCaption, type MediaJob } from '@/data/outbox-media';
import { forgetOutboxFile, isGone, keepForOutbox, whereNow } from '@/data/outbox-files';
import { getGroup } from '@/data/api/groups';
import { deliverToBots } from '@/data/bot-delivery';
import { scheduleOfBody } from '@/data/event-time';
import { exportWear } from '@/data/lens/bake';
import { addLinkCard, withReadyCard } from '@/data/link-card';
import { textOfBody } from '@/data/link-preview';
import { ApiError } from '@/data/api/client';
import { getCachedChat, hydrateChats } from '@/data/chat-store';
import {
  E2EEUnavailable,
  encryptForGroup,
  encryptForPeerOrFail,
  forgetIdentityChecks,
  ensureKeysPublished,
  groupEpoch,
  invalidateGroupEpoch,
} from '@/data/crypto';
import {
  changeJob,
  deletePendingSend,
  insertPendingMessage,
  listChatsWithPendingSends,
  listPendingSends,
  markSendGivenUp,
  markSendSucceeded,
  recordSendAttemptFailed,
  saveUploadedMedia,
  resetFailedSend,
  senderOfServerMessage,
  type NewPendingSend,
  type PendingSend,
} from '@/data/db/messages';
import { isDefinitiveFailure, nextToSend, retryDelayMs } from '@/data/outbox-policy';
import { stepTaken } from '@/data/guide-store';
import { uploadOnce } from '@/data/shared-upload';
import { onRealtimeOpen } from '@/data/realtime-keeper';
import { showToast } from '@/data/toast-store';
import { UnreadableFile } from '@/data/unreadable-file';
import { FILM_BPS } from '@/data/video-compress';
import { t } from '@/i18n';

/**
 * The offline outbox for chat messages.
 *
 * The chat screen used to hold a queued send only in React state: write a
 * message with no connection, close the app, and it was gone — never
 * failed, never pending, just never written anywhere durable. Every send now
 * goes through `queueTextMessage`, which persists first and lets the network
 * happen after, on this module's own schedule rather than the component's —
 * a queued message has to keep trying after the screen that sent it unmounts.
 *
 * Encryption happens here, at the moment of actual send, not at queue time:
 * sealing early would spend a Double Ratchet step on a message that might
 * never go out, and a retry would then have to spend another one just to
 * try again.
 */

/** What a subscriber needs to reconcile one optimistic bubble — the id it
 * was rendered under, and either the confirmed message or the new status. */
export type OutboxEvent =
  | { messageId: string; outcome: 'sent'; dto: MessageDTO; uploaded?: MediaJob['uploaded'] }
  /** A video was given its filter, and is another file from here on. */
  | { messageId: string; outcome: 'worn'; job: MediaJob }
  | { messageId: string; outcome: 'gave_up' }
  /** Deleted by the person while it was on its way. */
  | { messageId: string; outcome: 'discarded' }
  | { messageId: string; outcome: 'retry'; attempts: number };

const draining = new Set<string>();
/** Asked to drain while already draining: something may have been added late. */
const drainAgain = new Set<string>();
/**
 * Sends that could not be written to disk. The web client has no database, and
 * a phone's can fail to open: the message goes out from memory instead, which
 * only loses it if the app closes first. It used to stay on a clock for ever.
 */
const unsaved = new Map<string, PendingSend>();
/** The message each chat is sending right now. */
const inFlight = new Map<string, string>();
/** Deleted while in flight. The send checks here when it lands. */
const discarded = new Set<string>();
const retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
const listeners = new Map<string, Set<(event: OutboxEvent) => void>>();

/** Notify a chat's subscribers that its queue changed — a send landed, or
 * failed, or gave up. */
function emit(chatId: string, event: OutboxEvent) {
  listeners.get(chatId)?.forEach((l) => l(event));
}

/**
 * Subscribe to a chat's outbox. Fires after every send attempt for that
 * chat resolves, so the screen can reconcile its optimistic bubble without
 * polling or re-reading the whole cache.
 */
export function subscribeOutbox(
  chatId: string,
  listener: (event: OutboxEvent) => void,
): () => void {
  let set = listeners.get(chatId);
  if (!set) {
    set = new Set();
    listeners.set(chatId, set);
  }
  set.add(listener);
  return () => {
    set!.delete(listener);
    if (set!.size === 0) listeners.delete(chatId);
  };
}

async function enqueue(input: Omit<NewPendingSend, 'createdAt'>): Promise<void> {
  const row: NewPendingSend = { ...input, createdAt: new Date().toISOString() };
  try {
    await insertPendingMessage(row);
  } catch (err) {
    if (Platform.OS !== 'web') console.warn('[outbox] not saved to disk, sending from memory:', err);
    unsaved.set(row.id, {
      id: row.id,
      chatId: row.chatId,
      senderId: row.senderId,
      text: row.text,
      replyToId: row.replyToId,
      createdAt: row.createdAt,
      messageType: row.messageType ?? 'text',
      mediaIds: row.mediaIds,
      job: row.job ?? null,
      attempts: 0,
      status: 'sending',
    });
  }
  void drainOutbox(row.chatId);
}

const replyId = (id?: number) => (id != null ? String(id) : null);

/**
 * Queue a text message for sending. The optimistic bubble the caller already
 * rendered is the only feedback until the outbox reports back through
 * `subscribeOutbox`. Resolves once the message is safely queued, for a caller
 * that may be stopped right after (a reply typed in a notification).
 */
export function queueTextMessage(input: {
  id: string;
  chatId: string;
  senderId: string;
  text: string;
  replyToId?: number;
}): Promise<void> {
  return enqueue({ ...input, replyToId: replyId(input.replyToId) });
}

/**
 * Queue a sticker, place, contact, poll or event: a message whose whole content
 * is its body. They used to go straight to the network, so one sent with no
 * connection failed and was gone once the chat was closed.
 */
export function queueAttachment(input: {
  id: string;
  chatId: string;
  senderId: string;
  messageType: string;
  body: string;
  mediaIds?: string[];
  replyToId?: number;
}): Promise<void> {
  const { body, replyToId, ...rest } = input;
  return enqueue({ ...rest, text: body, replyToId: replyId(replyToId) });
}

/**
 * Queue a photo, video, voice note or document. Like a text it is written to
 * disk first and sent on the outbox's own schedule, so it still goes out when
 * the person leaves the chat or closes the app. The file is copied into the
 * app's storage here, before anything else can happen to the original.
 */
export function queueMediaMessage(input: {
  id: string;
  chatId: string;
  senderId: string;
  job: MediaJob;
  replyToId?: number;
}): Promise<void> {
  const job: MediaJob = { ...input.job, uri: keepForOutbox(input.job.uri, input.id) };
  return enqueue({ ...input, text: job.caption, messageType: job.kind, job, replyToId: replyId(input.replyToId) });
}

/** Resolve a chat's identity from the in-memory chat list — no fetch, so a
 * cold drain while offline fails fast instead of stalling on a request that
 * cannot succeed anyway. */
export async function encryptForChat(chatId: string, text: string): Promise<string> {
  // A reply from a notification can run before anything read the list.
  if (!getCachedChat(chatId)) await hydrateChats();
  const chat = getCachedChat(chatId);
  if (!chat) throw new E2EEUnavailable('peer_unknown');

  await ensureKeysPublished();

  if (chat.type === 'group') {
    const members = ((await getGroup(chatId)).members ?? []).map((m) => ({
      user_id: m.user_id,
      username: m.username,
    }));
    if (members.length === 0) throw new E2EEUnavailable('peer_unknown');
    const payload = await encryptForGroup(chatId, text, members, await groupEpoch(chatId));
    return payload;
  }

  if (!chat.peer_user_id) throw new E2EEUnavailable('peer_unknown');
  const payload = await encryptForPeerOrFail(chat.peer_user_id, text, {
    peerUsername: chat.peer_username,
  });
  return payload;
}

function scheduleRetry(chatId: string, attempts: number) {
  if (retryTimers.has(chatId)) return;
  const timer = setTimeout(() => {
    retryTimers.delete(chatId);
    void drainOutbox(chatId);
  }, retryDelayMs(attempts));
  retryTimers.set(chatId, timer);
}

/** Tried this often, a filter that does not go on a video never will. */
const WEAR_TRIES = 2;

/** A file that is there may not open this once. One that is not there is not waited for. */
const READ_TRIES = 3;
class FileGone extends UnreadableFile {}

/** It cannot be sent as it was seen, so it is not sent. */
class NotWorn extends Error {}

/** Gives a video its filter, once, however often it has to be sent. */
async function putOn({ id, chatId }: PendingSend, { wear, ...job }: MediaJob): Promise<MediaJob> {
  try {
    const made = await exportWear(job.uri, wear!, { bitRate: FILM_BPS });
    const done: MediaJob = { ...job, uri: keepForOutbox(made.uri, id), mimeType: 'video/mp4', width: made.width, height: made.height, durationMs: Math.round(made.durationMs) };
    // One that could not be written down is only here, and the caller has it.
    if (!unsaved.has(id)) await changeJob(id, { ...done, wear: undefined });
    if (done.uri !== job.uri) forgetOutboxFile(job.uri);
    emit(chatId, { messageId: id, outcome: 'worn', job: done });
    return done;
  } catch (e) {
    throw new NotWorn(e instanceof Error ? e.message : String(e));
  }
}

async function attemptSend(next: PendingSend): Promise<OutboxEvent> {
  let retriedEpoch = false;
  for (;;) {
    try {
      const replyTo = next.replyToId != null ? Number(next.replyToId) : undefined;
      let dto: MessageDTO;
      let uploaded: MediaJob['uploaded'];
      let storedBody: string | undefined;
      if (next.job && !next.job.uploaded) {
        next.job.uri = whereNow(next.job.uri);
        if (isGone(next.job.uri)) throw new FileGone();
      }
      if (next.job?.wear) next.job = await putOn(next, next.job);
      const job = next.job;
      if (job) {
        // Upload once. The key is made with the upload, so keep both: a
        // retry that uploaded again would need a new key and orphan the file.
        uploaded = job.uploaded;
        if (!uploaded) {
          const up = await uploadOnce(job.shared, () =>
            uploadEncryptedMedia({
              uri: job.uri,
              name: job.name,
              mimeType: job.mimeType,
              width: job.width,
              height: job.height,
              durationMs: job.durationMs,
            }),
          );
          uploaded = { id: up.object.id, url: up.object.url, sizeBytes: up.object.size_bytes, key: up.key };
          if (unsaved.has(next.id)) job.uploaded = uploaded;
          else await saveUploadedMedia(next.id, uploaded);
        }
        // The key travels inside the body, which is then encrypted for the chat.
        storedBody = withQuoted(
          encodeMediaContent(uploaded.url, bodyCaption(job), uploaded.key, {
            w: job.width,
            h: job.height,
            ms: job.durationMs,
            gif: job.gif,
          }),
          job.quoted,
        );
        const payload = await encryptForChat(next.chatId, storedBody);
        dto = await apiSendMessage(next.chatId, payload, job.kind, replyTo, job.viewLimit, {
          mediaIds: [uploaded.id],
          clientMsgId: next.id,
        });
      } else {
        // Its card may be ready by now: then it goes whole, and once.
        const body = withReadyCard(next.text);
        if (body !== next.text) storedBody = body;
        const payload = await encryptForChat(next.chatId, body);
        dto = await apiSendMessage(next.chatId, payload, next.messageType || 'text', replyTo, undefined, {
          clientMsgId: next.id,
          ...(next.mediaIds?.length ? { mediaIds: next.mediaIds } : {}),
          // The server reads none of an event (#336), only when it is.
          ...(next.messageType === 'event' ? { event: scheduleOfBody(next.text) } : {}),
        });
      }
      if (discarded.delete(next.id)) {
        // Deleted while the request was out: it was never meant to arrive.
        if (job) forgetOutboxFile(job.uri);
        await deleteMessage(next.chatId, Number(dto.id)).catch(() => {});
        return { messageId: next.id, outcome: 'discarded' };
      }
      if (!unsaved.delete(next.id)) await markSendSucceeded(next.id, dto, storedBody);
      if (job) forgetOutboxFile(job.uri);
      if (!job && (next.messageType || 'text') === 'text' && getCachedChat(next.chatId)?.type === 'group') {
        // Bots in privacy mode only see what is addressed to them (#322).
        // After the send, and not awaited: a bot must never hold up or fail
        // the person's message.
        void (async () => {
          const replyToSenderId = replyTo != null ? await senderOfServerMessage(replyTo) : null;
          await deliverToBots({
            chatId: next.chatId,
            // A bot gets the words, not the card the sender's phone built.
            text: textOfBody(next.text),
            messageId: Number(dto.id),
            replyToId: replyTo,
            replyToSenderId,
          });
        })();
      }
      // Not awaited: the next message does not wait for this one's page.
      if (!job && !storedBody) void addLinkCard(next.chatId, Number(dto.id), next.text, encryptForChat);
      stepTaken('message');
      return { messageId: next.id, outcome: 'sent', dto, uploaded };
    } catch (err) {
      const staleEpoch = getCachedChat(next.chatId)?.type === 'group' &&
        err instanceof ApiError &&
        (err.code === 'stale_group_epoch' || err.code === 'stale_key_epoch');
      if (staleEpoch && !retriedEpoch) {
        retriedEpoch = true;
        invalidateGroupEpoch(next.chatId);
        continue;
      }
      return recordFailure(next, err);
    }
  }
}

async function recordFailure(next: PendingSend, err: unknown): Promise<OutboxEvent> {
  if (discarded.delete(next.id)) {
    if (next.job) forgetOutboxFile(next.job.uri);
    return { messageId: next.id, outcome: 'discarded' };
  }
  const inMemory = unsaved.get(next.id);
  const attempts = inMemory ? (inMemory.attempts += 1) : await recordSendAttemptFailed(next.id, String(err));
  const unworn = err instanceof NotWorn && attempts >= WEAR_TRIES;
  if (unworn) showToast(err.message, 'error', 4200);
  // It used to be tried for ever, with everything written after it behind it (#814).
  const unread = err instanceof FileGone || (err instanceof UnreadableFile && attempts >= READ_TRIES);
  if (unread) showToast(t('chat.file_gone'), 'error', 4200);
  if (unworn || unread || isDefinitiveFailure(err)) {
    if (inMemory) inMemory.status = 'failed';
    else await markSendGivenUp(next.id);
    return { messageId: next.id, outcome: 'gave_up' };
  }
  return { messageId: next.id, outcome: 'retry', attempts };
}

/** What a chat still has to send, oldest first: on disk, then in memory. */
async function waiting(chatId: string): Promise<PendingSend[]> {
  const saved = await listPendingSends(chatId).catch(() => []);
  return [...saved, ...[...unsaved.values()].filter((p) => p.chatId === chatId)];
}

/**
 * Drain one chat's queue, oldest message first. Ordering is the point: two
 * messages sent offline have to arrive in the order they were written, so
 * the next one never starts until the current one either lands or gives up.
 * One that gave up is passed over, so it never blocks the rest (#364).
 *
 * A concurrent call for the same chat joins the loop already running, which
 * looks once more before it ends.
 */
export async function drainOutbox(chatId: string): Promise<void> {
  if (draining.has(chatId)) {
    drainAgain.add(chatId);
    return;
  }
  draining.add(chatId);
  try {
    for (;;) {
      const next = nextToSend(await waiting(chatId));
      if (!next) {
        if (drainAgain.delete(chatId)) continue;
        break;
      }

      inFlight.set(chatId, next.id);
      const event = await attemptSend(next).finally(() => inFlight.delete(chatId));
      emit(chatId, event);
      // Everything but a retry is settled, so the next one goes. Stopping at
      // one that gave up left what was written after it waiting for something
      // else to start the queue again.
      if (event.outcome !== 'retry') continue;
      scheduleRetry(chatId, event.attempts);
      break;
    }
  } finally {
    draining.delete(chatId);
    drainAgain.delete(chatId);
  }
}

/**
 * Delete a message that has not been sent. Hiding it on screen was not enough:
 * it stayed queued, so it still went out, or came back on the next open.
 */
export async function discardSend(chatId: string, messageId: string): Promise<void> {
  // One on its way still needs its file, and drops it itself when it lands.
  const sending = inFlight.get(chatId) === messageId;
  if (sending) discarded.add(messageId);
  const inMemory = unsaved.get(messageId);
  unsaved.delete(messageId);
  const job = inMemory ? inMemory.job : await deletePendingSend(messageId);
  if (job && !sending) forgetOutboxFile(job.uri);
}

/** Re-arm a message that gave up and re-enter the automatic queue. */
export function retrySend(chatId: string, messageId: string): void {
  const inMemory = unsaved.get(messageId);
  if (inMemory) {
    inMemory.status = 'sending';
    inMemory.attempts = 0;
    void drainOutbox(chatId);
    return;
  }
  void resetFailedSend(messageId)
    .then(() => drainOutbox(chatId))
    .catch(() => {});
}

/** Signed out: what waits in memory belongs to the account that left. */
export function resetOutbox(): void {
  unsaved.clear();
  for (const timer of retryTimers.values()) clearTimeout(timer);
  retryTimers.clear();
}

let bootstrapped = false;

/**
 * Resume every chat that still has queued sends, and again whenever the app
 * comes back to the foreground. Call once per session, after login — a
 * queued message is exactly the "closed the app" case this exists for, so
 * app launch has to be a trigger, not just reopening the one chat.
 */
export function ensureOutboxRunning(): void {
  if (bootstrapped) return;
  bootstrapped = true;

  const drainAll = () => {
    for (const p of [...unsaved.values()]) void drainOutbox(p.chatId);
    // Without a local database (the web client) that is all there is.
    void listChatsWithPendingSends()
      .then((ids) => {
        for (const id of ids) void drainOutbox(id);
      })
      .catch(() => {});
  };

  drainAll();
  AppState.addEventListener('change', (state) => {
    if (state === 'active') drainAll();
  });
  // The socket opening again is the app's own sign that the network is back,
  // so waiting messages go out then instead of at the end of their backoff.
  onRealtimeOpen(() => {
    // Whoever changed phones while the socket was closed is not known of here.
    forgetIdentityChecks();
    for (const timer of retryTimers.values()) clearTimeout(timer);
    retryTimers.clear();
    drainAll();
  });
}
