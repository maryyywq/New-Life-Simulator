import { ANIMALS, PLANTS } from './species';
import { YEAR_TICKS, type AnimalId, type PlantId, type WorldConfig } from './types';
import { World, MAX_SATIETY } from './world';

/** Creates a world and populates it for the chosen map type (spawn rates follow the original). */
export function createWorld(config: WorldConfig): World {
  const world = new World(config);
  switch (config.mapType) {
    case 'forest': fillForest(world); break;
    case 'swamp': fillSwamp(world); break;
    case 'winter': fillWinter(world); break;
    case 'desert': fillDesert(world); break;
    case 'empty': break;
  }
  world.natives = (Object.keys(world.countBySpecies()) as AnimalId[]).sort();
  world.recordHistory();
  return world;
}

function eachCell(w: World, fn: (x: number, y: number) => void): void {
  for (let x = 0; x < w.width; x++) for (let y = 0; y < w.height; y++) fn(x, y);
}

function scatterPlant(w: World, species: PlantId, percent: number): void {
  const maxTicks = PLANTS[species].maxAge * YEAR_TICKS;
  eachCell(w, (x, y) => {
    if (w.rng.percent(percent)) {
      // Random age so that all bushes don't die on the same tick
      w.createPlant(species, x, y, { ageTicks: w.rng.int(Math.floor(maxTicks / 2)) });
    }
  });
}

/** For each cell try species in order; the first successful roll takes the cell. */
function scatterAnimals(w: World, table: Array<[AnimalId, number]>): void {
  eachCell(w, (x, y) => {
    for (const [species, percent] of table) {
      if (w.animalAt(x, y)) break;
      if (!w.rng.percent(percent)) continue;
      const maxTicks = ANIMALS[species].maxAge * YEAR_TICKS;
      w.createAnimal(species, x, y, {
        ageTicks: w.rng.int(Math.floor(maxTicks / 2)),
        satiety: 60 + w.rng.int(MAX_SATIETY - 60 + 1),
      });
    }
  });
}

function fillForest(w: World): void {
  eachCell(w, (x, y) => w.fillCell(x, y, 'grass'));
  scatterPlant(w, 'birch', 10);
  scatterPlant(w, 'spruce', 10);
  scatterPlant(w, 'strawberry', 5);
  scatterPlant(w, 'wolfberry', 3);
  scatterPlant(w, 'crowsEye', 3);
  scatterPlant(w, 'blueberry', 2);
  scatterAnimals(w, [
    ['rabbit', 10], ['bear', 3], ['panther', 2], ['wolf', 5],
    ['moose', 4], ['giraffe', 2], ['kangaroo', 2],
  ]);
}

function fillSwamp(w: World): void {
  // Elliptical lake covering 1/3 to 1/2 of the map
  const total = w.width * w.height;
  const target = Math.floor(total / 3) + w.rng.int(Math.floor(total / 2) - Math.floor(total / 3) + 1);
  const aspect = w.width / w.height;
  let rx = Math.round(Math.sqrt((target * aspect) / Math.PI));
  let ry = Math.round(target / (Math.PI * Math.max(rx, 1)));
  rx = Math.max(1, Math.min(rx, Math.floor(w.width / 2)));
  ry = Math.max(1, Math.min(ry, Math.floor(w.height / 2)));
  const cx = rx + w.rng.int(Math.max(1, w.width - 2 * rx + 1));
  const cy = ry + w.rng.int(Math.max(1, w.height - 2 * ry + 1));
  eachCell(w, (x, y) => {
    const dx = (x - cx) / rx, dy = (y - cy) / ry;
    w.fillCell(x, y, dx * dx + dy * dy <= 1 ? 'water' : 'grass');
  });

  scatterPlant(w, 'birch', 10);
  scatterPlant(w, 'crowsEye', 5);
  scatterPlant(w, 'blueberry', 5);
  scatterPlant(w, 'strawberry', 3);
  scatterAnimals(w, [
    ['fish', 12], ['crocodile', 3], ['frog', 6],
    ['wolf', 3], ['fox', 4], ['hog', 5], ['snake', 2],
  ]);
}

function fillWinter(w: World): void {
  eachCell(w, (x, y) => w.fillCell(x, y, 'snow'));
  // Sea along one side, 1/3 to 1/2 of the map thick
  const side = w.rng.int(4);
  const vertical = side < 2;
  const size = vertical ? w.height : w.width;
  const thickness = Math.floor(size / 3) + w.rng.int(Math.floor(size / 6) + 1);
  eachCell(w, (x, y) => {
    const pos = [y, w.height - 1 - y, x, w.width - 1 - x][side];
    if (pos < thickness) w.fillCell(x, y, 'water');
  });

  scatterPlant(w, 'spruce', 10);
  scatterAnimals(w, [['fish', 20], ['penguin', 5], ['seal', 4], ['polarBear', 2]]);
}

function fillDesert(w: World): void {
  eachCell(w, (x, y) => w.fillCell(x, y, 'sand'));
  scatterPlant(w, 'palm', 8);
  scatterPlant(w, 'cactus', 10);
  scatterPlant(w, 'tumbleweed', 3);
  scatterAnimals(w, [
    ['snake', 4], ['scorpion', 3], ['camel', 4], ['chamaeleon', 4], ['rabbit', 8],
  ]);
}
