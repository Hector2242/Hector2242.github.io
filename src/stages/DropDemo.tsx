import { useId, useState } from 'react';
import { type Drop, simulateDrop } from './drop.ts';

const [FROM, TO] = [4, 8.5];
const grams = (g: number) => `${g.toFixed(g >= 10 ? 1 : 2)} g`;
/** Each step size is half of the one before. */
const STEPS = [0.01, 0.005, 0.0025, 0.00125];
/** Where the peak ends up with ever smaller steps when the canopy opens in no time, in g. The tests work it out. */
export const LIMIT = 93;

/** The chart is drawn twice, once for wide windows and once for phones, where the same shape would be too small to read. */
interface Plan { box: string; left: number; right: number; top: number; bottom: number; line: number; letter: number }
const PLANS: Record<'wide' | 'narrow', Plan> = {
  wide: { box: '0 0 870 356', left: 66, right: 860, top: 18, bottom: 300, line: 25, letter: 9 },
  narrow: { box: '0 0 330 232', left: 40, right: 326, top: 16, bottom: 180, line: 19, letter: 7.8 },
};

/** Runs the parachute model at several step sizes at once, which is the whole point of it. */
export function DropDemo() {
  const id = useId();
  const [opening, setOpening] = useState(0);
  const runs = STEPS.map((step) => simulateDrop(opening, step));
  const [coarse, fine] = runs;
  const most = [5, 10, 20, 40, 80].find((value) => value >= Math.max(coarse.peak, fine.peak)) ?? 80;
  const peaks = runs.map(({ peak }) => peak);
  const spread = Math.max(...peaks) / Math.min(...peaks) - 1;
  const same = new Set(peaks.map(grams)).size === 1;
  const apart = spread > 0.01;

  const chart = (size: 'wide' | 'narrow') => {
    const { box, left, right, top, bottom, line, letter } = PLANS[size];
    const x = (seconds: number) => left + ((seconds - FROM) / (TO - FROM)) * (right - left);
    const y = (g: number) => bottom - (Math.max(g, 0) / most) * (bottom - top);
    const curve = ({ samples }: Drop) => `M${samples.filter(([time]) => time <= TO).map(([time, g]) => `${x(time).toFixed(1)} ${y(g).toFixed(1)}`).join('L')}`;
    /** A label beside the top of a curve, on whichever side has room. */
    const label = (words: string, { peak, peakTime }: Drop, down: number, kind = '') => {
      const flip = x(peakTime) + 12 + words.length * letter > right;
      return <text className={`strong ${kind}`} x={x(peakTime) + (flip ? -12 : 12)} y={Math.max(y(peak) + down, top + 8)} textAnchor={flip ? 'end' : 'start'}>{words}</text>;
    };
    return (
      <svg key={size} className={size} viewBox={box} role="img" aria-labelledby={`${id}-says`}>
        {[0, most / 2, most].map((g) => <g key={g}><path className="axis" d={`M${left} ${y(g)}H${right}`} /><text x={left - 8} y={y(g) + 6} textAnchor="end">{g} g</text></g>)}
        {[4, 5, 6, 7, 8].map((time) => <text key={time} x={x(time)} y={bottom + line} textAnchor="middle">{time}</text>)}
        <text x={left} y={bottom + line * 2}>Seconds after the jump</text>
        <path className="line fine-step" d={curve(fine)} />
        <path className="line coarse-step" d={curve(coarse)} />
        {apart
          ? <>{label(`5 ms steps, ${grams(fine.peak)}`, fine, 6, 'fine-label')}{label(`10 ms steps, ${grams(coarse.peak)}`, coarse, y(coarse.peak) - y(fine.peak) < line ? line + 5 : 6, 'coarse-label')}</>
          : label(`${same ? 'Every step size' : 'Within 1%'}, ${grams(fine.peak)}`, fine, -6)}
      </svg>
    );
  };

  return (
    <figure className="demo drop">
      <figcaption>How hard does the opening parachute pull?</figcaption>
      <div className="sides">
        <div>{chart('wide')}{chart('narrow')}</div>
        <div>
          <label className="dial tall"><span>Canopy opening time <output>{opening ? `${opening.toFixed(2)} s` : 'instant'}</output></span>
            <input type="range" min={0} max={3} step={0.05} value={opening} aria-valuetext={opening ? `${opening.toFixed(2)} seconds` : 'Instant'} onChange={(event) => setOpening(Number(event.target.value))} />
          </label>
          <table>
            <thead><tr><th scope="col">Time step</th><th scope="col">Peak</th></tr></thead>
            <tbody>{STEPS.map((step, i) => <tr key={step}><th scope="row">{step * 1000} ms</th><td>{grams(runs[i].peak)}</td></tr>)}</tbody>
          </table>
          <p className="says" id={`${id}-says`} aria-live="polite">
            {!apart
              ? same ? 'Every step size gives the same peak, so this answer comes from the model and not from the step.' : 'The step sizes agree to within 1%, so the step hardly matters any more.'
              : opening ? 'The step sizes still disagree. Drag further toward two seconds.'
              : `Every smaller step gives a higher peak. They close in on ${LIMIT} g, which is right for a canopy that opens in no time. No real one does. Drag toward two seconds.`}
          </p>
        </div>
      </div>
    </figure>
  );
}
