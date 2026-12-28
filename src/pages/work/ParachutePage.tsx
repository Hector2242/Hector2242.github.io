import { useAsset } from '../../asset.ts';
import { DropDemo } from '../../stages/DropDemo.tsx';
import { Case, Part } from '../Case.tsx';

export function ParachutePage() {
  const asset = useAsset();
  return (
    <Case slug="parachute"
      lead="How hard does an opening parachute pull? The first model said 69.2 g. With half the time step, it said 79.6."
      links={<a href={asset('files/paratrooper_rhs_gradual.m')} download>MATLAB drag function</a>}>
      <DropDemo />
      <Part title="The time step was choosing the answer">
        <p>The model follows a jump from 500 meters with fourth-order Runge–Kutta. In its first version the canopy opened in an instant. The deceleration then spikes and dies away within a few steps, so every step size catches a different slice of it: 69 g at 10 milliseconds, 80 at 5, 86 at 2.5.</p>
        <p>With ever smaller steps the answers close in on 93 g. That’s correct for a canopy that opens in no time, but no real one does. The fix had to go into the model and not into the solver.</p>
        <p>The landing speed was the same at every step size, 3.88 meters per second. Checking only that would have made the peak look trustworthy too.</p>
      </Part>
      <Part title="Let the canopy fill">
        <p>A real canopy takes time to open. Spreading that over two seconds gives 4.03 g at every step size, because the pull now builds up over hundreds of steps and not within one.</p>
        <p>It is still only as good as those two seconds, which are my assumption. At one second the same model gives 6.4 g, and at three it gives 3.1. The opening time matters far more than anything in the solver, so that is the number to measure next.</p>
      </Part>
    </Case>
  );
}
