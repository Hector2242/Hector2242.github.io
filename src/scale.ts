/** Low to high, blue through pale yellow to red. The same order as the viewer at the lab. */
export const SCALE: [number, number, number][] = [
  [63, 116, 173], [87, 144, 193], [116, 173, 209], [143, 195, 222], [181, 220, 234],
  [254, 241, 179], [253, 179, 102], [244, 109, 67], [209, 40, 38],
];

/** Color for a value from 0 to 1. */
export function rampColor(value: number): [number, number, number] {
  const place = Math.min(Math.max(value, 0), 1) * (SCALE.length - 1);
  const low = Math.min(Math.floor(place), SCALE.length - 2);
  const mix = place - low;
  return [0, 1, 2].map((k) => Math.round(SCALE[low][k] + (SCALE[low + 1][k] - SCALE[low][k]) * mix)) as [number, number, number];
}
