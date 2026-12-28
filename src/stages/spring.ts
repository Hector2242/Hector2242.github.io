/** How many points of the curve the plugin hands to CSS, before the final 1. */
export const SAMPLES = 48;

/** The four springs the plugin ships with: seconds until it seems to arrive, and how much it bounces. */
export const SPRINGS = {
  slide: { name: 'Slide', seconds: 0.45, bounce: 0.12 },
  drop: { name: 'Drop', seconds: 0.5, bounce: 0.22 },
  pop: { name: 'Pop', seconds: 0.35, bounce: 0.5 },
  flip: { name: 'Flip', seconds: 0.5, bounce: 0.3 },
};

/**
 * The plugin's spring solver, from its motion.ts. A damped oscillator has an
 * exact solution, so the whole movement is known before it starts. It ends when
 * what is left of the swing is too small to see.
 */
export function solve(seconds: number, bounce: number): { points: number[]; ms: number } {
  const omega = (2 * Math.PI) / (seconds * 1.2);
  const damping = Math.min(1, Math.max(0.05, 1 - bounce));
  const swing = omega * Math.sqrt(1 - damping * damping);
  const decay = damping * omega;
  const position = (t: number) => (damping < 1
    ? 1 - Math.exp(-decay * t) * (Math.cos(swing * t) + (decay / swing) * Math.sin(swing * t))
    : 1 - Math.exp(-omega * t) * (1 + omega * t));
  const left = (t: number) => (damping < 1
    ? Math.exp(-decay * t) * Math.hypot(1, decay / swing)
    : Math.exp(-omega * t) * (1 + omega * t));
  let end = 0.05;
  while (left(end) > 0.002 && end < 4) end += 0.01;
  const points = Array.from({ length: SAMPLES }, (_, i) => Number(position((end * i) / SAMPLES).toFixed(3)));
  return { points: [...points, 1], ms: Math.round(end * 1000) };
}

export const easingOf = (points: number[]) => `linear(${points.join(', ')})`;
