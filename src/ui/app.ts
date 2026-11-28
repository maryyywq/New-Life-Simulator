import { createWorld } from '../core/generate';
import { randomSeedText } from '../core/rng';
import { ANIMALS, ANIMAL_ORDER, ANIMAL_SPRITE, PLANTS, PLANT_ORDER, PLANT_SPRITE } from '../core/species';
import {
  YEAR_TICKS, type AnimalId, type CellType, type DeathCause, type MapType, type PlantId, type WorldConfig,
} from '../core/types';
import { World, type WorldSnapshot } from '../core/world';
import { PopulationChart } from './chart';
import {
  animalName, applyI18n, cellName, deathName, getLang, intentName, mapName, onLangChange, plantName, setLang, t,
  weatherName, type Lang,
} from './i18n';
import { Renderer, type Highlight } from './renderer';
import { TERRAIN_SPRITE, WEATHER_SPRITE, iconUrl, loadSprites, spriteUrl } from './sprites';

type Tab = 'inspect' | 'animals' | 'plants' | 'terrain' | 'erase';
type Tool =
  | { kind: 'inspect' }
  | { kind: 'animal'; id: AnimalId }
  | { kind: 'plant'; id: PlantId }
  | { kind: 'terrain'; cell: CellType }
  | { kind: 'erase' };
type Selection = { kind: 'animal'; id: number; x: number; y: number } | { kind: 'cell'; x: number; y: number } | null;

const SPEEDS = [0.5, 1, 2, 4, 8, 16];
const MAPS: MapType[] = ['forest', 'swamp', 'winter', 'desert', 'empty'];
const MAP_SPRITE: Record<MapType, string> = { forest: 'Grass', swamp: 'Swamp', winter: 'Snow', desert: 'Sand', empty: 'Ground' };
const TERRAINS: CellType[] = ['grass', 'land', 'water', 'snow', 'sand'];
const LIMITS = { size: [5, 50], interval: [5, 100] } as const;
/** Every N-th restart a yeti appears (the original's easter egg). */
const YETI_EVERY = 10;

const store = {
  get<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(`nls.${key}`);
      return raw === null ? fallback : (JSON.parse(raw) as T);
    } catch { return fallback; }
  },
  set(key: string, value: unknown): void {
    try { localStorage.setItem(`nls.${key}`, JSON.stringify(value)); } catch { /* ignore */ }
  },
};

const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const ICON = {
  inspect: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  erase: svg('<path d="m7 21-4-4 11-11 7 7-8 8z"/><path d="M7 21h14"/><path d="m9 11 5 5"/>'),
  play: svg('<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>'),
  pause: svg('<rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor"/><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor"/>'),
  dice: svg('<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>'),
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export class App {
  private world: World | null = null;
  private renderer!: Renderer;
  private chart!: PopulationChart;

  private running = false;
  private speedIdx = store.get('speed', 2);
  private lastStepAt = 0;
  private acc = 0;
  private lastFrame = 0;

  private tool: Tool = { kind: 'inspect' };
  private hover: { x: number; y: number } | null = null;
  private selection: Selection = null;
  private painting = false;
  private lastPainted = '';
  private restartCount = 0;
  private toastTimer = 0;

  private readonly menuEl: HTMLElement;
  private readonly simEl: HTMLElement;

  constructor(private readonly root: HTMLElement) {
    root.innerHTML = `${this.menuTemplate()}${this.simTemplate()}<div class="toast" role="status" aria-live="polite" hidden></div>`;
    this.menuEl = root.querySelector('.menu')!;
    this.simEl = root.querySelector('.sim')!;
    this.bindMenu();
    this.bindSim();
    applyI18n(root);
    document.documentElement.lang = getLang();
    onLangChange(() => this.refreshLanguage());
    this.refreshLanguage();
    void loadSprites().then(() => {
      this.renderPalette();
      this.setTabIcons();
      if (this.world) this.renderer.layout(this.world);
    });
    requestAnimationFrame((now) => this.frame(now));
  }

  /** Swaps the tab icons for cropped sprites once they have loaded. */
  private setTabIcons(): void {
    const icons: Partial<Record<Tab, string>> = { animals: 'Rabbit', plants: 'Strawberry' };
    for (const [tab, name] of Object.entries(icons)) {
      const img = this.simEl.querySelector<HTMLImageElement>(`[data-tab="${tab}"] img`);
      if (img) img.src = iconUrl(name);
    }
  }

  // =====================================================================
  //  Templates
  // =====================================================================

  private langSwitch(): string {
    return `
      <div class="lang-switch" role="group" data-i18n-title="lang.label">
        <button type="button" data-lang="en">EN</button>
        <button type="button" data-lang="ru">RU</button>
      </div>`;
  }

  private menuTemplate(): string {
    const last = store.get<Partial<WorldConfig>>('config', {});
    const map = last.mapType ?? 'forest';
    return `
    <section class="menu">
      <div class="menu-card">
        <div class="menu-top">${this.langSwitch()}</div>
        <img class="menu-gif" src="${spriteUrl('Menu', 'gif')}" alt="" width="180" height="240">
        <h1 data-i18n="app.title"></h1>
        <p class="lead" data-i18n="menu.subtitle"></p>
        <form class="menu-form" novalidate>
          <fieldset class="maps">
            <legend data-i18n="menu.map"></legend>
            ${MAPS.map((m) => `
              <label class="map-card">
                <input type="radio" name="map" value="${m}" ${m === map ? 'checked' : ''}>
                <img src="${spriteUrl(MAP_SPRITE[m])}" alt="">
                <span data-map="${m}"></span>
              </label>`).join('')}
          </fieldset>
          <div class="fields">
            ${this.numberField('width', 'menu.width', last.width ?? 25, LIMITS.size)}
            ${this.numberField('height', 'menu.height', last.height ?? 20, LIMITS.size)}
            ${this.numberField('interval', 'menu.interval', last.weatherInterval ?? 15, LIMITS.interval, 'menu.ticks')}
            <div class="field seed-field">
              <label for="f-seed" data-i18n="menu.seed"></label>
              <div class="seed-row">
                <input id="f-seed" name="seed" type="text" maxlength="40" autocomplete="off" spellcheck="false" value="${esc(randomSeedText())}">
                <button type="button" class="btn icon" data-act="reseed" data-i18n-title="menu.randomSeed">${ICON.dice}</button>
              </div>
              <small data-i18n="menu.seedHint"></small>
            </div>
          </div>
          <label class="toggle">
            <input type="checkbox" name="hunger" ${last.hunger === false ? '' : 'checked'}>
            <span class="toggle-ui" aria-hidden="true"></span>
            <span><b data-i18n="menu.hunger"></b><small data-i18n="menu.hungerHint"></small></span>
          </label>
          <label class="toggle">
            <input type="checkbox" name="migration" ${last.migration === false ? '' : 'checked'}>
            <span class="toggle-ui" aria-hidden="true"></span>
            <span><b data-i18n="menu.migration"></b><small data-i18n="menu.migrationHint"></small></span>
          </label>
          <p class="form-error" role="alert" hidden></p>
          <div class="menu-actions">
            <button type="submit" class="btn primary big" data-i18n="menu.start"></button>
            <label class="btn ghost">
              <span data-i18n="menu.load"></span>
              <input type="file" accept="application/json,.json" data-act="load" hidden>
            </label>
          </div>
        </form>
      </div>
    </section>`;
  }

  private numberField(name: string, label: string, value: number, [min, max]: readonly [number, number], unit?: string): string {
    return `
      <div class="field">
        <label for="f-${name}" data-i18n="${label}"></label>
        <div class="number-row">
          <input id="f-${name}" name="${name}" type="number" inputmode="numeric" min="${min}" max="${max}" step="1" value="${value}">
          ${unit ? `<span class="unit" data-i18n="${unit}"></span>` : ''}
        </div>
        <small data-range="${min}-${max}"></small>
      </div>`;
  }

  private simTemplate(): string {
    const sp = (name: string) => `<img src="${spriteUrl(name)}" alt="">`;
    const tabs: Array<[Tab, string, string]> = [
      ['inspect', 'tools.inspect', ICON.inspect], ['animals', 'tools.animals', sp('Rabbit')],
      ['plants', 'tools.plants', sp('Strawberry')], ['terrain', 'tools.terrain', sp('Grass')],
      ['erase', 'tools.erase', ICON.erase],
    ];
    return `
    <section class="sim" hidden>
      <header class="topbar">
        <img class="brand-icon" src="${spriteUrl('App_Icon')}" alt="">
        <span class="brand" data-i18n="app.title"></span>
        <span class="chip tick-chip"></span>
        <span class="chip weather-chip"><img alt=""><span></span></span>
        <span class="chip seed-chip"></span>
        <span class="spacer"></span>
        <button type="button" class="btn ghost" data-act="save" data-i18n="top.save"></button>
        <label class="btn ghost"><span data-i18n="top.load"></span><input type="file" accept="application/json,.json" data-act="load" hidden></label>
        <button type="button" class="btn ghost" data-act="menu" data-i18n="top.menu"></button>
        ${this.langSwitch()}
      </header>
      <div class="sim-main">
        <div class="stage-wrap">
          <div class="stage"></div>
        </div>
        <aside class="side">
          <section class="panel tools">
            <h2 data-i18n="tools.title"></h2>
            <div class="tabs" role="tablist">
              ${tabs.map(([id, label, icon]) => `
                <button type="button" role="tab" class="tab" data-tab="${id}" aria-selected="${id === 'inspect'}">
                  <span class="tab-icon" aria-hidden="true">${icon}</span><span data-i18n="${label}"></span>
                </button>`).join('')}
            </div>
            <div class="palette"></div>
            <p class="hint"></p>
          </section>
          <section class="panel info">
            <h2 data-i18n="info.title"></h2>
            <div class="info-body"></div>
          </section>
          <section class="panel stats">
            <h2 data-i18n="stats.title"></h2>
            <div class="chart-root"></div>
            <div class="stats-summary"></div>
          </section>
        </aside>
      </div>
      <footer class="controls">
        <button type="button" class="btn primary" data-act="play"></button>
        <button type="button" class="btn" data-act="step" data-i18n="controls.step"></button>
        <label class="speed">
          <span data-i18n="controls.speed"></span>
          <input type="range" min="0" max="${SPEEDS.length - 1}" step="1" data-act="speed">
          <output></output>
        </label>
        <button type="button" class="btn" data-act="restart" data-i18n="controls.restart"></button>
        <label class="toggle small">
          <input type="checkbox" data-act="bars" ${store.get('bars', true) ? 'checked' : ''}>
          <span class="toggle-ui" aria-hidden="true"></span>
          <span data-i18n="controls.bars"></span>
        </label>
      </footer>
    </section>`;
  }

  // =====================================================================
  //  Menu
  // =====================================================================

  private bindMenu(): void {
    const form = this.menuEl.querySelector('form')!;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const config = this.readConfig(form);
      if (!config) return;
      store.set('config', { ...config, seed: undefined });
      this.restartCount = 0;
      this.startWorld(createWorld(config));
    });
    form.querySelector('[data-act="reseed"]')!.addEventListener('click', () => {
      (form.elements.namedItem('seed') as HTMLInputElement).value = randomSeedText();
    });
    this.root.querySelectorAll<HTMLInputElement>('input[data-act="load"]').forEach((input) => {
      input.addEventListener('change', () => this.loadFile(input));
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) => {
      b.addEventListener('click', () => setLang(b.dataset.lang as Lang));
    });
  }

  /** Validates the form. In the original a non-number made the Start button silently do nothing. */
  private readConfig(form: HTMLFormElement): WorldConfig | null {
    const err = form.querySelector<HTMLElement>('.form-error')!;
    const num = (name: string, label: string, [min, max]: readonly [number, number]): number | null => {
      const input = form.elements.namedItem(name) as HTMLInputElement;
      const v = Number(input.value.trim());
      if (!input.value.trim() || !Number.isInteger(v) || v < min || v > max) {
        err.textContent = t('menu.errorRange', { field: t(label), min, max });
        err.hidden = false;
        input.focus();
        input.setAttribute('aria-invalid', 'true');
        return null;
      }
      input.removeAttribute('aria-invalid');
      return v;
    };
    const width = num('width', 'menu.width', LIMITS.size);
    if (width === null) return null;
    const height = num('height', 'menu.height', LIMITS.size);
    if (height === null) return null;
    const weatherInterval = num('interval', 'menu.interval', LIMITS.interval);
    if (weatherInterval === null) return null;
    err.hidden = true;
    const seedInput = form.elements.namedItem('seed') as HTMLInputElement;
    const seed = seedInput.value.trim() || randomSeedText();
    const mapType = (form.querySelector<HTMLInputElement>('input[name="map"]:checked')?.value ?? 'forest') as MapType;
    const hunger = (form.elements.namedItem('hunger') as HTMLInputElement).checked;
    const migration = (form.elements.namedItem('migration') as HTMLInputElement).checked;
    return { width, height, weatherInterval, seed, mapType, hunger, migration };
  }

  private async loadFile(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text()) as WorldSnapshot;
      if (!data || typeof data !== 'object' || !data.config || !Array.isArray(data.cells)) throw new Error('save.invalid');
      this.restartCount = 0;
      this.startWorld(World.fromSnapshot(data));
      this.toast(t('toast.loaded'));
    } catch (e) {
      const key = e instanceof Error && e.message.startsWith('save.') ? e.message : 'save.invalid';
      this.toast(t(key));
    }
  }

  // =====================================================================
  //  Simulation screen
  // =====================================================================

  private bindSim(): void {
    const sim = this.simEl;
    this.renderer = new Renderer(sim.querySelector('.stage')!);
    this.chart = new PopulationChart(sim.querySelector('.chart-root')!);
    this.renderer.showBars = store.get('bars', true);

    sim.querySelector('[data-act="play"]')!.addEventListener('click', () => this.setRunning(!this.running));
    sim.querySelector('[data-act="step"]')!.addEventListener('click', () => { this.setRunning(false); this.step(); });
    sim.querySelector('[data-act="restart"]')!.addEventListener('click', () => this.restart());
    sim.querySelector('[data-act="menu"]')!.addEventListener('click', () => this.showMenu());
    sim.querySelector('[data-act="save"]')!.addEventListener('click', () => this.save());
    const speed = sim.querySelector<HTMLInputElement>('[data-act="speed"]')!;
    speed.value = String(this.speedIdx);
    speed.addEventListener('input', () => {
      this.speedIdx = Number(speed.value);
      store.set('speed', this.speedIdx);
      this.updateSpeedLabel();
    });
    sim.querySelector<HTMLInputElement>('[data-act="bars"]')!.addEventListener('change', (e) => {
      this.renderer.showBars = (e.target as HTMLInputElement).checked;
      store.set('bars', this.renderer.showBars);
    });
    sim.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => {
      b.addEventListener('click', () => this.setTab(b.dataset.tab as Tab));
    });

    const canvas = this.renderer.canvas;
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.world) return;
      const cell = this.renderer.cellAt(this.world, e.clientX, e.clientY);
      if (!cell) return;
      if (e.button === 2) { this.applyTool({ kind: 'erase' }, cell.x, cell.y); return; }
      if (e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      this.painting = true;
      this.lastPainted = '';
      this.applyTool(this.tool, cell.x, cell.y);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.world) return;
      const cell = this.renderer.cellAt(this.world, e.clientX, e.clientY);
      this.hover = cell;
      if (cell && this.painting && this.tool.kind !== 'inspect') this.applyTool(this.tool, cell.x, cell.y);
      if (this.tool.kind === 'inspect' && !this.selection) this.renderInfo();
    });
    const stop = () => { this.painting = false; };
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);
    canvas.addEventListener('pointerleave', () => {
      this.hover = null;
      if (!this.selection) this.renderInfo();
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    new ResizeObserver(() => this.world && this.renderer.layout(this.world)).observe(sim.querySelector('.stage')!);

    window.addEventListener('keydown', (e) => {
      if (this.simEl.hidden || (e.target as HTMLElement).closest('input, textarea, select')) return;
      if (e.code === 'Space') { e.preventDefault(); this.setRunning(!this.running); }
      else if (e.key === 'ArrowRight' || e.key === '.') { this.setRunning(false); this.step(); }
      else if (e.key === 'Escape') { this.setTab('inspect'); this.selection = null; this.renderInfo(); }
    });
  }

  private startWorld(world: World): void {
    this.world = world;
    this.setRunning(false);
    this.selection = null;
    this.hover = null;
    this.chart.reset();
    this.renderer.clearEffects();
    this.menuEl.hidden = true;
    this.simEl.hidden = false;
    this.setTab('inspect');
    this.simEl.querySelector<HTMLElement>('.stage')!.style.setProperty('--aspect', String(world.width / world.height));
    this.renderer.layout(world);
    this.updateSpeedLabel();
    this.refreshPanels();
  }

  private showMenu(): void {
    this.setRunning(false);
    this.world = null;
    this.renderer.clearEffects();
    this.simEl.hidden = true;
    this.menuEl.hidden = false;
  }

  private restart(): void {
    if (!this.world) return;
    const config = { ...this.world.config, seed: randomSeedText() };
    const world = createWorld(config);
    this.restartCount++;
    if (this.restartCount % YETI_EVERY === 0) {
      const free: Array<[number, number]> = [];
      for (let y = 0; y < world.height; y++) for (let x = 0; x < world.width; x++) if (!world.animalAt(x, y)) free.push([x, y]);
      if (free.length) {
        const [x, y] = world.rng.pick(free);
        world.createAnimal('yeti', x, y);
        world.recordHistory();
        this.toast(t('toast.yeti'));
      }
    }
    this.startWorld(world);
  }

  private save(): void {
    if (!this.world) return;
    const blob = new Blob([JSON.stringify(this.world.toSnapshot())], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `new-life-simulator-${this.world.config.seed}-t${this.world.tick}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    this.toast(t('toast.saved'));
  }

  // =====================================================================
  //  Loop
  // =====================================================================

  private setRunning(on: boolean): void {
    this.running = on;
    this.acc = 0;
    const btn = this.simEl.querySelector<HTMLButtonElement>('[data-act="play"]')!;
    btn.innerHTML = `${on ? ICON.pause : ICON.play}<span>${t(on ? 'controls.pause' : 'controls.play')}</span>`;
    btn.setAttribute('aria-pressed', String(on));
  }

  private interval(): number {
    return 1000 / SPEEDS[this.speedIdx];
  }

  private step(): void {
    if (!this.world) return;
    this.world.step();
    this.lastStepAt = performance.now();
    if (this.world.arrivedThisTick.length) {
      this.toast(t('toast.arrived', { list: this.world.arrivedThisTick.map(animalName).join(', ') }));
    }
    this.refreshPanels();
  }

  private frame(now: number): void {
    const dt = Math.min(250, now - (this.lastFrame || now));
    this.lastFrame = now;
    if (this.world && !this.simEl.hidden) {
      if (this.running) {
        this.acc += dt;
        let steps = 0;
        while (this.acc >= this.interval() && steps < 4) {
          this.acc -= this.interval();
          this.step();
          steps++;
        }
        if (steps === 4) this.acc = 0;
      }
      const anim = Math.min(this.interval() * 0.85, 320);
      const progress = Math.min(1, (now - this.lastStepAt) / anim);
      this.renderer.draw(this.world, progress, this.highlight(), this.selectedCell());
    }
    requestAnimationFrame((n) => this.frame(n));
  }

  // =====================================================================
  //  Tools
  // =====================================================================

  private setTab(tab: Tab): void {
    this.simEl.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => {
      b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    });
    if (tab === 'inspect') this.tool = { kind: 'inspect' };
    else if (tab === 'erase') this.tool = { kind: 'erase' };
    else if (tab === 'animals') this.tool = { kind: 'animal', id: this.tool.kind === 'animal' ? this.tool.id : ANIMAL_ORDER[0] };
    else if (tab === 'plants') this.tool = { kind: 'plant', id: this.tool.kind === 'plant' ? this.tool.id : PLANT_ORDER[0] };
    else this.tool = { kind: 'terrain', cell: this.tool.kind === 'terrain' ? this.tool.cell : TERRAINS[0] };
    this.renderPalette();
  }

  private renderPalette(): void {
    const pal = this.simEl.querySelector<HTMLElement>('.palette')!;
    const hint = this.simEl.querySelector<HTMLElement>('.hint')!;
    const tool = this.tool;
    let items: Array<{ key: string; label: string; img: string; active: boolean }> = [];
    if (tool.kind === 'animal') {
      items = ANIMAL_ORDER.map((id) => ({ key: id, label: animalName(id), img: iconUrl(ANIMAL_SPRITE[id]), active: tool.id === id }));
    } else if (tool.kind === 'plant') {
      items = PLANT_ORDER.map((id) => ({ key: id, label: plantName(id), img: iconUrl(PLANT_SPRITE[id]), active: tool.id === id }));
    } else if (tool.kind === 'terrain') {
      items = TERRAINS.map((c) => ({ key: c, label: cellName(c), img: spriteUrl(TERRAIN_SPRITE[c]), active: tool.cell === c }));
    }
    pal.hidden = items.length === 0;
    pal.innerHTML = items.map((it) => `
      <button type="button" class="swatch-btn" data-key="${it.key}" aria-pressed="${it.active}" title="${esc(it.label)}">
        <img src="${it.img}" alt=""><span>${esc(it.label)}</span>
      </button>`).join('');
    pal.querySelectorAll<HTMLButtonElement>('[data-key]').forEach((b) => {
      b.addEventListener('click', () => {
        const key = b.dataset.key!;
        if (tool.kind === 'animal') this.tool = { kind: 'animal', id: key as AnimalId };
        else if (tool.kind === 'plant') this.tool = { kind: 'plant', id: key as PlantId };
        else this.tool = { kind: 'terrain', cell: key as CellType };
        this.renderPalette();
      });
    });
    hint.textContent = t(tool.kind === 'inspect' ? 'tools.hint.inspect' : tool.kind === 'erase' ? 'tools.hint.erase' : 'tools.hint.place');
  }

  /** What placing the current tool on the hovered cell would do. */
  private highlight(): Highlight {
    const w = this.world, h = this.hover;
    if (!w || !h || this.tool.kind === 'inspect') return null;
    const cell = w.getCell(h.x, h.y);
    switch (this.tool.kind) {
      case 'animal':
        if (!w.canSpawnAnimal(ANIMALS[this.tool.id], cell)) return { ...h, kind: 'invalid' };
        return { ...h, kind: w.animalAt(h.x, h.y) ? 'replace' : 'ok' };
      case 'plant':
        if (!w.canSpawnPlant(this.tool.id, cell)) return { ...h, kind: 'invalid' };
        return { ...h, kind: w.plantAt(h.x, h.y) ? 'replace' : 'ok' };
      case 'terrain': {
        const a = w.animalAt(h.x, h.y), p = w.plantAt(h.x, h.y);
        const kills = (a && !w.canWalk(ANIMALS[a.species], this.tool.cell)) || (p && !w.canSpawnPlant(p.species, this.tool.cell));
        return { ...h, kind: kills ? 'replace' : 'ok' };
      }
      case 'erase':
        return { ...h, kind: 'erase' };
    }
  }

  private applyTool(tool: Tool, x: number, y: number): void {
    const w = this.world;
    if (!w) return;
    const key = `${x},${y}`;
    if (this.painting && key === this.lastPainted && tool.kind !== 'inspect') return;
    this.lastPainted = key;

    switch (tool.kind) {
      case 'inspect': {
        const a = w.animalAt(x, y);
        this.selection = a ? { kind: 'animal', id: a.id, x, y } : { kind: 'cell', x, y };
        break;
      }
      case 'animal': {
        if (!w.canSpawnAnimal(ANIMALS[tool.id], w.getCell(x, y))) {
          if (!this.painting || this.lastPainted === key) this.toast(t('toast.cantPlace', { name: animalName(tool.id) }));
          return;
        }
        const old = w.animalAt(x, y);
        if (old) w.removeAnimal(old, 'removed');
        const ageTicks = Math.floor(ANIMALS[tool.id].maturityAge * YEAR_TICKS);
        w.createAnimal(tool.id, x, y, { ageTicks });
        break;
      }
      case 'plant': {
        if (!w.canSpawnPlant(tool.id, w.getCell(x, y))) {
          this.toast(t('toast.cantPlace', { name: plantName(tool.id) }));
          return;
        }
        const old = w.plantAt(x, y);
        if (old) w.removePlant(old);
        w.createPlant(tool.id, x, y);
        break;
      }
      case 'terrain': {
        const removed = w.setCell(x, y, tool.cell);
        if (removed.length) {
          const names = removed.map((id) => (id in ANIMALS ? animalName(id as AnimalId) : plantName(id as PlantId)));
          this.toast(t('toast.removed', { list: names.join(', ') }));
        }
        break;
      }
      case 'erase': {
        const a = w.animalAt(x, y), p = w.plantAt(x, y);
        if (a) w.removeAnimal(a, 'removed');
        if (p) w.removePlant(p);
        break;
      }
    }
    this.refreshPanels(false);
  }

  private selectedCell(): { x: number; y: number } | null {
    const s = this.selection;
    if (!s || !this.world) return null;
    if (s.kind === 'animal') {
      const a = this.world.animals.get(s.id);
      return a ? { x: a.x, y: a.y } : null;
    }
    return s;
  }

  // =====================================================================
  //  Panels
  // =====================================================================

  private refreshPanels(withChart = true): void {
    const w = this.world;
    if (!w) return;
    const sim = this.simEl;
    sim.querySelector('.tick-chip')!.textContent = t('top.tick', { tick: w.tick, year: Math.floor(w.tick / YEAR_TICKS) });
    const wc = sim.querySelector('.weather-chip')!;
    wc.querySelector('img')!.src = spriteUrl(WEATHER_SPRITE[w.weather]);
    wc.querySelector('span')!.textContent = weatherName(w.weather);
    sim.querySelector('.seed-chip')!.textContent = `${t('top.seed')}: ${w.config.seed}`;
    this.renderInfo();
    if (withChart) this.chart.update(w.stats.history);
    this.renderSummary();
  }

  private renderSummary(): void {
    const w = this.world!;
    const deaths = Object.entries(w.stats.deaths).filter(([, n]) => n > 0) as Array<[DeathCause, number]>;
    const total = deaths.reduce((s, [, n]) => s + n, 0);
    this.simEl.querySelector('.stats-summary')!.innerHTML = `
      <div class="kv"><span>${t('stats.births')}</span><b>${w.stats.births}</b></div>
      ${w.stats.arrivals ? `<div class="kv"><span>${t('stats.arrivals')}</span><b>${w.stats.arrivals}</b></div>` : ''}
      <div class="kv"><span>${t('stats.deaths')}</span><b>${total}</b></div>
      ${deaths.length ? `<p class="causes">${deaths.sort((a, b) => b[1] - a[1]).map(([c, n]) => `${deathName(c)} — ${n}`).join(' · ')}</p>` : ''}`;
  }

  private renderInfo(): void {
    const w = this.world;
    const body = this.simEl.querySelector<HTMLElement>('.info-body')!;
    if (!w) return;
    const sel = this.selection;
    let x: number, y: number;
    let followed = false;
    if (sel?.kind === 'animal') {
      const a = w.animals.get(sel.id);
      if (!a) {
        body.innerHTML = `<p class="muted">${t('info.gone')}</p>`;
        return;
      }
      ({ x, y } = a);
      followed = true;
    } else if (sel) {
      ({ x, y } = sel);
    } else if (this.hover) {
      ({ x, y } = this.hover);
    } else {
      body.innerHTML = `<p class="muted">${t('info.empty')}</p>`;
      return;
    }

    const a = w.animalAt(x, y);
    const p = w.plantAt(x, y);
    const cell = w.getCell(x, y);
    let html = `<p class="cell-line"><img src="${spriteUrl(TERRAIN_SPRITE[cell])}" alt="">${cellName(cell)} · ${t('info.cell', { x: x + 1, y: y + 1 })}${followed ? ` · <b>${t('info.followed')}</b>` : ''}</p>`;

    if (a) {
      const s = ANIMALS[a.species];
      const ev = w.eventOf(a);
      const badges: string[] = [s.omnivore ? t('info.omnivore') : s.diet === 'carnivore' ? t('info.carnivore') : t('info.herbivore')];
      if (s.pack) badges.push(t('info.pack'));
      if (w.isHidden(a)) badges.push(t('info.hidden'));
      else if (w.isGuarded(a)) badges.push(t('info.guarded'));
      if (a.injury > 0) badges.push(t('info.injured'));
      if (a.poison) badges.push(t('info.poisoned'));
      if (ev) badges.push(t(ev.kind === 'battle' ? 'info.battle' : 'info.mating'));
      else if (a.reproCooldown > 0) badges.push(t('info.resting', { n: a.reproCooldown }));
      else if (w.canReproduce(a)) badges.push(t('info.canBreed'));
      const age = (a.ageTicks / YEAR_TICKS).toFixed(1);
      html += `
        <div class="entity">
          <img class="entity-img" src="${iconUrl(ANIMAL_SPRITE[a.species])}" alt="">
          <div>
            <h3>${animalName(a.species)} <span class="sex" title="${t(a.sex === 'male' ? 'info.male' : 'info.female')}">${a.sex === 'male' ? '♂' : '♀'}</span></h3>
            <p class="badges">${badges.map((b) => `<span class="badge">${b}</span>`).join('')}</p>
          </div>
        </div>
        <div class="kv"><span>${t('info.doing')}</span><b>${ev ? t(ev.kind === 'battle' ? 'info.battle' : 'info.mating') : intentName(a.intent)}</b></div>
        ${meter(t('info.health'), a.health)}
        ${w.config.hunger && !s.secret ? meter(t('info.satiety'), a.satiety) : ''}
        <div class="kv"><span>${t('info.age')}</span><b>${s.secret ? t('info.ageValueInf', { age }) : t('info.ageValue', { age, max: s.maxAge })}</b></div>
        <div class="kv"><span>${t('info.strength')}</span><b>${s.secret ? '∞' : w.strength(a)}</b></div>`;
    }
    if (p) {
      const s = PLANTS[p.species];
      const badges: string[] = [];
      if (s.tree) badges.push(t('info.tree'));
      if (s.fruits) badges.push(t('info.fruit'));
      if (s.damage > 0 && s.poisonTicks > 0) badges.push(t('info.poisonous'));
      else if (s.damage > 0) badges.push(t('info.thorny'));
      else badges.push(t('info.edible'));
      html += `
        <div class="entity">
          <img class="entity-img" src="${iconUrl(PLANT_SPRITE[p.species])}" alt="">
          <div>
            <h3>${plantName(p.species)}</h3>
            <p class="badges">${badges.map((b) => `<span class="badge">${b}</span>`).join('')}</p>
          </div>
        </div>
        ${meter(t('info.health'), p.health)}
        <div class="kv"><span>${t('info.age')}</span><b>${t('info.ageValue', { age: (p.ageTicks / YEAR_TICKS).toFixed(1), max: s.maxAge })}</b></div>`;
    }
    body.innerHTML = html;
  }

  private updateSpeedLabel(): void {
    this.simEl.querySelector('.speed output')!.textContent = t('controls.speedValue', { n: SPEEDS[this.speedIdx] });
  }

  private refreshLanguage(): void {
    applyI18n(this.root);
    const lang = getLang();
    this.root.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    });
    this.root.querySelectorAll<HTMLElement>('[data-map]').forEach((el) => { el.textContent = mapName(el.dataset.map as MapType); });
    this.root.querySelectorAll<HTMLElement>('[data-range]').forEach((el) => {
      const [min, max] = el.dataset.range!.split('-');
      el.textContent = t('menu.range', { min, max });
    });
    document.title = t('app.title');
    this.setRunning(this.running);
    this.updateSpeedLabel();
    this.renderPalette();
    if (this.world) {
      this.chart.update(this.world.stats.history);
      this.refreshPanels(false);
    }
  }

  private toast(text: string): void {
    const el = this.root.querySelector<HTMLElement>('.toast')!;
    el.textContent = text;
    el.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => { el.hidden = true; }, 2600);
  }
}

function meter(label: string, value: number): string {
  const v = Math.round(Math.max(0, Math.min(100, value)));
  const level = v > 60 ? 'good' : v > 30 ? 'warn' : 'bad';
  return `
    <div class="meter">
      <div class="meter-head"><span>${label}</span><b>${v}</b></div>
      <div class="meter-bar" role="meter" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}">
        <span class="${level}" style="width:${v}%"></span>
      </div>
    </div>`;
}
