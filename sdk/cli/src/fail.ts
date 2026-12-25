/** What a command ends with, for whoever runs it in a script. */
export const EXIT = {
  ok: 0,
  /** The thing itself is wrong: a finding, a test that failed, a build that does not compile. */
  wrong: 1,
  /** It was asked for in a way that is not known. */
  misuse: 2,
  /** It needs an account, and this computer has none. */
  account: 3,
  /** The server could not be reached, or said no. */
  server: 4,
} as const;

/**
 * Something that went wrong and that a person can do something about: what
 * happened, why, and the next command to type. Anything else that is thrown is
 * a fault of ours, and is shown with where it came from.
 */
export class Fail extends Error {
  readonly why?: string;
  readonly next?: string;
  readonly code: number;
  /** For a machine that reads `--json`, which cannot go by words. */
  readonly id: string;
  constructor(id: string, what: string, { why, next, code = EXIT.wrong }: { why?: string; next?: string; code?: number } = {}) {
    super(what);
    this.id = id;
    this.why = why;
    this.next = next;
    this.code = code;
  }
}
