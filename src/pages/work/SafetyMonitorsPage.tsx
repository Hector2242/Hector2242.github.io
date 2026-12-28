import { useAsset } from '../../asset.ts';
import { SearchDemo } from '../../stages/SearchDemo.tsx';
import { FAULTS } from '../../stages/faults.ts';
import { Case, Part } from '../Case.tsx';

export function SafetyMonitorsPage() {
  const asset = useAsset();
  return (
    <Case slug="safety-monitors"
      lead="Seventeen monitors watch a simulated lamp, lock and thermostat for anything unsafe. To learn what they would miss, the project breaks the devices in seven ways and searches for the shortest path to each failure."
      links={<><a href={asset('files/Runtime-Safety-Monitors-Results.pdf')}>Results and limitations, 4 pages</a> <span>Two of its figures are corrected below.</span></>}>
      <Part title="What a monitor checks" side={
        <ol className="path loose">
          <li><b>How a value changes</b>The lockout timer goes down by exactly one</li>
          <li><b>What a device does</b>In heating mode, the heater is on</li>
          <li><b>Where a value stays</b>The lamp’s timer is between 0 and 10</li>
        </ol>
      }>
        <p>Each monitor is one rule, checked after every step. Some look at how a value changed, some at what a device is doing, and some at whether a number is still in its range. All seventeen together take under 50 microseconds.</p>
      </Part>
      <Part title="Six of seven" side={
        <figure className="demo still steps">
          <figcaption>Ticks needed to expose each fault</figcaption>
          <ul>{FAULTS.map(({ name, ticks }) => (
            <li key={name} data-missed={!ticks || undefined}><span>{name}</span><span className="dots" aria-hidden>{Array.from({ length: 8 }, (_, i) => <i key={i} data-on={i < (ticks ?? 8) || undefined} />)}</span><b>{ticks ?? 'Not found in 8'}</b></li>
          ))}</ul>
        </figure>
      }>
        <p>A breadth-first search tries every combination of inputs, one tick further at a time, so the first failure it finds is also the nearest. It exposed six of the seven faults within five ticks. A different monitor caught each one.</p>
        <p>The demo below is that search, ported from Python and running in your browser.</p>
      </Part>
      <SearchDemo />
      <Part title="Two billion paths, or thirteen thousand steps" side={
        <dl className="numbers">
          <div><dt>paths of five ticks, with 72 possible inputs at each</dt><dd>1.9 billion</dd></div>
          <div><dt>steps tried to expose the hardest fault, from 181 states</dt><dd>12,961</dd></div>
        </dl>
      }>
        <p>Trying every path would take far too long. Many of them lead to the same state, though. A state is everything the three devices remember between two ticks: their modes, their timers, the failed attempts and the temperature. There are about 287,000 combinations.</p>
        <p>The search keeps a set of the ones it has seen and visits each only once. That works because the project keeps its numbers small. With temperatures in tenths of a degree and timers in milliseconds there would be far too many states to search this way.</p>
        <p>The report says 144 inputs and 62 billion paths. Porting the search to this page showed that the code uses 72, so those two figures in the report are too high. The numbers in its results table all came out the same.</p>
      </Part>
      <Part title="The one it missed">
        <p>The seventh fault made the house heat twice as fast as it should. Every temperature stayed in range and the heater was on when it should be. No monitor watched how fast the temperature changed.</p>
        <p>The fix is a rule about the rate. It has a cost: the monitor then has to know how fast this particular heater works, so it’s harder to reuse.</p>
      </Part>
    </Case>
  );
}
