import { type ComponentType, ViewTransition } from 'react';
import { PLUGIN } from '../links.ts';
import { Link } from '../router.tsx';
import { FtirStage } from '../stages/FtirStage.tsx';
import { FILM_LENGTH } from '../stages/GroveFilm.tsx';
import { GroveStage } from '../stages/GroveStage.tsx';
import { ListingStage } from '../stages/ListingStage.tsx';
import { ToastStage } from '../stages/ToastStage.tsx';
import { FieldViewer } from '../stages/viewer/FieldViewer.tsx';
import { FEATURED } from '../work.tsx';
import { About } from './About.tsx';
import { Experience, Skills } from './Experience.tsx';
import { More } from './More.tsx';
import { Opening } from './Opening.tsx';
import { Shelf } from './Shelf.tsx';

const STAGES: Record<string, ComponentType> = {
  'field-viewer': FieldViewer, 'achievement-customizer': ToastStage, 'commit-grove': GroveStage, 'function-starts': ListingStage, ftir: FtirStage,
};

export function Home() {
  return (
    <main id="main">
      <Opening />
      <About />
      <Experience />

      <section className="work" id="work">
        <h2>Selected work</h2>
        <p className="intro">I learn best by building. The Steam Deck plugin and the desktop valley I made on my own time. The rest comes from my job, my courses and a summer of research.</p>
        {FEATURED.map(({ slug, name, where, result, summary, points, tools }) => {
          const Stage = STAGES[slug];
          return (
            <article key={slug} className="project">
              <div className="head">
                <h3><Link to={`work/${slug}`}>{name}</Link></h3>
                <p className="where">{where}</p>
                <p className="result"><strong>{result[0]}</strong> {result[1]}</p>
              </div>
              <ViewTransition name={`stage-${slug}`}><div className="frame"><Stage /></div></ViewTransition>
              <div className="about">
                <p>{summary}</p>
                <div>
                  <details className="fold"><summary>Details</summary><ul className="points">{points.map((point) => <li key={point}>{point}</li>)}</ul></details>
                  <p className="tools">{tools}</p>
                  <p className="more">
                    <Link to={`work/${slug}`} aria-label={`How it works: ${name}`}>How it works</Link>
                    {slug === 'achievement-customizer' && <a href={PLUGIN.article}>PC Gamer’s article</a>}
                    {slug === 'commit-grove' && <><Link to={`work/${slug}#doe`}>How a deer decides</Link> <Link to={`work/${slug}#film`}>Watch the film ({FILM_LENGTH})</Link></>}
                  </p>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <More />
      <Shelf />
      <Skills />
    </main>
  );
}
