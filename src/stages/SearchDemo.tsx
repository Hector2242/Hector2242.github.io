import { useId, useRef, useState } from 'react';
import { ACTIONS, FAULTS, WRONG, actionOf, lookOf, reasonFor } from './faults.ts';
import { type Found, type Inputs, NOTHING, START, type Step, firstToFire, search, tick } from './smarthome.ts';

const HARDEST = FAULTS.findIndex(({ ticks }) => ticks === 5);
/** Room for this many ticks. A longer attempt shows its last ones. */
const ROOM = 5;
const minus = (words: string) => words.replace('-', '−');

/** The project's search, running in the page. Break a device, try to trip a monitor by hand, then let the search do it. */
export function SearchDemo() {
  const id = useId();
  const [which, setWhich] = useState(HARDEST);
  const [mine, setMine] = useState<Step[]>([]);
  const [fired, setFired] = useState<string>();
  const [found, setFound] = useState<Found & { ms: number }>();
  const { id: fault, device, does, rule } = FAULTS[which];

  const actions = useRef<HTMLFieldSetElement>(null);
  const reset = () => { setMine([]); setFired(undefined); setFound(undefined); };
  // The button goes away with the attempt, so the keyboard moves on to the first action.
  const startAgain = () => { reset(); actions.current!.querySelector('button')!.focus(); };
  const act = (some: Partial<Inputs>) => {
    const inputs = { ...NOTHING, ...some };
    const steps = found || fired ? [] : mine;
    const home = steps.at(-1)?.home ?? START;
    const { next, out } = tick(home, inputs, fault);
    setFound(undefined);
    setMine([...steps, { inputs, home: next }]);
    setFired(firstToFire(home, inputs, next, out));
  };
  const run = () => {
    const from = performance.now();
    const result = search(fault);
    setFound({ ...result, ms: performance.now() - from });
    setMine([]);
    setFired(undefined);
  };

  const steps = found ? found.path ?? [] : mine;
  const monitor = found ? found.monitor : fired;
  const hidden = Math.max(steps.length - ROOM, 0);
  const before = steps.at(-2)?.home ?? START;
  return (
    <figure className="demo search">
      <figcaption>Break a device, then trip a monitor</figcaption>
      <label className="pick"><span>Fault</span>
        <select value={which} onChange={(event) => { setWhich(Number(event.target.value)); reset(); }}>
          {FAULTS.map(({ id: key, name }, i) => <option key={key} value={i}>{name}</option>)}
        </select>
      </label>
      <p className="rule">{does} <b>{rule}</b></p>
      <div className="row">
        <fieldset className="choice" ref={actions}>
          <legend>One tick at a time</legend>
          {ACTIONS[device].map(([name, inputs]) => <button key={name} type="button" onClick={() => act(inputs)}>{name}</button>)}
        </fieldset>
        <div className="do">
          {steps.length > 0 && <button type="button" className="again" onClick={startAgain}>Start again</button>}
          <button type="button" className="play" onClick={run}>Let the search do it</button>
        </div>
      </div>
      <ol className="ticks" aria-describedby={id}>
        {Array.from({ length: ROOM }, (_, i) => {
          const step = steps[i + hidden];
          const caught = !!monitor && i + hidden === steps.length - 1;
          return (
            <li key={found ? `${found.ms} ${i}` : i} style={found ? { '--i': i } as React.CSSProperties : undefined} data-on={!!step || undefined} data-caught={caught || undefined}>
              {!step && i === 0 && <><b>Start</b><span>{lookOf(device, START, fault).map((line) => <span key={line}>{line}</span>)}</span></>}
              {step && <><b>{i + hidden + 1}. {actionOf(device, step)}</b><span>{lookOf(device, step.home, fault).map((line, k) => <span key={k} data-wrong={(caught && WRONG[monitor] === k) || undefined}>{minus(line)}</span>)}</span></>}
            </li>
          );
        })}
      </ol>
      <p className="says" id={id} aria-live="polite">
        {monitor && <><strong>Monitor {monitor} fires.</strong> {minus(reasonFor(monitor, before, steps.at(-1)!.home))} </>}
        {found
          ? found.path
            ? `This is the shortest way there is. The search tried ${found.tried.toLocaleString('en-US')} steps from ${found.states.toLocaleString('en-US')} states in ${Math.max(Math.round(found.ms), 1)} ms to be sure, the same count as in the report.`
            : `No monitor fires within eight ticks. The search tried ${found.tried.toLocaleString('en-US')} steps from ${found.states.toLocaleString('en-US')} states in ${Math.max(Math.round(found.ms), 1)} ms and every rule held. This is the fault that got past all seventeen.`
          : monitor
            ? steps.length > (FAULTS[which].ticks ?? 0) ? `That took ${steps.length} ticks. There is a shorter way.` : `${steps.length} ticks, and no search can beat that.`
            : steps.length ? 'All seventeen monitors have checked this tick, and nothing is wrong yet.' : 'All three devices start out quiet. Seventeen monitors check every tick.'}
      </p>
    </figure>
  );
}
