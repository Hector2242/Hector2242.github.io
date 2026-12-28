/** Smooth random hills between 0 and 1, the same on every run. */
export function noise(x: number, y: number, z: number): number {
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const ease = (t: number) => t * t * (3 - 2 * t);
  const [fx, fy, fz] = [ease(x - ix), ease(y - iy), ease(z - iz)];
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const flat = (k: number) => mix(
    mix(scatter(ix, iy, iz + k), scatter(ix + 1, iy, iz + k), fx),
    mix(scatter(ix, iy + 1, iz + k), scatter(ix + 1, iy + 1, iz + k), fx), fy);
  return mix(flat(0), flat(1), fz);
}

function scatter(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
