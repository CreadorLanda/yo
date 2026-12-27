/** What a message of an import can be (#771). Apart from pack.ts, which brings the ciphers along. */
export const FILE_KINDS = ['image', 'video', 'audio', 'gif', 'sticker', 'document', 'contact', 'media'] as const;
/** The order is what is stored: only add at the end. */
export const ROW_KINDS = ['text', 'system', 'deleted', ...FILE_KINDS] as const;
export type RowKind = (typeof ROW_KINDS)[number];
