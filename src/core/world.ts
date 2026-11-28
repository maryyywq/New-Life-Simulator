import { Rng, hashSeed } from './rng';
import { ANIMALS, PLANTS, canEat, type AnimalSpecies } from './species';
import {
  YEAR_TICKS,
  type Animal, type AnimalId, type CellType, type DeathCause, type MapType, type Plant,
  type PlantId, type Weather, type WorldConfig, type WorldEvent,
} from './types';

// ---- Rule constants (values from the original unless noted) ----
export const EVENT_TICKS = 3;            // how long a battle / mating lasts
export const ATTACK_COOLDOWN = 3;        // attacker rests after a battle
export const REPRO_COOLDOWN = 10;        // pause between matings, applied to BOTH parents
export const REPRO_COOLDOWN_CARNIVORE = 40;
/** Apex predators have smaller litters than the original data says (otherwise they eat all prey). */
export const CARNIVORE_LITTER_FACTOR = 0.5;
export const INJURY_TICKS = 5;
export const INJURY_HEAL = 5;
export const ESCAPE_DISTANCE = 3;
export const CHANCE_NOT_TO_JOIN_BATTLE = 0.2;
export const SUN_HEAL = 3;
export const FREEZE_DAMAGE = 10;
export const GRASS_HEAL = 5;
export const GRASS_SPREAD_PERCENT = 5;
/** Chance (0..1) that bare land sprouts grass on its own (forest/swamp only). */
export const GRASS_SPONTANEOUS = 0.006;
/** Chance that grazing wears a grass cell down to bare earth; otherwise the roots survive. */
export const GRASS_WEAR = 0.5;
/** Soil seed bank: chance (0..1) per empty native cell per tick that a native plant sprouts. */
export const SEED_BANK_CHANCE = 0.0015;
/** Plants that may sprout on their own on each map, so vegetation never dies out completely. */
export const NATIVE_PLANTS: Record<MapType, PlantId[]> = {
  empty: [],
  forest: ['strawberry', 'blueberry', 'wolfberry', 'crowsEye', 'birch', 'spruce'],
  swamp: ['birch', 'crowsEye', 'blueberry', 'strawberry'],
  winter: ['spruce'],
  desert: ['cactus', 'palm', 'tumbleweed'],
};
export const PLANT_SEED_FAIL = 0.15;
export const TUMBLEWEED_VANISH = 0.15;
export const TUMBLEWEED_ROLL = 0.35;
export const NEWBORN_HEALTH = 50;
export const VISION = 4;
export const CROWD_RADIUS = 2;
export const CROWD_SAME = 4;
/**
 * Apex predators breed only with fewer than this many same-sex rivals within
 * TERRITORY_RADIUS (packs: TERRITORY_PACK).
 */
export const TERRITORY_RADIUS = 4;
export const TERRITORY_SAME = 1;
export const TERRITORY_PACK = 2;
/** Herd animals live close together, so they tolerate more relatives around. */
export const CROWD_SAME_HERD = 6;
/**
 * Neighbours of any species; only extreme packing counts. Competition within a species
 * is what limits it, so an abundant species can't stop the rare ones breeding.
 */
export const CROWD_TOTAL = 16;
/** A plant only seeds if it has fewer than this many plant neighbours. */
export const PLANT_CROWD = 3;
/** Only a little foliage can be eaten from a tree per bite. */
export const TREE_BITE = 10;
// Hunger (new mechanic)
export const MAX_SATIETY = 100;
export const HUNGRY_BELOW = 70;
export const FED_FOR_MATING = 60;
/** Apex predators only breed when well fed, so their birth rate follows prey abundance. */
export const FED_FOR_MATING_CARNIVORE = 60;
export const HUNGRY_BELOW_CARNIVORE = 50;
/** Big predators get hungry twice as slowly, so they hunt less often. */
export const APEX_METABOLISM = 0.5;
/** Must outpace the sun's healing, or starving animals never die (they did in the first remaster). */
export const STARVE_DAMAGE = 4;
export const GRASS_SATIETY = 15;
/** Algae in water cells (0..100) is a resource too: grazed down, it grows back slowly. */
export const ALGAE_MAX = 100;
export const ALGAE_BITE = 20;
export const ALGAE_REGROW = 1.5;
/** Herbivores burn food in proportion to their size: 1 + baseStrength / this. */
export const HERBIVORE_SIZE_METABOLISM = 25;
/** Foliage is less nourishing than grass and berries. */
export const TREE_NUTRITION = 0.6;
// Migration (new mechanic)
/** A native species with fewer animals than this may get newcomers... */
export const MIGRATION_BELOW = 2;
/** ...with this chance per tick. */
export const MIGRATION_CHANCE = 0.01;

// Natural behaviour (new)
/** Chance that a fed animal with nothing to do rests for a tick instead of wandering. */
export const REST_CHANCE = 0.35;
export const REST_CHANCE_PREDATOR = 0.5;
/** Chance per step that a wandering animal turns 45° instead of keeping its course. */
export const TURN_CHANCE = 0.2;
/** Herd animals drift back when the nearest relative is further than this... */
export const HERD_RADIUS = 3;
/** ...and look for relatives this far away. */
export const HERD_VISION = 7;
/** Partners are noticed from further away than food (calls, scent). */
export const MATE_VISION = 8;
/** Prey reacts to a hungry predator this close. */
export const THREAT_RADIUS = 3;
/** A herd animal with this many adult relatives next to it gets help in a fight. */
export const HERD_GUARD = 2;
export const HERD_ESCAPE_BONUS = 0.2;
/** Strength bonus per adjacent packmate (wolves), up to PACK_MAX packmates. */
export const PACK_BONUS = 0.35;
export const PACK_MAX = 2;
/** Grazing takes a bite and leaves the bush alive to regrow. */
export const BUSH_BITE = 25;
/** A bush grazed down below this health has nothing left to eat until it regrows. */
export const PLANT_EDIBLE_MIN = 20;
export const PLANT_LEFTOVER = 5;
/** Trees are left alone below this health, so browsing never kills a forest. */
export const TREE_EDIBLE_MIN = 40;
/** Satiety from catching insects around plants (chameleon, frog). */
export const INSECT_SATIETY = 7;
export const INSECT_CHANCE = 0.35;

const NEIGHBOR_DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1],
];

/** The 8 compass directions in circular order, so heading ± 1 is a 45° turn. */
export const COMPASS: ReadonlyArray<readonly [number, number]> = [
  [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1],
];

function headingOf(dx: number, dy: number): number {
  if (!dx && !dy) return -1;
  return COMPASS.findIndex(([cx, cy]) => cx === Math.sign(dx) && cy === Math.sign(dy));
}

export interface WorldStats {
  births: number;
  /** Animals that came in from outside the map (migration). */
  arrivals?: number;
  deaths: Record<DeathCause, number>;
  /** Population history per species: one entry per tick. */
  history: Array<{ tick: number; counts: Partial<Record<AnimalId, number>> }>;
}

export interface WorldSnapshot {
  version: 1;
  config: WorldConfig;
  tick: number;
  weather: Weather;
  rng: number;
  nextId: number;
  cells: CellType[];
  /** Missing in saves made before algae existed. */
  algae?: number[];
  animals: Animal[];
  plants: Plant[];
  events: WorldEvent[];
  natives?: AnimalId[];
  stats: WorldStats;
}

export const HISTORY_LIMIT = 400;

export class World {
  readonly config: WorldConfig;
  readonly width: number;
  readonly height: number;
  readonly rng: Rng;

  tick = 0;
  weather: Weather;
  /** Bumped on every terrain change; the renderer uses it to redraw the background. */
  terrainVersion = 0;

  private cells: CellType[];
  private animalGrid: Int32Array;
  private plantGrid: Int32Array;
  /** Algae per cell (only meaningful on water). */
  algae: Float32Array;
  readonly animals = new Map<number, Animal>();
  readonly plants = new Map<number, Plant>();
  readonly events = new Map<number, WorldEvent>();
  private nextId = 1;
  /** Species the map started with; only they migrate back. */
  natives: AnimalId[] = [];
  /** Species that arrived during the last tick, for the UI to announce. */
  arrivedThisTick: AnimalId[] = [];

  stats: WorldStats = {
    births: 0,
    arrivals: 0,
    deaths: { age: 0, hunger: 0, predator: 0, cold: 0, poison: 0, plant: 0, removed: 0 },
    history: [],
  };

  constructor(config: WorldConfig) {
    this.config = { ...config };
    this.width = config.width;
    this.height = config.height;
    this.rng = new Rng(hashSeed(config.seed));
    const n = this.width * this.height;
    this.cells = new Array<CellType>(n).fill('land');
    this.animalGrid = new Int32Array(n);
    this.plantGrid = new Int32Array(n);
    this.algae = new Float32Array(n).fill(ALGAE_MAX);
    this.weather = this.randomWeather();
  }

  // =====================================================================
  //  Cell access
  // =====================================================================

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  private idx(x: number, y: number): number {
    return y * this.width + x;
  }

  getCell(x: number, y: number): CellType {
    return this.cells[this.idx(x, y)];
  }

  isWater(x: number, y: number): boolean {
    return this.inBounds(x, y) && this.getCell(x, y) === 'water';
  }

  animalAt(x: number, y: number): Animal | undefined {
    if (!this.inBounds(x, y)) return undefined;
    const id = this.animalGrid[this.idx(x, y)];
    return id ? this.animals.get(id) : undefined;
  }

  plantAt(x: number, y: number): Plant | undefined {
    if (!this.inBounds(x, y)) return undefined;
    const id = this.plantGrid[this.idx(x, y)];
    return id ? this.plants.get(id) : undefined;
  }

  eventOf(animal: Animal): WorldEvent | undefined {
    return animal.busy ? this.events.get(animal.busy) : undefined;
  }

  // =====================================================================
  //  Habitat rules. Snow and sand count as land (the original forgot to check them).
  // =====================================================================

  /** Whether an animal of this species can be in (walk into) a cell. */
  canWalk(species: AnimalSpecies, cell: CellType): boolean {
    return cell === 'water' ? species.swims : species.spawnLand;
  }

  /** Whether an animal of this species can appear (be born / be placed) in a cell. */
  canSpawnAnimal(species: AnimalSpecies, cell: CellType): boolean {
    return cell === 'water' ? species.spawnWater : species.spawnLand;
  }

  canSpawnPlant(species: PlantId, cell: CellType): boolean {
    const s = PLANTS[species];
    return cell === 'water' ? s.spawnWater : s.spawnLand;
  }

  // =====================================================================
  //  Creating and removing entities
  // =====================================================================

  createAnimal(species: AnimalId, x: number, y: number, opts: Partial<Animal> = {}): Animal | null {
    if (!this.inBounds(x, y) || this.animalAt(x, y)) return null;
    if (!this.canSpawnAnimal(ANIMALS[species], this.getCell(x, y))) return null;
    const a: Animal = {
      id: this.nextId++,
      species,
      sex: this.rng.chance(0.5) ? 'male' : 'female',
      ageTicks: 0,
      health: 100,
      satiety: MAX_SATIETY,
      x, y, prevX: x, prevY: y,
      reproCooldown: 0,
      attackCooldown: 0,
      injury: 0,
      poison: null,
      busy: 0,
      heading: this.rng.int(8),
      intent: 'wander',
      ...opts,
    };
    a.health = clamp(a.health, 0, 100);
    this.animals.set(a.id, a);
    this.animalGrid[this.idx(x, y)] = a.id;
    return a;
  }

  createPlant(species: PlantId, x: number, y: number, opts: Partial<Plant> = {}): Plant | null {
    if (!this.inBounds(x, y) || this.plantAt(x, y)) return null;
    if (!this.canSpawnPlant(species, this.getCell(x, y))) return null;
    const p: Plant = { id: this.nextId++, species, ageTicks: 0, health: 100, x, y, sinceSeed: 0, ...opts };
    this.plants.set(p.id, p);
    this.plantGrid[this.idx(x, y)] = p.id;
    return p;
  }

  /** Removes an animal from the world. If it was in an event, the event is cancelled. */
  removeAnimal(a: Animal, cause: DeathCause): void {
    if (!this.animals.has(a.id)) return;
    this.cancelEvent(a);
    this.animals.delete(a.id);
    if (this.animalGrid[this.idx(a.x, a.y)] === a.id) this.animalGrid[this.idx(a.x, a.y)] = 0;
    this.stats.deaths[cause]++;
  }

  removePlant(p: Plant): void {
    if (!this.plants.has(p.id)) return;
    this.plants.delete(p.id);
    if (this.plantGrid[this.idx(p.x, p.y)] === p.id) this.plantGrid[this.idx(p.x, p.y)] = 0;
  }

  private cancelEvent(a: Animal): void {
    const ev = this.eventOf(a);
    if (!ev) return;
    for (const id of [ev.a, ev.b]) {
      const other = this.animals.get(id);
      if (other) other.busy = 0;
    }
    this.events.delete(ev.id);
  }

  private moveAnimal(a: Animal, x: number, y: number): void {
    const h = headingOf(x - a.x, y - a.y);
    if (h >= 0) a.heading = h;
    this.animalGrid[this.idx(a.x, a.y)] = 0;
    a.x = x;
    a.y = y;
    this.animalGrid[this.idx(x, y)] = a.id;
  }

  /**
   * Changes a cell's terrain. In the original this silently deleted everything in the cell.
   * Now only what cannot live on the new terrain is removed.
   * Returns the species ids that were removed, so the UI can report them.
   */
  setCell(x: number, y: number, type: CellType): Array<AnimalId | PlantId> {
    if (!this.inBounds(x, y)) return [];
    const removed: Array<AnimalId | PlantId> = [];
    this.cells[this.idx(x, y)] = type;
    this.terrainVersion++;
    const a = this.animalAt(x, y);
    if (a && !this.canWalk(ANIMALS[a.species], type)) {
      removed.push(a.species);
      this.removeAnimal(a, 'removed');
    }
    const p = this.plantAt(x, y);
    if (p && !this.canSpawnPlant(p.species, type)) {
      removed.push(p.species);
      this.removePlant(p);
    }
    return removed;
  }

  /** Unchecked fill, used only by map generation. */
  fillCell(x: number, y: number, type: CellType): void {
    this.cells[this.idx(x, y)] = type;
    this.terrainVersion++;
  }

  // =====================================================================
  //  Helpers
  // =====================================================================

  ageYears(a: { ageTicks: number }): number {
    return a.ageTicks / YEAR_TICKS;
  }

  /** Strength peaks at mid-life and scales with health (original formula). */
  strength(a: Animal): number {
    const s = ANIMALS[a.species];
    if (s.secret) return s.baseStrength;
    const mid = s.maxAge / 2;
    const norm = (this.ageYears(a) - mid) / mid;
    const ageFactor = Math.max(0, 1 - norm * norm);
    return Math.round(s.baseStrength * (1 + ageFactor) * (a.health / 100));
  }

  escapeChance(a: Animal): number {
    const s = ANIMALS[a.species];
    // In the original a rabbit escaped ~90% of the time and predators could barely hunt
    const herd = this.isGuarded(a) ? HERD_ESCAPE_BONUS : 0;
    return Math.min(1, s.escapeProbability * 0.5 + (1 - a.health / 100) * 0.25 + herd);
  }

  canReproduce(a: Animal): boolean {
    const s = ANIMALS[a.species];
    if (s.secret || s.maxLitter === 0) return false;
    if (a.busy || a.injury > 0 || a.reproCooldown > 0) return false;
    const fed = isApex(s) ? FED_FOR_MATING_CARNIVORE : FED_FOR_MATING;
    if (this.config.hunger && a.satiety < fed) return false;
    return this.ageYears(a) >= s.maturityAge && a.health >= s.reproduceHealth && !this.isCrowded(a);
  }

  /**
   * Crowding (new mechanic): animals don't breed in an overcrowded neighbourhood.
   * This is a natural population cap; otherwise any species fills the whole map.
   */
  isCrowded(a: Animal): boolean {
    const s = ANIMALS[a.species];
    let total = 0, near = 0, territory = 0;
    // Apex predators hold territories and big animals need room: they look further for their own kind
    const r = isApex(s) ? TERRITORY_RADIUS : s.space ? s.space[0] : CROWD_RADIUS;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (!dx && !dy) continue;
        const b = this.animalAt(a.x + dx, a.y + dy);
        if (!b) continue;
        const close = Math.abs(dx) <= CROWD_RADIUS && Math.abs(dy) <= CROWD_RADIUS;
        if (close) total++;
        if (b.species !== a.species) continue;
        // A territory is held against rivals of the same sex; partners are welcome
        if (!isApex(s) || b.sex === a.sex) territory++;
        if (close) near++;
      }
    }
    if (total >= CROWD_TOTAL) return true;
    if (isApex(s)) return territory >= (s.territory ?? (s.herd ? TERRITORY_PACK : TERRITORY_SAME));
    if (s.space) return territory >= s.space[1];
    return near >= (s.herd ? CROWD_SAME_HERD : CROWD_SAME);
  }

  private isHungry(a: Animal): boolean {
    const s = ANIMALS[a.species];
    const limit = s.hungryBelow ?? (s.diet === 'herbivore' ? HUNGRY_BELOW : HUNGRY_BELOW_CARNIVORE);
    return !this.config.hunger || a.satiety < limit;
  }

  private neighbors(x: number, y: number, shuffle = true): Array<[number, number]> {
    const res: Array<[number, number]> = [];
    for (const [dx, dy] of NEIGHBOR_DIRS) {
      const nx = x + dx, ny = y + dy;
      if (this.inBounds(nx, ny)) res.push([nx, ny]);
    }
    // Shuffle so animals have no "favourite direction"
    return shuffle ? this.rng.shuffle(res) : res;
  }

  /** Free neighbouring cells the animal can step into. */
  private freeWalkable(a: Animal): Array<[number, number]> {
    const s = ANIMALS[a.species];
    return this.neighbors(a.x, a.y).filter(
      ([x, y]) => !this.animalAt(x, y) && this.canWalk(s, this.getCell(x, y)),
    );
  }

  /** Step towards a target: the free neighbour that reduces the distance the most. */
  private stepToward(a: Animal, tx: number, ty: number): boolean {
    let best: [number, number] | null = null;
    let bestDist = dist(a.x, a.y, tx, ty);
    for (const [x, y] of this.freeWalkable(a)) {
      const d = dist(x, y, tx, ty);
      if (d < bestDist) { best = [x, y]; bestDist = d; }
    }
    if (!best) return false;
    this.moveAnimal(a, best[0], best[1]);
    return true;
  }

  /** Step away from a threat. */
  private stepAway(a: Animal, fx: number, fy: number): boolean {
    let best: [number, number] | null = null;
    let bestDist = dist(a.x, a.y, fx, fy);
    for (const [x, y] of this.freeWalkable(a)) {
      const d = dist(x, y, fx, fy);
      if (d > bestDist) { best = [x, y]; bestDist = d; }
    }
    if (!best) return false;
    this.moveAnimal(a, best[0], best[1]);
    return true;
  }

  /**
   * Wandering with a sense of direction: the animal keeps its course and turns
   * gently, instead of jittering to a random neighbour every tick. Fed animals
   * often just rest, and herd animals drift back to their relatives.
   */
  private wander(a: Animal, s: AnimalSpecies): void {
    if (!this.isHungry(a) && this.rng.chance(s.diet === 'carnivore' ? REST_CHANCE_PREDATOR : REST_CHANCE)) {
      a.intent = 'rest';
      return;
    }
    if (s.herd && this.rejoinHerd(a)) return;
    a.intent = this.getCell(a.x, a.y) === 'water' && s.swims ? 'swim' : 'wander';
    // Dispersal: a predator in a crowded territory moves on to find its own
    if (isApex(s) && !s.herd && this.isCrowded(a)) {
      const rival = this.findNearest(a, (x, y) => {
        const b = this.animalAt(x, y);
        return !!b && b.species === a.species && b.sex === a.sex;
      }, TERRITORY_RADIUS);
      if (rival && this.stepAway(a, rival[0], rival[1])) return;
    }

    let h = a.heading >= 0 ? a.heading : this.rng.int(8);
    if (this.rng.chance(TURN_CHANCE)) h = (h + (this.rng.chance(0.5) ? 1 : 7)) % 8;
    // Prefer straight ahead, then gentle turns, then sharp ones; never straight back unless cornered
    const side = this.rng.chance(0.5) ? 1 : -1;
    for (const turn of [0, side, -side, 2 * side, -2 * side, 3 * side, -3 * side, 4]) {
      const dir = (h + turn + 8) % 8;
      const [dx, dy] = COMPASS[dir];
      const x = a.x + dx, y = a.y + dy;
      if (this.inBounds(x, y) && !this.animalAt(x, y) && this.canWalk(s, this.getCell(x, y))) {
        this.moveAnimal(a, x, y);
        return;
      }
    }
    a.heading = -1;
  }

  /** Steps towards the nearest relative if the animal has strayed from the herd. */
  private rejoinHerd(a: Animal): boolean {
    let near = false;
    const far = this.findNearest(a, (x, y) => {
      const b = this.animalAt(x, y);
      if (!b || b.species !== a.species) return false;
      if (dist(a.x, a.y, x, y) <= HERD_RADIUS) near = true;
      return true;
    }, HERD_VISION);
    if (near || !far) return false;
    a.intent = 'herd';
    return this.stepToward(a, far[0], far[1]);
  }

  /** Nearest cell within `radius` that satisfies the predicate; `bias` makes a cell look closer. */
  private findNearest(
    a: Animal, test: (x: number, y: number) => boolean, radius = VISION, bias?: (x: number, y: number) => number,
  ): [number, number] | null {
    let best: [number, number] | null = null;
    let bestDist = Infinity;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (!dx && !dy) continue;
        const x = a.x + dx, y = a.y + dy;
        if (!this.inBounds(x, y) || !test(x, y)) continue;
        const d = dist(a.x, a.y, x, y) - (bias ? bias(x, y) : 0) + this.rng.next() * 0.01;
        if (d < bestDist) { best = [x, y]; bestDist = d; }
      }
    }
    return best;
  }

  private isPartner(a: Animal, b: Animal | undefined): b is Animal {
    return !!b && b.species === a.species && b.sex !== a.sex && this.canReproduce(b);
  }

  /** Relatives right next to the animal. */
  private adjacentKin(a: Animal, adultsOnly = false): number {
    let n = 0;
    for (const [dx, dy] of NEIGHBOR_DIRS) {
      const b = this.animalAt(a.x + dx, a.y + dy);
      if (b && b.species === a.species && b.injury === 0
          && (!adultsOnly || this.ageYears(b) >= ANIMALS[b.species].maturityAge)) n++;
    }
    return n;
  }

  /** Strength in a fight: wolves are stronger together. */
  battleStrength(a: Animal): number {
    const s = ANIMALS[a.species];
    const base = this.strength(a);
    if (!s.pack) return base;
    return Math.round(base * (1 + PACK_BONUS * Math.min(PACK_MAX, this.adjacentKin(a, true))));
  }

  /** A herd member surrounded by adult relatives: they help it break free in a fight. */
  isGuarded(b: Animal): boolean {
    return !!ANIMALS[b.species].herd && this.adjacentKin(b, true) >= HERD_GUARD;
  }

  /** Valid prey: edible, not busy, not injured, not guarded by a herd, not much stronger than the hunter. */
  private isPrey(hunter: Animal, b: Animal | undefined): b is Animal {
    if (!b || b.busy || b.injury > 0) return false;
    if (!canEat(ANIMALS[hunter.species], b.species)) return false;
    if (this.isHidden(b) && dist(hunter.x, hunter.y, b.x, b.y) > 1) return false;
    const starving = this.config.hunger && hunter.satiety < 20;
    return starving || this.strength(b) <= this.battleStrength(hunter) * 1.5;
  }

  /** A small animal sitting in a bush can't be seen from afar. */
  isHidden(b: Animal): boolean {
    if (!ANIMALS[b.species].hides) return false;
    const p = this.plantAt(b.x, b.y);
    return !!p && !PLANTS[p.species].tree;
  }

  /** Insect hunting around plants: steady food that doesn't harm the plant. */
  private catchInsects(a: Animal): boolean {
    if (!this.plantAt(a.x, a.y) && !this.neighbors(a.x, a.y, false).some(([x, y]) => this.plantAt(x, y))) return false;
    if (!this.rng.chance(INSECT_CHANCE)) return false;
    a.satiety = Math.min(MAX_SATIETY, a.satiety + INSECT_SATIETY);
    a.intent = 'hunt';
    return true;
  }

  /** Hunters single out the young, the weak and the sick. */
  private preyBias = (x: number, y: number): number => {
    const b = this.animalAt(x, y);
    if (!b) return 0;
    const young = this.ageYears(b) < ANIMALS[b.species].maturityAge ? 1 : 0;
    return young + (b.health < 50 ? 1 : 0);
  };

  /** Whether a plant is worth eating: harmless plants always, harmful ones only when starving. */
  private plantIsEdible(a: Animal, p: Plant | undefined): p is Plant {
    if (!p) return false;
    const s = PLANTS[p.species];
    const as = ANIMALS[a.species];
    // Grazed-down bushes need time to regrow
    if (p.health < (s.tree ? TREE_EDIBLE_MIN : PLANT_EDIBLE_MIN)) return false;
    // Only large herbivores can reach tree foliage
    if (s.tree && !s.fruits && !as.eatsTrees) return false;
    // Omnivores (bear, fox) only pick berries and fruit
    if (as.diet === 'carnivore' && (!as.omnivore || (s.tree && !s.fruits) || s.tumbles || (s.damage && !s.poisonTicks))) return false;
    if (s.damage === 0 || (!s.poisonTicks && ANIMALS[a.species].ignoresThorns)) return true;
    // Thorny/poisonous plants are eaten only when starving (always when hunger is off, like the original)
    if (this.config.hunger && a.satiety >= 40) return false;
    // ...and never if the thorns would kill (animals are careful in hunger mode)
    return !this.config.hunger || s.poisonTicks > 0 || a.health > s.damage + 10;
  }

  // =====================================================================
  //  One simulation tick
  // =====================================================================

  step(): void {
    this.tick++;
    if (this.tick % this.config.weatherInterval === 0) this.weather = this.randomWeather();

    for (const a of this.animals.values()) { a.prevX = a.x; a.prevY = a.y; }

    this.updateEvents();
    this.simulatePlants();
    this.sproutSeedBank();
    this.spreadGrass();
    this.growAlgae();
    this.simulateAnimals();
    this.migrate();
    this.recordHistory();
  }

  private randomWeather(): Weather {
    let next = this.pickWeather();
    // Storm and snowfall never last two periods in a row
    while ((next === 'storm' || next === 'snowy') && next === this.weather) next = this.pickWeather();
    return next;
  }

  private pickWeather(): Weather {
    switch (this.config.mapType) {
      case 'desert': return this.rng.pick<Weather>(['sunny', 'windy']);
      case 'winter': return this.rng.pick<Weather>(['sunny', 'windy', 'snowy']);
      case 'forest':
      case 'swamp': return this.rng.pick<Weather>(['sunny', 'rainy', 'windy', 'storm']);
      default: return this.rng.pick<Weather>(['sunny', 'rainy', 'windy', 'storm', 'snowy']);
    }
  }

  // ---------------------------- Events ----------------------------

  private updateEvents(): void {
    for (const ev of [...this.events.values()]) {
      ev.ticksLeft--;
      if (ev.ticksLeft > 0) continue;
      this.events.delete(ev.id);
      const a = this.animals.get(ev.a);
      const b = this.animals.get(ev.b);
      if (a) a.busy = 0;
      if (b) b.busy = 0;
      if (!a || !b) continue;
      if (ev.kind === 'battle') this.resolveBattle(a, b);
      else this.resolveMating(a, b);
    }
  }

  private startEvent(kind: WorldEvent['kind'], a: Animal, b: Animal): void {
    const ev: WorldEvent = { id: this.nextId++, kind, a: a.id, b: b.id, x: b.x, y: b.y, ticksLeft: EVENT_TICKS };
    this.events.set(ev.id, ev);
    a.busy = ev.id;
    b.busy = ev.id;
  }

  /**
   * Battle. Both fighters stay in their own cells the whole time, so nobody can
   * walk into a vacated cell and get overwritten (a bug in the original).
   * The outcome is random but favours the stronger: P = s1² / (s1² + s2²).
   */
  private resolveBattle(attacker: Animal, defender: Animal): void {
    const sa = this.battleStrength(attacker), sd = this.battleStrength(defender);
    const pa = sa + sd === 0 ? 0.5 : (sa * sa) / (sa * sa + sd * sd);
    const attackerWins = this.rng.chance(pa);
    const winner = attackerWins ? attacker : defender;
    const loser = attackerWins ? defender : attacker;
    attacker.attackCooldown = ATTACK_COOLDOWN;

    if (this.rng.chance(this.escapeChance(loser))) {
      this.retreat(loser);
      return;
    }

    const ws = ANIMALS[winner.species];
    const damage = Math.min(this.battleStrength(winner), loser.health);
    loser.health -= damage;
    if (canEat(ws, loser.species)) {
      winner.satiety = Math.min(MAX_SATIETY, winner.satiety + damage);
      winner.health = Math.min(100, winner.health + Math.round(damage / 2));
    }

    if (loser.health <= 0) {
      const lx = loser.x, ly = loser.y;
      this.removeAnimal(loser, 'predator');
      // The winner takes the prey's cell only if it can live there
      if (winner === attacker && this.canWalk(ws, this.getCell(lx, ly))) this.moveAnimal(winner, lx, ly);
      return;
    }

    if (ws.venom && !ANIMALS[loser.species].secret) loser.poison = { ...ws.venom };
    this.retreat(loser);
  }

  /** The loser flees to a random valid cell within ESCAPE_DISTANCE, or stays put if there is none. */
  private retreat(a: Animal): void {
    const s = ANIMALS[a.species];
    const options: Array<[number, number]> = [];
    for (let dy = -ESCAPE_DISTANCE; dy <= ESCAPE_DISTANCE; dy++) {
      for (let dx = -ESCAPE_DISTANCE; dx <= ESCAPE_DISTANCE; dx++) {
        const x = a.x + dx, y = a.y + dy;
        if ((dx || dy) && this.inBounds(x, y) && !this.animalAt(x, y) && this.canWalk(s, this.getCell(x, y))) {
          options.push([x, y]);
        }
      }
    }
    if (options.length) {
      const [x, y] = this.rng.pick(options);
      this.moveAnimal(a, x, y);
    }
    a.injury = INJURY_TICKS;
  }

  /**
   * Mating. The mother spends some health but survives (in the original the
   * last baby took all of the mother's health). Babies only appear in free
   * cells next to the parents that suit their species.
   */
  private resolveMating(a: Animal, b: Animal): void {
    const s = ANIMALS[a.species];
    const mother = a.sex === 'female' ? a : b;
    // Slow-maturing species also breed less often (camel: 35 ticks, rabbit: 15)
    const cooldown = s.breedInterval ?? (isApex(s) ? REPRO_COOLDOWN_CARNIVORE : REPRO_COOLDOWN + s.maturityAge * 5);
    a.reproCooldown = cooldown;
    b.reproCooldown = cooldown;

    const spots: Array<[number, number]> = [];
    const seen = new Set<number>();
    for (const parent of [a, b]) {
      for (const [x, y] of this.neighbors(parent.x, parent.y)) {
        const k = this.idx(x, y);
        if (seen.has(k)) continue;
        seen.add(k);
        if (!this.animalAt(x, y) && this.canSpawnAnimal(s, this.getCell(x, y))) spots.push([x, y]);
      }
    }
    this.rng.shuffle(spots);

    const maxLitter = isApex(s)
      ? Math.max(s.minLitter, Math.ceil(s.maxLitter * CARNIVORE_LITTER_FACTOR))
      : s.maxLitter;
    let wanted = s.minLitter + this.rng.int(maxLitter - s.minLitter + 1);
    // A hungry mother has a smaller litter, so a population can't outgrow its food in one go
    if (this.config.hunger) wanted = Math.max(s.minLitter, Math.round(wanted * clamp((mother.satiety - 30) / 60, 0.2, 1)));
    const count = Math.min(wanted, spots.length);
    for (let i = 0; i < count; i++) {
      const [x, y] = spots[i];
      this.createAnimal(s.id, x, y, { health: NEWBORN_HEALTH, satiety: 70 });
      this.stats.births++;
    }
    // Giving birth costs health, but the mother keeps at least 15 HP
    const cost = Math.min(8 * count, Math.max(0, mother.health - 15));
    mother.health -= cost;
    if (this.config.hunger) mother.satiety = Math.max(0, mother.satiety - 5 * count);
  }

  // ---------------------------- Plants ----------------------------

  private simulatePlants(): void {
    for (const p of [...this.plants.values()]) {
      if (!this.plants.has(p.id)) continue;
      const s = PLANTS[p.species];
      p.ageTicks++;
      p.sinceSeed++;
      if (this.ageYears(p) >= s.maxAge) { this.removePlant(p); continue; }

      if (s.tumbles) {
        if (this.weather === 'windy' || this.weather === 'storm') {
          if (this.rng.chance(TUMBLEWEED_VANISH)) { this.removePlant(p); continue; }
          if (this.rng.chance(TUMBLEWEED_ROLL)) this.rollTumbleweed(p);
        }
      } else {
        switch (this.weather) {
          case 'sunny': p.health += SUN_HEAL; break;
          case 'rainy': p.health += 2; break;
          // Trees withstand storms; otherwise a run of storms wiped out all plants
          case 'storm': if (!s.tree) p.health -= 2; break;
          case 'snowy': if (!s.coldResistant) p.health -= FREEZE_DAMAGE; break;
        }
        p.health = clamp(p.health, 0, 100);
        if (p.health <= 0) { this.removePlant(p); continue; }
      }

      // The interval counts ticks since the last seeding (the original checked
      // `age % N == 0` on years, which fired on every tick of that year).
      if (s.seeds && p.sinceSeed >= s.seedInterval && this.weather === 'sunny'
          && p.health > 50 && !this.rng.chance(PLANT_SEED_FAIL) && this.plantNeighbors(p) < PLANT_CROWD) {
        const spot = this.neighbors(p.x, p.y).find(
          ([x, y]) => !this.plantAt(x, y) && this.canSpawnPlant(p.species, this.getCell(x, y)),
        );
        if (spot) {
          const seedHealth = Math.floor(p.health / 2);
          p.health -= seedHealth;
          p.sinceSeed = 0;
          // Placed into the grid immediately, so two seedlings can't take the same cell
          this.createPlant(p.species, spot[0], spot[1], { health: seedHealth });
        }
      }
    }
  }

  private sproutSeedBank(): void {
    const native = NATIVE_PLANTS[this.config.mapType];
    if (!native.length) return;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.plantGrid[this.idx(x, y)] || !this.rng.chance(SEED_BANK_CHANCE)) continue;
        // Seedlings need space too, or plants slowly fill every cell
        if (this.neighbors(x, y, false).filter(([nx, ny]) => this.plantAt(nx, ny)).length >= PLANT_CROWD - 1) continue;
        const species = this.rng.pick(native);
        if (this.canSpawnPlant(species, this.getCell(x, y))) this.createPlant(species, x, y, { health: 50 });
      }
    }
  }

  private plantNeighbors(p: Plant): number {
    return this.neighbors(p.x, p.y, false).filter(([x, y]) => this.plantAt(x, y)).length;
  }

  private rollTumbleweed(p: Plant): void {
    const spot = this.neighbors(p.x, p.y).find(
      ([x, y]) => !this.plantAt(x, y) && this.canSpawnPlant(p.species, this.getCell(x, y)),
    );
    if (!spot) return;
    this.plantGrid[this.idx(p.x, p.y)] = 0;
    p.x = spot[0];
    p.y = spot[1];
    this.plantGrid[this.idx(p.x, p.y)] = p.id;
  }

  private spreadGrass(): void {
    const grow: number[] = [];
    // In the original grass only spread from neighbouring grass, so a fully grazed area never recovered
    const wild = this.config.mapType === 'forest' || this.config.mapType === 'swamp';
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.getCell(x, y) !== 'land') continue;
        const near = this.neighbors(x, y, false).some(([nx, ny]) => this.getCell(nx, ny) === 'grass');
        if ((near && this.rng.percent(GRASS_SPREAD_PERCENT)) || (wild && this.rng.chance(GRASS_SPONTANEOUS))) {
          grow.push(this.idx(x, y));
        }
      }
    }
    if (grow.length) {
      for (const i of grow) this.cells[i] = 'grass';
      this.terrainVersion++;
    }
  }

  private growAlgae(): void {
    const rate = this.weather === 'sunny' ? ALGAE_REGROW * 1.5 : this.weather === 'snowy' ? ALGAE_REGROW * 0.3 : ALGAE_REGROW;
    for (let i = 0; i < this.algae.length; i++) {
      if (this.algae[i] < ALGAE_MAX) this.algae[i] = Math.min(ALGAE_MAX, this.algae[i] + rate);
    }
  }

  // ---------------------------- Animals ----------------------------

  private simulateAnimals(): void {
    // Each tick walks the animal list in random order, each animal exactly once
    // (in the original an animal that stepped right/down got the weather twice).
    const order = this.rng.shuffle([...this.animals.values()]);
    for (const a of order) {
      if (!this.animals.has(a.id) || a.busy) continue;
      this.liveOneTick(a);
    }
  }

  private liveOneTick(a: Animal): void {
    const s = ANIMALS[a.species];

    // Age
    a.ageTicks++;
    if (!s.secret && this.ageYears(a) >= s.maxAge) { this.removeAnimal(a, 'age'); return; }

    // Weather. A starving animal doesn't recover in the sun.
    const starving = this.config.hunger && !s.secret && a.satiety <= 0;
    if (this.weather === 'sunny' && !starving) a.health = Math.min(100, a.health + SUN_HEAL);
    if (this.weather === 'snowy' && !s.coldResistant) {
      a.health -= FREEZE_DAMAGE;
      if (a.health <= 0) { this.removeAnimal(a, 'cold'); return; }
    }

    // Poison
    if (a.poison) {
      a.health -= a.poison.damage;
      if (--a.poison.ticks <= 0) a.poison = null;
      if (a.health <= 0) { this.removeAnimal(a, 'poison'); return; }
    }

    // Hunger
    if (this.config.hunger && !s.secret) {
      a.satiety = Math.max(0, a.satiety - metabolism(s));
      if (a.satiety === 0) {
        a.health -= STARVE_DAMAGE;
        if (a.health <= 0) { this.removeAnimal(a, 'hunger'); return; }
      }
    }

    if (a.reproCooldown > 0) a.reproCooldown--;
    if (a.attackCooldown > 0) a.attackCooldown--;

    // Injured: heal and skip the turn
    if (a.injury > 0) {
      a.injury--;
      if (!starving) a.health = Math.min(100, a.health + INJURY_HEAL);
      a.intent = 'heal';
      return;
    }

    if (s.diet === 'herbivore') this.actHerbivore(a, s);
    else this.actCarnivore(a, s);
  }

  /** Mating comes first (in the original food always won, so forest herbivores barely bred). */
  private tryMate(a: Animal): boolean {
    if (!this.canReproduce(a)) return false;
    for (const [x, y] of this.neighbors(a.x, a.y)) {
      const b = this.animalAt(x, y);
      if (this.isPartner(a, b)) {
        this.startEvent('mating', a, b);
        a.intent = b.intent = 'mate';
        return true;
      }
    }
    return false;
  }

  private seekPartner(a: Animal): boolean {
    if (!this.canReproduce(a)) return false;
    const t = this.findNearest(a, (x, y) => this.isPartner(a, this.animalAt(x, y)), MATE_VISION);
    if (!t || !this.stepToward(a, t[0], t[1])) return false;
    a.intent = 'seekMate';
    return true;
  }

  /** The nearest hungry predator that could eat this animal. Fed predators are ignored, like lions after a meal. */
  private nearestThreat(a: Animal): [number, number] | null {
    return this.findNearest(a, (x, y) => {
      const h = this.animalAt(x, y);
      return !!h && !h.busy && h.injury === 0 && canEat(ANIMALS[h.species], a.species) && this.isHungry(h);
    }, THREAT_RADIUS);
  }

  /** Moves away from a threat, with a burst of speed for fast runners. */
  private flee(a: Animal, s: AnimalSpecies, from: [number, number]): boolean {
    if (!this.stepAway(a, from[0], from[1])) return false;
    if (s.sprint && this.rng.chance(s.sprint)) this.stepAway(a, from[0], from[1]);
    a.intent = 'flee';
    return true;
  }

  /**
   * Eats what is here or right next to it. Returns true if the animal ate.
   * Used by herbivores and by the omnivorous bear.
   */
  private forageNearby(a: Animal, s: AnimalSpecies): boolean {
    const here = this.plantAt(a.x, a.y);
    if (this.plantIsEdible(a, here)) { this.eatPlant(a, here); return true; }
    // Food in a free neighbouring cell we can step into
    for (const [x, y] of this.freeWalkable(a)) {
      const p = this.plantAt(x, y);
      if (this.plantIsEdible(a, p)) {
        this.moveAnimal(a, x, y);
        this.eatPlant(a, p);
        return true;
      }
    }
    if (s.insects && this.catchInsects(a)) return true;
    if (s.diet === 'carnivore') return false;
    if (this.getCell(a.x, a.y) === 'grass') { this.eatGrass(a, a.x, a.y); return true; }
    for (const [x, y] of this.freeWalkable(a)) {
      if (this.getCell(x, y) === 'grass') {
        this.moveAnimal(a, x, y);
        this.eatGrass(a, x, y);
        return true;
      }
    }
    if (s.grazesWater && this.getCell(a.x, a.y) === 'water' && this.algae[this.idx(a.x, a.y)] >= ALGAE_BITE / 2) {
      const i = this.idx(a.x, a.y);
      const bite = Math.min(ALGAE_BITE, this.algae[i]);
      this.algae[i] -= bite;
      a.satiety = Math.min(MAX_SATIETY, a.satiety + bite * 0.6);
      a.health = Math.min(100, a.health + 2);
      a.intent = 'graze';
      if (this.rng.chance(0.5)) this.wanderStep(a);
      return true;
    }
    return false;
  }

  /** Walks towards the nearest visible food. */
  private goToFood(a: Animal, s: AnimalSpecies): boolean {
    const food = this.findNearest(a, (x, y) => {
      if (this.animalAt(x, y) || !this.canWalk(s, this.getCell(x, y))) return false;
      if (this.plantIsEdible(a, this.plantAt(x, y))) return true;
      if (s.diet === 'carnivore') return false;
      return this.getCell(x, y) === 'grass'
        || (!!s.grazesWater && this.getCell(x, y) === 'water' && this.algae[this.idx(x, y)] >= ALGAE_BITE);
    });
    if (!food || !this.stepToward(a, food[0], food[1])) return false;
    a.intent = 'graze';
    return true;
  }

  private actHerbivore(a: Animal, s: AnimalSpecies): void {
    if (this.tryMate(a)) return;

    // Flee from a hungry predator that can eat us
    const threat = this.nearestThreat(a);
    if (threat && this.rng.chance(0.8) && this.flee(a, s, threat)) return;

    if (this.isHungry(a)) {
      if (this.forageNearby(a, s)) return;
      if (this.goToFood(a, s)) return;
    }

    if (this.seekPartner(a)) return;
    this.wander(a, s);
  }

  /** One random step (used while grazing algae in water). */
  private wanderStep(a: Animal): void {
    const free = this.freeWalkable(a);
    if (free.length) this.moveAnimal(a, free[0][0], free[0][1]);
  }

  private eatPlant(a: Animal, p: Plant): void {
    const s = PLANTS[p.species];
    a.intent = 'graze';
    if (s.damage > 0 && !(s.poisonTicks === 0 && ANIMALS[a.species].ignoresThorns)) {
      if (s.poisonTicks > 0) {
        a.poison = { damage: s.damage, ticks: s.poisonTicks };
      } else {
        a.health -= s.damage;
        // The original checked `health < 0`, which never fired, so a dead animal kept eating the cactus
        if (a.health <= 0) { this.removeAnimal(a, 'plant'); return; }
      }
    }
    // Grazing leaves the plant alive: it regrows in the sun and rain
    const maxBite = s.tree ? TREE_BITE : Math.min(BUSH_BITE, this.strength(a));
    const bite = Math.max(1, Math.min(maxBite, p.health - PLANT_LEFTOVER));
    p.health -= bite;
    if (p.health <= 0) this.removePlant(p);
    a.satiety = Math.min(MAX_SATIETY, a.satiety + bite * (s.tree && !s.fruits ? TREE_NUTRITION : 1));
    a.health = Math.min(100, a.health + Math.round(bite / 2));
  }

  private eatGrass(a: Animal, x: number, y: number): void {
    a.intent = 'graze';
    if (this.rng.chance(GRASS_WEAR)) {
      this.cells[this.idx(x, y)] = 'land';
      this.terrainVersion++;
    }
    a.satiety = Math.min(MAX_SATIETY, a.satiety + GRASS_SATIETY);
    a.health = Math.min(100, a.health + GRASS_HEAL);
  }

  private actCarnivore(a: Animal, s: AnimalSpecies): void {
    if (this.tryMate(a)) return;

    // Small predators are prey too (fox, chameleon, penguin...)
    const threat = s.apex ? null : this.nearestThreat(a);
    if (threat && this.rng.chance(0.7) && this.flee(a, s, threat)) return;

    // Insect eaters snack whenever they're not full, so they can get fed enough to breed
    if (s.insects && (!this.config.hunger || a.satiety < 85) && this.catchInsects(a)) return;

    if (this.isHungry(a) && a.attackCooldown === 0) {
      for (const [x, y] of this.neighbors(a.x, a.y)) {
        const b = this.animalAt(x, y);
        if (this.isPrey(a, b)) {
          a.intent = 'hunt';
          // Sometimes the predator hesitates (as in the original)
          if (!this.rng.chance(CHANCE_NOT_TO_JOIN_BATTLE)) this.startEvent('battle', a, b);
          return;
        }
      }
      // Bears and foxes eat berries they pass by
      if (s.omnivore && this.forageNearby(a, s)) return;
      const prey = this.findNearest(a, (x, y) => this.isPrey(a, this.animalAt(x, y)), VISION, this.preyBias);
      if (prey && this.stepToward(a, prey[0], prey[1])) {
        if (s.sprint && dist(a.x, a.y, prey[0], prey[1]) > 1 && this.rng.chance(s.sprint)) this.stepToward(a, prey[0], prey[1]);
        a.intent = 'hunt';
        return;
      }
      if (s.omnivore && this.goToFood(a, s)) return;
    }

    if (this.seekPartner(a)) return;
    if (s.secret && this.rng.chance(0.5)) { a.intent = 'rest'; return; }
    this.wander(a, s);
  }

  // ---------------------------- Migration ----------------------------

  /** A pair of adults walks in from the edge of the map when a native species is about to vanish. */
  private migrate(): void {
    this.arrivedThisTick = [];
    if (!this.config.migration || !this.natives.length) return;
    const counts = this.countBySpecies();
    for (const id of this.natives) {
      if ((counts[id] ?? 0) >= MIGRATION_BELOW || !this.rng.chance(MIGRATION_CHANCE)) continue;
      const s = ANIMALS[id];
      const edge: Array<[number, number]> = [];
      for (let x = 0; x < this.width; x++) for (let y = 0; y < this.height; y++) {
        if ((x === 0 || y === 0 || x === this.width - 1 || y === this.height - 1)
            && !this.animalAt(x, y) && this.canSpawnAnimal(s, this.getCell(x, y))) edge.push([x, y]);
      }
      if (!edge.length) continue;
      const [x, y] = this.rng.pick(edge);
      const spot = this.neighbors(x, y).find(([nx, ny]) => !this.animalAt(nx, ny) && this.canSpawnAnimal(s, this.getCell(nx, ny)));
      const adult = { ageTicks: Math.ceil(s.maturityAge * YEAR_TICKS) + 1, satiety: 80 };
      let n = 0;
      if (this.createAnimal(id, x, y, { ...adult, sex: 'female' })) n++;
      if (spot && this.createAnimal(id, spot[0], spot[1], { ...adult, sex: 'male' })) n++;
      this.stats.arrivals = (this.stats.arrivals ?? 0) + n;
      if (n) this.arrivedThisTick.push(id);
    }
  }

  // ---------------------------- Statistics ----------------------------

  countBySpecies(): Partial<Record<AnimalId, number>> {
    const counts: Partial<Record<AnimalId, number>> = {};
    for (const a of this.animals.values()) counts[a.species] = (counts[a.species] ?? 0) + 1;
    return counts;
  }

  recordHistory(): void {
    this.stats.history.push({ tick: this.tick, counts: this.countBySpecies() });
    if (this.stats.history.length > HISTORY_LIMIT) this.stats.history.shift();
  }

  // ---------------------------- Save / load ----------------------------

  toSnapshot(): WorldSnapshot {
    return structuredClone({
      version: 1 as const,
      config: this.config,
      tick: this.tick,
      weather: this.weather,
      rng: this.rng.getState(),
      nextId: this.nextId,
      cells: this.cells,
      algae: Array.from(this.algae),
      animals: [...this.animals.values()],
      plants: [...this.plants.values()],
      events: [...this.events.values()],
      natives: this.natives,
      stats: this.stats,
    });
  }

  static fromSnapshot(raw: WorldSnapshot): World {
    const snap = structuredClone(raw);
    if (snap.version !== 1) throw new Error('save.badVersion');
    const w = new World(snap.config);
    if (snap.cells.length !== w.width * w.height) throw new Error('save.corrupted');
    w.tick = snap.tick;
    w.weather = snap.weather;
    w.rng.setState(snap.rng);
    w.nextId = snap.nextId;
    w.cells = snap.cells;
    if (snap.algae?.length === w.algae.length) w.algae.set(snap.algae);
    for (const a of snap.animals) {
      // Saves from before natural movement have no heading/intent
      a.heading ??= -1;
      a.intent ??= 'wander';
      w.animals.set(a.id, a);
      w.animalGrid[w.idx(a.x, a.y)] = a.id;
    }
    for (const p of snap.plants) {
      w.plants.set(p.id, p);
      w.plantGrid[w.idx(p.x, p.y)] = p.id;
    }
    for (const e of snap.events) w.events.set(e.id, e);
    w.stats = snap.stats;
    w.stats.arrivals ??= 0;
    w.natives = snap.natives ?? [];
    w.terrainVersion++;
    return w;
  }
}

/**
 * Top predator (see AnimalSpecies.apex).
 * Small predators (penguin, fox, chameleon...) are prey themselves
 * and breed like herbivores.
 */
export function isApex(s: AnimalSpecies): boolean {
  return !!s.apex;
}

/** Satiety lost per tick. Big herbivores eat more; apex predators get hungry slowly. */
export function metabolism(s: AnimalSpecies): number {
  if (s.diet === 'herbivore') return 1 + s.baseStrength / HERBIVORE_SIZE_METABOLISM;
  return isApex(s) ? APEX_METABOLISM : 1;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Distance in moves (a diagonal step is one move). */
export function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2));
}

