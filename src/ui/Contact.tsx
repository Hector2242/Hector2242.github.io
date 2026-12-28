import { Suspense, lazy, useRef } from 'react';
import { useAsset } from '../asset.ts';
import { EMAIL, GITHUB, LINKEDIN, RESUME } from '../links.ts';
import { hasWebGL, useCalm, useNear, useOnScreen } from './near.ts';

const Glow = lazy(() => import('./Glow.tsx'));

export function Contact() {
  const footer = useRef<HTMLElement>(null);
  const near = useNear(footer, '40%');
  const seen = useOnScreen(footer, 0.05);
  const calm = useCalm();
  const asset = useAsset();
  return (
    <footer className="contact" id="contact" ref={footer}>
      {near && hasWebGL() && <Suspense><Glow moving={seen && !calm} /></Suspense>}
      <div className="wrap">
        <div>
          <h2>Get in touch</h2>
          <p className="open">I’m looking for a full-time software engineering role and can start now. I’m based in Boise, open to relocating, and work in English and Spanish.</p>
          <a className="email" href={`mailto:${EMAIL}`}>{EMAIL}</a>
          <ul className="links">
            <li><a href={asset(RESUME)}>Résumé</a></li>
            <li><a href={GITHUB}>GitHub</a></li>
            <li><a href={LINKEDIN}>LinkedIn</a></li>
          </ul>
        </div>
        <div className="colophon">
          <p>This site is built with React, React Three Fiber and TypeScript. The knight was carved from the one in <a href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ABeautifulGame">A Beautiful Game</a> by the MaterialX Project and Ed Mackey, under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. The way it comes apart was inspired by <a href="https://www.igloo.inc/">igloo.inc</a>, and this glow by <a href="https://github.com/ruucm/shadergradient">shadergradient</a>.</p>
          <details>
            <summary>How the knight works</summary>
            <p>It’s about 55,000 small cubes. The pointer stirs a grid of air in front of them, solved like a fluid: the air moves itself along, and its pressure evens out so that it swirls. The air carries the grains, a damped spring pulls each one home, and the fast ones glow.</p>
            <p>The graphics card keeps every place and speed in two pictures, one pixel per grain, and draws all grains in one call. When nothing moves, nothing is calculated.</p>
          </details>
        </div>
        <p className="invite">If you made it this far, <a href={`mailto:${EMAIL}?subject=Smash%20Bros.%20friendly`}>email me</a> for a friendly Smash Bros. battle.</p>
      </div>
    </footer>
  );
}
