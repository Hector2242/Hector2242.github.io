import { readFileSync } from 'node:fs';
import type { Mesh } from './cut.ts';

type Matrix = number[];
interface Node { mesh?: number; children?: number[]; matrix?: Matrix; translation?: number[]; rotation?: number[]; scale?: number[] }
interface Accessor { bufferView: number; byteOffset?: number; componentType: number; count: number; type: 'SCALAR' | 'VEC2' | 'VEC3' | 'VEC4'; normalized?: boolean }
interface Gltf {
  scene?: number;
  scenes: { nodes: number[] }[];
  nodes: Node[];
  meshes: { primitives: { attributes: Record<string, number>; indices?: number; material?: number; mode?: number }[] }[];
  materials?: { pbrMetallicRoughness?: { baseColorFactor?: number[] } }[];
  accessors: Accessor[];
  bufferViews: { byteOffset?: number; byteStride?: number }[];
  extensionsRequired?: string[];
}

const TRIANGLES = 4;
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
/** Bytes, the way to read one, and the largest value, by glTF's number for each type. */
const READ: Record<number, [number, (view: DataView, at: number) => number, number]> = {
  5120: [1, (view, at) => view.getInt8(at), 127],
  5121: [1, (view, at) => view.getUint8(at), 255],
  5122: [2, (view, at) => view.getInt16(at, true), 32767],
  5123: [2, (view, at) => view.getUint16(at, true), 65535],
  5125: [4, (view, at) => view.getUint32(at, true), 4294967295],
  5126: [4, (view, at) => view.getFloat32(at, true), 1],
};

/** Reads a .glb file, the kind Blender exports, into plain triangles. Uses each material's base color and ignores pictures. */
export function readGlb(path: string | URL): Mesh {
  const file = readFileSync(path);
  if (file.toString('latin1', 0, 4) !== 'glTF') throw new Error(`${path} is not a .glb file`);
  const words = file.readUInt32LE(12);
  const gltf = JSON.parse(file.toString('utf8', 20, 20 + words)) as Gltf;
  if (gltf.extensionsRequired?.length) throw new Error(`Export without compression. This file needs ${gltf.extensionsRequired.join(', ')}`);
  const binary = new DataView(file.buffer, file.byteOffset + 20 + words + 8);

  const values = (index: number): number[][] => {
    const { bufferView, byteOffset = 0, componentType, count, type, normalized } = gltf.accessors[index];
    const { byteOffset: start = 0, byteStride } = gltf.bufferViews[bufferView];
    const [bytes, read, most] = READ[componentType];
    const stride = byteStride || bytes * WIDTH[type];
    return Array.from({ length: count }, (_, i) => Array.from({ length: WIDTH[type] }, (__, k) => read(binary, start + byteOffset + i * stride + k * bytes) / (normalized ? most : 1)));
  };

  const [points, normals, colors]: number[][] = [[], [], []];
  const visit = (index: number, parent: Matrix) => {
    const node = gltf.nodes[index];
    const matrix = multiply(parent, node.matrix ?? place(node));
    for (const { attributes, indices, material, mode = TRIANGLES } of node.mesh === undefined ? [] : gltf.meshes[node.mesh].primitives) {
      if (mode !== TRIANGLES) continue;
      const [spots, leans] = [values(attributes.POSITION), values(attributes.NORMAL)];
      const dyes = attributes.COLOR_0 === undefined ? undefined : values(attributes.COLOR_0);
      const base = gltf.materials?.[material ?? -1]?.pbrMetallicRoughness?.baseColorFactor ?? [0.8, 0.8, 0.8];
      const corners = indices === undefined ? spots.map((_, i) => i) : values(indices).flat();
      for (const i of corners) {
        points.push(...apply(matrix, spots[i], 1));
        normals.push(...apply(matrix, leans[i], 0));
        // glTF stores light, and a screen wants sRGB.
        colors.push(...[0, 1, 2].map((k) => Math.round(255 * (base[k] * (dyes?.[i][k] ?? 1)) ** (1 / 2.2))));
      }
    }
    for (const child of node.children ?? []) visit(child, matrix);
  };
  for (const node of gltf.scenes[gltf.scene ?? 0].nodes) visit(node, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  return { points: Float32Array.from(points), normals: Float32Array.from(normals), colors: Uint8Array.from(colors) };
}

/** Matrices run down the columns, as in the file. */
function place({ translation: t = [0, 0, 0], rotation: [x, y, z, w] = [0, 0, 0, 1], scale: s = [1, 1, 1] }: Node): Matrix {
  return [
    (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
    2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ];
}
const multiply = (a: Matrix, b: Matrix): Matrix => a.map((_, i) => [0, 1, 2, 3].reduce((sum, k) => sum + a[(i % 4) + k * 4] * b[Math.floor(i / 4) * 4 + k], 0));
const apply = (m: Matrix, [x, y, z]: number[], w: 0 | 1) => [0, 1, 2].map((row) => m[row] * x + m[row + 4] * y + m[row + 8] * z + m[row + 12] * w);
