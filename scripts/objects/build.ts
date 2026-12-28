/**
 * Cuts the objects of the opening into grains and packs them for the page.
 * Usage: npm run objects, which writes public/media/objects/
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { MOST_GRAINS, type Solid, TALL, pack } from '../../src/swarm/pack.ts';
import { THINGS, type Thing, fileOf } from '../../src/swarm/things.ts';
import { cut } from './cut.ts';
import { readGlb } from './glb.ts';
import { knight } from './knight.ts';

/** Cuts a .glb as finely as the knight, or as finely as the page can take. */
function fromModel(thing: Thing): Solid {
  const mesh = readGlb(new URL(`./models/${thing.name}.glb`, import.meta.url));
  for (let tall = TALL; ; tall = Math.floor(tall * 0.93)) {
    try {
      const solid = cut(mesh, tall).peel(thing);
      if (solid.count <= MOST_GRAINS) return solid;
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
  }
}

mkdirSync('public/media/objects', { recursive: true });
for (const thing of THINGS) {
  const solid = thing.name === 'knight' ? knight().peel(thing) : fromModel(thing);
  const file = gzipSync(pack(solid), { level: 9 });
  writeFileSync(`public/${fileOf(thing)}`, file);
  console.log(`${thing.name}: ${solid.count} grains, ${Math.round(file.length / 1024)} KB`);
}
