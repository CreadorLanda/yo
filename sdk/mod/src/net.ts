/**
 * The hosts that `network` in zwo-mod.json names, over https, and no others. The app
 * makes the call: without cookies, and without saying who the person is.
 */
import { ask } from './runtime/app';

export type Request = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  headers?: Record<string, string>;
  /** Text. For JSON, `json` is easier. */
  body?: string;
  json?: unknown;
  /** Added to the address: `{ q: 'Luanda' }` gives `?q=Luanda`. */
  query?: Record<string, string | number | boolean>;
};
export type Answer = {
  readonly status: number;
  /** From 200 to 299. */
  readonly ok: boolean;
  readonly headers: Record<string, string>;
  text(): Promise<string>;
  json<T = unknown>(): Promise<T>;
};

/** Up to 1 MB for each answer, and 30 a minute. Fails with a `ZwoError` when there is no network. */
export async function fetch(url: string, { method = 'GET', headers = {}, body, json, query }: Request = {}): Promise<Answer> {
  const more = Object.entries(query ?? {}).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  const at = more.length ? `${url}${url.includes('?') ? '&' : '?'}${more.join('&')}` : url;
  const got = await ask<{ status: number; headers: Record<string, string>; text: string }>('net', {
    url: at,
    method,
    headers: json === undefined ? headers : { 'Content-Type': 'application/json', ...headers },
    body: json === undefined ? body : JSON.stringify(json),
  });
  return {
    status: got.status,
    ok: got.status >= 200 && got.status < 300,
    headers: got.headers,
    text: async () => got.text,
    json: async <T>() => JSON.parse(got.text) as T,
  };
}
