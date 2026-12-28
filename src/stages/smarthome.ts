/**
 * The safety project in the browser: its three devices, its monitors and its search, ported from Python.
 * The tests check that every fault is found at the depth, by the monitor and after the number of steps in the report.
 */
export const [OFF, ON, AUTO] = [0, 1, 2];
export const [DISARMED, ARMED, LOCKED_OUT] = [0, 1, 2];
export const [IDLE, HEATING, COOLING] = [0, 1, 2];
const TARGET = 5;

/** Everything the three devices remember between two ticks. */
export interface Home {
  /** Lamp: whether the button was down, its mode, and the timer that turns it off. */
  held: number; lamp: number; dim: number;
  /** Lock: its mode, wrong codes so far, and the timer of a lockout. */
  lock: number; wrong: number; timer: number;
  heat: number; degrees: number;
}
export const START: Home = { held: 0, lamp: OFF, dim: 0, lock: DISARMED, wrong: 0, timer: 0, heat: IDLE, degrees: TARGET };

/** What can happen in one tick. */
export interface Inputs { press: number; motion: number; arm: number; attempt: number; correct: number; outside: number }
export const NOTHING: Inputs = { press: 0, motion: 0, arm: 0, attempt: 0, correct: 0, outside: 0 };

/** Every combination the search tries at each tick, in the project's order. */
export const ALPHABET: Inputs[] = [0, 1].flatMap((press) => [0, 1].flatMap((motion) => [0, 1].flatMap((arm) =>
  [[0, 0], [1, 0], [1, 1]].flatMap(([attempt, correct]) => [-1, 0, 1].map((outside) => ({ press, motion, arm, attempt, correct, outside }))))));

export type Fault = 'press' | 'count' | 'below' | 'stuck' | 'inverted' | 'skip' | 'fast';
interface Outputs { light: number; pulse: number; heater: number; cooler: number; bolted: number }

/** One tick of all three devices. A fault switches one line to its broken version. */
export function tick(home: Home, now: Inputs, fault?: Fault): { next: Home; out: Outputs } {
  const next = { ...home };
  const pulse = now.press && !home.held ? 1 : 0;
  if (pulse) next.lamp = (home.lamp + 1) % 3;
  next.dim = next.lamp !== AUTO ? 0 : now.motion ? 10 : fault === 'below' ? home.dim - 1 : Math.max(home.dim - 1, 0);
  const light = next.lamp === ON || (next.lamp === AUTO && (fault === 'stuck' || next.dim > 0)) ? 1 : 0;
  next.held = fault === 'press' ? pulse : now.press;

  if (home.lock === DISARMED) {
    if (now.arm) Object.assign(next, { lock: ARMED, wrong: 0, timer: 0 });
  } else if (home.lock === ARMED) {
    if (now.attempt && now.correct) Object.assign(next, { lock: DISARMED, wrong: 0 });
    else if (now.attempt) {
      if (fault !== 'count') next.wrong++;
      if (next.wrong >= 3) Object.assign(next, { lock: LOCKED_OUT, timer: 10 });
    }
  } else {
    next.timer = Math.max(home.timer - (fault === 'skip' ? 2 : 1), 0);
    if (next.timer === 0) Object.assign(next, { lock: DISARMED, wrong: 0 });
  }

  if (home.heat === IDLE) next.heat = home.degrees < TARGET - 1 ? HEATING : home.degrees > TARGET + 1 ? COOLING : IDLE;
  else if (home.heat === HEATING ? home.degrees >= TARGET : home.degrees <= TARGET) next.heat = IDLE;
  const change = next.heat === HEATING ? (fault === 'fast' ? 2 : 1) : next.heat === COOLING ? -1 : now.outside;
  next.degrees = Math.min(Math.max(home.degrees + change, 0), 10);
  const heater = next.heat === HEATING && fault !== 'inverted' ? 1 : 0;
  return { next, out: { light, pulse, heater, cooler: next.heat === COOLING ? 1 : 0, bolted: next.lock === DISARMED ? 0 : 1 } };
}

const within = (value: number, most: number) => value >= 0 && value <= most;
/** The seventeen monitors, in the order the project runs them: the name of the first one that objects to a tick. */
export function firstToFire(home: Home, now: Inputs, next: Home, out: Outputs): string | undefined {
  const rules: [name: string, holds: boolean][] = [
    ['A1', out.pulse === (now.press && !home.held ? 1 : 0)],
    ['A2', next.held === now.press],
    ['A3', !(home.lock === ARMED && next.lock === LOCKED_OUT) || next.wrong === 3],
    ['A4', !(home.lock === ARMED && now.attempt && !now.correct) || next.wrong === home.wrong + 1],
    ['A5', home.lock !== LOCKED_OUT || next.timer === Math.max(home.timer - 1, 0)],
    ['B1', next.lamp !== OFF || !out.light],
    ['B2', next.lamp !== ON || !!out.light],
    ['B3', next.lamp !== AUTO || !!out.light === next.dim > 0],
    ['B4', next.lock === DISARMED || !!out.bolted],
    ['B5', next.lock !== DISARMED || !out.bolted],
    ['B6', next.heat !== HEATING || (!!out.heater && !out.cooler)],
    ['B7', next.heat !== COOLING || (!!out.cooler && !out.heater)],
    ['B8', next.heat !== IDLE || (!out.heater && !out.cooler)],
    ['C1', within(next.dim, 10)],
    ['C2', within(next.wrong, 3)],
    ['C3', within(next.timer, 10)],
    ['C4', within(next.degrees, 10)],
  ];
  return rules.find(([, holds]) => !holds)?.[0];
}

export interface Step { inputs: Inputs; home: Home }
export interface Found {
  /** The shortest way to make a monitor fire, and which one it was. Missing if nothing fires in time. */
  path?: Step[];
  monitor?: string;
  /** Steps tried, and the different states they were tried from. */
  tried: number;
  states: number;
}
const keyOf = ({ held, lamp, dim, lock, wrong, timer, heat, degrees }: Home) =>
  (((((((held * 3 + lamp) * 13 + dim + 1) * 3 + lock) * 5 + wrong) * 11 + timer) * 3 + heat) * 11) + degrees;

/** Breadth first: every state one tick away, then two, and so on. The first violation is also the nearest. */
export function search(fault: Fault, deepest = 8): Found {
  interface Node { home: Home; depth: number; inputs: Inputs; from?: Node }
  const queue: Node[] = [{ home: START, depth: 0, inputs: NOTHING }];
  const seen = new Set([keyOf(START)]);
  let tried = 0;
  let at = 0;
  for (; at < queue.length && queue[at].depth < deepest; at++) {
    const node = queue[at];
    for (const inputs of ALPHABET) {
      tried++;
      const { next, out } = tick(node.home, inputs, fault);
      const monitor = firstToFire(node.home, inputs, next, out);
      if (monitor) {
        const path: Step[] = [{ inputs, home: next }];
        for (let back: Node | undefined = node; back?.from; back = back.from) path.unshift({ inputs: back.inputs, home: back.home });
        return { path, monitor, tried, states: at + 1 };
      }
      const key = keyOf(next);
      if (!seen.has(key)) { seen.add(key); queue.push({ home: next, depth: node.depth + 1, inputs, from: node }); }
    }
  }
  return { tried, states: at };
}
