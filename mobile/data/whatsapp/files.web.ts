import { api } from '@/data/api/client';
import type { MediaObject } from '@/data/api/media';

import type { Picked } from './files';
import { readSource, type ExportSource } from './source';
import { bytesOf } from './zip';

export type { Picked } from './files';

/** A browser keeps nothing: what was picked stays in memory until the page closes. */
const kept = new Map<string, { name: string; bytes: Uint8Array }[]>();

async function load(p: Picked) {
  const data = p.blob ? await p.blob.arrayBuffer() : await (await fetch(p.uri)).arrayBuffer();
  return { name: p.name, bytes: new Uint8Array(data) };
}

const source = (list: { name: string; bytes: Uint8Array }[]) =>
  readSource(list.map((f) => ({ name: f.name, bytes: bytesOf(f.bytes) })));

export async function openPicked(picked: Picked[]): Promise<ExportSource> {
  return source(await Promise.all(picked.map(load)));
}

/** The system hands no files to a page. */
export function holdsChatAt(_uri: string): boolean {
  return false;
}

export async function keepSource(id: string, picked: Picked[]): Promise<void> {
  kept.set(id, await Promise.all(picked.map(load)));
}

export async function openKept(id: string): Promise<ExportSource | null> {
  const list = kept.get(id);
  return list ? source(list) : null;
}

export async function dropSource(id: string): Promise<void> {
  kept.delete(id);
}

export async function dropFiles(id?: string): Promise<void> {
  if (id) kept.delete(id);
  else kept.clear();
}

export async function saveHere(_id: string, _name: string, bytes: Uint8Array, mime: string): Promise<string> {
  return URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
}

export async function uploadSealed(cipher: Uint8Array): Promise<string> {
  const form = new FormData();
  form.append('file', new Blob([cipher as BlobPart], { type: 'application/octet-stream' }), 'file.bin');
  return (await api.upload<MediaObject>('/api/media/upload', form)).id;
}

/** The media cache of a browser is in memory too: it fetches what is looked at. */
export function rememberOpened(_mediaId: string, _bytes: Uint8Array, _mime: string): void {}
