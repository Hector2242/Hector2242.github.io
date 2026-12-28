import { useEffect, useRef, useState } from 'react';
import { useCalm, useNear, useOnScreen } from '../ui/near.ts';
import { BADGE, FIRST, THEMES, type Theme, loadToast, mountToast } from './toast.ts';

/** The reveal turns the picture from 1,150 ms to 1,850 ms after an unlock. */
const SLOW_FROM_MS = 1100;
const FAIL_AT_MS = 1370;
const SLOW_UNTIL_MS = 1840;
const SLOW = 0.22;
/** Nearly still, so there is time to compare the two at the moment of failure. */
const CRAWL = 0.012;
const CRAWL_FOR_MS = 2600;

/** The bug: the same animation, attached to whatever sits inside the wrapper. */
const ON_THE_IMAGE = `
  .ac-reveal .ac-face { animation: none !important; }
  .ac-reveal .ac-face > * {
    backface-visibility: hidden;
    animation: ac-face-out-180 700ms cubic-bezier(0.45, 0, 0.2, 1) 1150ms both;
  }`;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * Resolves once an animation has played this far. Its own clock starts with the
 * first frame, so a slow device doesn't break the picture before the toast opens.
 */
const reaches = (animation: Animation, ms: number) => new Promise<void>((done) => {
  (function check() {
    const time = animation.currentTime;
    if (time === null || Number(time) >= ms || animation.playState === 'finished') done();
    else requestAnimationFrame(check);
  })();
});

const INTRO = 'This is the plugin’s own component running in the page, not a video.';

/** Two copies of the plugin's pop-up lose their picture at the same moment. Only one of them survives it. */
export function BugDemo() {
  const box = useRef<HTMLDivElement>(null);
  const hosts = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const near = useNear(box);
  const seen = useOnScreen(box, 0.7);
  const calm = useCalm();
  const [theme, setTheme] = useState<Theme>(FIRST);
  const [note, setNote] = useState(INTRO);
  const [failed, setFailed] = useState(false);
  const run = useRef(0);
  const started = useRef(false);

  const mount = async (next: Theme) => {
    const markup = await loadToast(next);
    return hosts.map((host, i) => mountToast(host.current!, markup, i === 0 ? ON_THE_IMAGE : ''));
  };
  // Unless it's already playing: then a second pair would take the place of the one in motion.
  useEffect(() => { if (near && !started.current) void loadToast(FIRST).then(() => { if (!started.current) void mount(FIRST); }); }, [near]);

  const setSpeed = (roots: ShadowRoot[], rate: number) => {
    for (const animation of roots.flatMap((root) => root.getAnimations())) {
      // Chrome rewinds a finished animation when its rate changes.
      if (animation.playState === 'running') animation.updatePlaybackRate(rate);
    }
  };
  const breakPictures = (roots: ShadowRoot[]) => {
    for (const root of roots) root.querySelector('.ac-face')!.innerHTML = BADGE;
    setFailed(true);
  };

  const unlock = async () => {
    const mine = ++run.current;
    const stale = () => mine !== run.current;
    setFailed(false);
    const roots = await mount(theme);
    if (stale()) return;
    setNote('Unlocking.');
    if (calm) {
      breakPictures(roots);
      setNote('With reduced motion on, both versions skip the turn and the badge simply replaces the picture.');
      return;
    }
    const reveal = roots[1].querySelector('.ac-face')?.getAnimations()[0];
    if (!reveal) return;
    await reaches(reveal, SLOW_FROM_MS);
    if (stale()) return;
    setSpeed(roots, SLOW);
    setNote('Slowed down. The picture is turning around to show its trophy.');
    await reaches(reveal, FAIL_AT_MS);
    if (stale()) return;
    breakPictures(roots);
    setSpeed(roots, CRAWL);
    setNote('The picture just failed, and a badge took its place. On the left it snapped back to the start of the turn. On the right it carries on from the same angle.');
    await wait(CRAWL_FOR_MS);
    if (stale()) return;
    setSpeed(roots, SLOW);
    await reaches(reveal, SLOW_UNTIL_MS);
    if (stale()) return;
    setSpeed(roots, 1);
  };
  // It plays once by itself, so the difference shows before anyone presses a button.
  useEffect(() => { if (seen && !calm && !started.current) { started.current = true; void unlock(); } }, [calm, seen]);

  return (
    <div className="demo bug" ref={box}>
      <div className="pair">
        {[['Turn on the picture', 'Starts over'], ['Turn on a wrapper, as it ships', 'Keeps turning']].map(([name, verdict], i) => (
          <figure key={name} data-good={i === 1 || undefined}>
            <figcaption>{name}</figcaption>
            <div className="lens"><div className="toast" ref={hosts[i]} />{failed && <p className="verdict">{verdict}</p>}</div>
            <pre>{i === 0 ? <><code>{'<div>'}</code>{'\n'}<code>{'  <img class="turn">'}</code>{'\n'}<code>{'</div>'}</code></> : <><code>{'<div class="turn">'}</code>{'\n'}<code>{'  <img>'}</code>{'\n'}<code>{'</div>'}</code></>}</pre>
          </figure>
        ))}
      </div>
      <div className="row">
        <button type="button" className="play" onClick={() => { started.current = true; void unlock(); }}>Unlock, then break the picture</button>
        <label className="pick"><span>Theme</span>
          <select value={theme} onChange={(event) => { run.current++; started.current = true; const next = event.target.value as Theme; setTheme(next); setNote(INTRO); setFailed(false); void mount(next); }}>
            {Object.entries(THEMES).map(([key, { name }]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
      </div>
      <p className="says" aria-live="polite">{note}</p>
    </div>
  );
}
