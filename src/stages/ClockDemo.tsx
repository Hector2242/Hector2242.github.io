import { useEffect, useId, useRef, useState } from 'react';
import { useCalm } from '../ui/near.ts';
import { type Clock, lanes, runnerAt } from './clocks.ts';

const SPAN = 2.2;
/** The playhead runs slower than life so the gap is easy to see. */
const SLOWDOWN = 1.7;
/** The small screens: how wide, how tall, and where the block stands. */
const [SCREEN, TALL, BLOCK] = [176, 56, 104];

/** The chart is drawn twice, once for wide windows and once for phones, where the same shape wouldn't fit. */
interface Plan {
  box: string;
  /** Where time starts and ends. */
  left: number;
  right: number;
  /** The top edges of the two bars, and their height. */
  bars: [number, number];
  tall: number;
  /** The top left corners of the two small screens, and their size. */
  screens: [x: number, y: number][];
  scale: number;
  /** Whether each bar needs its own name, because its screen isn't beside it. */
  named: boolean;
  /** Baselines of the seconds and of the line that explains them. */
  axis: [number, number];
  letter: number;
}
const PLANS: Record<'wide' | 'narrow', Plan> = {
  wide: { box: '0 0 860 252', left: 212, right: 852, bars: [22, 126], tall: 56, screens: [[0, 22], [0, 126]], scale: 1, named: false, axis: [206, 236], letter: 9 },
  narrow: { box: '0 0 330 268', left: 1, right: 329, bars: [112, 180], tall: 38, screens: [[1, 24], [173, 24]], scale: 0.89, named: true, axis: [240, 262], letter: 8 },
};

/** When a new block turns solid on each phone, with the old clock and the fixed one, and what that does to the runner. */
export function ClockDemo() {
  const id = useId();
  const calm = useCalm();
  const [clock, setClock] = useState<Clock>('own');
  const [delay, setDelay] = useState(320);
  const [playhead, setPlayhead] = useState<number>();
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const play = () => {
    cancelAnimationFrame(frame.current);
    if (calm) return;
    const start = performance.now();
    frame.current = requestAnimationFrame(function step(now) {
      const seconds = (now - start) / 1000 / SLOWDOWN;
      setPlayhead(seconds < SPAN ? seconds : undefined);
      if (seconds < SPAN) frame.current = requestAnimationFrame(step);
    });
  };

  const phones = lanes(clock, delay / 1000);
  const gap = Math.round((phones[1].solid - phones[0].solid) * 1000);
  const at = playhead ?? SPAN;
  const runners = phones.map(({ solid }) => runnerAt(at, solid));
  const ends = phones.map(({ solid }) => runnerAt(SPAN, solid).stopped);
  const story = ends[0] === ends[1] ? 'Both screens show the same thing: the block stops the runner.' : 'On phone 1 the block stops the runner. On phone 2 the runner goes straight through it.';

  const chart = (size: 'wide' | 'narrow') => {
    const { box, left, right, bars, tall, screens, scale, named, axis, letter } = PLANS[size];
    const x = (seconds: number) => left + (Math.min(seconds, SPAN) / SPAN) * (right - left);
    const between = (bars[0] + tall + bars[1]) / 2;
    return (
      <svg key={size} className={size} viewBox={box} role="img" aria-labelledby={`${id}-says`}>
        {phones.map(({ hears, solid }, i) => (
          <g key={i}>
            <text className="strong" x={screens[i][0]} y={screens[i][1] - 7}>Phone {i + 1}</text>
            <g transform={`translate(${screens[i].join(' ')}) scale(${scale})`}>
              <rect className="screen" width={SCREEN} height={TALL} rx={8} />
              <path className="floor" d={`M0 ${TALL - 9}H${SCREEN}`} />
              {at >= hears && <rect className={at >= solid ? 'solid' : 'ghost'} x={BLOCK} y={TALL - 37} width={26} height={27} rx={2} />}
              <g className="runner" transform={`translate(${runners[i].along} ${TALL - 10})`}><rect x={-8} y={-22} width={16} height={22} rx={5} /><circle cx={3} cy={-16} r={2.2} /></g>
            </g>
            {named && <text className="strong" x={left} y={bars[i] - 7}>Phone {i + 1}</text>}
            <path className="axis" d={`M${left} ${bars[i] + tall}H${right}`} />
            <rect className="ghost" x={x(hears)} y={bars[i]} width={Math.max(x(solid) - x(hears), 0)} height={tall} />
            <rect className="solid" x={x(solid)} y={bars[i]} width={right - x(solid)} height={tall} />
            {x(solid) - x(hears) > letter * 9 + 20 && <text x={x(hears) + 10} y={bars[i] + tall / 2 + 6}>harmless</text>}
            {right - x(solid) > letter * 4 + 12 && <text className="light" x={x(solid) + 10} y={bars[i] + tall / 2 + 6}>solid</text>}
          </g>
        ))}
        {gap > 0 && <path className="gap" d={`M${x(phones[0].solid)} ${bars[0] + tall + 2}V${between}H${x(phones[1].solid)}V${bars[1] - 2}`} />}
        {[0, 0.5, 1, 1.5, 2].map((t) => <text key={t} x={x(t)} y={axis[0]} textAnchor={t ? 'middle' : 'start'}>{t || '0 s'}</text>)}
        <text x={left} y={axis[1]}>Seconds after the block is placed</text>
        {playhead !== undefined && <path className="head" d={`M${x(playhead)} ${bars[0] - 8}V${bars[1] + tall + 6}`} />}
      </svg>
    );
  };
  return (
    <figure className="demo clock">
      <figcaption>When does a new block turn solid?</figcaption>
      {chart('wide')}{chart('narrow')}
      <div className="row">
        {!calm && <button type="button" className="play" onClick={play}>Place a block</button>}
        <fieldset className="choice">
          <legend className="hidden">How each phone decides</legend>
          <label><input type="radio" name={id} checked={clock === 'own'} onChange={() => setClock('own')} /><span>Own countdown</span></label>
          <label><input type="radio" name={id} checked={clock === 'shared'} onChange={() => setClock('shared')} /><span>Server time</span></label>
        </fieldset>
        <label className="dial wide"><span>Message arrives {delay} ms late</span>
          <input type="range" min={0} max={1200} step={20} value={delay} aria-label="Message delay to phone 2" aria-valuetext={`${delay} milliseconds`} onChange={(event) => setDelay(Number(event.target.value))} />
        </label>
      </div>
      <p className="says" id={`${id}-says`} aria-live="polite">
        {gap === 0
          ? delay === 0
            ? 'With no delay at all, both phones agree. No real network is that quick.'
            : `Both turn solid at the same moment. Phone 2 hears about the block ${delay} ms late and waits that much less.`
          : clock === 'own'
            ? `Phone 2 turns the block solid ${gap} ms late. ${story}`
            : `Here the fix runs out. The message arrives after the block should be solid, so phone 2 is still ${gap} ms behind. ${story}`}
      </p>
    </figure>
  );
}
