import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useAsset } from '../asset.ts';
import { EMAIL, GITHUB, LINKEDIN, RESUME } from '../links.ts';
import { Link } from '../router.tsx';
import { THINGS, stillOf } from '../swarm/things.ts';
import { hasWebGL, useCalm, useOnScreen } from '../ui/near.ts';

const Swarm = lazy(() => import('../swarm/Swarm.tsx'));

/** For browsers without WebGL or scripts, and for people who asked for less motion: the same piece as a picture. In a wide window it stands on the right, so it's seen from there. */
function Picture() {
  const asset = useAsset();
  return (
    <picture>
      <source media="(min-width: 721px)" srcSet={asset(stillOf(THINGS[0], 'right'))} />
      <img src={asset(stillOf(THINGS[0]))} alt="" width={900} height={1080} />
    </picture>
  );
}

/** Milliseconds before a picture stands in for grains that are still loading. */
const PATIENCE = 1500;

export function Opening() {
  const opening = useRef<HTMLElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const asset = useAsset();
  const calm = useCalm();
  const seen = useOnScreen(opening, 0);
  const [works, setWorks] = useState<boolean>();
  const [drawn, setDrawn] = useState(false);
  const [met, setMet] = useState(false);
  useEffect(() => setWorks(hasWebGL()), []);
  const onReady = useCallback(() => setDrawn(true), []);
  const onMeet = useCallback(() => setMet(true), []);
  const onFail = useCallback(() => setWorks(false), []);
  const live = works && !calm;
  // On a slow connection a picture stands in, and the grains take its place without building it up again.
  const [late, setLate] = useState(false);
  const whole = useCallback(() => !!room.current?.querySelector('img'), []);
  useEffect(() => {
    if (!live || drawn) return;
    const timer = setTimeout(() => setLate(true), PATIENCE);
    return () => clearTimeout(timer);
  }, [live, drawn]);
  useEffect(() => {
    if (!late || !drawn) return;
    const timer = setTimeout(() => setLate(false), 500);
    return () => clearTimeout(timer);
  }, [late, drawn]);

  return (
    <section className="opening" ref={opening} data-drawn={drawn || undefined}>
      {live && <Suspense><Swarm room={room} words={words} whole={whole} seen={seen} onReady={onReady} onMeet={onMeet} onFail={onFail} /></Suspense>}
      <div className="room" ref={room}>
        {(works === false || calm || late) && <Picture />}
        <noscript><Picture /></noscript>
        {live && drawn && <p className="hint" data-met={met || undefined} aria-hidden><span>Move through it, or click</span><span>Touch it</span></p>}
      </div>
      <div className="words" ref={words}>
        <h1>I’m Hector, <span>a software engineer.</span></h1>
        <p>I build backend services, data tools and 3D software in C#, TypeScript and Python. Most of it has to work with something I can’t change: lab files with millions of rows, a closed-source app that updates without notice, two phones that disagree about the time.</p>
        <div className="actions">
          <a className="button" href={asset(RESUME)}>Read my résumé</a>
          <a className="button quiet" href={`mailto:${EMAIL}`}>Email me</a>
          <a href={GITHUB}>GitHub</a>
          <a href={LINKEDIN}>LinkedIn</a>
        </div>
      </div>
      <ul className="proof">
        <li><Link to="work/field-viewer"><b>Idaho National Laboratory</b> Software engineering intern, May to November 2026</Link></li>
        <li><Link to="work/achievement-customizer"><b>Achievement Customizer</b> Steam Deck plugin with 3,198 downloads, covered by PC Gamer</Link></li>
        <li><Link to="#about"><b>Boise State University</b> B.S. in Computer Science, December 2026. Ready to start full time</Link></li>
      </ul>
    </section>
  );
}
