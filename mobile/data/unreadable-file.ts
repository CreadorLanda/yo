/** A file that was to be sent and cannot be read, which no network brings back. */
export class UnreadableFile extends Error {
  constructor(readonly cause?: unknown) {
    super('unreadable_file');
    this.name = 'UnreadableFile';
  }
}
