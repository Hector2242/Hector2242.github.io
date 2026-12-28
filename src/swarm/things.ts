export type Point = [x: number, y: number, z: number];

/** How an object is turned toward the visitor, in radians. */
export interface Pose { yaw: number; pitch: number }

export interface Thing extends Pose {
  /** Name of its files: scripts/objects/models/<name>.glb goes in, public/media/objects/<name>.gz comes out. */
  name: string;
  /** What it is, for people who can't see it. */
  shows: string;
}

const degrees = (value: number) => (value * Math.PI) / 180;

/** What stands in the opening. With more than one, each click builds the next. See README, "Add your own object". */
export const THINGS: Thing[] = [
  { name: 'knight', shows: 'a wooden chess knight', yaw: degrees(70), pitch: degrees(7) },
];

/** The grains of an object, and two pictures of it for browsers that can't draw them: one from the front, and one for where it stands to the right of the middle. */
export const fileOf = ({ name }: Thing) => `media/objects/${name}.gz`;
export const stillOf = ({ name }: Thing, side?: 'right') => `media/objects/${name}${side ? `-${side}` : ''}.webp`;

/** Where the light comes from: high on the left, a little in front of the object. */
export const LIGHT: Point = [-0.66, 0.62, 0.42];

/** Turns a point the way the page does: around the upright axis first, then toward the visitor. */
export function turn([x, y, z]: Point, { yaw, pitch }: Pose): Point {
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const [across, deep] = [x * cy + z * sy, z * cy - x * sy];
  return [across, y * cp - deep * sp, y * sp + deep * cp];
}

/** The reverse of `turn`. */
export function turnBack([x, y, z]: Point, { yaw, pitch }: Pose): Point {
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const [up, deep] = [y * cp + z * sp, z * cp - y * sp];
  return [x * cy - deep * sy, up, deep * cy + x * sy];
}
