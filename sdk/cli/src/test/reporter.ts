/**
 * What `node --test` says, one line of JSON for each test, for whoever ran it
 * (mods.ts) to say it as `zwo test` does. It runs inside that program.
 */
type Data = {
  name: string;
  nesting: number;
  file?: string;
  skip?: unknown;
  details?: { duration_ms?: number; error?: { message?: string; cause?: { message?: string; stack?: string }; stack?: string } };
  message?: string;
};
export type Told = { how: 'passed' | 'failed' | 'skipped'; name: string; ms: number; message?: string; stack?: string } | { said: string };

export default async function* (events: AsyncIterable<{ type: string; data: Data }>): AsyncGenerator<string> {
  for await (const { type, data } of events) {
    let told: Told | null = null;
    if (type === 'test:pass' || type === 'test:fail') {
      const error = data.details?.error;
      const cause = error?.cause ?? error;
      told = {
        how: data.skip !== undefined && data.skip !== false ? 'skipped' : type === 'test:pass' ? 'passed' : 'failed',
        name: data.name,
        ms: data.details?.duration_ms ?? 0,
        ...(type === 'test:fail'
          ? { message: typeof cause === 'string' ? cause : cause?.message, stack: typeof cause === 'string' ? '' : cause?.stack }
          : {}),
      };
    } else if ((type === 'test:stdout' || type === 'test:stderr') && data.message) told = { said: data.message };
    if (told) yield `${JSON.stringify(told)}\n`;
  }
}
