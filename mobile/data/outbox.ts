import { AppState } from 'react-native';

import { deleteMessage, sendMessage as apiSendMessage, type MessageDTO } from '@/data/api/messages';
import { encodeMediaContent, uploadEncryptedMedia } from '@/data/api/media';
import { bodyCaption, type MediaJob } from '@/data/outbox-media';
import { forgetOutboxFile, keepForOutbox } from '@/data/outbox-files';
import { getGroup } from '@/data/api/groups';
import { deliverToBots } from '@/data/bot-delivery';
import { exportWear } from '@/data/lens/bake';
import { textOfBody } from '@/data/link-preview';
import { ApiError } from '@/data/api/client';
import { getCachedChat } from '@/data/chat-store';
import {
  E2EEUnavailable,
  encryptForGroup,
  encryptForPeerOrFail,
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
  type PendingSend,
} from '@/data/db/messages';
import { isDefinitiveFailure, nextToSend, retryDelayMs } from '@/data/outbox-policy';
import { onRealtimeOpen } from '@/data/realtime-keeper';
import { showToast } from '@/data/toast-store';
import { FILM_BPS } from '@/data/video-compress';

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

/**
 * Queue a text message for sending. Returns immediately — the optimistic
 * bubble the caller already rendered is the only feedback until the outbox
 * reports back through `subscribeOutbox`.
 */
export function queueTextMessage(input: {
  id: string;
  chatId: string;
  senderId: string;
  text: string;
  replyToId?: number;
}): void {
  void insertPendingMessage({
    id: input.id,
    chatId: input.chatId,
    senderId: input.senderId,
    text: input.text,
    replyToId: input.replyToId != null ? String(input.replyToId) : null,
    createdAt: new Date().toISOString(),
  }).then(() => {
    void drainOutbox(input.chatId);
  });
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
}): void {
  const job: MediaJob = { ...input.job, uri: keepForOutbox(input.job.uri, input.id) };
  void insertPendingMessage({
    id: input.id,
    chatId: input.chatId,
    senderId: input.senderId,
    text: job.caption,
    messageType: job.kind,
    job,
    replyToId: input.replyToId != null ? String(input.replyToId) : null,
    createdAt: new Date().toISOString(),
  }).then(() => {
    void drainOutbox(input.chatId);
  });
}

/** Resolve a chat's identity from the in-memory chat list — no fetch, so a
 * cold drain while offline fails fast instead of stalling on a request that
 * cannot succeed anyway. */
export async function encryptForChat(chatId: string, text: string): Promise<string> {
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

/** It cannot be sent as it was seen, so it is not sent. */
class NotWorn extends Error {}

/** Gives a video its filter, once, however often it has to be sent. */
async function putOn({ id, chatId }: PendingSend, { wear, ...job }: MediaJob): Promise<MediaJob> {
  try {
    const made = await exportWear(job.uri, wear!, { bitRate: FILM_BPS });
    const done: MediaJob = { ...job, uri: keepForOutbox(made.uri, id), mimeType: 'video/mp4', width: made.width, height: made.height, durationMs: Math.round(made.durationMs) };
    await changeJob(id, { ...done, wear: undefined });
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
      if (next.job?.wear) next.job = await putOn(next, next.job);
      const job = next.job;
      if (job) {
        // Upload once. The key is made with the upload, so keep both: a
        // retry that uploaded again would need a new key and orphan the file.
        uploaded = job.uploaded;
        if (!uploaded) {
          const up = await uploadEncryptedMedia({
            uri: job.uri,
            name: job.name,
            mimeType: job.mimeType,
            width: job.width,
            height: job.height,
            durationMs: job.durationMs,
          });
          uploaded = { id: up.object.id, url: up.object.url, sizeBytes: up.object.size_bytes, key: up.key };
          await saveUploadedMedia(next.id, uploaded);
        }
        // The key travels inside the body, which is then encrypted for the chat.
        storedBody = encodeMediaContent(uploaded.url, bodyCaption(job), uploaded.key, {
          w: job.width,
          h: job.height,
          ms: job.durationMs,
          gif: job.gif,
        });
        const payload = await encryptForChat(next.chatId, storedBody);
        dto = await apiSendMessage(next.chatId, payload, job.kind, replyTo, job.viewLimit, {
          mediaIds: [uploaded.id],
          clientMsgId: next.id,
        });
      } else {
        const payload = await encryptForChat(next.chatId, next.text);
        dto = await apiSendMessage(next.chatId, payload, 'text', replyTo, undefined, {
          clientMsgId: next.id,
        });
      }
      if (discarded.delete(next.id)) {
        // Deleted while the request was out: it was never meant to arrive.
        if (job) forgetOutboxFile(job.uri);
        await deleteMessage(next.chatId, Number(dto.id)).catch(() => {});
        return { messageId: next.id, outcome: 'discarded' };
      }
      await markSendSucceeded(next.id, dto, storedBody);
      if (job) forgetOutboxFile(job.uri);
      if (!job && getCachedChat(next.chatId)?.type === 'group') {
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
  const attempts = await recordSendAttemptFailed(next.id, String(err));
  const unworn = err instanceof NotWorn && attempts >= WEAR_TRIES;
  if (unworn) showToast(err.message, 'error', 4200);
  if (unworn || isDefinitiveFailure(err)) {
    await markSendGivenUp(next.id);
    return { messageId: next.id, outcome: 'gave_up' };
  }
  return { messageId: next.id, outcome: 'retry', attempts };
}

/**
 * Drain one chat's queue, oldest message first. Ordering is the point: two
 * messages sent offline have to arrive in the order they were written, so
 * the next one never starts until the current one either lands or gives up.
 * One that gave up is passed over, so it never blocks the rest (#364).
 *
 * A concurrent call for the same chat is a no-op — the loop it would join
 * is already running.
 */
export async function drainOutbox(chatId: string): Promise<void> {
  if (draining.has(chatId)) return;
  draining.add(chatId);
  try {
    for (;;) {
      const next = nextToSend(await listPendingSends(chatId));
      if (!next) break;

      inFlight.set(chatId, next.id);
      const event = await attemptSend(next).finally(() => inFlight.delete(chatId));
      emit(chatId, event);
      if (event.outcome === 'sent' || event.outcome === 'discarded') continue;
      if (event.outcome === 'retry') scheduleRetry(chatId, event.attempts);
      break;
    }
  } finally {
    draining.delete(chatId);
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
  const job = await deletePendingSend(messageId);
  if (job && !sending) forgetOutboxFile(job.uri);
}

/** Re-arm a message that gave up and re-enter the automatic queue. */
export function retrySend(chatId: string, messageId: string): void {
  void resetFailedSend(messageId).then(() => {
    void drainOutbox(chatId);
  });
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
    // Without a local database (the web client) nothing can be waiting.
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
    for (const timer of retryTimers.values()) clearTimeout(timer);
    retryTimers.clear();
    drainAll();
  });
}
