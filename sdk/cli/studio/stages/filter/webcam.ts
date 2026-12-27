import { store } from '../../store.ts';

/** The camera of this computer, one for all the phones that look through it, and off again with the last of them. */
export const webcam = store<{ state: 'off' | 'asks' | 'on' | 'no'; video: HTMLVideoElement | null }>({ state: 'off', video: null });
let looking = 0;

async function open(): Promise<void> {
  webcam.set({ state: 'asks' });
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 960 }, facingMode: 'user' }, audio: false });
    const stop = () => stream.getTracks().forEach((track) => track.stop());
    if (!looking) return stop();
    const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, srcObject: stream });
    await video.play();
    if (!looking) return stop();
    webcam.set({ state: 'on', video });
  } catch {
    webcam.set({ state: looking ? 'no' : 'off', video: null });
  }
}

/** Returns how to let go of it. */
export function lookThrough(): () => void {
  if (!looking++) void open();
  return () => {
    if (--looking) return;
    const { video } = webcam.get();
    (video?.srcObject as MediaStream | null)?.getTracks().forEach((track) => track.stop());
    webcam.set({ state: 'off', video: null });
  };
}
