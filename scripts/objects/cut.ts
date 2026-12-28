import { type Color, Grid, type Point } from './grid.ts';

/** A surface made of triangles. Every three points in a row are one of them. */
export interface Mesh {
  points: Float32Array;
  normals: Float32Array;
  /** One color per point, when the model has them. */
  colors?: Uint8Array;
}

const MARGIN = 3;

/** Colors one cube, given its share of the way from the low corner of the model to the high one, and the way it faces. */
export type Painter = (share: Point, cube: Point, normal: Point) => Color | undefined;

/** Cuts a model into cubes, `tall` of them from bottom to top, and keeps the ones on the outside. */
export function cut({ points, normals, colors }: Mesh, tall: number, paint?: Painter): Grid {
  const [low, high]: [Point, Point] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (let i = 0; i < points.length; i++) {
    low[i % 3] = Math.min(low[i % 3], points[i]);
    high[i % 3] = Math.max(high[i % 3], points[i]);
  }
  const scale = tall / (high[1] - low[1]);
  const size = low.map((value, axis) => Math.ceil((high[axis] - value) * scale) + MARGIN * 2 + 1) as Point;
  const cells = size[0] * size[1] * size[2];
  const shell = new Uint8Array(cells);
  const lean = new Float32Array(cells * 3);
  const dye = new Uint8Array(cells * 3).fill(colors ? 0 : 220);
  const index = (x: number, y: number, z: number) => (y * size[2] + z) * size[0] + x;

  // Walk over every triangle in steps smaller than a cube, and mark the cubes it goes through.
  for (let t = 0; t < points.length; t += 9) {
    const corner = (k: number) => [0, 1, 2].map((axis) => (points[t + k * 3 + axis] - low[axis]) * scale + MARGIN);
    const [a, b, c] = [corner(0), corner(1), corner(2)];
    const between = (p: number[], q: number[]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const steps = Math.max(1, Math.ceil(Math.max(between(a, b), between(b, c), between(c, a)) / 0.45));
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; j <= steps - i; j++) {
        const share = [1 - (i + j) / steps, i / steps, j / steps];
        const [x, y, z] = [0, 1, 2].map((axis) => Math.round(a[axis] * share[0] + b[axis] * share[1] + c[axis] * share[2]));
        const cell = index(x, y, z);
        shell[cell] = 1;
        for (let k = 0; k < 9; k++) lean[cell * 3 + (k % 3)] += normals[t + k] * share[Math.floor(k / 3)];
        if (colors) {
          const nearest = t + share.indexOf(Math.max(...share)) * 3;
          dye.set(colors.subarray(nearest, nearest + 3), cell * 3);
        }
      }
    }
  }

  const grid = new Grid(...size);
  const outside = flood(shell, size);
  for (let y = 0; y < size[1]; y++) {
    for (let z = 0; z < size[2]; z++) {
      for (let x = 0; x < size[0]; x++) {
        const cell = index(x, y, z);
        if (outside[cell]) continue;
        const normal = [...lean.subarray(cell * 3, cell * 3 + 3)] as Point;
        const share = [x, y, z].map((value, axis) => (value - MARGIN) / (size[axis] - MARGIN * 2 - 1)) as Point;
        grid.set(x, y, z, normal, paint?.(share, [x, y, z], normal) ?? ([...dye.subarray(cell * 3, cell * 3 + 3)] as Color));
      }
    }
  }
  return grid;
}

/** Marks every cell that air can reach from the corner of the grid. */
function flood(shell: Uint8Array, [width, height, depth]: Point): Uint8Array {
  const reached = new Uint8Array(shell.length);
  const queue = [0];
  reached[0] = 1;
  while (queue.length) {
    const cell = queue.pop()!;
    const x = cell % width;
    const z = Math.floor(cell / width) % depth;
    const y = Math.floor(cell / width / depth);
    const next: [boolean, number][] = [
      [x > 0, cell - 1], [x < width - 1, cell + 1], [z > 0, cell - width], [z < depth - 1, cell + width],
      [y > 0, cell - width * depth], [y < height - 1, cell + width * depth],
    ];
    for (const [exists, neighbor] of next) {
      if (exists && !reached[neighbor] && !shell[neighbor]) { reached[neighbor] = 1; queue.push(neighbor); }
    }
  }
  return reached;
}
