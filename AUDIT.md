# Audit of the original Life-simulator

The original was a JavaFX desktop app (~3,700 lines of Java). This file lists the bugs found while reading its code and how the remaster deals with each one. Tests live in [`tests/world.test.ts`](tests/world.test.ts); the number in each test name matches the number here.

## Simulation bugs

| # | Bug in the original | Fix in the remaster |
|---|---|---|
| 1 | **The mother always died after giving birth.** In every `reproduce()`, the last baby got `availableEnergy / 1`, which was all the mother's remaining health. | The mother pays a capped cost and keeps at least 15 HP. |
| 2 | **Animals vanished from the map.** Fighters and parents were taken off the grid for 3 ticks. Another animal could walk into the empty cell and then get overwritten by the winner or the mother. A loser could "escape" into the battle cell and be overwritten. An animal with nowhere to escape was dropped. A father with no free neighbour was dropped. `reproduceParentCooldown` was never decremented, so cells slowly became unusable for babies. | Animals stay in their cells during events. An escape that finds no free cell leaves the animal in place. A test checks that every animal is either on the map or counted as a death. |
| 3 | **Animals ended up in the wrong habitat.** A battle winner moved into the victim's cell without a check (a wolf in water, a fish on land). Babies and fathers were placed without checks (crocodiles on land, polar bear cubs in water). | Every move and every birth checks the habitat. Tested on all maps. |
| 4 | **Trees seeded far too often.** Plant age counted years (+1 every 20 ticks), but the check was `age % 25 == 0`. That was true on every tick of year 0, and seedlings start at age 0. | Each plant counts ticks since it last seeded. |
| 5 | **Cactus brought animals back to life.** `if (health < 0) return` never fired because health is clamped at 0, so a herbivore killed by thorns kept eating and healed. | Death by thorns is final (`health <= 0`). |
| 6 | **Weather applied twice.** An animal that stepped right or down was processed again later in the same grid scan, and `dealWeather` ran before the `moved` check. | Each tick iterates over the animal list once, in random order. |
| 7 | **Herbivores froze, and forest herbivores rarely bred.** The food target could be a cell occupied by another animal, so nothing happened. Eating always beat mating, and forest cells are all grass. Neighbours were also scanned in a fixed order, which made animals drift right. | Mating comes first, only free cells are targets, and neighbours are shuffled. |
| 8 | **Cooldowns belonged to cells, not animals.** An injury stayed on the cell after the animal left or died. "Injured animals can't be attacked" existed only in a comment. | Injury and cooldowns are stored on the animal. Injured animals can't be attacked. |
| 9 | **No mating cooldown.** `reproduceCooldown` was never set above 0, so a father could mate again on the next tick. | Both parents get a cooldown. |
| 10 | **Seedlings could overwrite each other.** Two seeds could pick the same free cell. | Seedlings are placed immediately, so the next seed sees the cell as taken. |
| 11 | **Pointless battles.** A penguin attacked anything but could only eat fish, and fish attacked crocodiles. | Predators only attack prey they can eat. Fish are now algae-eating prey. |
| 12 | **No hunger.** Health never dropped over time and sun healed, so predators could live without eating. | Hunger is a new option (on by default; off gives classic rules). |

## Interface bugs

| # | Bug in the original | Fix in the remaster |
|---|---|---|
| 13 | Typing a non-number made **Start** silently do nothing (`NumberFormatException`). | The form is validated and shows an error message. |
| 14 | The speed buttons were wrong: `rate = value / 2`, so "1×" meant one tick per 2 seconds. | The slider shows the real speed in ticks per second. |
| 15 | Placement ignored snow and sand, so a crocodile could be placed on snow. | Snow and sand count as land everywhere. |
| 16 | Changing terrain silently deleted the animal and plant in the cell. | Only inhabitants that can't live on the new terrain are removed, and a message says which. |
| 17 | An animal placed into a cell with an ongoing battle got overwritten when the battle ended. | Replacing an animal cancels its event cleanly. |
| 18 | The add menu order was random (`HashMap`), and labels were English class names in a Russian UI. | Fixed order, translated names, English/Russian switch. |
| 19 | Cactus showed "Poisonous = false", and the tooltip only worked while paused. | The info panel shows *thorny* vs *poisonous* and works while running. |
| 20 | Add mode switched off after every placement. | Tools stay selected; drag to paint; Esc goes back to Inspect. |

## Code-quality issues

- 19 near-identical copies of `reproduce()` became one data table of species (`src/core/species.ts`).
- Per-cell state arrays were replaced by fields on each animal.
- `new Random()` in many places was replaced by one seeded RNG, so the same seed gives the same world (tested).
- The cell-coordinate math was copy-pasted four times. Dead code (`births`, `newAnimals`), reflection-based construction and `.idea/workspace.xml` in git are gone.

## Balance changes

Fixing bug 1 removed the accidental brake on population growth, so species filled the whole map. The headless runner `npm run balance` was used to tune these new rules:

- **Crowding:** animals don't breed in an overcrowded neighbourhood.
- **Apex predators** (bear, panther, wolf, crocodile, snake, seal, polar bear) breed less often, have smaller litters, get hungry more slowly and only breed when fed.
- **Battles are probabilistic:** the stronger side wins with chance s₁²/(s₁²+s₂²). Escape chances were lowered; a rabbit used to escape about 90% of the time.
- **Plants:** trees survive storms; storms and snowfall never repeat twice in a row; plants don't seed into crowded spots; a soil seed bank lets native plants sprout again; grass regrows on its own in forest and swamp.
- **Diets:** only large herbivores (moose, giraffe, camel) eat trees, everyone eats palm fruit, camels ignore cactus thorns, and fish and frogs graze algae in water.
- **Species data:** camels live 40 years instead of 120 and have one calf.
