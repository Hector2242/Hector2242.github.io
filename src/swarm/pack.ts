/**
 * How an object travels from the build script to the page. An object is the
 * outer layer of a 3D pixel grid, one grain per pixel: for each a place, the way its surface
 * faces, a color, and how much light reaches it. Storing one property after
 * another, with places as steps from the last grain, lets gzip shrink it a lot.
 */
export interface Solid {
  count: number;
  /** x, y, z on the grid, each 0 to 255. */
  places: Uint8Array;
  /** Unit normals, as -127 to 127. */
  normals: Int8Array;
  /** Red, green, blue. */
  colors: Uint8Array;
  /** 0 is buried in a corner, 255 is wide open. */
  sky: Uint8Array;
  /** 0 is in the object's own shadow, 255 is in full sun. */
  sun: Uint8Array;
}

/** The page keeps all grains in pictures of this size, one pixel each. An object can have fewer. */
export const [COLUMNS, ROWS] = [256, 224];
export const MOST_GRAINS = COLUMNS * ROWS;
/** Grains from the foot of an object to its top. Few enough to see them. */
export const TALL = 180;

const MAGIC = 0x35424d43;
const HEADER = 12;

/** Grains must already be sorted by y, then z, then x. */
export function pack({ count, places, normals, colors, sky, sun }: Solid): Uint8Array {
  const palette = new Map<number, number>();
  const swatch = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const color = (colors[i * 3] << 16) | (colors[i * 3 + 1] << 8) | colors[i * 3 + 2];
    if (!palette.has(color)) palette.set(color, palette.size);
    swatch[i] = palette.get(color)!;
  }
  if (palette.size > 256) throw new Error(`Too many colors: ${palette.size}`);
  const out = new Uint8Array(HEADER + palette.size * 3 + count * 8);
  new Uint32Array(out.buffer, 0, 3).set([MAGIC, count, palette.size]);
  let at = HEADER;
  for (const color of palette.keys()) out.set([color >> 16, (color >> 8) & 255, color & 255], (at += 3) - 3);
  const plane = (value: (i: number) => number) => { for (let i = 0; i < count; i++) out[at++] = value(i); };
  for (const axis of [0, 1, 2]) plane((i) => places[i * 3 + axis] - (i ? places[(i - 1) * 3 + axis] : 0));
  // Two of the three parts of a unit normal are enough. The sign of the third rides on the sky plane.
  plane((i) => normals[i * 3]);
  plane((i) => normals[i * 3 + 1]);
  plane((i) => (sky[i] & 0xfe) | (normals[i * 3 + 2] < 0 ? 1 : 0));
  plane((i) => swatch[i]);
  plane((i) => sun[i]);
  return out;
}

export function unpack(data: Uint8Array): Solid {
  const head = new DataView(data.buffer, data.byteOffset);
  const [magic, count, swatches] = [0, 4, 8].map((at) => head.getUint32(at, true));
  if (magic !== MAGIC) throw new Error('Not an object file');
  const palette = data.subarray(HEADER, HEADER + swatches * 3);
  const plane = (n: number) => data.subarray(HEADER + swatches * 3 + n * count, HEADER + swatches * 3 + (n + 1) * count);
  const solid: Solid = {
    count, places: new Uint8Array(count * 3), normals: new Int8Array(count * 3), colors: new Uint8Array(count * 3), sky: new Uint8Array(count), sun: plane(7).slice(),
  };
  for (const axis of [0, 1, 2]) {
    let place = 0;
    plane(axis).forEach((step, i) => { solid.places[i * 3 + axis] = place = (place + step) & 255; });
  }
  const [x, y, rest, swatch] = [plane(3), plane(4), plane(5), plane(6)];
  for (let i = 0; i < count; i++) {
    const nx = (x[i] << 24) >> 24;
    const ny = (y[i] << 24) >> 24;
    const nz = Math.round(Math.sqrt(Math.max(127 * 127 - nx * nx - ny * ny, 0)));
    solid.normals.set([nx, ny, rest[i] & 1 ? -nz : nz], i * 3);
    solid.sky[i] = rest[i] & 0xfe;
    solid.colors.set(palette.subarray(swatch[i] * 3, swatch[i] * 3 + 3), i * 3);
  }
  return solid;
}
