import { describe, expect, it } from 'vitest';
import { SPECTRUM } from '../src/data/spectrum.ts';
import { GHOST_SECONDS, lanes, runnerAt } from '../src/stages/clocks.ts';
import { simulateDrop } from '../src/stages/drop.ts';
import { FAULTS, actionOf } from '../src/stages/faults.ts';
import { LIMIT } from '../src/stages/DropDemo.tsx';
import { CHAPTERS, FILM_LENGTH } from '../src/stages/GroveFilm.tsx';
import { arrivalOn, dayAt, secondsAt } from '../src/stages/GroveStage.tsx';
import { LISTING, ruleSays, score } from '../src/stages/listing.ts';
import { OPTIONS, type Option, RESTED, choose } from '../src/stages/needs.ts';
import { ALPHABET, START, firstToFire, search, tick } from '../src/stages/smarthome.ts';
import { SAMPLES, SPRINGS, easingOf, solve } from '../src/stages/spring.ts';
import { LOCKED, THEMES, type Theme, loadToast } from '../src/stages/toast.ts';
import { COILS, COLUMNS, Experiment, FREQUENCIES, HEIGHTS, PEAKS, READINGS, ROWS, SPOTS, csvBytes, filter, strongest } from '../src/stages/viewer/readings.ts';

describe('the field viewer', () => {
  const table = new Experiment().table();
  /** The strongest reading on a coil's outer wire, in the lowest layer. */
  const over = (values: Float32Array, coil: number) => {
    const { x, y, radius } = COILS[coil];
    return Math.max(...[-1, 0, 1].map((nudge) => values[Math.round(y) * COLUMNS + Math.round(x + radius) + nudge]));
  };

  it('has the numbers it claims', () => {
    expect(SPOTS).toBe(COLUMNS * ROWS * HEIGHTS.length);
    expect(READINGS).toBe(SPOTS * FREQUENCIES);
    expect(filter(table, 172)).toHaveLength(SPOTS);
    expect(COILS).toHaveLength(PEAKS.length);
  });
  it('has a row for every reading, and finds them all again at the right spot', () => {
    expect(table.value).toHaveLength(READINGS);
    const spot = 4321;
    expect(filter(table, 100)[spot]).toBe(table.value[spot * FREQUENCIES + (100 - 60) / 2]);
  });
  it('would send 23.6 MB in all, and a 75th of it for one frequency', () => {
    expect(csvBytes() / 1e6).toBeCloseTo(23.6, 1);
    expect(csvBytes(172, 172) / 1e6).toBeCloseTo(0.3, 1);
  });
  it('lights each coil at its own frequency', () => {
    PEAKS.forEach((frequency, coil) => {
      const values = filter(table, frequency);
      PEAKS.forEach((_, other) => { if (other !== coil) expect(over(values, coil)).toBeGreaterThan(over(values, other) * 3); });
    });
  });
  it('is weaker further from the board', () => {
    const values = filter(table, PEAKS[4]);
    const strongest = (layer: number) => Math.max(...values.subarray(layer * COLUMNS * ROWS, (layer + 1) * COLUMNS * ROWS));
    expect(strongest(0)).toBeGreaterThan(strongest(1));
    expect(strongest(1)).toBeGreaterThan(strongest(2));
  });
  it('shows every coil at full strength once everything is loaded', () => {
    const values = strongest(table);
    for (let coil = 0; coil < PEAKS.length; coil++) expect(over(values, coil)).toBeGreaterThan(0.6);
  });
  it('keeps every coil on the board', () => {
    for (const { x, y, radius } of COILS) {
      expect(Math.min(x, COLUMNS - x, y, ROWS - y) - radius).toBeGreaterThan(1.5);
    }
  });
});

describe('the listing', () => {
  it('has three functions, and the rule and the network each miss one', () => {
    expect(LISTING.filter(({ starts }) => starts)).toHaveLength(3);
    expect(score(LISTING, (i) => ruleSays(LISTING, i))).toEqual({ found: 2, missed: 1, falseAlarms: 1 });
    expect(score(LISTING, (i) => LISTING[i].network > 0.5)).toEqual({ found: 2, missed: 1, falseAlarms: 0 });
  });
  it('counts what the visitor marked', () => {
    const first = LISTING.findIndex(({ starts }) => starts);
    expect(score(LISTING, (i) => i === first || i === 0)).toEqual({ found: 1, missed: 2, falseAlarms: 1 });
  });
  it('runs in address order', () => {
    LISTING.slice(1).forEach(({ address }, i) => expect(address).toBeGreaterThan(LISTING[i].address));
  });
});

describe('the year of commits', () => {
  it('maps days to film time and back', () => {
    for (const day of [0, 1, 3, 40, 200, 364, 365]) expect(dayAt(secondsAt(day))).toBe(day);
    expect(dayAt(99)).toBe(365);
  });
  it('names the latest arrival', () => {
    expect(arrivalOn(0)).toBe('Bare ground');
    expect(arrivalOn(69)).toBe('Songbirds');
    expect(arrivalOn(70)).toBe('Frogs');
    expect(arrivalOn(365)).toBe('The ancient grove');
  });
});

describe('what the doe does next', () => {
  it('goes with the highest score', () => {
    expect(choose(RESTED)).toBe('graze');
    expect(choose({ ...RESTED, thirst: 0.9 })).toBe('drink');
    expect(choose({ ...RESTED, hunger: 0, curiosity: 0.9 })).toBe('travel');
  });
  it('can be brought to do everything on the list', () => {
    const needs: Record<Option, Partial<typeof RESTED>> = {
      graze: {}, drink: { thirst: 1 }, rest: { hunger: 0.2, fatigue: 1 }, travel: { hunger: 0, curiosity: 1 }, greet: { hunger: 0, curiosity: 0 },
    };
    for (const key of Object.keys(OPTIONS) as Option[]) expect(choose({ ...RESTED, ...needs[key] })).toBe(key);
  });
  it('lets danger, weather and her fawn cut in, in that order', () => {
    expect(choose({ ...RESTED, hunger: 1 }, ['strays', 'storm', 'wolf'])).toBe('wolf');
    expect(choose(RESTED, ['strays', 'storm'])).toBe('storm');
    expect(choose(RESTED, ['strays'])).toBe('strays');
  });
});

describe('the film', () => {
  it('has its parts in order and a length after the last one', () => {
    const starts = CHAPTERS.map(([at]) => at);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
    const [minutes, seconds] = FILM_LENGTH.split(':').map(Number);
    expect(minutes * 60 + seconds).toBeGreaterThan(starts.at(-1)!);
    expect(minutes * 60 + seconds).toBeLessThanOrEqual(180);
  });
});

describe('the springs', () => {
  it('start at rest, end on target and fit in one CSS value', () => {
    for (const { seconds, bounce } of Object.values(SPRINGS)) {
      const { points, ms } = solve(seconds, bounce);
      expect(points).toHaveLength(SAMPLES + 1);
      expect([points[0], points.at(-1)]).toEqual([0, 1]);
      expect(Math.abs(points.at(-2)! - 1)).toBeLessThan(0.01);
      expect(ms).toBeGreaterThan(seconds * 1000);
      expect(easingOf(points)).toMatch(/^linear\(0, [\d., ]+, 1\)$/);
    }
  });
  it('overshoot only when they bounce', () => {
    expect(Math.max(...solve(0.45, 0).points)).toBe(1);
    // A damping ratio of one half overshoots by 16.3%.
    expect(Math.max(...solve(0.35, 0.5).points)).toBeCloseTo(1.163, 2);
  });
});

describe('the spectrum', () => {
  it('almost blocks the light at the three marked motions', () => {
    const lowest = (from: number, to: number) => Math.min(...SPECTRUM.filter(([at]) => at <= from && at >= to).map(([, low]) => low));
    expect(lowest(2985, 2790)).toBeLessThan(2);
    expect(lowest(1500, 1405)).toBeLessThan(2);
    expect(lowest(765, 680)).toBeLessThan(2);
    expect(lowest(2300, 1900)).toBeGreaterThan(50);
  });
});

describe('two phones and one block', () => {
  it('disagree by the message delay when each counts for itself', () => {
    const [first, second] = lanes('own', 0.32);
    expect(second.solid - first.solid).toBeCloseTo(0.32);
  });
  it('agree on a shared clock until the message is later than the wait', () => {
    expect(lanes('shared', 0.32)[1].solid).toBe(GHOST_SECONDS);
    expect(lanes('shared', 1)[1].solid).toBe(1);
  });
});

describe('the runner on the small screens', () => {
  const stops = (clock: 'own' | 'shared', delay: number) => lanes(clock, delay).map(({ solid }) => runnerAt(9, solid).stopped);
  it('is stopped on one phone and not on the other by the bug, and by both once it is fixed', () => {
    expect(stops('own', 0.32)).toEqual([true, false]);
    expect(stops('shared', 0.32)).toEqual([true, true]);
  });
  it('is stopped where the block stands', () => {
    expect(runnerAt(9, 0.8).along).toBeLessThan(runnerAt(9, 2).along);
  });
});

describe('the safety monitors', () => {
  it('fire at the tick, by the name and after the number of steps in the report', () => {
    const report: Record<string, [monitor: string, ticks: number, tried: number]> = {
      press: ['A2', 2, 469], below: ['C1', 3, 2197], stuck: ['B3', 3, 2197], count: ['A4', 2, 220], skip: ['A5', 5, 12_961], inverted: ['B6', 3, 865],
    };
    for (const { id, ticks } of FAULTS) {
      const { path, monitor, tried } = search(id);
      expect([monitor, path?.length, id === 'fast' ? undefined : tried]).toEqual(report[id] ?? [undefined, undefined, undefined]);
      expect(ticks).toBe(path?.length);
    }
  });
  it('stay quiet while nothing is broken', () => {
    let home = START;
    // The same inputs in a different order each time around, for a thousand ticks.
    for (let i = 0; i < 1000; i++) {
      const inputs = ALPHABET[(i * 29 + Math.floor(i / 72)) % ALPHABET.length];
      const { next, out } = tick(home, inputs);
      expect(firstToFire(home, inputs, next, out)).toBeUndefined();
      home = next;
    }
  });
  it('can name every step of the way', () => {
    for (const { id, device } of FAULTS) for (const step of search(id).path ?? []) expect(actionOf(device, step)).not.toBe('Several at once');
  });
});

describe('the pop-ups', () => {
  it.each(Object.keys(THEMES) as Theme[])('show another achievement for every unlock in %s, and platinum for the last', async (theme) => {
    const labelOf = (markup: string) => markup.match(/class="ac-eyebrow-label">([^<]*)</)![1].toLowerCase();
    expect(labelOf(await loadToast(theme))).toMatch(/^(gold|silver|bronze) trophy$/);
    const names = new Set<string>();
    for (let i = 1; i <= LOCKED.length; i++) {
      const markup = await loadToast(theme, i);
      const name = markup.match(/class="ac-title">([^<]*)</)![1];
      expect(LOCKED[i - 1]).toBe(`${name}, ${labelOf(markup).split(' ')[0]}`);
      names.add(name);
    }
    expect(names.size).toBe(LOCKED.length);
    expect(labelOf(await loadToast(theme, LOCKED.length))).toBe('platinum trophy');
  });
});

describe('the parachute', () => {
  it('gives two answers for two step sizes when it opens in an instant', () => {
    expect(simulateDrop(0, 0.01).peak).toBeCloseTo(69.2, 1);
    expect(simulateDrop(0, 0.005).peak).toBeCloseTo(79.6, 1);
  });
  it('keeps climbing as the steps get smaller', () => {
    const peaks = [0.01, 0.005, 0.0025, 0.00125].map((step) => simulateDrop(0, step).peak);
    peaks.slice(1).forEach((peak, i) => expect(peak).toBeGreaterThan(peaks[i] * 1.03));
    expect(Math.round(simulateDrop(0, 0.00005).peak)).toBe(LIMIT);
  });
  it('settles on one answer when it takes two seconds', () => {
    expect(simulateDrop(2, 0.01).peak).toBeCloseTo(4.03, 2);
    expect(simulateDrop(2, 0.005).peak).toBeCloseTo(4.03, 2);
  });
});
