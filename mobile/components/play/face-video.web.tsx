import { useEffect, useRef } from 'react';

import type { FaceMedia } from '@/data/play-media';

export function FaceVideo({ face, mirror }: { face: FaceMedia; mirror: boolean }) {
  const el = useRef<HTMLVideoElement>(null);
  const track = face.video;
  useEffect(() => {
    const node = el.current;
    if (!node || !track) return;
    track.attach(node);
    return () => {
      track.detach(node);
    };
  }, [track]);
  return (
    <video
      ref={el}
      autoPlay
      playsInline
      muted
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        transform: mirror ? 'scaleX(-1)' : undefined,
      }}
    />
  );
}
