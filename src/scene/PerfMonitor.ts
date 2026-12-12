import type { WebGLRenderer } from 'three';
import { QUALITY_LABELS, type Quality } from './quality';

/**
 * Painel de desenvolvedor com FPS, tempo de quadro, chamadas de desenho e resolução.
 * Aparece sozinho no `npm run dev`; a tecla F mostra ou esconde em qualquer modo.
 */
export class PerfMonitor {
  /** FPS médio da última janela de medição (atualiza a cada 0,5 s). */
  fps = 60;
  /** Linhas extras que a cena quer mostrar (ex.: qualidade adaptativa). */
  extra: () => string[] = () => [];

  private el: HTMLDivElement;
  private statsEl: HTMLDivElement;
  private select: HTMLSelectElement;
  private q?: { get: () => Quality; set: (q: Quality) => void };
  private last = performance.now();
  private winStart = this.last;
  private frames = 0;
  private worst = 0;
  private visible: boolean;

  constructor(
    host: HTMLElement,
    private renderer: WebGLRenderer,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'perf';
    this.statsEl = document.createElement('div');
    const row = document.createElement('label');
    row.className = 'perf-q';
    row.textContent = 'Qualidade ';
    this.select = document.createElement('select');
    (Object.keys(QUALITY_LABELS) as Quality[]).forEach((k) => {
      const o = document.createElement('option');
      o.value = k;
      o.textContent = QUALITY_LABELS[k];
      this.select.appendChild(o);
    });
    this.select.addEventListener('change', () => {
      this.q?.set(this.select.value as Quality);
      this.select.blur();
    });
    row.appendChild(this.select);
    this.el.append(this.statsEl, row);
    host.appendChild(this.el);
    this.visible = import.meta.env.DEV || localStorage.getItem('phrasal-farm:perf') === '1';
    this.apply();
    window.addEventListener('keydown', this.onKey);
  }

  /** Liga o seletor de qualidade à cena. */
  set quality(q: { get: () => Quality; set: (q: Quality) => void }) {
    this.q = q;
    this.select.value = q.get();
  }

  /** Chame uma vez por quadro, depois de renderizar. */
  frame() {
    const now = performance.now();
    const dt = now - this.last;
    // aba escondida ou minimizada: o navegador para de desenhar, isso não é travada
    if (dt > 1000) return this.reset();
    this.last = now;
    this.frames++;
    if (dt > this.worst) this.worst = dt;
    const span = now - this.winStart;
    if (span < 500) return;
    this.fps = (this.frames * 1000) / span;
    if (this.visible) this.draw(span / this.frames);
    this.frames = 0;
    this.worst = 0;
    this.winStart = now;
  }

  /** Ao pausar a cena, reinicia a medição para não contar a pausa como travada. */
  reset() {
    this.last = this.winStart = performance.now();
    this.frames = 0;
    this.worst = 0;
  }

  dispose() {
    window.removeEventListener('keydown', this.onKey);
    this.el.remove();
  }

  private draw(avg: number) {
    const info = this.renderer.info.render;
    const c = this.renderer.domElement;
    const fps = Math.round(this.fps);
    const color = fps >= 50 ? '#7CFC9A' : fps >= 30 ? '#FAC775' : '#FF7B7B';
    this.statsEl.innerHTML =
      `<b style="color:${color}">${fps} FPS</b>` +
      `<span>quadro ${avg.toFixed(1)} ms · pior ${this.worst.toFixed(0)} ms</span>` +
      `<span>draw calls ${info.calls} · triângulos ${(info.triangles / 1000).toFixed(1)}k</span>` +
      `<span>canvas ${c.width}×${c.height} px · ratio ${this.renderer.getPixelRatio().toFixed(2)}</span>` +
      this.extra()
        .map((l) => `<span>${l}</span>`)
        .join('') +
      `<small>F esconde</small>`;
  }

  private apply() {
    this.el.style.display = this.visible ? '' : 'none';
    localStorage.setItem('phrasal-farm:perf', this.visible ? '1' : '0');
  }

  private onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    if (e.key === 'f' || e.key === 'F') {
      this.visible = !this.visible;
      this.apply();
    }
  };
}
