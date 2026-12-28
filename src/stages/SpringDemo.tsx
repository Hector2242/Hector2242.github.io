import { useEffect, useId, useRef, useState } from 'react';
import { useCalm } from '../ui/near.ts';
import { SPRINGS, easingOf, solve } from './spring.ts';

const [LEFT, RIGHT, TOP, BOTTOM] = [48, 628, 18, 218];
/** How far above 1 the chart goes, for the biggest bounce. */
const HIGHEST = 1.6;
/** The time axis ends at the first of these that the movement fits in. */
const LENGTHS = [800, 1200, 1600, 2400, 3200, 4000];
const y = (position: number) => BOTTOM - (position / HIGHEST) * (BOTTOM - TOP);

/** The curve the plugin computes, the CSS it turns into, and a card moved by nothing else. */
export function SpringDemo() {
  const id = useId();
  const calm = useCalm();
  const track = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLSpanElement>(null);
  const dot = useRef<SVGCircleElement>(null);
  const [seconds, setSeconds] = useState(SPRINGS.pop.seconds);
  const [bounce, setBounce] = useState(SPRINGS.pop.bounce);
  const { points, ms } = solve(seconds, bounce);
  const easing = easingOf(points);
  const long = LENGTHS.find((length) => ms <= length) ?? ms;
  const x = (time: number) => LEFT + (time / long) * (RIGHT - LEFT);
  const at = points.map((position, i) => [x((ms * i) / (points.length - 1)), y(position)] as const);

  const play = () => {
    if (calm) return;
    // From the left edge to where it rests. The room on the right is for the bounce.
    const far = card.current!.offsetLeft - track.current!.offsetLeft;
    // Browsers without linear() get a plain ease-out, as in the plugin.
    const curve = CSS.supports('animation-timing-function', 'linear(0, 1)') ? easing : 'cubic-bezier(0.22, 1, 0.36, 1)';
    const movement = card.current!.animate({ translate: [`${-far}px`, '0px'] }, { duration: ms, easing: curve });
    // The dot only follows along on the chart. The card moves without it.
    requestAnimationFrame(function follow() {
      const share = movement.effect?.getComputedTiming().progress === undefined ? 1 : Math.min(Number(movement.currentTime ?? ms) / ms, 1);
      const place = share * (points.length - 1);
      const [low, high] = [at[Math.floor(place)], at[Math.ceil(place)]];
      dot.current?.setAttribute('cx', String(low[0] + (high[0] - low[0]) * (place % 1)));
      dot.current?.setAttribute('cy', String(low[1] + (high[1] - low[1]) * (place % 1)));
      dot.current?.toggleAttribute('data-moving', share < 1);
      if (share < 1 && movement.playState === 'running') requestAnimationFrame(follow);
    });
  };
  // A new spring shows itself. The first one waits for the button.
  const first = useRef(true);
  useEffect(() => { if (first.current) first.current = false; else play(); }, [easing]);

  return (
    <figure className="demo spring">
      <figcaption>Bounce without JavaScript</figcaption>
      <div className="sides">
        <svg viewBox="0 0 640 268" role="img" aria-label={`Position of the card over time. It arrives in ${Math.round(seconds * 1000)} milliseconds and settles after ${ms}.`}>
          {[0, 1].map((position) => <g key={position}><path className="axis" d={`M${LEFT} ${y(position)}H${RIGHT}`} /><text x={LEFT - 12} y={y(position) + 6} textAnchor="end">{position}</text></g>)}
          {[0, 1, 2, 3, 4].map((i) => <text key={i} x={x((long * i) / 4)} y={BOTTOM + 26} textAnchor={i ? (i === 4 ? 'end' : 'middle') : 'start'}>{i ? (long * i) / 4 : '0 ms'}</text>)}
          <path className="line curve" d={`M${at.map(([px, py]) => `${px.toFixed(1)} ${py.toFixed(1)}`).join('L')}`} />
          {at.map(([px, py], i) => <circle key={i} cx={px} cy={py} r={3.2} />)}
          <circle className="now" ref={dot} cx={at.at(-1)![0]} cy={at.at(-1)![1]} r={8} />
        </svg>
        <div className="track" ref={track}>
          <span className="card" ref={card}><i />Achievement unlocked</span>
          <p>{calm ? 'Your system asks for less motion, so the card stays put. The curve shows how it would move.' : `The plugin solves the spring once, takes ${points.length} points of it and hands them to CSS. No script runs while the card moves.`}</p>
        </div>
      </div>
      <div className="row">
        {!calm && <button type="button" className="play" onClick={play}>Play</button>}
        <fieldset className="choice">
          <legend className="hidden">The plugin’s springs</legend>
          {Object.entries(SPRINGS).map(([key, spring]) => (
            <label key={key}><input type="radio" name={id} checked={seconds === spring.seconds && bounce === spring.bounce} onChange={() => { setSeconds(spring.seconds); setBounce(spring.bounce); }} /><span>{spring.name}</span></label>
          ))}
        </fieldset>
        <label className="dial"><span>Arrives in {seconds.toFixed(2)} s</span>
          <input type="range" min={0.2} max={0.8} step={0.01} value={seconds} aria-label="Time to arrive" aria-valuetext={`${seconds.toFixed(2)} seconds`} onChange={(event) => setSeconds(Number(event.target.value))} />
        </label>
        <label className="dial"><span>Bounce {bounce.toFixed(2)}</span>
          <input type="range" min={0} max={0.7} step={0.01} value={bounce} aria-label="Bounce" onChange={(event) => setBounce(Number(event.target.value))} />
        </label>
      </div>
      <details className="fine"><summary>Show the CSS</summary><code>animation-duration: {ms}ms;<br />animation-timing-function: {easing};</code></details>
    </figure>
  );
}
