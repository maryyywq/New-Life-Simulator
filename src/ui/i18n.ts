import type { AnimalId, CellType, DeathCause, Intent, MapType, PlantId, Weather } from '../core/types';

export type Lang = 'en' | 'ru';

interface Dict {
  ui: Record<string, string>;
  animals: Record<AnimalId, string>;
  plants: Record<PlantId, string>;
  cells: Record<CellType, string>;
  maps: Record<MapType, string>;
  weather: Record<Weather, string>;
  deaths: Record<DeathCause, string>;
  intents: Record<Intent, string>;
}

const en: Dict = {
  ui: {
    'app.title': 'New Life Simulator',
    'menu.subtitle': 'An ecosystem in your browser: animals hunt, graze, breed and survive the weather.',
    'menu.map': 'Map',
    'menu.width': 'Width',
    'menu.height': 'Height',
    'menu.interval': 'Weather change',
    'menu.ticks': 'ticks',
    'menu.seed': 'World seed',
    'menu.seedHint': 'The same seed always grows the same world.',
    'menu.randomSeed': 'Random seed',
    'menu.hunger': 'Hunger',
    'menu.hungerHint': 'Animals must eat to survive. Turn off for classic rules from the original.',
    'menu.migration': 'Migration',
    'menu.migrationHint': 'When a native species nearly dies out, a pair may wander in from beyond the map.',
    'menu.start': 'Start',
    'menu.load': 'Load a save',
    'menu.range': 'from {min} to {max}',
    'menu.errorRange': '{field} must be a whole number from {min} to {max}.',
    'top.tick': 'Tick {tick} · year {year}',
    'top.seed': 'Seed',
    'top.save': 'Save',
    'top.load': 'Load',
    'top.menu': 'Menu',
    'controls.play': 'Play',
    'controls.pause': 'Pause',
    'controls.step': 'Step',
    'controls.speed': 'Speed',
    'controls.speedValue': '{n} ticks/s',
    'controls.restart': 'Restart',
    'controls.bars': 'Health bars',
    'tools.title': 'Tools',
    'tools.inspect': 'Inspect',
    'tools.animals': 'Animals',
    'tools.plants': 'Plants',
    'tools.terrain': 'Terrain',
    'tools.erase': 'Eraser',
    'tools.hint.inspect': 'Click a cell to follow an animal or look at a plant.',
    'tools.hint.place': 'Click or drag on the map to place. Right-click erases. Esc returns to Inspect.',
    'tools.hint.erase': 'Click or drag to remove animals and plants.',
    'info.title': 'Details',
    'info.empty': 'Hover over or click a cell to see what lives there.',
    'info.health': 'Health',
    'info.satiety': 'Satiety',
    'info.age': 'Age',
    'info.ageValue': '{age} of {max} years',
    'info.ageValueInf': '{age} years · ageless',
    'info.strength': 'Strength',
    'info.male': 'Male',
    'info.female': 'Female',
    'info.injured': 'Injured',
    'info.poisoned': 'Poisoned',
    'info.battle': 'Fighting',
    'info.mating': 'Mating',
    'info.resting': 'Can breed in {n} ticks',
    'info.canBreed': 'Ready to breed',
    'info.poisonous': 'Poisonous',
    'info.thorny': 'Thorny',
    'info.edible': 'Edible',
    'info.tree': 'Tree',
    'info.fruit': 'Bears fruit',
    'info.cell': 'Cell {x}, {y}',
    'info.followed': 'Following',
    'info.gone': 'This animal is gone.',
    'info.herbivore': 'Herbivore',
    'info.carnivore': 'Predator',
    'info.omnivore': 'Omnivore',
    'info.doing': 'Doing',
    'info.hidden': 'Hiding in a bush',
    'info.guarded': 'In a herd',
    'info.pack': 'Pack hunter',
    'stats.title': 'Population',
    'stats.births': 'Births',
    'stats.arrivals': 'Arrived',
    'stats.deaths': 'Deaths',
    'stats.none': 'No animals left.',
    'stats.chartLabel': 'Population per species over the last {n} ticks',
    'stats.tooltipTick': 'Tick {tick}',
    'toast.saved': 'World saved to a file.',
    'toast.loaded': 'World loaded.',
    'toast.removed': 'Removed: {list}',
    'toast.cantPlace': '{name} can’t live here.',
    'toast.yeti': 'Something big is roaming the map…',
    'toast.arrived': 'Newcomers from beyond the map: {list}',
    'save.badVersion': 'This save file is from an unknown version.',
    'save.corrupted': 'This save file is damaged.',
    'save.invalid': 'This is not a New Life Simulator save file.',
    'lang.label': 'Language',
  },
  animals: {
    bear: 'Bear', camel: 'Camel', chamaeleon: 'Chameleon', crocodile: 'Crocodile', fish: 'Fish',
    fox: 'Fox', frog: 'Frog', giraffe: 'Giraffe', hog: 'Boar', kangaroo: 'Kangaroo', moose: 'Moose',
    panther: 'Panther', penguin: 'Penguin', polarBear: 'Polar bear', rabbit: 'Rabbit',
    scorpion: 'Scorpion', seal: 'Seal', snake: 'Snake', wolf: 'Wolf', yeti: 'Yeti',
  },
  plants: {
    birch: 'Birch', blueberry: 'Blueberry', cactus: 'Cactus', crowsEye: 'Herb Paris', palm: 'Palm',
    spruce: 'Spruce', strawberry: 'Strawberry', tumbleweed: 'Tumbleweed', wolfberry: 'Wolfberry',
  },
  cells: { land: 'Bare ground', grass: 'Grass', water: 'Water', snow: 'Snow', sand: 'Sand' },
  maps: { empty: 'Empty', forest: 'Forest', swamp: 'Swamp', winter: 'Winter', desert: 'Desert' },
  weather: { sunny: 'Sunny', rainy: 'Rainy', windy: 'Windy', storm: 'Storm', snowy: 'Snowfall' },
  deaths: {
    age: 'old age', hunger: 'hunger', predator: 'predators', cold: 'cold', poison: 'poison',
    plant: 'thorns', removed: 'removed by you',
  },
  intents: {
    wander: 'Wandering', rest: 'Resting', graze: 'Eating', hunt: 'Hunting', flee: 'Running away',
    mate: 'Mating', seekMate: 'Looking for a partner', herd: 'Catching up with the herd', heal: 'Licking its wounds',
    swim: 'Swimming',
  },
};

const ru: Dict = {
  ui: {
    'app.title': 'New Life Simulator',
    'menu.subtitle': 'Экосистема в браузере: животные охотятся, пасутся, размножаются и переживают непогоду.',
    'menu.map': 'Карта',
    'menu.width': 'Ширина',
    'menu.height': 'Высота',
    'menu.interval': 'Смена погоды',
    'menu.ticks': 'ходов',
    'menu.seed': 'Зерно мира',
    'menu.seedHint': 'Одно и то же зерно всегда выращивает один и тот же мир.',
    'menu.randomSeed': 'Случайное зерно',
    'menu.hunger': 'Голод',
    'menu.hungerHint': 'Животным нужно есть, чтобы выжить. Выключите для классических правил оригинала.',
    'menu.migration': 'Миграция',
    'menu.migrationHint': 'Если местный вид почти вымер, из-за края карты может прийти пара.',
    'menu.start': 'Старт',
    'menu.load': 'Загрузить сохранение',
    'menu.range': 'от {min} до {max}',
    'menu.errorRange': '{field}: нужно целое число от {min} до {max}.',
    'top.tick': 'Ход {tick} · год {year}',
    'top.seed': 'Зерно',
    'top.save': 'Сохранить',
    'top.load': 'Загрузить',
    'top.menu': 'Меню',
    'controls.play': 'Пуск',
    'controls.pause': 'Пауза',
    'controls.step': 'Шаг',
    'controls.speed': 'Скорость',
    'controls.speedValue': '{n} ход/с',
    'controls.restart': 'Перезапуск',
    'controls.bars': 'Полоски здоровья',
    'tools.title': 'Инструменты',
    'tools.inspect': 'Осмотр',
    'tools.animals': 'Животные',
    'tools.plants': 'Растения',
    'tools.terrain': 'Местность',
    'tools.erase': 'Ластик',
    'tools.hint.inspect': 'Нажмите на клетку, чтобы следить за животным или посмотреть растение.',
    'tools.hint.place': 'Нажмите или проведите по карте, чтобы поставить. Правая кнопка стирает. Esc — к осмотру.',
    'tools.hint.erase': 'Нажмите или проведите, чтобы убрать животных и растения.',
    'info.title': 'Подробности',
    'info.empty': 'Наведите на клетку или нажмите на неё, чтобы увидеть, кто там живёт.',
    'info.health': 'Здоровье',
    'info.satiety': 'Сытость',
    'info.age': 'Возраст',
    'info.ageValue': '{age} из {max} лет',
    'info.ageValueInf': '{age} лет · не стареет',
    'info.strength': 'Сила',
    'info.male': 'Самец',
    'info.female': 'Самка',
    'info.injured': 'Ранен',
    'info.poisoned': 'Отравлен',
    'info.battle': 'Сражается',
    'info.mating': 'Размножается',
    'info.resting': 'Размножение через {n} ход.',
    'info.canBreed': 'Готов к размножению',
    'info.poisonous': 'Ядовитое',
    'info.thorny': 'Колючее',
    'info.edible': 'Съедобное',
    'info.tree': 'Дерево',
    'info.fruit': 'Плодоносит',
    'info.cell': 'Клетка {x}, {y}',
    'info.followed': 'Слежу',
    'info.gone': 'Этого животного больше нет.',
    'info.herbivore': 'Травоядное',
    'info.carnivore': 'Хищник',
    'info.omnivore': 'Всеядное',
    'info.doing': 'Занят',
    'info.hidden': 'Прячется в кустах',
    'info.guarded': 'В стаде',
    'info.pack': 'Охотится стаей',
    'stats.title': 'Численность',
    'stats.births': 'Рождений',
    'stats.arrivals': 'Пришло',
    'stats.deaths': 'Смертей',
    'stats.none': 'Животных не осталось.',
    'stats.chartLabel': 'Численность видов за последние {n} ходов',
    'stats.tooltipTick': 'Ход {tick}',
    'toast.saved': 'Мир сохранён в файл.',
    'toast.loaded': 'Мир загружен.',
    'toast.removed': 'Убрано: {list}',
    'toast.cantPlace': '{name} не может здесь жить.',
    'toast.yeti': 'По карте бродит кто-то большой…',
    'toast.arrived': 'Пришли из-за края карты: {list}',
    'save.badVersion': 'Сохранение из неизвестной версии.',
    'save.corrupted': 'Файл сохранения повреждён.',
    'save.invalid': 'Это не файл сохранения New Life Simulator.',
    'lang.label': 'Язык',
  },
  animals: {
    bear: 'Медведь', camel: 'Верблюд', chamaeleon: 'Хамелеон', crocodile: 'Крокодил', fish: 'Рыба',
    fox: 'Лиса', frog: 'Лягушка', giraffe: 'Жираф', hog: 'Кабан', kangaroo: 'Кенгуру', moose: 'Лось',
    panther: 'Пантера', penguin: 'Пингвин', polarBear: 'Белый медведь', rabbit: 'Кролик',
    scorpion: 'Скорпион', seal: 'Тюлень', snake: 'Змея', wolf: 'Волк', yeti: 'Йети',
  },
  plants: {
    birch: 'Берёза', blueberry: 'Черника', cactus: 'Кактус', crowsEye: 'Вороний глаз', palm: 'Пальма',
    spruce: 'Ель', strawberry: 'Клубника', tumbleweed: 'Перекати-поле', wolfberry: 'Волчья ягода',
  },
  cells: { land: 'Голая земля', grass: 'Трава', water: 'Вода', snow: 'Снег', sand: 'Песок' },
  maps: { empty: 'Пустая', forest: 'Лес', swamp: 'Болото', winter: 'Зима', desert: 'Пустыня' },
  weather: { sunny: 'Солнечно', rainy: 'Дождь', windy: 'Ветрено', storm: 'Буря', snowy: 'Снегопад' },
  deaths: {
    age: 'старость', hunger: 'голод', predator: 'хищники', cold: 'холод', poison: 'яд',
    plant: 'колючки', removed: 'убраны вами',
  },
  intents: {
    wander: 'Бродит', rest: 'Отдыхает', graze: 'Ест', hunt: 'Охотится', flee: 'Убегает',
    mate: 'Размножается', seekMate: 'Ищет пару', herd: 'Догоняет стадо', heal: 'Зализывает раны',
    swim: 'Плавает',
  },
};

const DICTS: Record<Lang, Dict> = { en, ru };
const STORAGE_KEY = 'nls.lang';

let current: Lang = detectLang();
const listeners = new Set<() => void>();

function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'ru') return saved;
  } catch { /* storage may be unavailable */ }
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang): void {
  if (lang === current) return;
  current = lang;
  try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* ignore */ }
  document.documentElement.lang = lang;
  for (const fn of listeners) fn();
}

export function onLangChange(fn: () => void): void {
  listeners.add(fn);
}

/** Translates a UI key, substituting `{name}` placeholders. */
export function t(key: string, params: Record<string, string | number> = {}): string {
  const raw = DICTS[current].ui[key] ?? DICTS.en.ui[key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`));
}

export const animalName = (id: AnimalId) => DICTS[current].animals[id];
export const plantName = (id: PlantId) => DICTS[current].plants[id];
export const cellName = (c: CellType) => DICTS[current].cells[c];
export const mapName = (m: MapType) => DICTS[current].maps[m];
export const weatherName = (w: Weather) => DICTS[current].weather[w];
export const deathName = (d: DeathCause) => DICTS[current].deaths[d];
export const intentName = (i: Intent) => DICTS[current].intents[i] ?? i;

/** Fills every element that has `data-i18n="key"` with its translation. */
export function applyI18n(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n!);
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((el) => {
    const text = t(el.dataset.i18nTitle!);
    el.title = text;
    el.setAttribute('aria-label', text);
  });
}
