import { AUTO, COOLING, DISARMED, type Fault, HEATING, type Home, type Inputs, LOCKED_OUT, NOTHING, OFF, type Step } from './smarthome.ts';

type Device = 'lamp' | 'lock' | 'thermostat';
interface Broken {
  id: Fault;
  name: string;
  device: Device;
  /** What the broken device does, and the rule that should notice. */
  does: string;
  rule: string;
  /** Ticks until a monitor fires, from table 3 of the report. Missing for the one that none of them noticed. */
  ticks?: number;
}

/** The seven ways the project breaks its devices. */
export const FAULTS: Broken[] = [
  { id: 'press', name: 'Lamp forgets the last button press', device: 'lamp', ticks: 2, does: 'A button that is held down looks released after one tick.', rule: 'The lamp has to remember whether the button is down.' },
  { id: 'count', name: 'Lock doesn’t count a failed attempt', device: 'lock', ticks: 2, does: 'A wrong code changes nothing.', rule: 'Every wrong code has to raise the count by one.' },
  { id: 'below', name: 'Lamp timer has no lower limit', device: 'lamp', ticks: 3, does: 'The timer keeps going down after zero.', rule: 'The timer has to stay between 0 and 10.' },
  { id: 'stuck', name: 'Lamp stays on in automatic mode', device: 'lamp', ticks: 3, does: 'The light ignores its timer.', rule: 'In automatic mode, the light is on only while the timer runs.' },
  { id: 'inverted', name: 'Heater command is inverted', device: 'thermostat', ticks: 3, does: 'The heater stays off while the thermostat is heating.', rule: 'Heating means that the heater is on.' },
  { id: 'skip', name: 'Lockout timer skips a tick', device: 'lock', ticks: 5, does: 'After three wrong codes, the timer goes down by two.', rule: 'In a lockout, the timer has to go down by exactly one.' },
  { id: 'fast', name: 'Thermostat heats twice as fast', device: 'thermostat', does: 'The house warms by two degrees a tick.', rule: 'No rule covers how fast the temperature changes.' },
];

/** What a visitor can do to each device in one tick. */
export const ACTIONS: Record<Device, [name: string, inputs: Partial<Inputs>][]> = {
  lamp: [['Hold the button', { press: 1 }], ['Walk past', { motion: 1 }], ['Do nothing', {}]],
  lock: [['Arm the lock', { arm: 1 }], ['Enter a wrong code', { attempt: 1 }], ['Enter the right code', { attempt: 1, correct: 1 }], ['Do nothing', {}]],
  thermostat: [['Colder outside', { outside: -1 }], ['Warmer outside', { outside: 1 }], ['Do nothing', {}]],
};
/** The action that a step of the search stands for. The search also moves the other two devices, which doesn't matter here. */
export const actionOf = (device: Device, { inputs }: Step) =>
  ACTIONS[device].find(([, some]) => (Object.keys(NOTHING) as (keyof Inputs)[]).every((key) => {
    const mine = { lamp: ['press', 'motion'], lock: ['arm', 'attempt', 'correct'], thermostat: ['outside'] }[device].includes(key);
    return !mine || inputs[key] === (some[key] ?? 0);
  }))?.[0] ?? 'Several at once';

/** How a device looks after a tick, in short lines. */
export function lookOf(device: Device, home: Home, fault: Fault): string[] {
  if (device === 'lamp') {
    const lit = home.lamp !== OFF && (home.lamp !== AUTO || home.dim > 0 || fault === 'stuck');
    return [home.lamp === OFF ? 'Off' : home.lamp === AUTO ? `Automatic, timer ${home.dim}` : 'On', lit ? 'Light on' : 'Light off', `Memory: button ${home.held ? 'down' : 'up'}`];
  }
  if (device === 'lock') {
    return [home.lock === DISARMED ? 'Disarmed' : home.lock === LOCKED_OUT ? 'Locked out' : 'Armed', home.lock === LOCKED_OUT ? `Timer ${home.timer}` : `${home.wrong} wrong ${home.wrong === 1 ? 'code' : 'codes'}`];
  }
  const heater = home.heat === HEATING && fault !== 'inverted';
  return [home.heat === HEATING ? 'Heating' : home.heat === COOLING ? 'Cooling' : 'Idle', `Heater ${heater ? 'on' : 'off'}`, `${home.degrees} degrees`];
}

/** Which of those lines a monitor objects to. */
export const WRONG: Record<string, number> = { A2: 2, A4: 1, A5: 1, B3: 1, B6: 1, C1: 0 };

/** Why a monitor fired, given the tick before and the tick itself. */
export function reasonFor(monitor: string, before: Home, after: Home): string {
  switch (monitor) {
    case 'A2': return 'The button is still down, but the lamp has already forgotten the press.';
    case 'A4': return `A wrong code was entered, and the count stayed at ${after.wrong}.`;
    case 'A5': return `The timer went from ${before.timer} to ${after.timer} in one tick. No range was broken: ${after.timer} is a perfectly good value.`;
    case 'B3': return 'The timer is at zero, so the light should be off.';
    case 'B6': return 'The thermostat is heating, and the heater is off.';
    case 'C1': return `The timer is at ${after.dim}.`;
    default: return 'A rule was broken.';
  }
}
