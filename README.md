# New Life Simulator

An ecosystem simulation in your browser: animals graze, hunt, breed, flee from predators and live through the weather on a grid world.

**▶ Play it: https://maryyywq.github.io/New-Life-Simulator/**

It is a web remaster of [Life-simulator](https://github.com/maryyywq/Life-simulator), a JavaFX coursework project. The mechanics follow the original, all the bugs found in it are fixed (see [AUDIT.md](AUDIT.md)), and a few things are new.

## Features

- **Four biomes plus an empty map:** forest, swamp, winter and desert, with 19 animals and 9 plants.
- **Weather:** sun heals, storms hurt bushes, and snowfall freezes animals that aren't cold-resistant.
- **Battles and mating** with the original's animations. Animals glide smoothly between cells.
- **New: hunger.** Animals must eat to survive. Herbivores flee from predators, and hunters chase visible prey. Turn hunger off for the classic rules.
- **New: natural behaviour.** Animals keep a course instead of jittering, rest when fed, and herd animals stick together. Wolves hunt in packs, rabbits and frogs hide in bushes, fast runners sprint, and big predators hold territories and move on when crowded. Hunters single out the young and the weak; prey ignores a predator that has just eaten.
- **New: living food web.** Grazing leaves bushes alive to regrow, algae in water can be grazed out, bears and foxes also eat berries, chameleons and frogs catch insects. Big animals eat more and need more room, so rabbits outnumber giraffes.
- **New: migration.** When a native species nearly dies out, a pair may wander in from beyond the map. It can be turned off in the menu.
- **New: true-to-size sprites.** Every animal is drawn at its real relative size, grows up from a small cub, faces the way it walks, hops, breathes and casts a shadow. Swimmers sit half in the water, trees rise above their cell, and rain, snow, wind and lightning fall over the map.
- **New: world seed.** The same seed always grows the same world.
- **New: tools.** Paint animals, plants and terrain by dragging. Right-click erases. Inspect mode follows a single animal live.
- **New: population chart** with a hover tooltip, plus births and deaths by cause.
- **New: save and load** the world as a JSON file.
- **New: English and Russian** interface, light and dark themes, and phone-friendly layout.
- There is still a secret animal. Keep restarting to find it.

Keyboard: `Space` play/pause, `→` step, `Esc` back to Inspect.

## Development

```bash
npm install
npm run dev        # dev server at http://localhost:5173
npm test           # unit tests (one per fixed bug, plus invariants on every map)
npm run build      # type-check and build into dist/
npm run balance    # headless run of every map: how many species survive
npm run trace -- forest   # one world's populations over time, deaths per species
```

Every push to `main` is tested and deployed to GitHub Pages by `.github/workflows/deploy.yml`.

### Project layout

```
src/core/   simulation (no DOM): species data, world rules, map generation, seeded RNG
src/ui/     canvas renderer, population chart, translations, app shell
tests/      vitest tests for the simulation
scripts/    balance runner
public/     sprites and animations from the original project
```
