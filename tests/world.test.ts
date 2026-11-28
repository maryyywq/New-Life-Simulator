import { describe, expect, it } from 'vitest';
import { createWorld } from '../src/core/generate';
import { ANIMALS } from '../src/core/species';
import { YEAR_TICKS, type MapType, type WorldConfig } from '../src/core/types';
import { World } from '../src/core/world';

/** Empty world with fixed weather that never changes. */
function emptyWorld(opts: Partial<WorldConfig> = {}, weather: World['weather'] = 'rainy'): World {
  const w = createWorld({
    width: 7, height: 7, mapType: 'empty', weatherInterval: 100_000, seed: 'test', hunger: false, ...opts,
  });
  w.weather = weather;
  return w;
}

const adult = (years: number) => ({ ageTicks: years * YEAR_TICKS });

/** Grid and entity lists must agree, and nobody may stand where it can't live. */
function checkInvariants(w: World): void {
  const seen = new Set<string>();
  for (const a of w.animals.values()) {
    expect(w.animalAt(a.x, a.y)?.id, `animal ${a.id} grid mismatch`).toBe(a.id);
    const key = `${a.x},${a.y}`;
    expect(seen.has(key), `two animals at ${key}`).toBe(false);
    seen.add(key);
    expect(w.canWalk(ANIMALS[a.species], w.getCell(a.x, a.y)), `${a.species} on ${w.getCell(a.x, a.y)}`).toBe(true);
    expect(a.health).toBeGreaterThan(0);
  }
  for (const p of w.plants.values()) {
    expect(w.plantAt(p.x, p.y)?.id, `plant ${p.id} grid mismatch`).toBe(p.id);
  }
}

describe('fixes for bugs from the original', () => {
  it('#1 the mother survives giving birth', () => {
    const w = emptyWorld();
    const mom = w.createAnimal('wolf', 3, 3, { sex: 'female', ...adult(5) })!;
    w.createAnimal('wolf', 4, 3, { sex: 'male', ...adult(5) });
    for (let i = 0; i < 10 && w.stats.births === 0; i++) w.step();
    expect(w.stats.births).toBeGreaterThan(0);
    expect(w.animals.has(mom.id)).toBe(true);
    expect(mom.health).toBeGreaterThanOrEqual(15);
  });

  for (const mapType of ['forest', 'swamp', 'winter', 'desert'] as MapType[]) {
    for (const hunger of [true, false]) {
      it(`#2 #3 #10 no animal vanishes or ends up in the wrong habitat (${mapType}, hunger ${hunger})`, () => {
        const w = createWorld({ width: 20, height: 20, mapType, weatherInterval: 10, seed: `inv-${mapType}`, hunger });
        const start = w.animals.size;
        for (let t = 0; t < 300; t++) {
          w.step();
          const died = Object.values(w.stats.deaths).reduce((s, n) => s + n, 0);
          // Every animal is either on the map or accounted for as a death
          expect(w.animals.size).toBe(start + w.stats.births - died);
          if (t % 10 === 0) checkInvariants(w);
        }
        checkInvariants(w);
      });
    }
  }

  it('#4 trees seed at most once per interval', () => {
    const w = emptyWorld({ width: 15, height: 15 }, 'sunny');
    w.createPlant('birch', 7, 7);
    const birch = w.plantAt(7, 7)!;
    let seeds = 0;
    for (let t = 0; t < 100; t++) {
      const before = w.plants.size;
      w.weather = 'sunny';
      w.step();
      if (w.plants.size > before && w.plants.has(birch.id)) seeds += w.plants.size - before;
      // Remove offspring so only the original tree can seed
      for (const p of [...w.plants.values()]) if (p.id !== birch.id) w.removePlant(p);
    }
    expect(seeds).toBeGreaterThan(0);
    expect(seeds).toBeLessThanOrEqual(Math.ceil(100 / 25));
  });

  it('#5 a herbivore killed by cactus thorns stays dead', () => {
    const w = emptyWorld();
    const rabbit = w.createAnimal('rabbit', 3, 3, { health: 10 })!;
    w.createPlant('cactus', 3, 3);
    w.step();
    expect(w.animals.has(rabbit.id)).toBe(false);
    expect(w.stats.deaths.plant).toBe(1);
  });

  it('#6 weather is applied once per tick even after moving right/down', () => {
    for (let i = 0; i < 20; i++) {
      const w = emptyWorld({ seed: `sun-${i}` }, 'sunny');
      const r = w.createAnimal('rabbit', 3, 3, { health: 50 })!;
      w.step();
      expect(r.health).toBe(53);
    }
  });

  it('#7 herbivores next to a partner mate instead of only eating', () => {
    const w = emptyWorld();
    for (let x = 0; x < 7; x++) for (let y = 0; y < 7; y++) w.fillCell(x, y, 'grass');
    w.createAnimal('rabbit', 3, 3, { sex: 'female', ...adult(2) });
    w.createAnimal('rabbit', 4, 3, { sex: 'male', ...adult(2) });
    w.step();
    expect([...w.events.values()].some((e) => e.kind === 'mating')).toBe(true);
  });

  it('#7 an occupied food cell does not freeze a herbivore', () => {
    const w = emptyWorld();
    const r = w.createAnimal('rabbit', 3, 3, adult(2))!;
    // Every neighbour has food but is occupied, except one empty cell
    for (const [x, y] of [[2, 2], [3, 2], [4, 2], [2, 3], [4, 3], [2, 4], [3, 4]]) {
      w.createPlant('strawberry', x, y);
      w.createAnimal('moose', x, y, adult(5));
    }
    w.step();
    expect([r.x, r.y]).toEqual([4, 4]);
  });

  it('#8 injury belongs to the animal and protects it from attacks', () => {
    const w = emptyWorld();
    const rabbit = w.createAnimal('rabbit', 3, 3, { injury: 5 })!;
    w.createAnimal('wolf', 4, 3, adult(5));
    for (let i = 0; i < 3; i++) w.step();
    expect([...w.events.values()].some((e) => e.kind === 'battle')).toBe(false);
    expect(rabbit.injury).toBe(2);
  });

  it('#9 both parents get a breeding cooldown', () => {
    const w = emptyWorld();
    const a = w.createAnimal('rabbit', 3, 3, { sex: 'female', ...adult(2) })!;
    const b = w.createAnimal('rabbit', 4, 3, { sex: 'male', ...adult(2) })!;
    for (let i = 0; i < 4; i++) w.step();
    expect(w.stats.births).toBeGreaterThan(0);
    expect(a.reproCooldown).toBeGreaterThan(0);
    expect(b.reproCooldown).toBeGreaterThan(0);
  });

  it('#11 a penguin only attacks fish', () => {
    const w = emptyWorld();
    w.fillCell(4, 3, 'water');
    w.createAnimal('penguin', 3, 3, adult(3));
    w.createAnimal('seal', 4, 3, adult(3));
    for (let i = 0; i < 10; i++) w.step();
    expect(w.stats.deaths.predator).toBe(0);
    expect([...w.events.values()].some((e) => e.kind === 'battle')).toBe(false);

    const w2 = emptyWorld({ seed: 'fish' });
    for (let x = 0; x < 7; x++) for (let y = 0; y < 7; y++) w2.fillCell(x, y, 'water');
    w2.createAnimal('penguin', 3, 3, adult(3));
    w2.createAnimal('fish', 4, 3, adult(1));
    let battled = false;
    for (let i = 0; i < 60 && !battled; i++) {
      w2.step();
      battled = [...w2.events.values()].some((e) => e.kind === 'battle') || w2.stats.deaths.predator > 0;
    }
    expect(battled).toBe(true);
  });

  it('#15 snow and sand count as land when placing animals', () => {
    const w = emptyWorld();
    w.fillCell(1, 1, 'snow');
    w.fillCell(2, 2, 'sand');
    expect(w.createAnimal('crocodile', 1, 1)).toBeNull();
    expect(w.createAnimal('fish', 2, 2)).toBeNull();
    expect(w.createAnimal('polarBear', 1, 1)).not.toBeNull();
  });

  it('#16 changing terrain only removes what cannot live there', () => {
    const w = emptyWorld();
    const frog = w.createAnimal('frog', 1, 1)!;
    const wolf = w.createAnimal('wolf', 2, 2)!;
    expect(w.setCell(1, 1, 'water')).toEqual([]);
    expect(w.animals.has(frog.id)).toBe(true);
    expect(w.setCell(2, 2, 'water')).toEqual(['wolf']);
    expect(w.animals.has(wolf.id)).toBe(false);
  });

  it('#17 placing an animal over an animal in an event cancels the event cleanly', () => {
    const w = emptyWorld();
    const a = w.createAnimal('rabbit', 3, 3, { sex: 'female', ...adult(2) })!;
    const b = w.createAnimal('rabbit', 4, 3, { sex: 'male', ...adult(2) })!;
    w.step();
    expect(w.events.size).toBe(1);
    w.removeAnimal(b, 'removed');
    expect(w.events.size).toBe(0);
    expect(a.busy).toBe(0);
  });
});

describe('world', () => {
  it('is deterministic for the same seed', () => {
    const cfg: WorldConfig = { width: 15, height: 15, mapType: 'forest', weatherInterval: 15, seed: 'same', hunger: true };
    const a = createWorld(cfg), b = createWorld(cfg);
    for (let i = 0; i < 150; i++) { a.step(); b.step(); }
    expect(a.toSnapshot()).toEqual(b.toSnapshot());
  });

  it('save/load continues exactly where it left off', () => {
    const w = createWorld({ width: 15, height: 15, mapType: 'swamp', weatherInterval: 15, seed: 'save', hunger: true });
    for (let i = 0; i < 80; i++) w.step();
    const copy = World.fromSnapshot(JSON.parse(JSON.stringify(w.toSnapshot())));
    for (let i = 0; i < 80; i++) { w.step(); copy.step(); }
    expect(copy.toSnapshot()).toEqual(w.toSnapshot());
  });

  it('the yeti never dies of old age', () => {
    const w = emptyWorld();
    const yeti = w.createAnimal('yeti', 3, 3)!;
    for (let i = 0; i < 500; i++) w.step();
    expect(w.animals.has(yeti.id)).toBe(true);
  });
});
