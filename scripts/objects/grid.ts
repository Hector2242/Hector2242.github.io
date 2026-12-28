import type { Solid } from '../../src/swarm/pack.ts';
import { LIGHT, type Point, type Pose, turnBack } from '../../src/swarm/things.ts';

export type { Point };

export type Color = [r: number, g: number, b: number];
export const hex = (code: string): Color => [1, 3, 5].map((i) => parseInt(code.slice(i, i + 2), 16)) as Color;

/** A block of space cut into cubes. Fill it in, then peel off the outer layer. */
export class Grid {
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  private readonly solid: Uint8Array;
  private readonly normals: Float32Array;
  private readonly colors: Uint8Array;

  constructor(width: number, height: number, depth: number) {
    if (Math.max(width, height, depth) > 256) throw new RangeError('A grid can be 256 cubes at most');
    [this.width, this.height, this.depth] = [width, height, depth];
    const cells = width * height * depth;
    this.solid = new Uint8Array(cells);
    this.normals = new Float32Array(cells * 3);
    this.colors = new Uint8Array(cells * 3);
  }

  index = (x: number, y: number, z: number) => (y * this.depth + z) * this.width + x;
  inside = (x: number, y: number, z: number) => x >= 0 && y >= 0 && z >= 0 && x < this.width && y < this.height && z < this.depth;
  has = (x: number, y: number, z: number) => this.inside(x, y, z) && this.solid[this.index(x, y, z)] === 1;

  set(x: number, y: number, z: number, normal: Point, color: Color): void {
    if (!this.inside(x, y, z)) return;
    const i = this.index(x, y, z);
    this.solid[i] = 1;
    this.normals.set(normal, i * 3);
    this.colors.set(color, i * 3);
  }

  /**
   * The cubes on the outside, sorted for packing, with their light worked out.
   * `pose` is how the page turns the object, so the light comes from the right side.
   */
  peel(pose: Pose): Solid {
    const outside: number[] = [];
    for (let y = 0; y < this.height; y++) {
      for (let z = 0; z < this.depth; z++) {
        for (let x = 0; x < this.width; x++) {
          const buried = this.has(x + 1, y, z) && this.has(x - 1, y, z) && this.has(x, y + 1, z) && this.has(x, y - 1, z) && this.has(x, y, z + 1) && this.has(x, y, z - 1);
          if (this.has(x, y, z) && !buried) outside.push(x, y, z);
        }
      }
    }
    const count = outside.length / 3;
    const out: Solid = { count, places: Uint8Array.from(outside), normals: new Int8Array(count * 3), colors: new Uint8Array(count * 3), sky: new Uint8Array(count), sun: new Uint8Array(count) };
    const rays = directions(56);
    const toLight = turnBack(LIGHT, pose);
    const beams = rays.map((ray) => unit(toLight.map((part, i) => part + ray[i] * 0.09) as Point)).filter((_, i) => i % 4 === 0);
    for (let i = 0; i < count; i++) {
      const [x, y, z] = outside.slice(i * 3, i * 3 + 3);
      const at = this.index(x, y, z) * 3;
      const normal = unit([...this.normals.subarray(at, at + 3)] as Point);
      out.normals.set(normal.map((part) => Math.round(part * 127)), i * 3);
      out.colors.set(this.colors.subarray(at, at + 3), i * 3);
      out.sky[i] = Math.round(this.skyFrom([x, y, z], normal, rays) * 255);
      out.sun[i] = Math.round((beams.filter((beam) => this.reach([x, y, z], normal, beam, 160) === 1).length / beams.length) * 255);
    }
    return out;
  }

  /** Share of a ray's length that is free, from just outside a cube. 1 means it got away. */
  private reach([x, y, z]: Point, [nx, ny, nz]: Point, [dx, dy, dz]: Point, longest: number): number {
    for (let step = 1.8; step < longest; step += 1.1) {
      const [px, py, pz] = [Math.round(x + nx * 1.3 + dx * step), Math.round(y + ny * 1.3 + dy * step), Math.round(z + nz * 1.3 + dz * step)];
      if (!this.inside(px, py, pz)) return 1;
      if (this.solid[this.index(px, py, pz)]) return step / longest;
    }
    return 1;
  }

  /** Sends rays out over the surface and measures how far they get. Something close hides more light than something far away. */
  private skyFrom(place: Point, normal: Point, rays: Point[]): number {
    let [seen, total] = [0, 0];
    for (const ray of rays) {
      const facing = ray[0] * normal[0] + ray[1] * normal[1] + ray[2] * normal[2];
      if (facing < 0.08) continue;
      total += facing;
      seen += facing * this.reach(place, normal, ray, 46);
    }
    return total ? seen / total : 1;
  }
}

const unit = ([x, y, z]: Point): Point => { const length = Math.hypot(x, y, z) || 1; return [x / length, y / length, z / length]; };

/** Evenly spread directions (a Fibonacci sphere). */
function directions(count: number): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / count;
    const across = Math.sqrt(1 - y * y);
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    return [Math.cos(angle) * across, y, Math.sin(angle) * across];
  });
}
