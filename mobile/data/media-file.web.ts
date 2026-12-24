/**
 * A browser has no files to write: the bytes stay in memory, behind an
 * address the page can draw, until it is closed.
 */
export function savedMedia(_id: string, _ext: string): string | null {
  return null;
}

export function saveMedia(_id: string, _ext: string, bytes: Uint8Array, mime?: string): string {
  return URL.createObjectURL(new Blob([bytes as BlobPart], mime ? { type: mime } : undefined));
}
