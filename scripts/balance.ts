/**
 * Runs every map headless and prints species counts.
 * Used for balancing: ecosystems should neither die out nor explode.
 *   npm run balance -- [ticks] [runs] [hunger: on|off|both]
 */
import { createWorld } from '../src/core/generate';
import type { MapType } from '../src/core/types';

const ticks = Number(process.argv[2] ?? 1000);
const runs = Number(process.argv[3] ?? 3);
const mode = process.argv[4] ?? 'both';
const maps: MapType[] = ['forest', 'swamp', 'winter', 'desert'];

for (const hunger of mode === 'both' ? [true, false] : [mode === 'on']) {
  console.log(`\n===== Hunger: ${hunger ? 'on' : 'off'} =====`);
  for (const mapType of maps) {
    console.log(`--- ${mapType}`);
    for (let r = 0; r < runs; r++) {
      const w = createWorld({ width: 30, height: 30, mapType, weatherInterval: 15, seed: `bal-${r}`, hunger });
      const marks: string[] = [];
      for (let t = 1; t <= ticks; t++) {
        w.step();
        if (t % (ticks / 4) === 0) {
          const c = w.countBySpecies();
          marks.push(`t${t}: ` + Object.entries(c).sort().map(([k, v]) => `${k}=${v}`).join(' ') + ` P=${w.plants.size}`);
        }
      }
      const d = w.stats.deaths;
      console.log(`  #${r} ${marks.join('\n     ')}\n     deaths age=${d.age} hunger=${d.hunger} pred=${d.predator} poison=${d.poison} plant=${d.plant}`);
    }
  }
}
