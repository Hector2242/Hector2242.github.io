import type { Mesh } from './cut.ts';
import { type Color, Grid, type Point } from './grid.ts';

/** How far around a surface its distance is worked out, in cubes. Carving can't go deeper or higher than this. */
const NEAR = 8;

/** Changes a shape by its distance to the surface, in cubes: below 0 is inside. `at` is in the model's own measure. */
export type Chisel = (distance: number, at: Point) => number;
/** Colors a cube. `raised` says how far carving moved the surface there, in cubes. */
export type Stain = (at: Point, cube: Point, raised: number) => Color;
/** How much of a spot is sanded smooth before carving, from 0 to 1. */
export type Sander = (at: Point) => number;

interface Work {
  mesh: Mesh;
  /** Cubes per unit of the model, and the lowest corner to cover, both after moving the model into its own measure. */
  scale: number;
  low: Point;
  high: Point;
}

/** Cuts a model into cubes like `cut`, and carves it on the way. Small forms come out round, because they're worked out as distances and not as cubes. */
export function sculpt({ mesh, scale, low, high }: Work, chisel: Chisel, stain: Stain, sander: Sander = () => 0): Grid {
  const size = low.map((value, axis) => Math.ceil((high[axis] - value) * scale) + 1) as Point;
  const place = (x: number, y: number, z: number): Point => [low[0] + x / scale, low[1] + y / scale, low[2] + z / scale];
  const field = distances(mesh, scale, low, size);
  const index = (x: number, y: number, z: number) => (y * size[2] + z) * size[0] + x;
  const smooth = soften(field, size);
  const carved = new Float32Array(field.length);
  for (let y = 0, i = 0; y < size[1]; y++) {
    for (let z = 0; z < size[2]; z++) {
      for (let x = 0; x < size[0]; x++, i++) {
        const at = place(x, y, z);
        const sanded = sander(at);
        carved[i] = chisel(field[i] * (1 - sanded) + smooth[i] * sanded, at);
      }
    }
  }

  const grid = new Grid(...size);
  for (let y = 1; y < size[1] - 1; y++) {
    for (let z = 1; z < size[2] - 1; z++) {
      for (let x = 1; x < size[0] - 1; x++) {
        const i = index(x, y, z);
        if (carved[i] >= 0) continue;
        const slope = [carved[i + 1] - carved[i - 1], carved[index(x, y + 1, z)] - carved[index(x, y - 1, z)], carved[index(x, y, z + 1)] - carved[index(x, y, z - 1)]] as Point;
        grid.set(x, y, z, slope, stain(place(x, y, z), [x, y, z], field[i] - carved[i]));
      }
    }
  }
  return grid;
}

/** The same distances, each one the average of those around it: three passes along each axis come close to a round blur. */
function soften(field: Float32Array, [width, height, depth]: Point, reach = 5): Float32Array {
  const out = Float32Array.from(field);
  const line = new Float32Array(Math.max(width, height, depth));
  for (const [length, step, starts] of [
    [width, 1, (i: number) => i * width], [depth, width, (i: number) => i % width + Math.floor(i / width) * width * depth], [height, width * depth, (i: number) => i],
  ] as [number, number, (i: number) => number][]) {
    for (let i = 0; i < field.length / length; i++) {
      const start = starts(i);
      for (let pass = 0; pass < 3; pass++) {
        for (let k = 0; k < length; k++) line[k] = out[start + k * step];
        let sum = 0;
        const pick = (k: number) => line[Math.min(Math.max(k, 0), length - 1)];
        for (let k = -reach; k <= reach; k++) sum += pick(k);
        for (let k = 0; k < length; k++) { out[start + k * step] = sum / (reach * 2 + 1); sum += pick(k + reach + 1) - pick(k - reach); }
      }
    }
  }
  return out;
}

/** The distance from every cube near the surface to it, below 0 inside. Further away it stays at NEAR. */
function distances({ points, normals }: Mesh, scale: number, low: Point, [width, height, depth]: Point): Float32Array {
  const [nearest, sign] = [new Float32Array(width * height * depth).fill(NEAR * NEAR), new Int8Array(width * height * depth)];
  const at = (value: number, axis: number) => (value - low[axis]) * scale;
  for (let t = 0; t < points.length; t += 9) {
    const [a, b, c] = [0, 3, 6].map((k) => [0, 1, 2].map((axis) => at(points[t + k + axis], axis)) as Point);
    const from = [0, 1, 2].map((axis) => Math.max(Math.floor(Math.min(a[axis], b[axis], c[axis]) - NEAR), 0));
    const to = [width, height, depth].map((cells, axis) => Math.min(Math.ceil(Math.max(a[axis], b[axis], c[axis]) + NEAR), cells - 1));
    for (let y = from[1]; y <= to[1]; y++) {
      for (let z = from[2]; z <= to[2]; z++) {
        for (let x = from[0]; x <= to[0]; x++) {
          const cell = (y * depth + z) * width + x;
          const [u, v] = closest([x, y, z], a, b, c);
          const w = 1 - u - v;
          const [dx, dy, dz] = [x - (a[0] * w + b[0] * u + c[0] * v), y - (a[1] * w + b[1] * u + c[1] * v), z - (a[2] * w + b[2] * u + c[2] * v)];
          const square = dx * dx + dy * dy + dz * dz;
          if (square >= nearest[cell]) continue;
          nearest[cell] = square;
          const facing = [0, 1, 2].map((axis) => normals[t + axis] * w + normals[t + 3 + axis] * u + normals[t + 6 + axis] * v);
          sign[cell] = dx * facing[0] + dy * facing[1] + dz * facing[2] < 0 ? -1 : 1;
        }
      }
    }
  }
  // Air comes in from the corner and stops at the surface. What it can't reach is inside.
  const reached = new Uint8Array(nearest.length);
  const queue = [0];
  reached[0] = 1;
  while (queue.length) {
    const cell = queue.pop()!;
    const x = cell % width;
    const z = Math.floor(cell / width) % depth;
    const y = Math.floor(cell / width / depth);
    for (const [exists, next] of [[x > 0, cell - 1], [x < width - 1, cell + 1], [z > 0, cell - width], [z < depth - 1, cell + width], [y > 0, cell - width * depth], [y < height - 1, cell + width * depth]] as [boolean, number][]) {
      if (exists && !reached[next] && nearest[next] > 0.75) { reached[next] = 1; queue.push(next); }
    }
  }
  return nearest.map((square, cell) => Math.sqrt(square) * (square > 0.75 ? (reached[cell] ? 1 : -1) : sign[cell]));
}

const dot = (p: Point, q: Point) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const minus = (p: Point, q: Point): Point => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];

/** The spot of a triangle that is closest to a point, as shares of its second and third corner (after Ericson, Real-Time Collision Detection). */
function closest(p: Point, a: Point, b: Point, c: Point): [number, number] {
  const [ab, ac, ap] = [minus(b, a), minus(c, a), minus(p, a)];
  const [d1, d2] = [dot(ab, ap), dot(ac, ap)];
  if (d1 <= 0 && d2 <= 0) return [0, 0];
  const bp = minus(p, b);
  const [d3, d4] = [dot(ab, bp), dot(ac, bp)];
  if (d3 >= 0 && d4 <= d3) return [1, 0];
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return [d1 / (d1 - d3), 0];
  const cp = minus(p, c);
  const [d5, d6] = [dot(ab, cp), dot(ac, cp)];
  if (d6 >= 0 && d5 <= d6) return [0, 1];
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return [0, d2 / (d2 - d6)];
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return [1 - w, w]; }
  const all = va + vb + vc;
  return [vb / all, vc / all];
}
