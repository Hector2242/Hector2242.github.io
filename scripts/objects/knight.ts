import { readFileSync } from 'node:fs';
import { TALL } from '../../src/swarm/pack.ts';
import type { Mesh } from './cut.ts';
import { type Color, type Grid, type Point, hex } from './grid.ts';
import { noise } from './noise.ts';
import { type Chisel, type Sander, type Stain, sculpt } from './sculpt.ts';

const [LIGHT_WOOD, DARK_WOOD] = [hex('#f9e4cd'), hex('#d39f76')];
const [HAIR, SHADE] = [hex('#b4603f'), hex('#662a22')];
const [COPPER, FELT, INK] = [hex('#c06a46'), hex('#7d3a2c'), hex('#2a0a10')];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ramp = (from: number, to: number, value: number) => { const t = Math.min(Math.max((value - from) / (to - from), 0), 1); return t * t * (3 - 2 * t); };
const bell = (value: number) => Math.exp(-value * value);
/** In steps, because the file holds 256 colors at most. */
const blend = (a: Color, b: Color, t: number) => a.map((part, i) => Math.min(Math.round(mix(part, b[i], Math.min(Math.max(t, 0), 1)) / 6) * 6, 255)) as Color;

/** One cube, in the measure everything below uses: thousandths of the piece's height. */
const CUBE = 1000 / TALL;

/** The knight from "A Beautiful Game" (see README, Credits), with a carved mane, eyes, ears and nostrils, cut into grains. */
export const knight = (): Grid => sculpt({ mesh: read(), scale: 1 / CUBE, low: [-262, -14, -18], high: [262, 1078, 622] }, carve, stain, chest);

/** The model file holds the number of points and corners, places in hundredths of a millimeter, triangles, and normals. */
function read(): Mesh {
  const file = readFileSync(new URL('./models/knight.bin', import.meta.url));
  const data = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  const [count, corners] = new Uint32Array(data, 0, 2);
  const places = new Int16Array(data, 8, count * 3);
  const triangles = new Uint16Array(data, 8 + count * 6, corners);
  const facing = new Int8Array(data, 8 + count * 6 + corners * 2, count * 3);
  // Sideways from the middle, up from the foot, and ahead from the back to the nose. The model looks the other way.
  const measure = [(x: number) => x * 0.09988, (y: number) => (y + 39) * 0.09988, (z: number) => (2810 - z) * 0.1004];
  const points = Float32Array.from({ length: corners * 3 }, (_, i) => measure[i % 3](places[triangles[Math.floor(i / 3)] * 3 + (i % 3)]));
  const normals = Float32Array.from({ length: corners * 3 }, (_, i) => facing[triangles[Math.floor(i / 3)] * 3 + (i % 3)] * (i % 3 === 2 ? -1 : 1));
  return { points, normals };
}

/** A spot on the side of the head, turned so that `along` follows the head and `over` points to the forehead. */
const seenFrom = (ahead: number, up: number, tilt: number) => ([, y, z]: Point) => {
  const [dx, dy] = [z - ahead, y - up];
  return [dx * Math.cos(tilt) + dy * Math.sin(tilt), dy * Math.cos(tilt) - dx * Math.sin(tilt)];
};
const eye = seenFrom(438, 878, -0.72);
/** Half as long and half as high as the eyeball. */
const EYE = [19, 12];
const nostril = seenFrom(563, 746, 0.95);
const cheek = seenFrom(404, 800, -0.6);
/** How high the mouth runs. */
const lips = (ahead: number) => 713 - ((604 - ahead) / 100) ** 2 * 12;

/** The back of the neck is close to an arc, so the mane is laid out by its angle around the middle of that arc. */
const [ARC_AHEAD, ARC_UP] = [370, 590];
/** The locks of the mane, from the ears down. Each one starts at the crest and flows down along the neck. */
const LOCKS: Lock[] = [
  { from: -10, to: 62, reach: 86, half: 37, sway: 8 },
  { from: 6, to: 97, reach: 136, half: 45, sway: -12 },
  { from: 32, to: 108, reach: 104, half: 44, sway: 12 },
  { from: 54, to: 133, reach: 158, half: 45, sway: -11 },
  { from: 84, to: 137, reach: 92, half: 40, sway: 6 },
];
interface Lock {
  /** Where it starts and ends, in degrees. */
  from: number; to: number;
  /** How far its tip lies from the crest, half its width, and how much it sways on the way. */
  reach: number; half: number; sway: number;
}
interface Hair { height: number; dark: number; here: boolean; under: number }
const NONE: Hair = { height: 0, dark: 0, here: false, under: 0 };
/** The mane: a few long locks that lie over each other, with smooth grooves along them and a tip that follows the neck. */
function mane([side, up, ahead]: Point): Hair {
  const angle = (Math.atan2(ARC_AHEAD - ahead, up - ARC_UP) * 180) / Math.PI;
  if (angle < -6 || angle > 137 || up < 318) return NONE;
  // From the back edge of the neck inward.
  const inward = mix(400, mix(356, 392, ramp(62, 122, angle)), ramp(14, 52, angle)) - Math.hypot(ARC_AHEAD - ahead, up - ARC_UP);
  const deep = Math.max(inward, Math.abs(side) * 0.9);
  const fade = ramp(-6, 12, angle) * ramp(137, 126, angle) * ramp(318, 344, up);
  // Along the crest there's hair everywhere.
  const crest = mix(44, 78, ramp(34, 62, angle)) * fade - deep;
  const comb = 0.5 + 0.5 * Math.cos((deep * 0.027 + Math.sin(angle * 0.05) * 0.5) * Math.PI * 2);
  let best = crest > 0 ? { height: (17 - comb ** 4 * 4) * ramp(0, 14, crest), dark: comb ** 4 * 0.3, here: true, under: 0 } : NONE;
  // The upper locks lie on the lower ones.
  for (const { from, to, reach, half, sway } of LOCKS.toReversed()) {
    const along = (angle - from) / (to - from);
    if (along < 0 || along > 0.985) continue;
    const center = 12 + (reach - 12) * along ** 1.45 + sway * Math.sin(along * Math.PI * 2);
    const width = half * (along < 0.5 ? 0.6 + 0.4 * Math.sin(along * Math.PI) : Math.max(1 - ((along - 0.5) * 2) ** 1.7, 0) ** 0.95);
    // On its way down it covers everything up to the crest. Only the end of it hangs free.
    const across = (deep - center) / Math.max(deep < center ? width + 90 * ramp(0.66, 0.34, along) : width, 1);
    if (Math.abs(across) >= 1) {
      // It presses a soft shadow into the neck.
      const past = deep - center - width;
      if (!best.here && past > 0 && past < 16) best = { ...NONE, height: Math.min(best.height, -6 * bell((past - 5) / 5)), under: Math.max(best.under, bell((past - 4) / 6)) };
      continue;
    }
    const round = 1 - across * across;
    // The grooves follow the edges of the lock, so they all run into its tip.
    const groove = (0.5 + 0.5 * Math.cos((across * 1.3 + 0.1 * Math.sin(along * 5 + from)) * Math.PI * 2)) ** 3 * ramp(1, 0.82, along);
    // It rises out of the lock below it. A step there would catch the light like glitter.
    best = { height: Math.max((3 + 36 * round - groove * 9 * round) * mix(0.7, 1, fade), best.here ? best.height * ramp(1, 0.7, Math.max(across, 0)) - 3 : 0), dark: Math.max(groove * 0.42, ramp(0.7, 1, Math.abs(across)) * 0.2), here: true, under: 0 };
  }
  return best;
}

/** The distance to a cone from its foot to its tip, a little flat. */
function ear([side, up, ahead]: Point): number {
  const [dx, dy, dz] = [(Math.abs(side) - 56) * 1.25, up - 958, ahead - 366];
  const [ax, ay, az] = [12, 88, 26];
  const length = Math.hypot(ax, ay, az);
  const along = Math.min(Math.max((dx * ax + dy * ay + dz * az) / length / length, 0), 1);
  const away = Math.hypot(dx - ax * along, dy - ay * along, dz - az * along);
  // Hollow in front.
  const hollow = 9 * bell((dz - az * along - 14) / 9) * ramp(0.1, 0.3, along) * ramp(1, 0.75, along);
  return away - mix(25, 5, along ** 1.25) + hollow;
}

/** The folds low on the chest are too shallow for grains of this size and look like a smear, so they're sanded off. */
const chest: Sander = ([, up, ahead]) => ramp(322, 350, up) * ramp(560, 440, up) * ramp(215, 300, ahead);

const carve: Chisel = (distance, at) => {
  const [side, up, ahead] = at;
  let height = mane(at).height;
  if (Math.abs(side) > 22 && up > 640) {
    const [along, over] = eye(at);
    const ball = Math.hypot(along / EYE[0], over / EYE[1]);
    height += -18 * bell(Math.hypot(along / 38, (over + 1) / 24)) + (ball < 1 ? 13 * Math.sqrt(1 - ball * ball) : 0);
    height += 19 * bell((over - 24 + along * along * 0.011) / 10) * bell((along - 4) / 44) + 6 * bell((over + 21 - along * along * 0.01) / 7) * bell(along / 28);
    const [nx, ny] = nostril(at);
    const hole = Math.hypot(nx / 15, ny / 9);
    height += -20 * bell(hole) + 8 * bell((hole - 1.9) / 0.6);
    // The flat plate of the jaw, with a clear edge toward the throat.
    const [cx, cy] = cheek(at);
    height += 7 * ramp(1.08, 0.8, Math.hypot(cx / 80, cy / 64)) * ramp(30, 60, Math.abs(side));
  }
  if (ahead > 480 && up > 640) height -= 9 * bell((up - lips(ahead)) / 4.5) * ramp(496, 530, ahead);
  // Turned on a lathe: a round rim on the collar and two fine grooves in the foot.
  if (up < 320) height += 9 * bell((up - 275) / 9) - 6 * bell((up - 214) / 4.5) - 6 * bell((up - 168) / 4.5);
  return Math.min(distance - height / CUBE, ear(at) / CUBE);
};

const stain: Stain = (at, [x, y, z]) => {
  const [side, up, ahead] = at;
  if (up < 24) return FELT;
  if (up > 262 && up < 289) return COPPER;
  const hair = mane(at);
  if (hair.here) return blend(HAIR, SHADE, Math.round(hair.dark * 8) / 8);
  if (hair.under > 0.4) return blend(DARK_WOOD, SHADE, Math.round(hair.under * 0.5 * 6) / 6);
  if (Math.abs(side) > 22 && up > 640) {
    const [along, over] = eye(at);
    if (Math.hypot((along + 5) / 5, (over - 4) / 4.5) < 1) return hex('#fff4e8');
    if (Math.hypot(along / EYE[0], over / EYE[1]) < 1.02) return INK;
    if (Math.hypot(along / 27, (over + 1) / 18) < 1) return SHADE;
    const [nx, ny] = nostril(at);
    if (Math.hypot(nx / 15, ny / 9) < 1) return INK;
  }
  if (ahead > 492 && up > 640 && Math.abs(up - lips(ahead)) < 4.5) return SHADE;
  // Rings of the tree, bent a little: narrow dark lines with wide light bands between them, and fine pores along them.
  const age = (Math.hypot(side * 0.15 - 15, (ahead - 302) * 0.12) + noise(x * 0.035, y * 0.012, z * 0.035) * 20) * 0.8;
  // Good years leave wide, pale rings, and others narrow, dark ones.
  const grown = age / Math.PI / 2;
  const year = noise(Math.floor(grown) * 7.3 + 58, 3, 3);
  // A ring darkens toward the end of its summer and stops there, so one side of the line is crisp.
  const season = grown - Math.floor(grown);
  const rings = season ** mix(9, 2.6, year) * ramp(1, 0.93, season) * mix(0.35, 1.25, ramp(0.25, 0.75, year));
  const fine = (Math.sin(age * 3 + noise(x * 0.06, y * 0.02, z * 0.06) * 3) * 0.5 + 0.5) ** 6;
  return blend(LIGHT_WOOD, DARK_WOOD, Math.round((rings * 0.92 + fine * 0.36 + noise(x * 0.05, y * 0.02, z * 0.05) * 0.16 + noise(x * 0.3, y * 0.04, z * 0.3) * 0.12) * 14) / 14);
};
