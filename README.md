# New Life Simulator

An ecosystem simulation in your browser: animals graze, hunt, breed, flee from predators and live through the weather on a grid world.

**▶ Play it: https://maryyywq.github.io/New-Life-Simulator/**

It is a web remaster of [Life-simulator](https://github.com/maryyywq/Life-simulator), a JavaFX coursework project. The mechanics follow the original, all the bugs found in it are fixed (see [AUDIT.md](AUDIT.md)), and a few things are new.

## Features

- **Four biomes plus an empty map:** forest, swamp, winter and desert, with 19 animals and 9 plants.
- **Weather:** sun heals, storms hurt bushes, and snowfall freezes animals that aren't cold-resistant.
- **Battles and mating** with the original's animations. Animals glide smoothly between cells.
- **New: hunger.** Animals must eat to survive. Herbivores flee from predators, and hunters chase visible prey. Turn hunger off for the classic rules.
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
npm run balance    # headless run of every map, prints populations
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

---

## На русском

**New Life Simulator** — веб-ремастер учебного проекта Life-simulator: симуляция экосистемы прямо в браузере. Механика повторяет оригинал. Все найденные в нём ошибки исправлены, их список с описанием исправлений лежит в [AUDIT.md](AUDIT.md). Новое: голод, бегство и охота, зерно мира, рисование местности, график численности, сохранение, английский и русский интерфейс.

Играть: https://maryyywq.github.io/New-Life-Simulator/
