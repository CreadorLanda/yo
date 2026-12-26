import { useCallback, useEffect, useState } from 'react';

/**
 * Stand-in for `react-native-vision-camera` in the browser.
 *
 * VisionCamera is built on Nitro Modules, which reaches into `react-native`
 * internals that do not exist under `react-native-web` and throw at import
 * time. There the camera is `components/lens/lens-camera.web.tsx`, and all that is
 * taken from here is whether the browser gives it.
 */
const asks = (name: 'camera' | 'microphone', wanted: MediaStreamConstraints) =>
  function usePermission() {
    const [hasPermission, setHas] = useState(false);
    useEffect(() => {
      let on = true;
      // Not every browser says beforehand, and then it is asked for when it is wanted.
      navigator.permissions?.query({ name: name as PermissionName }).then((p) => on && setHas(p.state === 'granted'), () => {});
      return () => {
        on = false;
      };
    }, []);
    const requestPermission = useCallback(async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia(wanted);
        stream.getTracks().forEach((track) => track.stop());
        setHas(true);
        return true;
      } catch {
        return false;
      }
    }, []);
    return { hasPermission, requestPermission };
  };

export const useCameraPermission = asks('camera', { video: true });
export const useMicrophonePermission = asks('microphone', { audio: true });

// What only a phone draws with, for whatever still names it.
export const Camera = () => null;
export const useCamera = () => undefined;
export const useCameraDevice = () => undefined;
export const usePhotoOutput = () => undefined;
export const useVideoOutput = () => undefined;
