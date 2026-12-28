import type { ComponentType } from 'react';
import { useAsset } from '../asset.ts';
import { Link } from '../router.tsx';
import { FAULTS } from '../stages/faults.ts';
import { simulateDrop } from '../stages/drop.ts';
import { MORE } from '../work.tsx';

/** How many ticks it took to expose each of the seven faults. */
function Faults() {
  return (
    <svg viewBox="0 0 320 200" className="on-wine" aria-hidden>
      {FAULTS.map(({ name, ticks }, row) => Array.from({ length: 8 }, (_, i) => (
        <circle key={`${name}${i}`} cx={48 + i * 32} cy={24 + row * 21} r={7} className={i < (ticks ?? 8) ? (ticks ? 'on' : 'missed') : 'off'} />
      )))}
      <text x={41} y={184}>Six of seven faults found</text>
    </svg>
  );
}

/** The two answers of the first parachute model, and the one the second agrees on. */
function Peaks() {
  const line = (opening: number, step: number) => `M${simulateDrop(opening, step).samples.filter(([time]) => time >= 4.4 && time <= 7.2).map(([time, g]) => `${(((time - 4.4) / 2.8) * 320).toFixed(1)} ${(172 - (Math.max(g, 0) / 80) * 148).toFixed(1)}`).join('L')}`;
  return (
    <svg viewBox="0 0 320 200" className="on-tint" aria-hidden>
      <path className="ground" d="M0 172H320" />
      <path className="one" d={line(0, 0.005)} />
      <path className="two" d={line(0, 0.01)} />
      <path className="both" d={line(2, 0.005)} />
      <text x={80} y={36}>80 g</text><text x={176} y={150}>4 g</text>
    </svg>
  );
}

const DRAWN: Record<string, ComponentType> = { 'safety-monitors': Faults, parachute: Peaks };
const PICTURES: Record<string, { file: string; width: number; height: number }> = {
  'ink-runner': { file: 'media/ink-runner-final.webp', width: 960, height: 960 },
  'permit-testing': { file: 'media/deq-card.webp', width: 960, height: 600 },
};

export function More() {
  const asset = useAsset();
  return (
    <section className="others" id="more">
      <h2>More projects</h2>
      <ul className="cards">
        {MORE.map(({ slug, name, where, summary, tools }) => {
          const Drawn = DRAWN[slug];
          const picture = PICTURES[slug];
          return (
            <li key={slug}>
              <Link to={`work/${slug}`}>
                <span className="picture">{Drawn ? <Drawn /> : <img src={asset(picture.file)} width={picture.width} height={picture.height} alt="" loading="lazy" />}</span>
                <h3>{name}</h3>
                <p className="where">{where}</p>
                <p>{summary}</p>
                <p className="tools">{tools}</p>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
