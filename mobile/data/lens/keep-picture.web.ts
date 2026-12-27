const kept = new Map<string, string>();

/** The same as `keep-picture.ts`, for as long as the page is open. */
export function keepPicture(name: string, bytes: () => Uint8Array): string {
  const had = kept.get(name);
  if (had) return had;
  const address = URL.createObjectURL(new Blob([bytes() as Uint8Array<ArrayBuffer>], { type: 'image/png' }));
  kept.set(name, address);
  return address;
}
