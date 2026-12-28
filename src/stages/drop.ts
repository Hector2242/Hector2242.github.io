/**
 * A port of the MATLAB model: one jumper falling straight down, integrated with
 * fourth-order Runge–Kutta. The canopy starts to open after five seconds.
 */
const GRAVITY = 9.81;
const MASS = 112;
const AIR_DENSITY = 1.225;
const CANOPY_RADIUS = 9.3 / 2;
const BODY_AREA = 0.6;
const BODY_DRAG = 1.2;
const CANOPY_DRAG = 1.75;
const OPENS_AT = 5;
const ENDS_AT = 9;

export interface Drop {
  peak: number;
  peakTime: number;
  /** [seconds, g] pairs from one second before the canopy opens. */
  samples: Array<[number, number]>;
}

export function simulateDrop(openingSeconds: number, step: number): Drop {
  const acceleration = (time: number, velocity: number): number => {
    const open = time < OPENS_AT
      ? 0
      : openingSeconds === 0 ? 1 : Math.min(1, (time - OPENS_AT) / openingSeconds);
    const area = Math.max(BODY_AREA, Math.PI * (CANOPY_RADIUS * open) ** 2);
    const drag = BODY_DRAG + (CANOPY_DRAG - BODY_DRAG) * open;
    return -GRAVITY + (AIR_DENSITY * drag * area * velocity * velocity) / (2 * MASS);
  };

  let velocity = 0;
  let peak = -Infinity;
  let peakTime = 0;
  const samples: Array<[number, number]> = [];
  // Counting whole steps lands exactly on the moment the canopy opens.
  for (let i = 0; i < Math.round(ENDS_AT / step); i++) {
    const time = i * step;
    const next = (i + 1) * step;
    const a = acceleration(time, velocity);
    const b = acceleration(time + step / 2, velocity + (step * a) / 2);
    const c = acceleration(time + step / 2, velocity + (step * b) / 2);
    const d = acceleration(next, velocity + step * c);
    const nextVelocity = velocity + (step * (a + 2 * b + 2 * c + d)) / 6;
    const g = (nextVelocity - velocity) / step / GRAVITY;
    if (next >= OPENS_AT - 1) {
      samples.push([next, g]);
      if (g > peak) {
        peak = g;
        peakTime = next;
      }
    }
    velocity = nextVelocity;
  }
  return { peak, peakTime, samples };
}
