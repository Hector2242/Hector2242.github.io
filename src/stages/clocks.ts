/** Seconds a new block stays harmless before it turns solid, as in the game. */
export const GHOST_SECONDS = 0.8;

export type Clock = 'own' | 'shared';

export interface Lane {
  /** When the phone learns about the block, in seconds after it was placed. */
  hears: number;
  /** When the block turns solid on that phone. */
  solid: number;
}

/**
 * A simplified model of the bug and its fix. The placing phone knows about its
 * block at once; the other hears about it after the message delay.
 */
export function lanes(clock: Clock, delaySeconds: number): [Lane, Lane] {
  const place = (hears: number): Lane => ({
    hears,
    solid: clock === 'own'
      // Counting down from when the message arrived repeats the delay.
      ? hears + GHOST_SECONDS
      // Counting from the server's timestamp cancels it, unless the message
      // arrives after the block should already be solid.
      : Math.max(GHOST_SECONDS, hears),
  });
  return [place(0), place(delaySeconds)];
}

/** The runner in the small screens: starts at the left edge as the block is placed, and reaches it after a second. */
const [START, WALL, SPEED] = [-14, 96, 110];

/** Where the runner is, and whether the block has stopped it. A block that is still harmless lets it through. */
export function runnerAt(seconds: number, solid: number): { along: number; stopped: boolean } {
  const arrives = (WALL - START) / SPEED;
  const stopped = seconds >= arrives && solid <= arrives;
  return { along: stopped ? WALL : Math.min(START + SPEED * seconds, 160), stopped };
}
