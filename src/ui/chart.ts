import type { AnimalId } from '../core/types';
import type { WorldStats } from '../core/world';
import { animalName, t } from './i18n';

const SLOTS = 8;

/**
 * Population line chart: one 2px line per species, recessive grid, crosshair
 * tooltip on hover. Colours are assigned per species in order of first
 * appearance and never reassigned, so a species keeps its colour.
 */
export class PopulationChart {
  private readonly canvas: HTMLCanvasElement;
  private readonly tooltip: HTMLElement;
  private readonly legend: HTMLElement;
  private readonly colorSlot = new Map<AnimalId, number>();
  private history: WorldStats['history'] = [];
  private hoverIndex: number | null = null;

  constructor(private readonly root: HTMLElement) {
    root.innerHTML = `
      <div class="chart-wrap">
        <canvas class="chart-canvas" role="img"></canvas>
        <div class="chart-tooltip" hidden></div>
      </div>
      <ul class="chart-legend"></ul>`;
    this.canvas = root.querySelector('canvas')!;
    this.tooltip = root.querySelector('.chart-tooltip')!;
    this.legend = root.querySelector('.chart-legend')!;
    this.canvas.addEventListener('pointermove', (e) => this.onHover(e));
    this.canvas.addEventListener('pointerleave', () => { this.hoverIndex = null; this.render(); });
    new ResizeObserver(() => this.render()).observe(this.canvas);
  }

  reset(): void {
    this.colorSlot.clear();
    this.hoverIndex = null;
  }

  update(history: WorldStats['history']): void {
    this.history = history;
    for (const h of history) {
      for (const id of Object.keys(h.counts) as AnimalId[]) {
        if (!this.colorSlot.has(id)) this.colorSlot.set(id, this.colorSlot.size);
      }
    }
    this.render();
  }

  private color(id: AnimalId): string {
    const slot = this.colorSlot.get(id) ?? SLOTS;
    // Past eight species fall back to a neutral "other" colour rather than a generated hue
    const name = slot < SLOTS ? `--series-${slot + 1}` : '--series-other';
    return getComputedStyle(this.root).getPropertyValue(name).trim() || '#888';
  }

  private species(): AnimalId[] {
    return [...this.colorSlot.keys()];
  }

  private render(): void {
    const { canvas, history } = this;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const g = canvas.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, rect.width, rect.height);
    canvas.setAttribute('aria-label', t('stats.chartLabel', { n: history.length }));

    const css = getComputedStyle(this.root);
    const grid = css.getPropertyValue('--grid').trim();
    const axis = css.getPropertyValue('--axis').trim();
    const ink2 = css.getPropertyValue('--ink-2').trim();

    const pad = { l: 34, r: 8, t: 8, b: 18 };
    const w = rect.width - pad.l - pad.r;
    const h = rect.height - pad.t - pad.b;
    const species = this.species();
    let max = 1;
    for (const e of history) for (const id of species) max = Math.max(max, e.counts[id] ?? 0);
    const step = niceStep(max / 3);
    const top = Math.ceil(max / step) * step;

    // Grid and y labels
    g.font = '11px system-ui, -apple-system, "Segoe UI", sans-serif';
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    for (let v = 0; v <= top; v += step) {
      const y = pad.t + h - (v / top) * h;
      g.strokeStyle = v === 0 ? axis : grid;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(pad.l, Math.round(y) + 0.5);
      g.lineTo(pad.l + w, Math.round(y) + 0.5);
      g.stroke();
      g.fillStyle = ink2;
      g.fillText(String(v), pad.l - 6, y);
    }
    if (history.length) {
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText(String(history[0].tick), pad.l, pad.t + h + 4);
      g.textAlign = 'right';
      g.fillText(String(history[history.length - 1].tick), pad.l + w, pad.t + h + 4);
    }

    const xAt = (i: number) => pad.l + (history.length < 2 ? w : (i / (history.length - 1)) * w);
    const yAt = (v: number) => pad.t + h - (v / top) * h;

    g.lineWidth = 2;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    for (const id of species) {
      g.strokeStyle = this.color(id);
      g.beginPath();
      history.forEach((e, i) => {
        const y = yAt(e.counts[id] ?? 0);
        if (i === 0) g.moveTo(xAt(i), y); else g.lineTo(xAt(i), y);
      });
      g.stroke();
    }

    // Crosshair + markers
    const hi = this.hoverIndex;
    if (hi !== null && history[hi]) {
      const x = xAt(hi);
      g.strokeStyle = axis;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(Math.round(x) + 0.5, pad.t);
      g.lineTo(Math.round(x) + 0.5, pad.t + h);
      g.stroke();
      const surface = css.getPropertyValue('--surface').trim();
      for (const id of species) {
        const y = yAt(history[hi].counts[id] ?? 0);
        g.beginPath();
        g.arc(x, y, 4, 0, Math.PI * 2);
        g.fillStyle = this.color(id);
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = surface;
        g.stroke();
      }
    }

    this.renderLegend();
    this.renderTooltip(xAt);
  }

  private renderLegend(): void {
    const last = this.history[this.history.length - 1];
    const species = this.species()
      .map((id) => ({ id, n: last?.counts[id] ?? 0 }))
      .sort((a, b) => b.n - a.n);
    if (!species.length) {
      this.legend.innerHTML = `<li class="muted">${t('stats.none')}</li>`;
      return;
    }
    this.legend.innerHTML = species.map(({ id, n }) => `
      <li class="${n === 0 ? 'extinct' : ''}">
        <span class="swatch" style="background:${this.color(id)}"></span>
        <span class="legend-name">${animalName(id)}</span>
        <span class="legend-count">${n}</span>
      </li>`).join('');
  }

  private renderTooltip(xAt: (i: number) => number): void {
    const hi = this.hoverIndex;
    const entry = hi !== null ? this.history[hi] : null;
    if (!entry) { this.tooltip.hidden = true; return; }
    const rows = this.species()
      .map((id) => ({ id, n: entry.counts[id] ?? 0 }))
      .filter((r) => r.n > 0)
      .sort((a, b) => b.n - a.n)
      .map(({ id, n }) => `<div class="tt-row"><span class="swatch" style="background:${this.color(id)}"></span>${animalName(id)}<b>${n}</b></div>`)
      .join('');
    this.tooltip.innerHTML = `<div class="tt-head">${t('stats.tooltipTick', { tick: entry.tick })}</div>${rows}`;
    this.tooltip.hidden = false;
    const wrap = this.canvas.getBoundingClientRect();
    const x = xAt(hi!);
    const tw = this.tooltip.offsetWidth;
    this.tooltip.style.left = `${x + 12 + tw > wrap.width ? x - tw - 12 : x + 12}px`;
  }

  private onHover(e: PointerEvent): void {
    if (this.history.length < 2) return;
    const r = this.canvas.getBoundingClientRect();
    const w = r.width - 34 - 8;
    const i = Math.round(((e.clientX - r.left - 34) / w) * (this.history.length - 1));
    this.hoverIndex = Math.max(0, Math.min(this.history.length - 1, i));
    this.render();
  }
}

function niceStep(raw: number): number {
  if (raw <= 1) return 1;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}
