import nacl from 'tweetnacl';

/**
 * Sealing a media file in pieces.
 *
 * A story video can be tens of megabytes. Sealing it in one go reads all of it
 * into memory, encrypts it in one JavaScript call (tweetnacl runs at a few MB/s
 * on a phone, so the UI freezes for seconds) and holds the ciphertext too. Done
 * in 1 MiB pieces it holds one piece at a time and hands the thread back
 * between them.
 *
 * Layout: a 24-byte base nonce, then each piece sealed on its own. A piece's
 * nonce is the base with its index and a "last piece" flag written into the
 * final five bytes, so pieces cannot be reordered, swapped between files or cut
 * short without opening failing. This module has no file access: the caller
 * passes a source and a sink, which keeps it testable and keeps expo-file-system
 * out of it.
 */

export const CHUNK_BYTES = 1024 * 1024;
const NONCE = nacl.secretbox.nonceLength;
const TAG = nacl.secretbox.overheadLength;

export type ByteSource = {
  size: number;
  /** The next `length` bytes, in order. */
  read(length: number): Uint8Array;
};
export type ByteSink = { write(bytes: Uint8Array): void };

const nextTurn = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** The base nonce with this piece's index and last-piece flag written in. */
function pieceNonce(base: Uint8Array, index: number, last: boolean): Uint8Array {
  const nonce = base.slice();
  new DataView(nonce.buffer, nonce.byteOffset, nonce.byteLength).setUint32(NONCE - 5, index);
  nonce[NONCE - 1] = last ? 1 : 0;
  return nonce;
}

export async function sealStream(
  src: ByteSource,
  sink: ByteSink,
  key: Uint8Array,
  chunk = CHUNK_BYTES,
  yieldTurn: () => Promise<void> = nextTurn,
): Promise<void> {
  const base = nacl.randomBytes(NONCE);
  sink.write(base);
  let done = 0;
  let index = 0;
  // An empty file still gets one (empty) piece, so it has a "last" to open.
  do {
    const length = Math.min(chunk, src.size - done);
    const last = done + length >= src.size;
    sink.write(nacl.secretbox(length > 0 ? src.read(length) : new Uint8Array(0), pieceNonce(base, index, last), key));
    done += length;
    index += 1;
    await yieldTurn();
  } while (done < src.size);
}

/** False when the key is wrong or any byte was changed, moved or cut off. */
export async function openStream(
  src: ByteSource,
  sink: ByteSink,
  key: Uint8Array,
  chunk = CHUNK_BYTES,
  yieldTurn: () => Promise<void> = nextTurn,
): Promise<boolean> {
  if (src.size < NONCE + TAG) return false;
  const base = src.read(NONCE);
  let remaining = src.size - NONCE;
  let index = 0;
  while (remaining > 0) {
    const take = Math.min(chunk + TAG, remaining);
    if (take < TAG) return false;
    const plain = nacl.secretbox.open(src.read(take), pieceNonce(base, index, take === remaining), key);
    if (!plain) return false;
    sink.write(plain);
    remaining -= take;
    index += 1;
    await yieldTurn();
  }
  return true;
}
