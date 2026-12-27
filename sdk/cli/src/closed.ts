import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { VENDOR } from './places.ts';

/**
 * How the server hands out a file of a game: its headers and, for a page, what
 * runs before it. This is the code of the server itself
 * (server/internal/modules/webgames/closed), compiled to WebAssembly together
 * with the check, so the Studio does not have rules of its own.
 */
export type Asked = {
  /** Where the files are: host and path, `p1.localhost:4871/g/id/hash-rules/`. */
  dir: string;
  /** Who may show the page inside its own. */
  apps?: readonly string[];
  /** The sites that the manifest names. */
  network?: readonly string[];
  /** Tells what the game writes, what breaks in it and how it runs. */
  probe?: boolean;
  /** Scripts of the Studio's own, that run after those and before the game. */
  more?: readonly string[];
};
export type Handed = { rules: string; headers: Record<string, string>; html?: string };
export type Closed = (name: string, html: Uint8Array | null, asked: Asked) => Handed;

declare const Go: new () => { importObject: object; run(instance: object): Promise<void> };
declare const WebAssembly: { instantiate(bytes: Uint8Array, given: object): Promise<{ instance: object }> };
type Answers = { zwoPage?: (name: string, html: Uint8Array | null, asked: Asked) => string };

let begun: Promise<void> | null = null;
/** Puts the functions of the server's program on this thread. Once is enough. */
export function startRules(vendor = VENDOR): Promise<void> {
  begun ??= (async () => {
    const program = path.join(vendor, 'check.wasm');
    if (!existsSync(program)) throw new Error(`The rules of the server are missing from ${vendor}. Run server/cmd/creations-wasm/build.sh`);
    await import(pathToFileURL(path.join(vendor, 'wasm_exec.js')).href);
    const go = new Go();
    const { instance } = await WebAssembly.instantiate(readFileSync(program), go.importObject);
    void go.run(instance);
  })();
  return begun;
}

export async function closedPage(): Promise<Closed> {
  await startRules();
  return (name, html, asked) => {
    const answer = JSON.parse((globalThis as Answers).zwoPage!(name, html && new Uint8Array(html), asked)) as Handed & { error?: string };
    if (answer.error) throw new Error(answer.error);
    return answer;
  };
}

/** What makes a window inside a page, or hides one from the guard (creations/code.go). The server does not take a page with one written in it. */
export const INNER = /<(iframe|frame|frameset|object|embed|fencedframe|portal)\b|srcdoc|shadowroot/i;
export const isPage = (name: string): boolean => /\.html?$/i.test(name);
