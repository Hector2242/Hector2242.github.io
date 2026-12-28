import { useAsset } from '../../asset.ts';
import { ClockDemo } from '../../stages/ClockDemo.tsx';
import { Clip } from '../../ui/Clip.tsx';
import { Case, Code, Part } from '../Case.tsx';

const UPDATE = `void update(double dt, Set<Control> input) {
  // Short steps stop a slow frame from moving the runner through a tile.
  final seconds = min(dt, _maxFrameSeconds);
  final steps = (seconds / _maxStepSeconds).ceil();
  for (var i = 0; i < steps && result == null; i++) {
    _step(seconds / steps, input);
  }
}`;

export function InkRunnerPage() {
  const asset = useAsset();
  return (
    <Case slug="ink-runner"
      lead="One player runs for the flag while the other draws obstacles in the way. The game only works if both phones agree on when a block turns solid. In an early online match, they didn’t."
      links={<a href={asset('files/Ink-Runner-Physics.zip')} download>The physics and its tests in Dart, ZIP</a>}>
      <ClockDemo />
      <Part title="Two phones, one clock">
        <p>A new block is harmless for 0.8 seconds, then turns solid. Each phone started that countdown when it heard about the block, so the later phone was always behind. For a moment the runner could pass through a block on one screen and be stopped by it on the other.</p>
        <p>Both phones now work it out from one server timestamp, so a late message no longer means a late block. The chart above is a simplified model of the bug and its fix. The ZIP holds the physics and rules that run on each phone, without the online part.</p>
      </Part>
      <div className="figures">
        <Clip name="ink-runner-round-2" caption="Round 2 on both phones. Ana places a block above the gap, and it appears on Ben’s screen as he jumps." />
        <Clip name="ink-runner-final" caption="The final round, tied at two each. Ana has to clear the spikes to reach the flag." />
      </div>
      <Part title="Fair to both players">
        <p>The runner gets the benefit of the doubt. A jump still counts a tenth of a second after leaving a ledge, and just before landing. The part of a spike that hurts is smaller than the part you see, and a block waits for the runner to step out before it turns solid.</p>
        <p>The other player has limits too. Ink runs out and refills slowly, a spike costs more than a block, and nothing can be drawn right next to the runner.</p>
      </Part>
      <Part title="Falling through the floor">
        <p>The runner falls at up to 800 pixels a second, and a tile is 32 pixels high. On a frame that takes a tenth of a second, that’s 80 pixels at once, enough to fall straight through the floor.</p>
        <p>So the physics never moves more than a sixtieth of a second at a time, which is 13 pixels at most. A longer frame is split into steps that small. Beyond a tenth of a second the rest of the frame is dropped, so a phone below ten frames a second plays slower, but nobody falls through a floor.</p>
      </Part>
      <Code from="From round.dart in the ZIP above. _maxFrameSeconds is 0.1 and _maxStepSeconds is 1/60.">{UPDATE}</Code>
      <Part title="How it was checked">
        <p>Eighteen Flutter tests cover the physics, the drawing rules and the win conditions. One of them plays the first level from start to flag, to prove it can be finished in time.</p>
      </Part>
    </Case>
  );
}
