import { GROVE } from '../links.ts';
import { useEffect, useRef, useState } from 'react';
import { useAsset } from '../asset.ts';
import { useCalm, useNear, useOnScreen } from '../ui/near.ts';

/** What arrives on which active day, from the game's own list. */
const MILESTONES: [day: number, what: string][] = [
  [0, 'Bare ground'], [1, 'First grass'], [7, 'Meadow sprouts'], [14, 'Wildflowers'], [20, 'A bluebird builds a nest'], [30, 'A second glade'],
  [45, 'Butterflies and bees'], [60, 'Songbirds'], [70, 'Frogs'], [90, 'Chipmunks and rabbits'], [110, 'Fish schools'], [130, 'Ducks and lilies'],
  [145, 'The salmon run'], [160, 'A bear'], [180, 'Mountain goats'], [200, 'Deer'], [260, 'An eagle'], [300, 'Elk'], [320, 'Young animals'],
  [340, 'Geese'], [365, 'The ancient grove'],
];
export const arrivalOn = (day: number) => MILESTONES.findLast(([from]) => day >= from)![1];

/** How fast the days pass in the recording: slowly at first, then faster. */
const SECONDS = 14.6;
const PACE: [share: number, day: number][] = [[0, 0], [0.05, 0], [0.13, 3], [0.29, 30], [0.45, 75], [0.68, 180], [0.92, 365], [1, 365]];
/** Reads one column of the table above at a value of the other. */
const along = (value: number, from: 0 | 1, to: 0 | 1) => {
  const i = Math.max(1, PACE.findIndex((stop) => value <= stop[from]));
  const [low, high] = [PACE[i - 1], PACE[i]];
  return high[from] === low[from] ? low[to] : low[to] + (high[to] - low[to]) * (value - low[from]) / (high[from] - low[from]);
};
export const dayAt = (seconds: number) => Math.round(along(Math.min(seconds / SECONDS, 1), 0, 1));
export const secondsAt = (day: number) => along(day, 1, 0) * SECONDS;
/** The day on the still picture that shows before the film plays. */
const POSTER_DAY = 365;

/** A year of commits as a film. Play it, or drag through the days. */
export function GroveStage() {
  const stage = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const asset = useAsset();
  const near = useNear(stage);
  const seen = useOnScreen(stage, 0.55);
  const calm = useCalm();
  const slider = useRef<HTMLInputElement>(null);
  const dayText = useRef<HTMLSpanElement>(null);
  const arrivalText = useRef<HTMLElement>(null);
  const [playing, setPlaying] = useState(false);
  const touched = useRef(false);

  const play = () => {
    const video = film.current!;
    if (video.currentTime > SECONDS - 0.2) video.currentTime = 0;
    void video.play().catch(() => {});
  };
  useEffect(() => {
    if (seen && near && !calm && !touched.current) { touched.current = true; play(); }
    if (!seen) film.current?.pause();
  }, [calm, near, seen]);

  // Written straight to the page. A React update on every frame would hold up a click on a link.
  const show = (day: number) => {
    slider.current!.value = String(day);
    slider.current!.setAttribute('aria-valuetext', `Day ${day}. ${arrivalOn(day)}`);
    dayText.current!.textContent = `Day ${day}`;
    arrivalText.current!.textContent = arrivalOn(day);
  };
  useEffect(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(function follow() {
      show(dayAt(film.current!.currentTime));
      frame = requestAnimationFrame(follow);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const drag = (to: number) => {
    const video = film.current!;
    touched.current = true;
    video.pause();
    video.currentTime = Math.min(secondsAt(to), SECONDS - 0.06);
    show(to);
  };

  return (
    <div className="stage grove" ref={stage}>
      <p className="arrival"><span ref={dayText}>Day {POSTER_DAY}</span><b ref={arrivalText}>{arrivalOn(POSTER_DAY)}</b></p>
      <video ref={film} muted playsInline preload={near ? 'auto' : 'none'} poster={asset('media/grove-year.webp')} width={960} height={540}
        src={near ? asset('media/grove-year.mp4') : undefined} aria-label="A valley with a waterfall and a pond. Over a year, grass, flowers, an oak and animals fill the bare ground."
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <div className="controls">
        <button type="button" className="play" onClick={() => { touched.current = true; if (playing) film.current!.pause(); else play(); }}>
          {playing ? 'Pause' : 'Play the year'}
        </button>
        <label className="dial">
          <span>Days with a commit</span>
          <input ref={slider} type="range" min={0} max={365} defaultValue={POSTER_DAY} aria-label="Active days" aria-valuetext={`Day ${POSTER_DAY}. ${arrivalOn(POSTER_DAY)}`}
            onInput={(event) => drag(Number(event.currentTarget.value))} />
        </label>
        <p className="tally">Recorded from the game. <a href={GROVE.days}>What arrives when</a></p>
      </div>
    </div>
  );
}
