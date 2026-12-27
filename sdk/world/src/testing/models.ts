import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { ModelHow } from '../api.ts';
import { pieceOf } from '../model.ts';

/** A model of the game, from its folder: what of it can be touched, with nothing to be seen. */
export async function modelOf(folder: string, file: string, how?: ModelHow) {
  for (const at of [folder, path.join(folder, 'public')]) {
    const bytes = await readFile(path.join(at, file)).catch(() => null);
    if (bytes) return pieceOf(file, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, how);
  }
  throw new Error(`There is no ${file} in ${folder}, nor in its folder public.`);
}
