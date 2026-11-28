/**
 * Runs every map headless and prints how many species survive.
 * Used for balancing: ecosystems should neither die out nor explode.
 *   npm run balance -- [ticks] [runs] [hunger: on|off|both] [map|''] [migration|-] [WxH]
 */
import { createWorld } from '../src/core/generate';
import { ANIMALS } from '../src/core/species';
import type { AnimalId, MapType } from '../src/core/types';

const ticks = Number(process.argv[2] ?? 2000);
const runs = Number(process.argv[3] ?? 5);
const mode = process.argv[4] ?? 'on';
const only = (process.argv[5] || undefined) as MapType | undefined;
const migration = process.argv[6] === 'migration';
const [W, H] = (process.argv[7] ?? '25x20').split('x').map(Number);
const maps: MapType[] = only ? [only] : ['forest', 'swamp', 'winter', 'desert'];

let totalScore = 0, totalMax = 0;
for (const hunger of mode === 'both' ? [true, false] : [mode === 'on']) {
  console.log(`\n===== Hunger: ${hunger ? 'on' : 'off'} · migration ${migration ? 'on' : 'off'} · ${ticks} ticks · ${runs} runs · ${W}x${H} =====`);
  for (const mapType of maps) {
    const alive: Record<string, number> = {};
    const sums: Record<string, number> = {};
    const peaks: Record<string, number> = {};
    let plants = 0, minPlants = Infinity, score = 0, max = 0;
    const deaths: Record<string, number> = {};
    for (let r = 0; r < runs; r++) {
      const w = createWorld({ width: W, height: H, mapType, weatherInterval: 15, seed: `bal-${r}`, hunger, migration });
      const initial = Object.keys(w.countBySpecies()) as AnimalId[];
      for (let t = 1; t <= ticks; t++) {
        w.step();
        if (t > ticks / 4) minPlants = Math.min(minPlants, w.plants.size);
        if (t % 50 === 0) {
          const c = w.countBySpecies();
          for (const s of initial) peaks[s] = Math.max(peaks[s] ?? 0, c[s] ?? 0);
        }
      }
      const c = w.countBySpecies();
      for (const s of initial) {
        alive[s] = (alive[s] ?? 0) + (c[s] ? 1 : 0);
        sums[s] = (sums[s] ?? 0) + (c[s] ?? 0);
        score += c[s] ? 1 : 0;
        max++;
      }
      plants += w.plants.size;
      for (const [k, v] of Object.entries(w.stats.deaths)) deaths[k] = (deaths[k] ?? 0) + v;
    }
    totalScore += score; totalMax += max;
    const rows = Object.keys(alive)
      .filter((s) => !ANIMALS[s as AnimalId].secret)
      .map((s) => `${s}: ${alive[s]}/${runs} avg ${(sums[s] / runs).toFixed(0)} peak ${peaks[s]}`);
    console.log(`--- ${mapType}  survival ${score}/${max}  plants avg ${(plants / runs).toFixed(0)} min ${minPlants}`);
    console.log('    ' + rows.join('\n    '));
    console.log('    deaths ' + Object.entries(deaths).filter(([, v]) => v).map(([k, v]) => `${k}=${(v / runs).toFixed(0)}`).join(' '));
  }
}
console.log(`\nTOTAL survival ${totalScore}/${totalMax}`);
