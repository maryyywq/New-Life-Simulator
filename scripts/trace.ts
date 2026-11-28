/**
 * Prints one world's population every N ticks, plus deaths by cause per species.
 *   npm run trace -- <map> [ticks] [seed] [every]
 */
import { createWorld } from '../src/core/generate';
import type { MapType } from '../src/core/types';

const mapType = (process.argv[2] ?? 'forest') as MapType;
const ticks = Number(process.argv[3] ?? 2000);
const seed = process.argv[4] ?? 'bal-0';
const every = Number(process.argv[5] ?? 100);
const w = createWorld({ width: 25, height: 20, mapType, weatherInterval: 15, seed, hunger: true });
// Deaths per species and cause
const byCause: Record<string, number> = {};
const remove = w.removeAnimal.bind(w);
w.removeAnimal = (a, cause) => {
  if (w.animals.has(a.id)) byCause[`${a.species}.${cause}`] = (byCause[`${a.species}.${cause}`] ?? 0) + 1;
  remove(a, cause);
};
for (let t = 1; t <= ticks; t++) {
  w.step();
  if (t % every === 0) {
    const c = w.countBySpecies();
    const grass = Array.from({ length: w.width * w.height }, (_, i) => w.getCell(i % w.width, Math.floor(i / w.width))).filter((x) => x === 'grass').length;
    console.log(`t${String(t).padStart(5)} ` + Object.entries(c).sort().map(([k, v]) => `${k}=${v}`).join(' ') + `  P=${w.plants.size} G=${grass}`);
  }
}
console.log(Object.entries(byCause).sort().map(([k, v]) => `${k}=${v}`).join(' '));
