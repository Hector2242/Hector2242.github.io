import { useId, useRef, useState } from 'react';
import { useAsset } from '../asset.ts';
import { SPECTRUM } from '../data/spectrum.ts';
import { useOnScreen } from '../ui/near.ts';

const WIDTH = 880;
const HEIGHT = 486;
const PLOT = { left: 74, right: 18, top: 86, bottom: 88 };
const HIGH = 3600;
const LOW = 640;
const x = (wavenumber: number) => PLOT.left + ((HIGH - wavenumber) / (HIGH - LOW)) * (WIDTH - PLOT.left - PLOT.right);
const y = (percent: number) => PLOT.top + (1 - percent / 110) * (HEIGHT - PLOT.top - PLOT.bottom);

/** The noisy line, zigzagging between the lowest and highest point of each step. */
const TRACE = `M${SPECTRUM.map(([at, low, high], i) => {
  const [first, second] = i % 2 ? [high, low] : [low, high];
  return `${x(at).toFixed(1)} ${y(first).toFixed(1)}L${x(at).toFixed(1)} ${y(second).toFixed(1)}`;
}).join('L')}`;

/** Three ways a CH₂ group moves, and the light each one absorbs. */
const MOTIONS = {
  stretch: { name: 'Stretch', from: 2985, to: 2790, at: 2888, says: 'Near 2,900 the bonds between carbon and hydrogen stretch like springs. They absorb so much light that almost none gets through.' },
  bend: { name: 'Bend', from: 1500, to: 1405, at: 1459, says: 'Near 1,460 the two hydrogens close and open like scissors.' },
  rock: { name: 'Rock', from: 765, to: 680, at: 720, says: 'Near 720 the two hydrogens sway together from side to side.' },
};
type Motion = keyof typeof MOTIONS;

/** The spectrum measured through the finished chamber. Each deep dip is one way the molecule moves. */
export function FtirStage() {
  const stage = useRef<HTMLDivElement>(null);
  const asset = useAsset();
  const seen = useOnScreen(stage, 0.4);
  const id = useId();
  const [motion, setMotion] = useState<Motion>('stretch');
  const picked = MOTIONS[motion];
  return (
    <div className="stage ftir" ref={stage}>
      <figure className="photo">
        <img src={asset('media/ftir-chamber.webp')} width={840} height={1120} loading="lazy" alt="A steel vacuum chamber with six ports, wrapped in foil and clamped between a spectrometer and a detector on a lab bench." />
        <figcaption>The chamber we built, between the spectrometer and its detector</figcaption>
      </figure>
      <div className="readout">
        <p className="what">A sheet of polyethylene, measured through the finished chamber. Its dips are where they should be, so the light path works.</p>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Infrared light that got through a polyethylene film, by wavenumber. Three deep dips, near 2,900, 1,460 and 720 per centimeter.">
          <rect className="band" x={x(picked.from)} width={x(picked.to) - x(picked.from)} y={PLOT.top} height={HEIGHT - PLOT.top - PLOT.bottom} />
          {[0, 50, 100].map((percent) => (
            <g key={percent}><path className="grid" d={`M${PLOT.left} ${y(percent)}H${WIDTH - PLOT.right}`} /><text x={PLOT.left - 10} y={y(percent) + 5} textAnchor="end">{percent}</text></g>
          ))}
          {[3000, 2000, 1000].map((at) => <text key={at} x={x(at)} y={HEIGHT - PLOT.bottom + 34} textAnchor="middle">{at.toLocaleString('en-US')}</text>)}
          <text x={PLOT.left} y={28}>Light that gets through, percent</text>
          <text x={WIDTH - PLOT.right} y={HEIGHT - 10} textAnchor="end">Wavenumber, per centimeter</text>
          <path className="trace" d={TRACE} />
          {/* The buttons below do the same for keyboards and screen readers. */}
          {Object.entries(MOTIONS).map(([key, { name, from, to, at }]) => (
            <g key={key} className="dip" data-on={motion === key || undefined} onClick={() => setMotion(key as Motion)}>
              <rect x={x((from + to) / 2) - 58} y={PLOT.top - 44} width={116} height={HEIGHT - PLOT.top - PLOT.bottom + 44} />
              <text x={x(at)} y={PLOT.top - 15} textAnchor="middle">{name}</text>
              <path d={`M${x(at)} ${PLOT.top - 9}v9`} />
            </g>
          ))}
        </svg>
        <div className="motion">
          <svg viewBox="-60 -34 120 118" role="img" aria-label="Model of a carbon atom with two hydrogen atoms, CH₂, moving." className={seen ? motion : undefined}>
            <path className="chain" d="M-58 -26L0 0L58 -26" />
            <g className="arm left"><path d="M0 0L-26 44" /><circle cx="-26" cy="44" r="10" /></g>
            <g className="arm right"><path d="M0 0L26 44" /><circle cx="26" cy="44" r="10" /></g>
            <circle className="carbon" r="14" />
            <text className="atom dark" y="6" textAnchor="middle">C</text>
            <text className="atom" y="76" textAnchor="middle">CH₂</text>
          </svg>
          <div>
            <fieldset className="choice">
              <legend className="hidden">Which dip</legend>
              {Object.entries(MOTIONS).map(([key, { name }]) => (
                <label key={key}><input type="radio" name={id} checked={motion === key} onChange={() => setMotion(key as Motion)} /><span>{name}</span></label>
              ))}
            </fieldset>
            <p aria-live="polite">{picked.says}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
