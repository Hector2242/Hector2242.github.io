import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { cut } from '../scripts/objects/cut.ts';
import { readGlb } from '../scripts/objects/glb.ts';
import { prepare } from '../src/swarm/grains.ts';
import { MOST_GRAINS, pack, unpack } from '../src/swarm/pack.ts';
import { THINGS, fileOf, stillOf, turn, turnBack } from '../src/swarm/things.ts';

describe.each(THINGS)('the $name', (thing) => {
  const solid = unpack(gunzipSync(readFileSync(`public/${fileOf(thing)}`)));
  const grains = prepare(solid, thing);

  it('has no more grains than the page can draw', () => {
    expect(solid.count).toBeGreaterThan(5_000);
    expect(solid.count).toBeLessThanOrEqual(MOST_GRAINS);
  });
  it('has no two grains in the same place', () => {
    const places = new Set(Array.from({ length: solid.count }, (_, i) => solid.places.subarray(i * 3, i * 3 + 3).join()));
    expect(places.size).toBe(solid.count);
  });
  it('has a back, so nothing is missing when it turns', () => {
    const facing = Array.from({ length: solid.count }, (_, i) => turn([solid.normals[i * 3], solid.normals[i * 3 + 1], solid.normals[i * 3 + 2]], thing)[2]);
    expect(facing.filter((deep) => deep < -40).length).toBeGreaterThan(solid.count * 0.2);
    expect(facing.filter((deep) => deep > 40).length).toBeGreaterThan(solid.count * 0.2);
  });
  it('blows away from the left, lets its head go with its neck, and keeps its foot the longest', () => {
    const { homes, view } = grains;
    let [left, right, foot, head] = [0, 0, 0, 1];
    for (let i = 0; i < solid.count; i++) {
      const [x, y] = turn([homes[i * 4], homes[i * 4 + 1], homes[i * 4 + 2]], thing);
      const exposed = homes[i * 4 + 3];
      const [across, up] = [(x - view.x) / view.width + 0.5, (y - view.y) / view.height + 0.5];
      if (across < 0.3 && up > 0.5) left = Math.max(left, exposed);
      if (across > 0.8 && up < 0.5) right = Math.max(right, exposed);
      if (across > 0.8 && up > 0.7) head = Math.min(head, exposed);
      if (up < 0.1) foot = Math.max(foot, exposed);
    }
    expect(left).toBeGreaterThan(0.75);
    expect(right).toBeLessThan(0.25);
    expect(head).toBeGreaterThan(0.45);
    expect(foot).toBeLessThan(0.5);
  });
});

it('there are pictures of the first object for browsers without WebGL', () => {
  for (const side of [undefined, 'right'] as const) expect(existsSync(`public/${stillOf(THINGS[0], side)}`)).toBe(true);
});

describe('packing', () => {
  it('gives back what went in', () => {
    const solid = {
      count: 3, places: Uint8Array.of(9, 0, 4, 10, 0, 4, 2, 200, 255), normals: Int8Array.of(127, 0, 0, 0, 90, -90, -73, 73, 73),
      colors: Uint8Array.of(255, 0, 10, 1, 2, 3, 255, 0, 10), sky: Uint8Array.of(0, 128, 254), sun: Uint8Array.of(255, 0, 9),
    };
    const back = unpack(pack(solid));
    expect(back.places).toEqual(solid.places);
    expect(back.colors).toEqual(solid.colors);
    expect(back.sky).toEqual(solid.sky);
    expect(back.sun).toEqual(solid.sun);
    solid.normals.forEach((part, i) => expect(Math.abs(back.normals[i] - part)).toBeLessThan(3));
  });
});

describe('turning', () => {
  it('goes there and back', () => {
    const pose = { yaw: -1.2, pitch: 0.4 };
    turnBack(turn([3, -5, 7], pose), pose).forEach((part, i) => expect(part).toBeCloseTo([3, -5, 7][i]));
  });
});

describe('a model from Blender', () => {
  /** A .glb with one red square, 2 wide and 4 tall, moved one up by its node. */
  function square(): string {
    const points = Float32Array.of(-1, 0, 0, 1, 0, 0, 1, 4, 0, -1, 4, 0);
    const normals = Float32Array.of(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1);
    const corners = Uint16Array.of(0, 1, 2, 0, 2, 3);
    const binary = Buffer.concat([points, normals, corners].map((part) => Buffer.from(part.buffer)));
    const views = [[0, 48], [48, 48], [96, 12]].map(([byteOffset, byteLength]) => ({ buffer: 0, byteOffset, byteLength }));
    const json = JSON.stringify({
      asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, translation: [0, 1, 0] }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }] }],
      materials: [{ pbrMetallicRoughness: { baseColorFactor: [1, 0, 0, 1] } }],
      accessors: [
        { bufferView: 0, componentType: 5126, count: 4, type: 'VEC3' }, { bufferView: 1, componentType: 5126, count: 4, type: 'VEC3' }, { bufferView: 2, componentType: 5123, count: 6, type: 'SCALAR' },
      ],
      bufferViews: views, buffers: [{ byteLength: binary.length }],
    });
    const text = Buffer.from(json.padEnd(Math.ceil(json.length / 4) * 4));
    const header = (length: number, type: string) => { const out = Buffer.alloc(8); out.writeUInt32LE(length, 0); out.write(type, 4, 'latin1'); return out; };
    const start = Buffer.alloc(12);
    start.write('glTF', 0, 'latin1');
    start.writeUInt32LE(2, 4);
    start.writeUInt32LE(28 + text.length + binary.length, 8);
    const path = join(mkdtempSync(join(tmpdir(), 'glb-')), 'square.glb');
    writeFileSync(path, Buffer.concat([start, header(text.length, 'JSON'), text, header(binary.length, 'BIN\0'), binary]));
    return path;
  }

  it('is read with its place and color', () => {
    const mesh = readGlb(square());
    expect(mesh.points).toHaveLength(18);
    expect([mesh.points[0], mesh.points[1]]).toEqual([-1, 1]);
    expect([...mesh.colors!.subarray(0, 3)]).toEqual([255, 0, 0]);
    expect([...mesh.normals.subarray(0, 3)]).toEqual([0, 0, 1]);
  });
  it('is cut into cubes that keep its shape and color', () => {
    const solid = cut(readGlb(square()), 40).peel({ yaw: 0, pitch: 0 });
    expect(solid.count).toBe(41 * 21);
    expect([...solid.colors.subarray(0, 3)]).toEqual([255, 0, 0]);
    expect(solid.normals[2]).toBe(127);
  });
});
