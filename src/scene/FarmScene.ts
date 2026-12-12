import * as THREE from 'three';
import { PerfMonitor } from './PerfMonitor';

import { QUALITY_LABELS, type Quality } from './quality';

type Shadows = 'soft' | 'hard' | 'off';
interface Level {
  pr: number;
  shadows: Shadows;
}
const QUALITY_KEY = 'phrasal-farm:quality';
import { LOCS, type LocKey } from '../game/locations';
import type { PlantEvent, PlantState } from '../game/types';

const BASE = 1.5;
const HOME = new THREE.Vector3(17, 14.5, 20);
const HOME_TARGET = new THREE.Vector3(0, 0, 1);
const PI = Math.PI;

/** Texto e cores (fundo, texto, borda) das etiquetas que sobem das plantas. */
const EVS: Record<PlantEvent, [string, string, string, string]> = {
  grow: ['cresceu', '#E1F5EE', '#085041', '#1D9E75'],
  rev: ['revivida', '#E6F1FB', '#0C447C', '#378ADD'],
  keep: ['florida', '#FBEAF0', '#72243E', '#D4537E'],
  wilt: ['murchou', '#FAEEDA', '#633806', '#BA7517'],
};

const easeBack = (x: number) => {
  const c1 = 1.70158,
    c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

interface PlantView {
  g: THREE.Group;
  pop: number;
}
interface LabelView {
  el: HTMLDivElement;
  badge: HTMLSpanElement;
  tag?: HTMLSpanElement;
  sy: number | null;
}

const Cyl = (a: number, b: number, h: number, s: number) => new THREE.CylinderGeometry(a, b, h, s);
const Box = (a: number, b: number, c: number) => new THREE.BoxGeometry(a, b, c);

/**
 * Ilha flutuante low-poly com os locais clicáveis, as plantas dos canteiros
 * e as placas HTML projetadas sobre a cena.
 */
export class FarmScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam: THREE.PerspectiveCamera;
  private world = new THREE.Group();
  private mats = new Map<string, THREE.MeshStandardMaterial>();
  private leaf = new THREE.IcosahedronGeometry(0.16, 0);

  private target = HOME_TARGET.clone();
  private sp = new THREE.Spherical();
  private vT = 0;
  private vP = 0;
  private autoRotate = true;
  private goal: { t: THREE.Vector3; c: THREE.Vector3 } | null = null;
  private ptrs = new Map<number, [number, number]>();
  private down: [number, number] | null = null;
  private hov: THREE.Object3D | null = null;
  private ray = new THREE.Raycaster();

  private groups = {} as Record<LocKey, THREE.Group>;
  private labels = {} as Record<LocKey, LabelView>;
  private labelsEl: HTMLDivElement;
  private plants = new Map<string, PlantView>();
  private timers: number[] = [];

  private blades!: THREE.Group;
  private flag!: THREE.Group;
  private bucket!: THREE.Mesh;
  private ripple!: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private smoke: THREE.Mesh<THREE.IcosahedronGeometry, THREE.MeshStandardMaterial>[] = [];
  private clouds: THREE.Group[] = [];

  private paused = false;
  private raf = 0;
  private clock = new THREE.Clock();
  private ro: ResizeObserver;
  private perf: PerfMonitor;
  private sun!: THREE.DirectionalLight;
  private maxPr = Math.min(window.devicePixelRatio || 1, 2);
  private quality: Quality = 'auto';
  /** Degraus da qualidade adaptativa, do melhor para o mais leve. */
  private ladder: Level[] = [];
  private step = 0;
  private level: Level = { pr: this.maxPr, shadows: 'soft' };
  private lastQualityCheck = 0;
  private goodChecks = 0;

  constructor(
    private host: HTMLElement,
    private onSelect: (k: LocKey) => void,
    plantVerbs: string[],
  ) {
    const w = host.clientWidth || 1,
      h = host.clientHeight || 1;
    this.scene.background = new THREE.Color(0xbfe3f5);
    this.scene.fog = new THREE.Fog(0xbfe3f5, 50, 95);
    this.cam = new THREE.PerspectiveCamera(42, w / h, 0.1, 200);
    this.cam.position.copy(HOME);
    this.sp.setFromVector3(this.cam.position.clone().sub(this.target));

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(this.maxPr);
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(this.renderer.domElement);

    this.labelsEl = document.createElement('div');
    host.appendChild(this.labelsEl);

    this.buildWorld(plantVerbs);
    this.buildLabels();
    this.bindInput();

    this.ro = new ResizeObserver(() => {
      const W = host.clientWidth || 1,
        H = host.clientHeight || 1;
      this.cam.aspect = W / H;
      this.cam.updateProjectionMatrix();
      this.renderer.setSize(W, H);
    });
    this.ro.observe(host);
    this.perf = new PerfMonitor(host, this.renderer);
    for (let pr = this.maxPr; pr > 1; pr -= 0.25) this.ladder.push({ pr, shadows: 'soft' });
    this.ladder.push({ pr: Math.min(1, this.maxPr), shadows: 'soft' });
    this.ladder.push({ pr: Math.min(1, this.maxPr), shadows: 'hard' });
    this.ladder.push({ pr: 0.75, shadows: 'off' });
    const saved = localStorage.getItem(QUALITY_KEY) as Quality | null;
    this.setQuality(saved && saved in QUALITY_LABELS ? saved : 'auto');
    this.perf.quality = { get: () => this.quality, set: (q) => this.setQuality(q) };
    const SH: Record<Shadows, string> = { soft: 'suaves', hard: 'simples', off: 'desligadas' };
    this.perf.extra = () => [
      `sombras ${SH[this.level.shadows]}` +
        (this.quality === 'auto' ? ` · degrau ${this.step + 1}/${this.ladder.length}` : ''),
    ];
    this.loop();
  }

  // ---------- API pública ----------

  /** Atualiza as plantas. As que têm evento mudam uma a uma, com animação. */
  setPlants(states: PlantState[], events: [string, PlantEvent][] = []) {
    const evMap = new Map(events);
    states.forEach((p) => {
      if (!evMap.has(p.verb)) this.buildPlant(p);
    });
    events.forEach(([verb, ev], k) => {
      const p = states.find((s) => s.verb === verb);
      if (!p) return;
      const id = window.setTimeout(() => {
        this.buildPlant(p);
        const v = this.plants.get(verb);
        if (!v) return;
        v.pop = 0;
        const e = EVS[ev];
        this.popAt(v.g, `${verb} ${e[0]}`, e[1], e[2], e[3]);
      }, 900 + k * 500);
      this.timers.push(id);
    });
  }

  setBadges(counts: Partial<Record<LocKey, number>>) {
    (Object.keys(LOCS) as LocKey[]).forEach((k) => {
      const n = counts[k] ?? 0;
      const b = this.labels[k].badge;
      b.style.display = n ? '' : 'none';
      b.textContent = String(n);
    });
  }

  setMainTag(text: string) {
    const tag = this.labels.canteiros.tag;
    if (tag) tag.textContent = text;
  }

  /** Aproxima a câmera de um local (ou volta para a vista geral com null). */
  focus(k: LocKey | null) {
    (Object.keys(LOCS) as LocKey[]).forEach((j) => this.labels[j].el.classList.toggle('sel', j === k));
    if (!k) {
      this.goal = { t: HOME_TARGET.clone(), c: HOME.clone() };
      return;
    }
    const g = this.groups[k].position;
    const tgt = new THREE.Vector3(g.x, 0.5, g.z);
    const dir = this.cam.position.clone().sub(this.target).setY(0).normalize();
    this.goal = { t: tgt, c: tgt.clone().add(dir.multiplyScalar(12)).setY(9) };
    this.autoRotate = false;
  }

  /** Pausa a renderização (enquanto a revisão cobre a cena). */
  /** Troca o nível de qualidade e guarda a escolha neste navegador. */
  setQuality(q: Quality) {
    this.quality = q;
    localStorage.setItem(QUALITY_KEY, q);
    const fixed: Record<Exclude<Quality, 'auto'>, Level> = {
      high: { pr: this.maxPr, shadows: 'soft' },
      medium: { pr: Math.min(1, this.maxPr), shadows: 'hard' },
      low: { pr: 0.75, shadows: 'off' },
    };
    this.step = 0;
    this.goodChecks = 0;
    this.applyLevel(q === 'auto' ? this.ladder[0] : fixed[q]);
  }

  setPaused(p: boolean) {
    this.paused = p;
    this.labelsEl.style.display = p ? 'none' : '';
    this.perf.reset();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.timers.forEach((t) => clearTimeout(t));
    this.ro.disconnect();
    this.perf.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.labelsEl.remove();
  }

  // ---------- construção ----------

  private M(c: number, e = 0) {
    const k = `${c}_${e}`;
    let m = this.mats.get(k);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 1, metalness: 0, emissive: e });
      this.mats.set(k, m);
    }
    return m;
  }

  private mk(geo: THREE.BufferGeometry, c: number, x = 0, y = 0, z = 0, parent?: THREE.Object3D, e = 0) {
    const m = new THREE.Mesh(geo, this.M(c, e));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    (parent ?? this.world).add(m);
    return m;
  }

  private grp(x: number, z: number, loc?: LocKey) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    this.world.add(g);
    if (loc) {
      g.userData.loc = loc;
      this.groups[loc] = g;
    }
    return g;
  }

  private buildWorld(plantVerbs: string[]) {
    const { scene, world } = this;
    const mk = this.mk.bind(this);
    scene.add(world);

    // luzes (intensidades × π por causa da iluminação física do three ≥ r155)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8bb860, 0.7 * PI));
    const sun = (this.sun = new THREE.DirectionalLight(0xffefd2, 0.95 * PI));
    sun.position.set(14, 26, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20 });
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    // ilha
    mk(Cyl(15, 15, 1, 18), 0x8cc152, 0, -0.5, 0);
    mk(Cyl(15, 10, 3, 18), 0x8b5e3c, 0, -2.5, 0);
    mk(new THREE.ConeGeometry(10, 6, 18), 0x6b4423, 0, -7, 0).rotation.x = PI;
    mk(Cyl(15.05, 15.05, 0.25, 18), 0x7cb342, 0, -0.9, 0);

    // caminhos de pedra
    const stones = (a: number[], b: number[], n: number) => {
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const s = mk(
          Cyl(0.42, 0.48, 0.08, 7),
          0xe8dcc0,
          a[0] + (b[0] - a[0]) * t + (Math.random() - 0.5) * 0.3,
          0.04,
          a[1] + (b[1] - a[1]) * t + (Math.random() - 0.5) * 0.3,
        );
        s.castShadow = false;
        s.rotation.y = Math.random() * 3;
      }
    };
    stones([-6, -3.6], [0, 1], 6);
    stones([0, -1.7], [0, 1], 3);
    stones([7, -3.4], [0, 1], 6);
    stones([0, 1], [-6, 4.4], 6);
    stones([0, 1], [6.6, 4.2], 6);
    stones([0, 1], [0, 4.6], 3);

    // casa
    const casa = this.grp(-6, -6, 'casa');
    mk(Box(4, 2.6, 3.4), 0xf5c4b3, 0, 1.3, 0, casa);
    mk(new THREE.ConeGeometry(3.1, 1.9, 4), 0x993c1d, 0, 3.55, 0, casa).rotation.y = PI / 4;
    mk(Box(0.6, 1.5, 0.6), 0x712b13, 1.1, 4, -0.5, casa);
    mk(Box(0.8, 1.4, 0.1), 0x712b13, 0, 0.7, 1.72, casa);
    mk(Box(0.7, 0.6, 0.1), 0xfac775, -1.2, 1.6, 1.72, casa, 0x7a5a10);
    mk(Box(0.7, 0.6, 0.1), 0xfac775, 1.2, 1.6, 1.72, casa, 0x7a5a10);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.3, 0),
        new THREE.MeshStandardMaterial({ color: 0xd3d1c7, flatShading: true, transparent: true }),
      );
      m.userData.o = i / 3;
      casa.add(m);
      this.smoke.push(m);
    }

    // celeiro / loja
    const cel = this.grp(7, -6, 'celeiro');
    mk(Box(3.6, 3, 4.4), 0xa32d2d, 0, 1.5, 0, cel);
    mk(new THREE.ConeGeometry(3.4, 1.9, 4), 0x791f1f, 0, 3.95, 0, cel).rotation.y = PI / 4;
    mk(Box(1.7, 1.9, 0.1), 0xfcebeb, 0, 0.95, 2.22, cel);
    mk(Box(0.15, 2.3, 0.05), 0xa32d2d, 0, 0.95, 2.28, cel).rotation.z = 0.7;
    mk(Box(0.15, 2.3, 0.05), 0xa32d2d, 0, 0.95, 2.28, cel).rotation.z = -0.7;
    const wood = this.M(0x6b4423);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.02, 0.14), [
      wood,
      wood,
      wood,
      wood,
      new THREE.MeshStandardMaterial({ map: this.signTex('LOJA'), roughness: 1 }),
      wood,
    ]);
    sign.position.set(0, 2.55, 2.3);
    sign.castShadow = true;
    cel.add(sign);
    [
      [2.6, 1.4],
      [2.6, -0.2],
      [2.7, 0.6],
    ].forEach((p, i) => {
      mk(Cyl(0.55, 0.55, 1, 8), 0xefc86a, p[0], i === 2 ? 1.45 : 0.55, p[1], cel).rotation.z = PI / 2;
    });

    // poço
    const poco = this.grp(0, -3, 'poco');
    mk(Cyl(0.9, 1, 1, 8), 0xb4b2a9, 0, 0.5, 0, poco);
    mk(Cyl(0.75, 0.75, 0.05, 8), 0x378add, 0, 1.01, 0, poco);
    mk(Box(0.15, 1.7, 0.15), 0x854f0b, -0.85, 1.75, 0, poco);
    mk(Box(0.15, 1.7, 0.15), 0x854f0b, 0.85, 1.75, 0, poco);
    mk(new THREE.ConeGeometry(1.4, 0.8, 4), 0x854f0b, 0, 2.9, 0, poco).rotation.y = PI / 4;
    this.bucket = mk(Cyl(0.18, 0.14, 0.28, 6), 0x5f5e5a, 0, 1.9, 0, poco);

    // moinho
    const moinho = this.grp(-12, -2.5, 'moinho');
    mk(Cyl(0.8, 1.3, 5, 6), 0xf1efe8, 0, 2.5, 0, moinho);
    mk(new THREE.ConeGeometry(1.15, 1.2, 6), 0x854f0b, 0, 5.6, 0, moinho);
    mk(Box(0.1, 0.9, 0.6), 0x854f0b, 1.05, 0.45, 0, moinho);
    this.blades = new THREE.Group();
    this.blades.position.set(1.1, 4.7, 0);
    moinho.add(this.blades);
    for (let k = 0; k < 4; k++) {
      const pv = new THREE.Group();
      pv.rotation.x = (k * PI) / 2;
      this.blades.add(pv);
      mk(Box(0.1, 2.8, 0.12), 0x854f0b, 0, 1.5, 0, pv);
      mk(Box(0.06, 2.2, 0.7), 0xf1efe8, 0, 1.7, 0.4, pv);
    }
    mk(Cyl(0.2, 0.2, 0.3, 6), 0x5f5e5a, 0, 0, 0, this.blades).rotation.z = PI / 2;

    // lago
    const lago = this.grp(-9.5, 5.5, 'lago');
    const lakeW = mk(Cyl(3, 3, 0.1, 12), 0x5da9e9, 0, 0.04, 0, lago);
    lakeW.scale.z = 0.7;
    lakeW.material = new THREE.MeshStandardMaterial({
      color: 0x5da9e9,
      flatShading: true,
      roughness: 0.3,
      transparent: true,
      opacity: 0.9,
    });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2;
      mk(new THREE.DodecahedronGeometry(0.3 + Math.random() * 0.15, 0), 0x9c9a92, Math.cos(a) * 3.1, 0.1, Math.sin(a) * 2.2, lago);
    }
    [
      [0.8, 0.4],
      [-0.9, -0.5],
      [0.2, -0.8],
    ].forEach((p) => mk(Cyl(0.35, 0.35, 0.04, 7), 0x639922, p[0], 0.11, p[1], lago));
    mk(new THREE.SphereGeometry(0.1, 5, 4), 0xed93b1, 0.8, 0.18, 0.4, lago);
    for (let i = 0; i < 5; i++) {
      const r = mk(Cyl(0.03, 0.04, 1.1 + Math.random() * 0.5, 4), 0x3b6d11, -2.4 + i * 0.15, 0.6, -0.9 + Math.random() * 0.3, lago);
      r.rotation.z = (Math.random() - 0.5) * 0.3;
    }
    this.ripple = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.36, 16),
      new THREE.MeshBasicMaterial({ color: 0xe6f1fb, transparent: true }),
    );
    this.ripple.rotation.x = -PI / 2;
    this.ripple.position.set(-0.6, 0.11, 0.3);
    lago.add(this.ripple);

    // correio
    const cor = this.grp(6.8, 4, 'correio');
    mk(Box(0.16, 1.2, 0.16), 0x854f0b, 0, 0.6, 0, cor);
    mk(Box(0.6, 0.5, 0.9), 0x185fa5, 0, 1.4, 0, cor);
    this.flag = new THREE.Group();
    this.flag.position.set(0.33, 1.3, 0.2);
    cor.add(this.flag);
    mk(Box(0.05, 0.6, 0.06), 0x5f5e5a, 0, 0.3, 0, this.flag);
    mk(Box(0.05, 0.22, 0.3), 0xe24b4a, 0, 0.5, 0.15, this.flag);

    // canteiros e plantas
    const cant = this.grp(0, 6.2, 'canteiros');
    [-3.2, 0, 3.2].forEach((x) => {
      mk(Box(2.9, 0.35, 1.8), 0x6b4423, x, 0.17, 0, cant);
      mk(Box(2.6, 0.06, 1.5), 0x8b5e3c, x, 0.36, 0, cant);
    });
    plantVerbs.slice(0, 9).forEach((verb, i) => {
      const g = new THREE.Group();
      g.position.set(-3.2 + Math.floor(i / 3) * 3.2 + ((i % 3) - 1) * 0.85, 0.39, 0);
      g.scale.setScalar(BASE);
      cant.add(g);
      this.plants.set(verb, { g, pop: 1 });
    });

    // árvores, pedras, flores e grama
    const tree = (x: number, z: number, pine: boolean) => {
      const g = this.grp(x, z);
      mk(Cyl(0.18, 0.25, 1.2, 5), 0x6b4423, 0, 0.6, 0, g);
      if (pine) {
        [0, 1, 2].forEach((i) => mk(new THREE.ConeGeometry(1.1 - i * 0.25, 1.3, 6), 0x3b6d11, 0, 1.6 + i * 0.7, 0, g));
      } else {
        mk(new THREE.IcosahedronGeometry(1.15, 0), 0x639922, 0, 2, 0, g);
        mk(new THREE.IcosahedronGeometry(0.7, 0), 0x7cb342, 0.5, 2.6, 0.3, g);
      }
      g.rotation.y = Math.random() * 3;
    };
    (
      [
        [11, 1.5, 0],
        [12.5, -3, 1],
        [3, -11, 0],
        [-2.5, -12, 1],
        [10, 9, 0],
        [-4.5, 11.5, 1],
        [4, 12, 0],
        [-11, -8.5, 1],
        [9.5, -10.5, 0],
        [-13, 2.5, 0],
      ] as const
    ).forEach((t) => tree(t[0], t[1], !!t[2]));
    [
      [4.5, -1],
      [-3, -1.2],
      [13, 5.5],
      [-6, 10],
    ].forEach((p) => {
      mk(new THREE.DodecahedronGeometry(0.5, 0), 0x9c9a92, p[0], 0.25, p[1]).rotation.set(Math.random(), Math.random(), 0);
    });
    const fc = [0xed93b1, 0xfac775, 0xffffff, 0xafa9ec];
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * PI * 2,
        r = 3 + Math.random() * 11;
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (Math.abs(x) < 5 && z > 4 && z < 8.5) continue;
      mk(new THREE.SphereGeometry(0.09, 5, 4), fc[i % 4], x, 0.12, z).castShadow = false;
    }
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * PI * 2,
        r = 2 + Math.random() * 12.5;
      mk(new THREE.ConeGeometry(0.12, 0.4, 4), 0x6fa33a, Math.cos(a) * r, 0.18, Math.sin(a) * r).castShadow = false;
    }

    // nuvens
    const CM = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xbfc8d0,
      emissiveIntensity: 0.35,
      roughness: 1,
      flatShading: true,
    });
    const PUFF = [
      [0, 0, 0, 1.5],
      [1.4, -0.2, 0.2, 1.1],
      [-1.4, -0.25, -0.1, 1.15],
      [0.6, 0.7, -0.2, 1.0],
      [-0.6, 0.55, 0.3, 0.9],
      [2.4, -0.45, 0, 0.7],
      [-2.4, -0.5, 0.1, 0.75],
    ];
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Group();
      PUFF.forEach((p) => {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(p[3], 1), CM);
        m.position.set(p[0], p[1], p[2]);
        c.add(m);
      });
      c.scale.set(1, 0.7, 0.85);
      c.position.set(-30 + i * 16, 13 + Math.random() * 4, -16 + i * 9);
      c.userData.s = 0.4 + Math.random() * 0.3;
      scene.add(c);
      this.clouds.push(c);
    }
  }

  private signTex(txt: string) {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 180;
    const x = cv.getContext('2d')!;
    x.fillStyle = '#6B4423';
    x.fillRect(0, 0, 512, 180);
    x.fillStyle = '#8B5E3C';
    x.fillRect(12, 12, 488, 156);
    x.strokeStyle = '#6B4423';
    x.lineWidth = 4;
    for (let i = 1; i < 3; i++) {
      x.beginPath();
      x.moveTo(12, 12 + i * 52);
      x.lineTo(500, 12 + i * 52);
      x.stroke();
    }
    x.fillStyle = '#FFFDF7';
    x.font = 'bold 112px sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(txt, 256, 98);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  private buildPlant(p: PlantState) {
    const v = this.plants.get(p.verb);
    if (!v) return;
    const g = v.g;
    while (g.children.length) g.remove(g.children[0]);
    const mk = this.mk.bind(this);
    const leaf = this.leaf;
    mk(new THREE.SphereGeometry(0.2, 6, 4), 0x5c3a1e, 0, 0, 0, g).scale.y = 0.35;
    if (p.wilted) {
      mk(Cyl(0.035, 0.045, 0.6, 5), 0x854f0b, 0.13, 0.26, 0, g).rotation.z = -0.55;
      const a = mk(leaf, 0xef9f27, 0.32, 0.42, 0.06, g);
      a.scale.set(1, 0.35, 0.55);
      a.rotation.z = -1.1;
      const b = mk(leaf, 0xba7517, 0.05, 0.18, -0.08, g);
      b.scale.set(1, 0.35, 0.55);
      b.rotation.z = -0.8;
      return;
    }
    if (p.stage === 1) mk(new THREE.SphereGeometry(0.06, 5, 4), 0x9ccc65, 0, 0.07, 0, g);
    if (p.stage >= 2) {
      const h = p.stage === 2 ? 0.38 : 0.82;
      mk(Cyl(0.035, 0.045, h, 5), 0x3b6d11, 0, h / 2, 0, g);
      const n = p.stage === 2 ? 2 : 4;
      for (let k = 0; k < n; k++) {
        const sd = k % 2 ? 1 : -1;
        const l = mk(leaf, k % 2 ? 0x9ccc65 : 0x7cb342, sd * 0.15, 0.14 + k * 0.16, 0, g);
        l.scale.set(1, 0.35, 0.55);
        l.rotation.z = sd * 0.5;
      }
      if (p.stage >= 4) {
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * PI * 2;
          mk(new THREE.SphereGeometry(0.08, 5, 4), 0xed93b1, Math.cos(a) * 0.11, h + 0.08, Math.sin(a) * 0.11, g);
        }
        mk(new THREE.SphereGeometry(0.065, 5, 4), 0xfac775, 0, h + 0.11, 0, g);
      }
    }
  }

  private buildLabels() {
    (Object.keys(LOCS) as LocKey[]).forEach((k) => {
      const L = LOCS[k];
      const el = document.createElement('div');
      el.className = 'lab' + (L.main ? ' main' : '') + (L.off ? ' off' : '');
      el.innerHTML =
        `<span class="ic" style="background:${L.c}"><i class="ti ${L.ic}" aria-hidden="true"></i></span>` +
        `<span><b>${L.t}</b><small>${L.d}</small></span><span class="bd" style="display:none"></span>` +
        (L.main ? '<span class="tag">COMECE AQUI</span>' : '');
      el.onclick = () => this.onSelect(k);
      this.labelsEl.appendChild(el);
      this.labels[k] = {
        el,
        badge: el.querySelector('.bd') as HTMLSpanElement,
        tag: (el.querySelector('.tag') as HTMLSpanElement) ?? undefined,
        sy: null,
      };
    });
  }

  private popAt(obj: THREE.Object3D, txt: string, bg: string, fg: string, bd: string) {
    const v3 = new THREE.Vector3();
    obj.getWorldPosition(v3);
    v3.y += 1.8;
    v3.project(this.cam);
    const d = document.createElement('div');
    d.className = 'coinpop';
    d.textContent = txt;
    Object.assign(d.style, {
      left: ((v3.x + 1) / 2) * this.host.clientWidth + 'px',
      top: ((1 - v3.y) / 2) * this.host.clientHeight + 'px',
      background: bg,
      color: fg,
      borderColor: bd,
    });
    this.host.appendChild(d);
    window.setTimeout(() => d.remove(), 1700);
  }

  // ---------- entrada ----------

  private pick(e: PointerEvent): THREE.Object3D | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const mv = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(mv, this.cam);
    const hit = this.ray.intersectObjects(Object.values(this.groups), true)[0];
    let o: THREE.Object3D | null = hit ? hit.object : null;
    while (o && !o.userData.loc) o = o.parent;
    return o;
  }

  private bindInput() {
    const el = this.renderer.domElement;
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', (e) => {
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* ignora */
      }
      this.ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      this.down = [e.clientX, e.clientY];
      this.goal = null;
      this.autoRotate = false;
    });
    el.addEventListener('pointermove', (e) => {
      const p = this.ptrs.get(e.pointerId);
      if (!p) {
        if (!this.down) {
          this.hov = this.pick(e);
          el.style.cursor = this.hov ? 'pointer' : 'grab';
        }
        return;
      }
      if (this.ptrs.size === 1) {
        this.vT -= (e.clientX - p[0]) * 0.0013;
        this.vP -= (e.clientY - p[1]) * 0.0013;
      } else if (this.ptrs.size === 2) {
        const other = [...this.ptrs.entries()].find((x) => x[0] !== e.pointerId)![1];
        const d0 = Math.hypot(p[0] - other[0], p[1] - other[1]);
        const d1 = Math.hypot(e.clientX - other[0], e.clientY - other[1]);
        if (d1 > 0) this.sp.radius *= d0 / d1;
      }
      this.ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    });
    const end = (e: PointerEvent) => {
      this.ptrs.delete(e.pointerId);
      if (!this.down) return;
      const d = Math.hypot(e.clientX - this.down[0], e.clientY - this.down[1]);
      this.down = null;
      if (d > 6 || e.type === 'pointercancel') return;
      const o = this.pick(e);
      if (o) this.onSelect(o.userData.loc as LocKey);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.goal = null;
        this.autoRotate = false;
        this.sp.radius *= Math.exp(e.deltaY * 0.001);
      },
      { passive: false },
    );
  }

  // ---------- quadro a quadro ----------

  private updateCamera() {
    const { sp, cam, target } = this;
    if (this.goal) {
      target.lerp(this.goal.t, 0.07);
      cam.position.lerp(this.goal.c, 0.07);
      if (cam.position.distanceTo(this.goal.c) < 0.05) this.goal = null;
      sp.setFromVector3(cam.position.clone().sub(target));
    } else {
      if (this.autoRotate) sp.theta += 0.0015;
      sp.theta += this.vT;
      sp.phi += this.vP;
    }
    this.vT *= 0.85;
    this.vP *= 0.85;
    sp.phi = Math.min(1.3, Math.max(0.25, sp.phi));
    sp.radius = Math.min(48, Math.max(9, sp.radius));
    cam.position.setFromSpherical(sp).add(target);
    cam.lookAt(target);
  }

  private layoutLabels() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    const tv = new THREE.Vector3();
    const vis: { k: LocKey; x: number; y: number; z: number }[] = [];
    (Object.keys(LOCS) as LocKey[]).forEach((k) => {
      const lab = this.labels[k];
      const gp = this.groups[k].position;
      tv.set(gp.x, LOCS[k].h + this.world.position.y, gp.z).project(this.cam);
      if (tv.z > 1) {
        lab.el.style.display = 'none';
        lab.sy = null;
        return;
      }
      lab.el.style.display = '';
      vis.push({ k, x: ((tv.x + 1) / 2) * w, y: ((1 - tv.y) / 2) * h, z: tv.z });
    });
    // a placa principal primeiro, depois as mais próximas; as outras sobem para não sobrepor
    vis.sort((a, b) => Number(!!LOCS[b.k].main) - Number(!!LOCS[a.k].main) || a.z - b.z);
    // lê todos os tamanhos antes de escrever qualquer estilo: ler offsetWidth depois de
    // mudar left/top força o navegador a recalcular o layout a cada placa
    const sizes = vis.map((v) => [this.labels[v.k].el.offsetWidth, this.labels[v.k].el.offsetHeight]);
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    vis.forEach((v, idx) => {
      const lab = this.labels[v.k];
      const main = !!LOCS[v.k].main;
      const bw = sizes[idx][0],
        bh = sizes[idx][1] + (main ? 24 : 12);
      let y = v.y;
      for (let it = 0; it < 8; it++) {
        const o = placed.find((p) => Math.abs(p.x - v.x) < (p.w + bw) / 2 + 4 && y - bh < p.y && p.y - p.h < y);
        if (!o) break;
        y = o.y - o.h - 2;
      }
      placed.push({ x: v.x, y, w: bw, h: bh });
      lab.sy = lab.sy == null ? y : lab.sy + (y - lab.sy) * 0.2;
      const s = lab.el.style;
      s.left = v.x + 'px';
      s.top = lab.sy + 'px';
      s.zIndex = String(main ? 60 : 50 - placed.length);
    });
  }

  private applyLevel(l: Level) {
    const r = this.renderer;
    if (l.pr !== r.getPixelRatio()) r.setPixelRatio(l.pr);
    if (l.shadows !== this.level.shadows) {
      const on = l.shadows !== 'off';
      const size = l.shadows === 'soft' ? 2048 : 1024;
      r.shadowMap.enabled = on;
      r.shadowMap.type = l.shadows === 'soft' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
      this.sun.castShadow = on;
      if (this.sun.shadow.mapSize.x !== size) {
        this.sun.shadow.mapSize.set(size, size);
        this.sun.shadow.map?.dispose();
        this.sun.shadow.map = null;
      }
      // os shaders precisam ser recompilados com o novo tipo de sombra
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        if (m) (Array.isArray(m) ? m : [m]).forEach((x) => (x.needsUpdate = true));
      });
    }
    this.level = l;
  }

  /** Só no modo adaptativo: FPS baixo desce um degrau por segundo; FPS bom por 3 s sobe um. */
  private adaptQuality(now: number) {
    if (this.quality !== 'auto' || now - this.lastQualityCheck < 1000) return;
    this.lastQualityCheck = now;
    const fps = this.perf.fps;
    let next = this.step;
    if (fps < 45) {
      next = Math.min(this.ladder.length - 1, this.step + 1);
      this.goodChecks = 0;
    } else if (fps > 57) {
      if (++this.goodChecks >= 3) {
        next = Math.max(0, this.step - 1);
        this.goodChecks = 0;
      }
    } else this.goodChecks = 0;
    if (next !== this.step) {
      this.step = next;
      this.applyLevel(this.ladder[next]);
    }
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    if (this.paused) {
      this.clock.getDelta();
      return;
    }
    const dt = Math.min(this.clock.getDelta(), 0.05),
      t = this.clock.elapsedTime;
    this.world.position.y = Math.sin(t * 0.6) * 0.18;
    this.blades.rotation.x += dt * 1.3;
    this.flag.rotation.x = Math.sin(t * 3) * 0.25;
    this.bucket.position.y = 1.9 + Math.sin(t * 2) * 0.12;
    const rp = (t * 0.45) % 1;
    this.ripple.scale.setScalar(1 + rp * 4);
    this.ripple.material.opacity = 1 - rp;
    this.smoke.forEach((m) => {
      const k = (t * 0.35 + m.userData.o) % 1;
      m.position.set(1.1 + k * 0.6, 4.8 + k * 2.6, -0.5);
      m.scale.setScalar(0.6 + k * 1.6);
      m.material.opacity = 0.85 * (1 - k);
    });
    this.clouds.forEach((c) => {
      c.position.x += dt * c.userData.s;
      if (c.position.x > 34) c.position.x = -34;
    });
    let i = 0;
    this.plants.forEach((p) => {
      p.g.rotation.z = Math.sin(t * 1.6 + i++) * 0.07;
      if (p.pop < 1) {
        p.pop = Math.min(1, p.pop + dt * 1.8);
        p.g.scale.setScalar(BASE * Math.max(0.05, easeBack(p.pop)));
      }
    });
    Object.values(this.groups).forEach((g) => {
      const s = g === this.hov ? 1.05 : 1;
      g.scale.setScalar(g.scale.x + (s - g.scale.x) * 0.2);
    });
    this.updateCamera();
    this.renderer.render(this.scene, this.cam);
    this.layoutLabels();
    this.perf.frame();
    this.adaptQuality(performance.now());
  };
}
