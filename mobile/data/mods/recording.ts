import { useSyncExternalStore } from 'react';

/** A mod asked for a recording. The sheet that makes it is the app's (components/mods/record-sheet.tsx). */
export type Recorded = { uri: string; seconds: number };
export type RecordingAsked = { name: string; seconds: number; done: (it: Recorded | null) => void };

let asked: RecordingAsked | null = null;
const ears = new Set<() => void>();
const tell = () => ears.forEach((f) => f());

export function askRecording(name: string, seconds: number): Promise<Recorded | null> {
  if (asked) return Promise.resolve(null);
  return new Promise((done) => {
    asked = {
      name,
      seconds,
      done: (it) => {
        asked = null;
        tell();
        done(it);
      },
    };
    tell();
  });
}
export const useRecordingAsked = (): RecordingAsked | null =>
  useSyncExternalStore(
    (f) => {
      ears.add(f);
      return () => void ears.delete(f);
    },
    () => asked,
    () => asked,
  );
