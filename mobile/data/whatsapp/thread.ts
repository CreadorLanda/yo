import { mediaFileURL } from '@/data/api/media';
import type { ChatSearchFilter } from '@/data/chat-search';
import type { ImportedRow, ImportSearch, StoredImport } from '@/data/db/imports';
import { formatBytes } from '@/data/media-cache';
import { formatMsgTime, STICKER_BUBBLE_SIZE as STICKER } from '@/data/message-map';
import type { MediaAttachment, Message } from '@/data/mock';
import { t } from '@/i18n';

import type { FileInfo, RowKind } from './pack';

/**
 * Imported messages as the thread draws them (#771): the same bubbles, marked,
 * and in their own place in time among the ones sent here.
 */

export const importedId = (importId: string, seq: number) => `wa:${importId}:${seq}`;

/** Names a person of an import who has no Zwo account, for their face and colour. */
const personId = (importId: string, place: number) => `wa:${importId}:p${place}`;

export type Faces = (userId: string) => string | undefined;

const MISSING: Partial<Record<RowKind, Parameters<typeof t>[0]>> = {
  image: 'wa_import.missing_image',
  video: 'wa_import.missing_video',
  audio: 'wa_import.missing_audio',
  gif: 'wa_import.missing_gif',
  sticker: 'wa_import.missing_sticker',
  document: 'wa_import.missing_document',
  contact: 'wa_import.missing_contact',
  media: 'wa_import.missing_media',
};

export function toMessage(row: ImportedRow, imp: StoredImport, faces?: Faces): Message {
  const iso = new Date(row.at).toISOString();
  const person = imp.meta.people[row.sender];
  const base: Message = {
    id: importedId(row.importId, row.seq),
    text: row.text,
    fromMe: !!person?.me,
    timestamp: formatMsgTime(iso),
    sentAt: iso,
    imported: 'whatsapp',
  };
  if (row.kind === 'system' || !person) {
    return { ...base, text: '', fromMe: false, system: true, systemEvent: { kind: 'imported', text: row.text } };
  }
  const face = person.userId ? faces?.(person.userId) : undefined;
  const said: Message = {
    ...base,
    senderName: person.name,
    senderId: person.userId ?? personId(row.importId, row.sender),
    ...(face ? { senderAvatarUri: face } : {}),
    ...(row.edited ? { edited: true } : {}),
  };
  if (row.kind === 'deleted') return { ...said, deletedAt: iso };
  if (row.kind === 'text') return said;

  const where = row.info && (row.info.id ? mediaFileURL(row.info.id) : row.info.uri);
  if (!row.file || !row.info || !where) {
    // Left out of the export, still being read, or not in the copy.
    const note = row.file && row.fileState === 'waiting' ? t('wa_import.file_waiting') : t(MISSING[row.kind] ?? 'wa_import.missing_media');
    return { ...said, text: row.text, importNote: note };
  }
  return { ...said, ...drawn(row.kind, row.file, row.info, where) };
}

function drawn(kind: RowKind, file: string, info: FileInfo, uri: string): Partial<Message> {
  const key = info.key && info.nonce ? { key: info.key, nonce: info.nonce } : null;
  if (kind === 'sticker') {
    const tall = info.w && info.h ? info.h / info.w : 1;
    return {
      attachment: {
        kind: 'sticker',
        uri,
        key,
        width: tall > 1 ? Math.round(STICKER / tall) : STICKER,
        height: tall > 1 ? STICKER : Math.round(STICKER * tall),
      },
    };
  }
  // A GIF comes out of WhatsApp as a short video.
  const type: MediaAttachment['type'] | null =
    kind === 'audio' ? 'audio' : info.mime.startsWith('image/') ? 'image' : info.mime.startsWith('video/') ? 'video' : null;
  if (type) {
    return {
      media: {
        type,
        uri,
        key,
        mime: info.mime,
        sizeBytes: info.size,
        ...(info.w && info.h ? { width: info.w, height: info.h } : {}),
        ...(info.ms ? { durationSec: Math.max(1, Math.round(info.ms / 1000)) } : {}),
      },
    };
  }
  return {
    attachment: {
      kind: 'document',
      name: file,
      ext: file.split('.').pop() ?? '',
      sizeLabel: formatBytes(info.size),
      url: uri,
      key,
      mime: info.mime,
    },
  };
}

/** The line under the newest of them: what they are, and who sees them. */
export function endNotice(last: Message): Message {
  return { id: 'wa:end', text: '', fromMe: false, timestamp: last.timestamp, sentAt: last.sentAt, imported: 'whatsapp', system: true, systemEvent: { kind: 'imported_end' } };
}

const at = (m: Message) => (m.sentAt ? Date.parse(m.sentAt) : NaN);

/** Two lists, each already in order, into one. What has no time stays by its neighbour. */
export function mergeByTime(sent: Message[], imported: Message[]): Message[] {
  if (!imported.length) return sent;
  const out: Message[] = [];
  let i = 0;
  for (const m of sent) {
    const when = at(m);
    if (!Number.isNaN(when)) while (i < imported.length && at(imported[i]) <= when) out.push(imported[i++]);
    out.push(m);
  }
  while (i < imported.length) out.push(imported[i++]);
  return out;
}

/** Since when the thread has everything that was sent here: nothing imported from before that may show yet. */
export function loadedSince(sent: Message[], complete: boolean): number {
  if (complete) return -Infinity;
  for (const m of sent) {
    const when = at(m);
    if (!Number.isNaN(when)) return when;
  }
  return Infinity;
}

/** What a search in the chat asks of the imported part. Null: nothing there can match. */
export function importSearch(text: string, filter: ChatSearchFilter): ImportSearch | null {
  switch (filter) {
    case 'all':
      return text.trim() ? { text } : null;
    case 'media':
      return { text, kinds: ['image', 'video', 'gif', 'sticker'] };
    case 'audio':
      return { text, kinds: ['audio'] };
    case 'documents':
      return { text, kinds: ['document', 'contact'] };
    case 'links':
      return { text, links: true };
    default:
      // Nothing imported is unread, or can be starred.
      return null;
  }
}
