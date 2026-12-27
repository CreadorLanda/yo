import { existsSync } from 'node:fs';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import type { Asked } from './check-worker.ts';
import type { Package } from './files.ts';
import { DIST, VENDOR } from './places.ts';
import type { Formats, Kind, Report } from './types.ts';

/** What the server would say of a package, said here. It is started when it is first asked something. */
export class Checker {
  private worker: Worker | null = null;
  private n = 0;
  private readonly waiting = new Map<number, { yes(v: never): void; no(e: Error): void }>();
  private known: Promise<Formats> | null = null;

  private ask<T>(asked: Omit<Extract<Asked, { what: 'check' }>, 'id'> | { what: 'formats' }): Promise<T> {
    this.worker ??= this.start();
    return new Promise<T>((yes, no) => {
      this.waiting.set(++this.n, { yes, no });
      this.worker!.postMessage({ ...asked, id: this.n });
    });
  }
  private start(): Worker {
    if (!existsSync(path.join(VENDOR, 'check.wasm'))) throw new Error(`The check is missing from ${VENDOR}. Run server/cmd/creations-wasm/build.sh`);
    const worker = new Worker(path.join(DIST, 'check-worker.mjs'), { workerData: { vendor: VENDOR, lens: path.join(DIST, 'studio/lens') } });
    // It must not keep a command from ending that has nothing left to ask.
    worker.unref();
    worker.on('message', ({ id, answer }: { id: number; answer: { error?: string } }) => {
      const it = this.waiting.get(id);
      this.waiting.delete(id);
      if (!this.waiting.size) worker.unref();
      if (answer.error) it?.no(new Error(answer.error));
      else it?.yes(answer as never);
    });
    worker.on('error', (e) => {
      this.worker = null;
      for (const it of this.waiting.values()) it.no(e);
      this.waiting.clear();
    });
    return worker;
  }

  /** `public`: it is about to go to the gallery, where less is allowed than among testers. `team`: the ids of the team may be used. */
  check(kind: Kind | null, files: Package, how: { team?: boolean; public?: boolean } = {}): Promise<Report> {
    const given = [...files.values()].map(({ path: name, size, sha256, from, read }) => ({
      path: name,
      size,
      sha256,
      ...(from ? { from } : { data: read() }),
    }));
    const answer = this.ask<Report>({ what: 'check', kind, files: given, how });
    this.worker?.ref();
    return answer;
  }
  formats(): Promise<Formats> {
    this.known ??= this.ask<Formats>({ what: 'formats' });
    this.worker?.ref();
    return this.known;
  }
  async close(): Promise<void> {
    await this.worker?.terminate();
    this.worker = null;
  }
}
