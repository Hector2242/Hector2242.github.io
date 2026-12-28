import * as THREE from 'three';
import { COLUMNS, MOST_GRAINS, ROWS, type Solid, unpack } from './pack.ts';
import { type Point, type Pose, turn } from './things.ts';

/** An object ready for the graphics card: four numbers per grain in each list. */
export interface Grains {
  count: number;
  /** Where it belongs, measured from the middle, and how exposed it is to the wind, from 0 to 1. */
  homes: Float32Array<ArrayBuffer>;
  /** Color, and how open to the sky. */
  looks: Uint8Array<ArrayBuffer>;
  /** The way the surface faces, and how much sun it gets. */
  leans: Uint8Array<ArrayBuffer>;
  /** What the visitor sees of the object, in grains: size, and where its middle is. */
  view: { width: number; height: number; x: number; y: number };
  /** Where it touches the ground, measured from the middle, and how far its foot reaches from there. */
  foot: { x: number; y: number; z: number; wide: number };
}

/** 0 below the first value, 1 above the second, and smooth in between. */
const ramp = (from: number, to: number, value: number) => { const t = Math.min(Math.max((value - from) / (to - from), 0), 1); return t * t * (3 - 2 * t); };

/** Small repeatable random numbers (mulberry32), so every visit shows the same object. */
export function dice(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function prepare({ count, places, colors, normals, sky, sun }: Solid, pose: Pose): Grains {
  const [low, high] = [[255, 255, 255], [0, 0, 0]];
  for (let i = 0; i < places.length; i++) {
    low[i % 3] = Math.min(low[i % 3], places[i]);
    high[i % 3] = Math.max(high[i % 3], places[i]);
  }
  const middle = low.map((value, axis) => (value + high[axis]) / 2);
  const home = (i: number): Point => [places[i * 3] - middle[0], places[i * 3 + 1] - middle[1], places[i * 3 + 2] - middle[2]];

  let [left, right, bottom, top] = [Infinity, -Infinity, Infinity, -Infinity];
  const seen = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const [x, y] = turn(home(i), pose);
    seen.set([x, y], i * 2);
    left = Math.min(left, x); right = Math.max(right, x); bottom = Math.min(bottom, y); top = Math.max(top, y);
  }

  // Its lowest layers say where it stands.
  const sole = Array.from({ length: count }, (_, i) => i).filter((i) => places[i * 3 + 1] < low[1] + 3).map(home);
  const [footX, footZ] = [0, 2].map((axis) => sole.reduce((sum, spot) => sum + spot[axis], 0) / sole.length);
  const wide = Math.max(...sole.map(([x, , z]) => Math.hypot(x - footX, z - footZ)));

  const grains: Grains = {
    foot: { x: footX, y: low[1] - middle[1] - 0.5, z: footZ, wide },
    count, homes: new Float32Array(MOST_GRAINS * 4), looks: new Uint8Array(MOST_GRAINS * 4), leans: new Uint8Array(MOST_GRAINS * 4),
    view: { width: right - left + 1, height: top - bottom + 1, x: (left + right) / 2, y: (bottom + top) / 2 },
  };
  const random = dice(7);
  for (let i = 0; i < count; i++) {
    const [x, y] = [seen[i * 2], seen[i * 2 + 1]];
    // The wind blows to the left. It takes that side first, and the foot of the object last.
    // What leans out to the right goes with the top of the neck, or it would hang in the air alone.
    const high = (y - bottom) / (top - bottom);
    const early = ((right - x) / (right - left)) * (0.42 + 0.58 * ramp(0, 0.45, high));
    // A little out of line, so they don't show the grid they were cut on.
    grains.homes.set(home(i).map((value) => value + (random() - 0.5) * 0.5), i * 4);
    grains.homes[i * 4 + 3] = Math.max(early, 0.5 * ramp(0.5, 0.66, high));
    for (const axis of [0, 1, 2]) {
      grains.looks[i * 4 + axis] = colors[i * 3 + axis];
      grains.leans[i * 4 + axis] = normals[i * 3 + axis] + 128;
    }
    grains.looks[i * 4 + 3] = sky[i];
    grains.leans[i * 4 + 3] = sun[i];
  }
  return grains;
}

export type Textures = Record<'homes' | 'looks' | 'leans', THREE.DataTexture>;

export function toTextures({ homes, looks, leans }: Grains): Textures {
  const texture = (data: Grains['homes' | 'looks'], type: THREE.TextureDataType) => {
    const made = new THREE.DataTexture(data, COLUMNS, ROWS, THREE.RGBAFormat, type);
    made.needsUpdate = true;
    return made;
  };
  return { homes: texture(homes, THREE.FloatType), looks: texture(looks, THREE.UnsignedByteType), leans: texture(leans, THREE.UnsignedByteType) };
}

/** Turns the contents of an object's file into grains. */
export async function open(data: Uint8Array<ArrayBuffer>, pose: Pose): Promise<Grains> {
  // Some servers unzip the file on the way, so look before unzipping.
  const zipped = data[0] === 0x1f && data[1] === 0x8b;
  if (!zipped) return prepare(unpack(data), pose);
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
  return prepare(unpack(new Uint8Array(await new Response(stream).arrayBuffer())), pose);
}
