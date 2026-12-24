import type { Track } from 'livekit-client';

export async function startTableAudio(): Promise<void> {}
export async function stopTableAudio(): Promise<void> {}

/** A browser plays a track only through an element in the page. */
export function playRemoteAudio(track: Track): void {
  const el = track.attach();
  el.style.display = 'none';
  document.body.appendChild(el);
}

export function stopRemoteAudio(track: Track): void {
  track.detach().forEach((el) => el.remove());
}
