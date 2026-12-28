import { useEffect, useRef, useState } from 'react';
import { useAsset } from '../asset.ts';
import { useCalm, useOnScreen } from '../ui/near.ts';

/** Where each part of the film starts, in seconds, and what it shows. */
export const CHAPTERS: [at: number, name: string, shows: string][] = [
  [0, 'The valley', 'Deer graze by a pond in evening light. The camera pulls back to the whole valley, with a waterfall, a bear and an oak.'],
  [9, 'A year of commits', 'A counter runs from day 0 to day 365. Bare ground turns green, a tree grows, and the animals move in one after another.'],
  [32, 'How the animals decide', 'Cards show the hunger, thirst, fatigue and curiosity of the bear, the elk and the deer, and dots show the routes they have planned. Then an eagle dives for a fish and the herd bolts.'],
  [50, 'The animals', 'The bear catches a salmon. Salmon leap at the falls, goats butt heads, a fawn plays, chicks sit in their nest, ducklings follow their mother and an elk bugles.'],
  [85, 'Weather', 'Wind takes petals off a cherry tree. A thunderstorm rolls in and the bear heads for cover. A rainbow follows, and then snow settles on everything.'],
  [109, 'Night', 'An afternoon turns to night. The animals lie down to sleep, a white stag walks past under an aurora, and the bear gets up to fish.'],
  [132, 'The app', 'The field journal, the journal of rare sightings and the panel that connects a public GitHub repository.'],
];
export const FILM_LENGTH = '2:29';
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** The whole film, with a button for each part. */
export function GroveFilm() {
  const film = useRef<HTMLVideoElement>(null);
  const asset = useAsset();
  const calm = useCalm();
  const seen = useOnScreen(film, 0.5);
  const [part, setPart] = useState(-1);
  const started = useRef(false);

  // It starts by itself once, and stops when it's scrolled away.
  useEffect(() => {
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (seen && !calm && !saving && !started.current) { started.current = true; void film.current!.play().catch(() => {}); }
    if (!seen) film.current!.pause();
  }, [calm, seen]);

  const jump = (at: number) => {
    started.current = true;
    film.current!.currentTime = at;
    void film.current!.play().catch(() => {});
  };
  const follow = () => {
    const { currentTime } = film.current!;
    setPart(CHAPTERS.findLastIndex(([at]) => currentTime >= at));
  };

  return (
    <div className="stage film" id="film">
      <video ref={film} controls muted playsInline preload="none" poster={asset('media/grove-film.webp')} width={1920} height={1080}
        aria-label={`Commit Grove, a film of ${FILM_LENGTH} minutes without sound`} onTimeUpdate={follow} onSeeked={follow}>
        {/* The one-file build only carries the small version. */}
        {!globalThis.packed && <source src={asset('media/commit-grove.mp4')} type="video/mp4" media="(min-width: 721px)" />}
        <source src={asset('media/commit-grove-small.mp4')} type="video/mp4" />
      </video>
      <p className="shows" aria-hidden>{CHAPTERS[Math.max(part, 0)][2]}</p>
      <ol className="chapters" aria-label="Parts of the film">
        {CHAPTERS.map(([at, name], i) => (
          <li key={name}><button type="button" aria-current={part === i || undefined} onClick={() => jump(at)}><span>{clock(at)}</span> {name}</button></li>
        ))}
      </ol>
    </div>
  );
}

/** The same film for people who read it. */
export function FilmInWords() {
  return (
    <details className="words">
      <summary>What the film shows, in words</summary>
      <dl>{CHAPTERS.map(([at, name, shows]) => <div key={name}><dt>{clock(at)} {name}</dt><dd>{shows}</dd></div>)}</dl>
    </details>
  );
}
