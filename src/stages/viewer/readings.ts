import { blur } from './blur.ts';

/**
 * A small made-up experiment: a board with six
 * coils, and the field read at every spot of a grid above it, at three heights,
 * once per frequency. Each coil rings at its own frequency.
 */
export const COLUMNS = 72;
export const ROWS = 64;
export const HEIGHTS = [0, 0.34, 0.68];
export const SPOTS = COLUMNS * ROWS * HEIGHTS.length;

export const LOWEST = 60;
export const HIGHEST = 208;
export const STEP = 2;
export const FREQUENCIES = (HIGHEST - LOWEST) / STEP + 1;
export const READINGS = SPOTS * FREQUENCIES;

/**
 * How big these readings would be as a CSV file, in bytes: one line per reading, like
 * `3.5,1.7,0.34,172,0.8123`, for the frequencies from `from` to `to`.
 */
export function csvBytes(from = LOWEST, to = HIGHEST): number {
  // Both places on the board take 3 characters, and the value takes 6. Four commas and the end of the line make 5.
  const spots = HEIGHTS.reduce((sum, height) => sum + COLUMNS * ROWS * (3 + 3 + String(height).length + 6 + 5), 0);
  let bytes = 'x,y,height,frequency,value\n'.length;
  for (let frequency = from; frequency <= to; frequency += STEP) bytes += spots + SPOTS * String(frequency).length;
  return bytes;
}

/** Where each coil rings, in hertz, and how sharply. */
export const PEAKS = [76, 100, 124, 148, 172, 196];
const SHARPNESS = 10;
/** Distance between two spots on the grid. */
export const SPACING = 0.1;

/** The coils: middle and radius in grid spots from the lower left corner. `square` runs from 2, a circle, to 8, almost a square. */
export const COILS = [
  { x: 13.5, y: 47, radius: 9.5, square: 2 }, { x: 36, y: 48, radius: 7, square: 8 }, { x: 58, y: 46.5, radius: 10, square: 2 },
  { x: 13, y: 17, radius: 7.5, square: 8 }, { x: 36, y: 17.5, radius: 10.5, square: 2 }, { x: 60, y: 17, radius: 7.5, square: 8 },
];

/** How strongly a coil answers at a frequency: 1 at its own, falling off on both sides. */
export const response = (coil: number, frequency: number) => 1 / (1 + ((frequency - PEAKS[coil]) / SHARPNESS) ** 2);

/** A picture of one coil on a grid twice as fine as the readings: two turns of wire, 1 on the wire and 0 beside it. */
function paintCoil({ x, y, radius, square }: (typeof COILS)[number]): Float32Array {
  const picture = new Float32Array(COLUMNS * 2 * ROWS * 2);
  for (let row = 0; row < ROWS * 2; row++) {
    for (let column = 0; column < COLUMNS * 2; column++) {
      const out = (Math.abs(column / 2 - x) ** square + Math.abs(row / 2 - y) ** square) ** (1 / square);
      const toWire = Math.min(Math.abs(out - radius), Math.abs(out - radius * 0.52));
      picture[row * COLUMNS * 2 + column] = Math.min(Math.max(1.9 - toWire, 0), 1);
    }
  }
  return picture;
}

export class Experiment {
  /** Field of each coil at every spot. Any frequency is a weighted sum of these. */
  private readonly coils: Float32Array[];

  constructor() {
    this.coils = COILS.map((coil) => {
      const picture = paintCoil(coil);
      const all = new Float32Array(SPOTS);
      HEIGHTS.forEach((height, layer) => {
        // The field spreads out and weakens with height.
        const spread = blur(picture, COLUMNS * 2, ROWS * 2, Math.round(1 + height * 7));
        const strength = 1 / (1 + height * 0.9);
        for (let y = 0; y < ROWS; y++) {
          for (let x = 0; x < COLUMNS; x++) {
            const i = (y * 2 + 1) * COLUMNS * 2 + x * 2 + 1;
            all[(layer * ROWS + y) * COLUMNS + x] = spread[i] * strength;
          }
        }
      });
      return all;
    });
  }

  /** The whole table, in the order an instrument would write it: every frequency at one spot, then the next spot. */
  table(): Table {
    const [frequency, value] = [new Uint8Array(READINGS), new Float32Array(READINGS)];
    const weights = Array.from({ length: FREQUENCIES }, (_, step) => this.coils.map((_, coil) => response(coil, LOWEST + step * STEP)));
    for (let spot = 0, row = 0; spot < SPOTS; spot++) {
      for (let step = 0; step < FREQUENCIES; step++, row++) {
        frequency[row] = LOWEST + step * STEP;
        let sum = 0;
        for (let coil = 0; coil < this.coils.length; coil++) sum += this.coils[coil][spot] * weights[step][coil];
        value[row] = sum;
      }
    }
    return { frequency, value };
  }
}

/** Two columns of the table, one entry per row. The place of a row says which spot it belongs to. */
export interface Table { frequency: Uint8Array; value: Float32Array }

/** Reads every row and keeps the ones at one frequency, as an endpoint would have to without an index. */
export function filter({ frequency, value }: Table, wanted: number): Float32Array {
  const kept = new Float32Array(SPOTS);
  for (let row = 0, next = 0; row < READINGS; row++) if (frequency[row] === wanted) kept[next++] = value[row];
  return kept;
}

/** The strongest reading at each spot over the whole experiment. Needs every row. */
export function strongest({ value }: Table): Float32Array {
  const most = new Float32Array(SPOTS);
  for (let row = 0; row < READINGS; row++) {
    const spot = Math.floor(row / FREQUENCIES);
    if (value[row] > most[spot]) most[spot] = value[row];
  }
  return most;
}
