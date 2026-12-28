/** Three box blurs in a row come close to a Gaussian, and cost the same at any radius. */
export function blur(source: Float32Array, columns: number, rows: number, radius: number): Float32Array {
  let from = source.slice();
  let to = new Float32Array(source.length);
  const pass = (length: number, step: number, lines: number, lineStep: number) => {
    for (let line = 0; line < lines; line++) {
      const start = line * lineStep;
      const at = (i: number) => from[start + Math.min(Math.max(i, 0), length - 1) * step];
      let sum = 0;
      for (let i = -radius; i <= radius; i++) sum += at(i);
      for (let i = 0; i < length; i++) {
        to[start + i * step] = sum / (radius * 2 + 1);
        sum += at(i + radius + 1) - at(i - radius);
      }
    }
    [from, to] = [to, from];
  };
  for (let i = 0; i < 3; i++) {
    pass(columns, 1, rows, columns);
    pass(rows, columns, columns, 1);
  }
  return from;
}
