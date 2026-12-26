/** Of mobile/data/creations/seal.ts, only what others say of it: here nothing is sealed or opened, and the libraries that do it are not installed. */
export type Channel = 'public' | 'beta' | 'dev';
export type Seal = {
  id: string;
  kind: import('@/data/creations/model').Kind;
  release: string;
  build: string;
  channel: Channel;
  creator: string;
  hash: string;
  size: number;
  permissions: string[];
  network: string[];
  age: import('@/data/creations/model').Age;
  files: ReadonlyMap<string, { hash: string; size: number }>;
  sealedAt: number;
  expiresAt: number | null;
};
