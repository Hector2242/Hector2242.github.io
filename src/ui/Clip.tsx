import { useEffect, useRef, useState } from 'react';
import { useAsset } from '../asset.ts';
import { useCalm, useNear, useOnScreen } from './near.ts';

/** A short silent recording that plays while it's on screen, with a button to stop it. */
export function Clip({ name, caption }: { name: string; caption: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const asset = useAsset();
  const near = useNear(video);
  const seen = useOnScreen(video, 0.5);
  const calm = useCalm();
  const [playing, setPlaying] = useState(false);
  const stopped = useRef(false);
  useEffect(() => {
    if (seen && near && !calm && !stopped.current) void video.current!.play().catch(() => {});
    if (!seen) video.current?.pause();
  }, [calm, near, seen]);
  return (
    <figure className="figure clip">
      <div>
        <video ref={video} muted loop playsInline preload="none" width={960} height={960} poster={asset(`media/${name}.webp`)} src={near ? asset(`media/${name}.mp4`) : undefined}
          aria-label={caption} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      </div>
      <figcaption>
        <span>{caption}</span>
        <button type="button" onClick={() => {
          stopped.current = playing;
          if (playing) video.current!.pause();
          else void video.current!.play();
        }}>{playing ? 'Pause' : 'Play'}</button>
      </figcaption>
    </figure>
  );
}
