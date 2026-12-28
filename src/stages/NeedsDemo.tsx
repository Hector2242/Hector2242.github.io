import { useId, useState } from 'react';
import { INTERRUPTIONS, type Interruption, type Needs, OPTIONS, type Option, RESTED, choose } from './needs.ts';

const DIALS: [key: keyof Needs, name: string][] = [['hunger', 'Hunger'], ['thirst', 'Thirst'], ['fatigue', 'Fatigue'], ['curiosity', 'Curiosity']];

/** The game's own scoring, with the needs in the visitor's hands. */
export function NeedsDemo() {
  const id = useId();
  const [needs, setNeeds] = useState<Needs>(RESTED);
  const [happening, setHappening] = useState<Interruption[]>([]);
  const next = choose(needs, happening);
  const scored = next in OPTIONS;
  return (
    <figure className="demo needs" id="doe">
      <figcaption>What does the doe do next?</figcaption>
      <p className="outcome" id={id} aria-live="polite"><strong>{scored ? OPTIONS[next as Option].does : INTERRUPTIONS[next as Interruption].does}</strong> {scored ? 'The highest score wins. These are the game’s own formulas.' : 'Danger comes before any score: first the wolf, then the storm, then her fawn.'}</p>
      <div className="sides">
        <div className="dials">
          {DIALS.map(([key, name]) => (
            <label key={key} className="dial wide"><span>{name}</span>
              <input type="range" min={0} max={1} step={0.01} value={needs[key]} onChange={(event) => setNeeds((now) => ({ ...now, [key]: Number(event.target.value) }))} />
              <output htmlFor={id}>{needs[key].toFixed(2)}</output>
            </label>
          ))}
          <div className="choice">
            {(Object.keys(INTERRUPTIONS) as Interruption[]).map((key) => (
              <button key={key} type="button" aria-pressed={happening.includes(key)}
                onClick={() => setHappening((now) => (now.includes(key) ? now.filter((other) => other !== key) : [...now, key]))}>{INTERRUPTIONS[key].name}</button>
            ))}
          </div>
        </div>
        <dl className="scores" data-skipped={!scored || undefined}>
          {(Object.keys(OPTIONS) as Option[]).map((key) => {
            const { name, formula, score } = OPTIONS[key];
            const value = score(needs);
            return (
              <div key={key} data-best={next === key || undefined}>
                <dt>{name} <span>{formula}</span></dt>
                <dd><i style={{ '--share': Math.min(value / 1.3, 1) } as React.CSSProperties} />{value.toFixed(2)}</dd>
              </div>
            );
          })}
        </dl>
      </div>
    </figure>
  );
}
