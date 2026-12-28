/** Spielschleife und Zustand. Die React-UI liest Snapshots und ruft Aktionen auf. */
import * as THREE from "three/webgpu";
import { speciesById, SPECIES, type Move } from "./data/species";
import { NPCS, PRICES, type Npc } from "./data/npcs";
import { contactShadow, createCharacter, PLAYER_OUTFIT } from "./entities/characters";
import { createCreature, type CreatureModel } from "./entities/creatures";
import { attack, catchChance, createMonster, gainXp, maxHp, movesFor, xpReward, type Monster } from "./logic/battle";
import { createPipeline } from "./render/pipeline";
import type { Settings } from "./settings";
import { env } from "./world/env";
import { BIOME_NAMES, HALF, PLACES, biomeAt, heightAt } from "./world/map";
import { clamp, lerp } from "./world/noise";
import { buildParticles } from "./world/particles";
import { Sky } from "./world/sky";
import { buildStructures, deckAt, type Structures } from "./world/structures";
import { buildTerrain, type TerrainData } from "./world/terrain";
import { buildGrass, buildVegetation, type Collider } from "./world/vegetation";
import { buildWater } from "./world/water";
import { Climate, fogNode, type Season, type Weather } from "./world/weather";
import type { SaveData } from "./save";

export interface BattleView {
  trainer: string | null;
  enemy: Monster;
  active: number;
  log: string[];
  busy: boolean;
}

export interface UiState {
  phase: "loading" | "title" | "starter" | "play";
  loading: string;
  area: string;
  season: Season;
  weather: Weather;
  hour: number;
  auto: { season: boolean; weather: boolean; time: boolean };
  team: Monster[];
  items: { capsule: number; potion: number };
  coins: number;
  seen: string[];
  caught: string[];
  beaten: string[];
  visited: string[];
  prompt: string | null;
  dialog: { name: string; text: string; shop: boolean } | null;
  battle: BattleView | null;
  toast: string;
  backend: string;
  fps: number;
  triangles: number;
  player: { x: number; z: number; yaw: number };
  hasSave: boolean;
}

export type BattleAction =
  | { type: "move"; index: number }
  | { type: "capsule" }
  | { type: "potion" }
  | { type: "switch"; index: number }
  | { type: "run" };

interface Wild { model: CreatureModel; monster: Monster; x: number; z: number; dir: number; timer: number; moving: boolean }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class Game {
  private renderer!: THREE.WebGPURenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(58, 1, 0.3, 4000);
  private sun = new THREE.DirectionalLight("#fff0d4", 3);
  private hemi = new THREE.HemisphereLight("#cfe8ff", "#6b5a3c", 1);
  private pipeline!: THREE.RenderPipeline;
  private sky!: Sky;
  climate = new Climate(this.sun, this.hemi);
  terrain!: TerrainData;
  private structures!: Structures;
  private particles!: ReturnType<typeof buildParticles>;
  private vegetation!: THREE.Group;
  private colliders = new Map<string, Collider[]>();

  private hero = createCharacter(PLAYER_OUTFIT);
  private pos = new THREE.Vector3(0, 4, 44);
  private heading = Math.PI;
  private speed = 0;
  yaw = 0;
  pitch = 0.3;
  dist = 9.5;
  private keys = new Set<string>();
  private joystick = { x: 0, y: 0 };
  private npcs: { def: Npc; char: ReturnType<typeof createCharacter> }[] = [];
  private wild: Wild[] = [];
  private wildTimer = 0;
  private cooldown = 3;
  private clock = new THREE.Timer();
  private time = 0;
  private envTimer = 0;
  private uiTimer = 0;
  private frames = 0;
  private fpsTime = 0;
  private disposers: (() => void)[] = [];
  private disposed = false;
  private toastTimer = 0;
  private paused = false;

  setPaused(paused: boolean) {
    this.paused = paused;
  }

  setJoystick(x: number, y: number) {
    this.joystick = { x, y };
  }

  private battleModels: { ally: CreatureModel; enemy: CreatureModel; capsule: THREE.Object3D } | null = null;
  private battleSpots = { ally: new THREE.Vector3(), enemy: new THREE.Vector3(), cam: new THREE.Vector3(), look: new THREE.Vector3() };
  private lunge = { ally: 0, enemy: 0, hitAlly: 0, hitEnemy: 0 };
  private enemyTeam: Monster[] = [];
  private battleWild: Wild | null = null;
  private battleNpc: Npc | null = null;

  state: UiState = {
    phase: "loading", loading: "Starte Renderer …", area: "", season: "spring", weather: "sunny", hour: 10,
    auto: { season: true, weather: true, time: true }, team: [], items: { capsule: 8, potion: 3 }, coins: 200,
    seen: [], caught: [], beaten: [], visited: ["kirschhain"], prompt: null, dialog: null, battle: null, toast: "",
    backend: "", fps: 0, triangles: 0, player: { x: 0, z: 44, yaw: 0 }, hasSave: false,
  };

  constructor(
    private canvas: HTMLCanvasElement,
    private settings: Settings,
    private onChange: (s: UiState) => void,
    private onSave: (d: SaveData) => void,
  ) {}

  private emit() {
    this.state.season = this.climate.season;
    this.state.weather = this.climate.weather;
    this.state.hour = this.climate.hour;
    this.state.auto = { season: this.climate.autoSeason, weather: this.climate.autoWeather, time: this.climate.autoTime };
    this.state.player = { x: this.pos.x, z: this.pos.z, yaw: this.yaw };
    this.onChange({ ...this.state });
  }

  private async step(text: string) {
    this.state.loading = text;
    this.emit();
    await sleep(30);
    if (this.disposed) throw new Error("disposed");
  }

  async init(save: SaveData | null) {
    const s = this.settings;
    await this.step("Starte Renderer …");
    this.renderer = new THREE.WebGPURenderer({ canvas: this.canvas, antialias: false, forceWebGL: s.forceWebGL, powerPreference: "high-performance" });
    await this.renderer.init();
    this.state.backend = (this.renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? "WebGPU" : "WebGL 2";
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    await this.step("Forme die Insel …");
    this.terrain = buildTerrain(s.terrainSegments, s.textureSize, s.anisotropy);
    this.scene.add(this.terrain.group);
    await this.step("Fülle Meer, Seen und Fluss …");
    this.scene.add(buildWater(this.terrain.heightTexture, this.terrain.grid, s.reflections, s.textureSize));
    await this.step("Baue Dörfer und Städte …");
    this.structures = buildStructures(s.textureSize, s.anisotropy);
    this.scene.add(this.structures.group);
    await this.step("Pflanze Wälder und Wiesen …");
    const veg = buildVegetation(s.vegetation);
    this.vegetation = veg.group;
    this.scene.add(veg.group, buildGrass(this.terrain.heightTexture, this.terrain.grid, s.grassSide));
    for (const c of [...veg.colliders, ...this.structures.colliders]) this.addCollider(c);

    await this.step("Male den Himmel …");
    this.sky = new Sky(this.renderer, this.scene);
    this.particles = buildParticles();
    this.scene.add(this.particles.group);
    this.scene.fogNode = fogNode();

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(s.shadowSize, s.shadowSize);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -75;
    cam.right = cam.top = 75;
    cam.near = 1;
    cam.far = 500;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.5;
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.scene.environmentIntensity = 0.45;

    this.hero.root.add(contactShadow(0.65));
    this.scene.add(this.hero.root);
    for (const def of NPCS) {
      const char = createCharacter(def.outfit);
      char.root.position.set(def.x, this.groundAt(def.x, def.z), def.z);
      char.root.add(contactShadow(0.65));
      this.scene.add(char.root);
      this.npcs.push({ def, char });
      this.addCollider({ x: def.x, z: def.z, r: 0.45 });
    }

    if (save) this.applySave(save);
    this.state.hasSave = !!save;
    this.climate.snap();
    this.pos.y = this.groundAt(this.pos.x, this.pos.z);

    await this.step("Kompiliere Shader …");
    this.resize();
    this.pipeline = createPipeline(this.renderer, this.scene, this.camera, this.sun, s);
    this.bindInput();
    this.sky.updateEnvironment();
    this.state.phase = "title";
    this.emit();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // ---------- Spielstand ----------
  private applySave(d: SaveData) {
    Object.assign(this.state, { team: d.team, items: d.items, coins: d.coins, seen: d.seen, caught: d.caught, beaten: d.beaten, visited: d.visited });
    this.pos.set(d.pos.x, 0, d.pos.z);
    this.climate.season = d.season;
    this.climate.hour = d.hour;
  }

  save(silent = false) {
    if (!this.state.team.length) return;
    this.onSave({
      v: 1, team: this.state.team, items: this.state.items, coins: this.state.coins, seen: this.state.seen,
      caught: this.state.caught, beaten: this.state.beaten, visited: this.state.visited,
      pos: { x: this.pos.x, z: this.pos.z }, season: this.climate.season, hour: this.climate.hour,
    });
    if (!silent) this.toast("Spielstand gespeichert");
  }

  continueGame() {
    this.state.phase = this.state.team.length ? "play" : "starter";
    this.emit();
  }

  newGame() {
    Object.assign(this.state, { team: [], items: { capsule: 8, potion: 3 }, coins: 200, seen: [], caught: [], beaten: [], visited: ["kirschhain"], phase: "starter" });
    this.pos.set(0, this.groundAt(0, 44), 44);
    this.yaw = 0;
    this.emit();
  }

  chooseStarter(id: string) {
    this.state.team = [createMonster(id, 5)];
    this.state.seen = [id];
    this.state.caught = [id];
    this.state.phase = "play";
    this.toast(`${speciesById(id).name} begleitet dich! Gehe mit WASD los.`);
    this.save(true);
  }

  toast(text: string) {
    this.state.toast = text;
    this.toastTimer = 4;
    this.emit();
  }

  // ---------- Eingabe ----------
  private bindInput() {
    const on = <K extends keyof WindowEventMap>(el: Window | HTMLElement, type: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      el.addEventListener(type, fn as EventListener, opts);
      this.disposers.push(() => el.removeEventListener(type, fn as EventListener, opts));
    };
    on(window, "keydown", (e) => {
      if (e.code.startsWith("Arrow") && !(e.target instanceof HTMLInputElement)) e.preventDefault();
      this.keys.add(e.code);
      // Leertaste/Enter auf einem Button gehören dem Button
      const onButton = e.target instanceof HTMLButtonElement;
      if (e.code === "KeyE" || (!onButton && (e.code === "Space" || e.code === "Enter"))) this.interact();
    });
    on(window, "keyup", (e) => this.keys.delete(e.code));
    on(window, "blur", () => this.keys.clear());
    on(window, "resize", () => this.resize());
    let drag: { id: number; x: number; y: number } | null = null;
    on(this.canvas, "pointerdown", (e) => {
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      this.canvas.setPointerCapture(e.pointerId);
    });
    on(this.canvas, "pointermove", (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      this.yaw -= (e.clientX - drag.x) * 0.005;
      this.pitch = clamp(this.pitch + (e.clientY - drag.y) * 0.004, -0.15, 1.25);
      drag.x = e.clientX;
      drag.y = e.clientY;
    });
    on(this.canvas, "pointerup", () => (drag = null));
    on(this.canvas, "pointercancel", () => (drag = null));
    on(this.canvas, "wheel", (e) => {
      e.preventDefault();
      this.dist = clamp(this.dist * (1 + Math.sign(e.deltaY) * 0.1), 4, 40);
    }, { passive: false });
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * this.settings.renderScale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  applySettings(s: Settings) {
    this.settings = s;
    env.parallax.value = s.parallax ? 1 : 0;
    this.resize();
    this.pipeline.dispose();
    this.pipeline = createPipeline(this.renderer, this.scene, this.camera, this.sun, s);
  }

  setClimate(patch: Partial<{ season: Season; weather: Weather; hour: number; autoSeason: boolean; autoWeather: boolean; autoTime: boolean }>) {
    Object.assign(this.climate, patch);
    this.envTimer = 0;
    this.emit();
  }

  // ---------- Welt ----------
  private addCollider(c: Collider) {
    const key = `${Math.floor(c.x / 8)},${Math.floor(c.z / 8)}`;
    if (!this.colliders.has(key)) this.colliders.set(key, []);
    this.colliders.get(key)!.push(c);
  }

  private blocked(x: number, z: number, radius = 0.35) {
    const gx = Math.floor(x / 8), gz = Math.floor(z / 8);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const c of this.colliders.get(`${gx + i},${gz + j}`) ?? []) {
          const d = Math.hypot(x - c.x, z - c.z);
          // Herauslaufen ist immer erlaubt
          if (d < c.r + radius && d < Math.hypot(this.pos.x - c.x, this.pos.z - c.z)) return true;
        }
    return false;
  }

  groundAt(x: number, z: number) {
    const h = heightAt(x, z);
    const deck = this.structures ? deckAt(this.structures.decks, x, z) : null;
    return deck !== null && deck > h ? deck : h;
  }

  private walkable(x: number, z: number) {
    if (Math.abs(x) > HALF - 12 || Math.abs(z) > HALF - 12) return false;
    const h = this.groundAt(x, z), cur = this.groundAt(this.pos.x, this.pos.z);
    if (h < -0.8) return false;
    const run = Math.hypot(x - this.pos.x, z - this.pos.z) || 1;
    if (h > cur && (h - cur) / run > 1.25) return false;
    return !this.blocked(x, z);
  }

  private movePlayer(dt: number) {
    const k = (c: string) => (this.keys.has(c) ? 1 : 0);
    let ix = k("KeyD") + k("ArrowRight") - k("KeyA") - k("ArrowLeft") + this.joystick.x;
    let iy = k("KeyW") + k("ArrowUp") - k("KeyS") - k("ArrowDown") - this.joystick.y;
    this.yaw += (k("KeyQ") - k("KeyR")) * dt * 2;
    const len = Math.hypot(ix, iy);
    const active = len > 0.15 && !this.state.dialog && !this.paused;
    const target = active ? (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") ? 13 : 6.5) * Math.min(1, len) : 0;
    this.speed = lerp(this.speed, target, 1 - Math.exp(-dt * 10));
    if (active) {
      ix /= len;
      iy /= len;
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      const dx = fx * iy - fz * ix, dz = fz * iy + fx * ix;
      const want = Math.atan2(dx, dz);
      const diff = Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading));
      this.heading += diff * (1 - Math.exp(-dt * 14));
      const sx = this.pos.x + dx * this.speed * dt, sz = this.pos.z + dz * this.speed * dt;
      if (this.walkable(sx, sz)) this.pos.set(sx, 0, sz);
      else if (this.walkable(sx, this.pos.z)) this.pos.x = sx;
      else if (this.walkable(this.pos.x, sz)) this.pos.z = sz;
    }
    this.pos.y = this.groundAt(this.pos.x, this.pos.z);
  }

  teleport(id: string) {
    const p = PLACES.find((q) => q.id === id);
    if (!p || !this.state.visited.includes(id) || this.state.battle) return;
    this.pos.set(p.x + (id === "leuchtturm" ? 8 : 0), 0, p.z + (id === "leuchtturm" ? 6 : Math.min(14, p.r * 0.4)));
    this.pos.y = this.groundAt(this.pos.x, this.pos.z);
    this.clearWild();
    this.cooldown = 3;
    this.toast(`Schnellreise: ${p.name}`);
  }

  private nearNpc() {
    return this.npcs.find((n) => Math.hypot(n.def.x - this.pos.x, n.def.z - this.pos.z) < 3.2);
  }

  interact() {
    if (this.state.phase !== "play" || this.state.battle || this.paused) return;
    if (this.state.dialog) return this.closeDialog();
    const n = this.nearNpc();
    if (!n) return;
    const d = n.def;
    if (d.role === "healer") {
      this.state.team.forEach((m) => (m.hp = maxHp(m)));
      this.save(true);
    }
    if (d.role === "trainer" && !this.state.beaten.includes(d.id)) {
      this.state.dialog = { name: d.name, text: d.text, shop: false };
      this.battleNpc = d;
    } else {
      this.state.dialog = { name: d.name, text: d.role === "trainer" ? "Du hast mich fair besiegt. Weiter so!" : d.text, shop: d.role === "shop" };
    }
    this.emit();
  }

  closeDialog() {
    this.state.dialog = null;
    const npc = this.battleNpc;
    this.battleNpc = null;
    if (npc?.team) this.startBattle(npc.team.map(([id, lv]) => createMonster(id, lv)), npc, null);
    this.emit();
  }

  buy(item: "capsule" | "potion") {
    if (this.state.coins < PRICES[item]) return this.toast("Nicht genug Münzen");
    this.state.coins -= PRICES[item];
    this.state.items = { ...this.state.items, [item]: this.state.items[item] + 1 };
    this.emit();
  }

  usePotion(index: number) {
    const m = this.state.team[index];
    if (!m || this.state.items.potion < 1 || m.hp >= maxHp(m)) return;
    this.state.items.potion--;
    m.hp = Math.min(maxHp(m), m.hp + 40);
    this.emit();
  }

  makeLead(index: number) {
    if (this.state.battle || index <= 0 || index >= this.state.team.length) return;
    const [m] = this.state.team.splice(index, 1);
    this.state.team.unshift(m);
    this.emit();
  }

  // ---------- Wilde Pocketlings ----------
  private clearWild() {
    for (const w of this.wild) this.scene.remove(w.model.root);
    this.wild = [];
  }

  private levelAt(x: number, z: number) {
    const base = 2 + Math.hypot(x, z - 30) / 22 + (biomeAt(x, z) === "volcano" ? 4 : 0);
    return Math.max(2, Math.round(base + Math.random() * 2));
  }

  spawnWild(x: number, z: number, speciesId?: string) {
    const h = heightAt(x, z);
    if (h < 0.3 || PLACES.some((p) => p.r && Math.hypot(x - p.x, z - p.z) < p.r)) return false;
    const biome = biomeAt(x, z);
    const pool = SPECIES.filter((s) => s.habitat.includes(biome));
    if (!pool.length) return false;
    const total = pool.reduce((a, s) => a + s.catchRate, 0);
    let r = Math.random() * total;
    const species = speciesId ?? (pool.find((s) => (r -= s.catchRate) <= 0) ?? pool[0]).id;
    const model = createCreature(species);
    model.root.add(contactShadow(0.8));
    model.root.position.set(x, h, z);
    model.root.scale.setScalar(1.15);
    this.scene.add(model.root);
    this.wild.push({ model, monster: createMonster(species, this.levelAt(x, z)), x, z, dir: Math.random() * 6.28, timer: Math.random() * 3, moving: false });
    return true;
  }

  private updateWild(dt: number) {
    this.wildTimer -= dt;
    if (this.wildTimer <= 0 && this.wild.length < 11) {
      this.wildTimer = 0.4;
      const a = Math.random() * Math.PI * 2, r = 16 + Math.random() * 38;
      this.spawnWild(this.pos.x + Math.cos(a) * r, this.pos.z + Math.sin(a) * r);
    }
    for (let i = this.wild.length - 1; i >= 0; i--) {
      const w = this.wild[i];
      if (Math.hypot(w.x - this.pos.x, w.z - this.pos.z) > 85) {
        this.scene.remove(w.model.root);
        this.wild.splice(i, 1);
        continue;
      }
      if ((w.timer -= dt) <= 0) {
        w.moving = !w.moving;
        w.timer = 1 + Math.random() * 3;
        w.dir = Math.random() * 6.28;
      }
      if (w.moving) {
        const nx = w.x + Math.sin(w.dir) * 1.6 * dt, nz = w.z + Math.cos(w.dir) * 1.6 * dt;
        if (heightAt(nx, nz) > 0.3 && Math.abs(heightAt(nx, nz) - heightAt(w.x, w.z)) < 0.2) {
          w.x = nx;
          w.z = nz;
        } else w.dir += Math.PI;
      }
      w.model.root.position.set(w.x, heightAt(w.x, w.z), w.z);
      w.model.root.rotation.y = w.dir;
      w.model.update(this.time, w.moving);
      if (this.cooldown <= 0 && !this.state.dialog && !this.paused && Math.hypot(w.x - this.pos.x, w.z - this.pos.z) < 1.7) {
        this.startBattle([w.monster], null, w);
        break;
      }
    }
  }

  // ---------- Kampf ----------
  private log(line: string) {
    const b = this.state.battle;
    if (b) b.log = [...b.log.slice(-3), line];
    this.emit();
  }

  startBattle(enemies: Monster[], npc: Npc | null, wild: Wild | null) {
    const active = this.state.team.findIndex((m) => m.hp > 0);
    if (active < 0) return this.faintOut();
    this.enemyTeam = enemies;
    this.battleWild = wild;
    this.battleNpc = null;
    this.speed = 0;
    this.state.battle = { trainer: npc?.id ?? null, enemy: enemies[0], active, log: [], busy: false };
    if (wild) this.scene.remove(wild.model.root);
    this.wild.forEach((w) => (w.model.root.visible = false));

    // Freie Richtung für die Kampfbühne suchen
    let best = this.heading, bestScore = -1e9;
    for (let i = 0; i < 16; i++) {
      const a = this.heading + (i / 16) * Math.PI * 2;
      let score = -Math.abs(Math.atan2(Math.sin(a - this.heading), Math.cos(a - this.heading))) * 0.5;
      const fx = Math.sin(a), fz = Math.cos(a);
      // Sichtlinien von der Kamera zur Bühne müssen frei von Kronen sein
      for (const [td, ts] of [[3.4, 0.3], [7.6, -0.9], [4.9, -0.2]])
        for (let t = 0; t <= 1; t += 0.2) {
          const d = lerp(-2.6, td, t), sd = lerp(5.6, ts, t);
          if (this.blockedAny(this.pos.x + fx * d + fz * sd, this.pos.z + fz * d - fx * sd, 2.6)) score -= 0.8;
        }
      for (let d = -5; d <= 9; d += 1.5) {
        const x = this.pos.x + Math.sin(a) * d, z = this.pos.z + Math.cos(a) * d;
        const h = heightAt(x, z);
        score -= Math.abs(h - this.pos.y) * 0.8 + (h < 0.2 ? 4 : 0) + (this.blockedAny(x, z, d < 1 ? 2.5 : 1.5) ? 3 : 0);
      }
      if (score > bestScore) {
        bestScore = score;
        best = a;
      }
    }
    const f = new THREE.Vector3(Math.sin(best), 0, Math.cos(best));
    const side = new THREE.Vector3(f.z, 0, -f.x);
    const spot = (d: number, s: number) => {
      const v = this.pos.clone().addScaledVector(f, d).addScaledVector(side, s);
      v.y = this.groundAt(v.x, v.z);
      return v;
    };
    this.heading = best;
    this.battleSpots.ally.copy(spot(3.4, 0.3));
    this.battleSpots.enemy.copy(spot(7.6, -0.9));
    this.battleSpots.cam.copy(spot(-2.4, 6.2)).y += 3.6;
    // Unter die Figuren zielen, damit sie über dem Kampfmenü stehen
    this.battleSpots.look.copy(spot(4.9, -0.2)).y -= 1.4;
    this.hero.root.visible = false;

    const capsule = new THREE.Group();
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: "#ff4d5e", roughness: 0.2, metalness: 0.2 }));
    const bottom = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: "#ffffff", roughness: 0.2 }));
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 28), new THREE.MeshStandardNodeMaterial({ color: "#222233" }));
    band.rotation.x = Math.PI / 2;
    capsule.add(top, bottom, band);
    capsule.visible = false;
    this.scene.add(capsule);
    this.battleModels = { ally: this.battleModel(this.state.team[active].species, "ally"), enemy: this.battleModel(enemies[0].species, "enemy"), capsule };
    this.markSeen(enemies[0].species);
    this.log(npc ? `${npc.name} fordert dich heraus!` : `Ein wildes ${speciesById(enemies[0].species).name} erscheint!`);
  }

  private blockedAny(x: number, z: number, radius: number) {
    const gx = Math.floor(x / 8), gz = Math.floor(z / 8);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const c of this.colliders.get(`${gx + i},${gz + j}`) ?? [])
          if (Math.hypot(x - c.x, z - c.z) < c.r + radius) return true;
    return false;
  }

  private battleModel(species: string, who: "ally" | "enemy") {
    const model = createCreature(species);
    model.root.add(contactShadow(0.9));
    model.root.scale.setScalar(1.3);
    const p = this.battleSpots[who], o = this.battleSpots[who === "ally" ? "enemy" : "ally"];
    model.root.position.copy(p);
    model.root.rotation.y = Math.atan2(o.x - p.x, o.z - p.z);
    this.scene.add(model.root);
    return model;
  }

  private markSeen(id: string) {
    if (!this.state.seen.includes(id)) this.state.seen = [...this.state.seen, id];
  }

  private async strike(who: "ally" | "enemy", att: Monster, def: Monster, move: Move) {
    this.log(`${speciesById(att.species).name} setzt ${move.name} ein!`);
    this.lunge[who] = 1;
    await sleep(350);
    const hit = attack(att, def, move);
    if (hit.missed) this.log("Daneben!");
    else {
      def.hp = Math.max(0, def.hp - hit.damage);
      this.lunge[who === "ally" ? "hitEnemy" : "hitAlly"] = 1;
      const note = hit.factor > 1 ? " Sehr effektiv!" : hit.factor < 1 ? " Wenig effektiv …" : hit.crit ? " Volltreffer!" : "";
      this.log(`${hit.damage} Schaden.${note}`);
    }
    await sleep(650);
  }

  async battleAction(action: BattleAction) {
    const b = this.state.battle, models = this.battleModels;
    if (!b || !models || b.busy) return;
    let ally = this.state.team[b.active];
    const enemy = b.enemy;
    if (action.type === "switch" && (action.index === b.active || !this.state.team[action.index] || this.state.team[action.index].hp <= 0)) return;
    if (action.type !== "switch" && ally.hp <= 0) return;
    b.busy = true;
    this.emit();
    let enemyTurn = true;
    let forcedSwitch = false;

    if (action.type === "run") {
      if (b.trainer) {
        this.log("Aus einem Trainerkampf kannst du nicht fliehen!");
        enemyTurn = false;
      } else {
        this.log("Du bist entkommen.");
        await sleep(500);
        return this.endBattle();
      }
    } else if (action.type === "potion") {
      if (this.state.items.potion < 1 || ally.hp >= maxHp(ally)) {
        this.log("Das bringt gerade nichts.");
        enemyTurn = false;
      } else {
        this.state.items.potion--;
        ally.hp = Math.min(maxHp(ally), ally.hp + 40);
        this.log(`${speciesById(ally.species).name} erholt sich.`);
        await sleep(600);
      }
    } else if (action.type === "switch") {
      forcedSwitch = ally.hp <= 0;
      b.active = action.index;
      ally = this.state.team[action.index];
      this.scene.remove(models.ally.root);
      models.ally = this.battleModel(ally.species, "ally");
      this.log(`Los, ${speciesById(ally.species).name}!`);
      enemyTurn = !forcedSwitch;
      await sleep(600);
    } else if (action.type === "capsule") {
      if (b.trainer || this.state.items.capsule < 1) {
        this.log(b.trainer ? "Fremde Pocketlings fängt man nicht!" : "Keine Fangkapseln mehr.");
        enemyTurn = false;
      } else {
        this.state.items.capsule--;
        this.log("Du wirfst eine Fangkapsel …");
        const from = this.battleSpots.ally.clone().add(new THREE.Vector3(0, 1.5, 0));
        const to = this.battleSpots.enemy.clone().add(new THREE.Vector3(0, 0.7, 0));
        models.capsule.visible = true;
        for (let i = 0; i <= 24; i++) {
          const t = i / 24;
          models.capsule.position.lerpVectors(from, to, t).y += Math.sin(t * Math.PI) * 2.2;
          models.capsule.rotation.x = t * 12;
          await sleep(22);
        }
        models.enemy.root.visible = false;
        const caught = Math.random() < catchChance(enemy);
        const ground = this.battleSpots.enemy.y + 0.22;
        for (let i = 0; i <= 45; i++) {
          models.capsule.position.y = lerp(models.capsule.position.y, ground, 0.25);
          models.capsule.rotation.set(0, 0, Math.sin(i * 0.45) * 0.5);
          await sleep(30);
        }
        if (caught) {
          const name = speciesById(enemy.species).name;
          if (!this.state.caught.includes(enemy.species)) this.state.caught = [...this.state.caught, enemy.species];
          if (this.state.team.length < 6) this.state.team.push(enemy);
          else this.log("Dein Team ist voll – es wird nur im Dex vermerkt.");
          this.log(`Gefangen! ${name} gehört jetzt dir.`);
          this.state.coins += 15;
          await sleep(1200);
          return this.endBattle();
        }
        models.capsule.visible = false;
        models.enemy.root.visible = true;
        this.log("Oh, es ist wieder ausgebrochen!");
        await sleep(500);
      }
    } else {
      const move = movesFor(ally)[action.index];
      if (!move) {
        b.busy = false;
        return this.emit();
      }
      await this.strike("ally", ally, enemy, move);
    }

    if (enemy.hp <= 0) {
      const xp = xpReward(enemy);
      const ups = gainXp(ally, xp);
      this.log(`${speciesById(enemy.species).name} ist besiegt. +${xp} EP`);
      this.state.coins += 10 + enemy.level * 2;
      if (ups) this.log(`${speciesById(ally.species).name} erreicht Level ${ally.level}!`);
      await sleep(1100);
      const next = this.enemyTeam[this.enemyTeam.indexOf(enemy) + 1];
      if (!next) {
        if (b.trainer) {
          this.state.beaten = [...this.state.beaten, b.trainer];
          this.state.coins += 150;
          this.state.items.capsule += 3;
          const champion = NPCS.filter((n) => n.role === "trainer").every((n) => this.state.beaten.includes(n.id));
          this.toast(champion ? "🏆 Du bist Champion der Kirschblüteninsel!" : "Trainer besiegt! +150 Münzen, +3 Kapseln");
        }
        return this.endBattle();
      }
      b.enemy = next;
      this.markSeen(next.species);
      this.scene.remove(models.enemy.root);
      models.enemy = this.battleModel(next.species, "enemy");
      this.log(`Als Nächstes: ${speciesById(next.species).name}!`);
      enemyTurn = false;
    }

    if (enemyTurn) {
      const moves = movesFor(enemy);
      const move = moves[Math.random() < 0.25 ? 0 : Math.floor(Math.random() * moves.length)];
      await this.strike("enemy", enemy, ally, move);
      if (ally.hp <= 0) {
        this.log(`${speciesById(ally.species).name} kann nicht mehr!`);
        await sleep(800);
        if (!this.state.team.some((m) => m.hp > 0)) {
          this.endBattle();
          return this.faintOut();
        }
        this.log("Wähle ein anderes Pocketling.");
      }
    }
    b.busy = false;
    this.emit();
  }

  private faintOut() {
    this.state.team.forEach((m) => (m.hp = maxHp(m)));
    this.pos.set(12, this.groundAt(12, 26), 26);
    this.clearWild();
    this.cooldown = 3;
    this.toast("Dir wurde schwarz vor Augen … Schwester Mina hat dein Team geheilt.");
  }

  private endBattle() {
    const m = this.battleModels;
    if (m) this.scene.remove(m.ally.root, m.enemy.root, m.capsule);
    this.battleModels = null;
    this.hero.root.visible = true;
    if (this.battleWild) this.wild = this.wild.filter((w) => w !== this.battleWild);
    this.wild.forEach((w) => (w.model.root.visible = true));
    this.state.battle = null;
    this.cooldown = 3;
    this.save(true);
    this.emit();
  }

  // ---------- Debug/Screenshots über URL ----------
  debug(q: URLSearchParams) {
    const num = (k: string) => (q.has(k) ? Number(q.get(k)) : null);
    this.pos.x = num("x") ?? this.pos.x;
    this.pos.z = num("z") ?? this.pos.z;
    this.pos.y = this.groundAt(this.pos.x, this.pos.z);
    this.yaw = num("yaw") ?? this.yaw;
    this.heading = this.yaw + Math.PI;
    this.pitch = num("pitch") ?? this.pitch;
    this.dist = num("dist") ?? this.dist;
    const season = q.get("season") as Season | null, weather = q.get("weather") as Weather | null;
    if (season) this.climate.season = season;
    if (weather) this.climate.weather = weather;
    this.climate.hour = num("time") ?? this.climate.hour;
    this.climate.autoWeather = this.climate.autoSeason = this.climate.autoTime = false;
    this.climate.snap();
    this.sky.updateEnvironment();
    if (!this.state.team.length) this.state.team = [createMonster("glimmli", 8)];
    this.state.phase = "play";
    const show = q.get("show");
    if (show) show.split(",").forEach((id, i) => {
      const x = this.pos.x - Math.sin(this.yaw) * 4 + Math.cos(this.yaw) * (i - 1.5) * 1.6;
      const z = this.pos.z - Math.cos(this.yaw) * 4 - Math.sin(this.yaw) * (i - 1.5) * 1.6;
      const model = createCreature(id);
      model.root.position.set(x, this.groundAt(x, z), z);
      model.root.rotation.y = this.yaw;
      this.scene.add(model.root);
    });
    const battle = q.get("battle");
    if (battle) this.startBattle([createMonster(battle, 6)], null, null);
    this.emit();
  }

  // ---------- Schleife ----------
  private frame() {
    this.clock.update();
    const dt = Math.min(this.clock.getDelta(), 0.1);
    this.time += dt;
    env.time.value = this.time;
    const playing = this.state.phase === "play";
    if (!this.paused) this.climate.update(dt);
    this.cooldown -= dt;

    if (playing && !this.state.battle) {
      this.movePlayer(dt);
      this.updateWild(dt);
      const area = PLACES.find((p) => Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < Math.max(p.r, 30));
      this.state.area = area?.name ?? BIOME_NAMES[biomeAt(this.pos.x, this.pos.z)];
      if (area && !this.state.visited.includes(area.id)) {
        this.state.visited = [...this.state.visited, area.id];
        this.toast(`Neuer Ort entdeckt: ${area.name}`);
      }
      const n = this.nearNpc();
      this.state.prompt = n && !this.state.dialog ? `[E] Mit ${n.def.name} sprechen` : null;
    }
    if (this.toastTimer > 0 && (this.toastTimer -= dt) <= 0) this.state.toast = "";

    env.player.value.copy(this.pos);
    this.hero.root.position.copy(this.pos);
    this.hero.root.rotation.y = this.heading;
    this.hero.update(dt, this.speed, this.time);
    for (const n of this.npcs) {
      const dx = this.pos.x - n.def.x, dz = this.pos.z - n.def.z;
      n.char.root.visible = dx * dx + dz * dz < 140 * 140;
      if (dx * dx + dz * dz < 64) n.char.root.rotation.y = Math.atan2(dx, dz);
      n.char.update(dt, 0, this.time + n.def.x);
    }

    this.updateCamera(dt);
    this.updateBattleModels(dt);

    // Schattenkamera folgt dem Spieler, auf Texel gerastert
    const texel = 150 / this.settings.shadowSize * 4;
    const tx = Math.round(this.pos.x / texel) * texel, tz = Math.round(this.pos.z / texel) * texel;
    this.sun.target.position.set(tx, this.pos.y, tz);
    this.sun.position.copy(env.sunDir.value).multiplyScalar(220).add(this.sun.target.position);
    this.sky.mesh.position.copy(this.camera.position);
    this.structures.update(this.time);
    this.particles.update(this.camera, this.climate.season, this.climate.isSnowing);
    for (const c of this.vegetation.children) {
      const sphere = (c as THREE.InstancedMesh).boundingSphere!;
      const small = c.userData.kind === "flower" || c.userData.kind === "rock";
      const buried = c.userData.kind === "flower" && env.snow.value > 0.5;
      c.visible = !buried && sphere.center.distanceTo(this.camera.position) - sphere.radius < (small ? 160 : 520);
    }
    if ((this.envTimer -= dt) <= 0) {
      this.envTimer = 12;
      this.sky.updateEnvironment();
    }

    this.pipeline.render();

    this.frames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 1) {
      this.state.fps = Math.round(this.frames / this.fpsTime);
      this.state.triangles = this.renderer.info.render.triangles;
      this.frames = 0;
      this.fpsTime = 0;
    }
    if ((this.uiTimer -= dt) <= 0) {
      this.uiTimer = 0.15;
      this.emit();
    }
  }

  private updateCamera(dt: number) {
    const k = 1 - Math.exp(-dt * 6);
    if (this.state.battle) {
      // Im Hochformat weiter zurück, damit beide Figuren ins Bild passen
      const back = this.camera.aspect < 1 ? 1.55 : 1;
      const want = this.battleSpots.cam.clone().sub(this.battleSpots.look).multiplyScalar(back).add(this.battleSpots.look);
      this.camera.position.lerp(want, k);
      this.camera.lookAt(this.battleSpots.look);
      return;
    }
    if (this.state.phase === "title" || this.state.phase === "starter") {
      const a = this.time * 0.05 + 0.6;
      this.camera.position.set(Math.sin(a) * 62, 26, 30 + Math.cos(a) * 62);
      this.camera.lookAt(0, 6, 25);
      return;
    }
    const target = new THREE.Vector3(this.pos.x, this.pos.y + 1.7, this.pos.z);
    const cp = Math.cos(this.pitch);
    const desired = new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp).multiplyScalar(this.dist).add(target);
    // Kamera nicht im Boden oder hinter Hängen versenken
    for (let i = 1; i <= 8; i++) {
      const p = target.clone().lerp(desired, i / 8);
      const floor = Math.max(heightAt(p.x, p.z), 0) + 0.7;
      if (p.y < floor) desired.y += ((floor - p.y) * 8) / i;
    }
    this.camera.position.copy(desired);
    this.camera.lookAt(target);
  }

  private updateBattleModels(dt: number) {
    const m = this.battleModels;
    if (!m) return;
    for (const who of ["ally", "enemy"] as const) {
      const hitKey = who === "ally" ? "hitAlly" : "hitEnemy";
      this.lunge[who] = Math.max(0, this.lunge[who] - dt * 2.2);
      this.lunge[hitKey] = Math.max(0, this.lunge[hitKey] - dt * 2);
      const from = this.battleSpots[who], to = this.battleSpots[who === "ally" ? "enemy" : "ally"];
      const root = m[who].root;
      root.position.lerpVectors(from, to, Math.sin(this.lunge[who] * Math.PI) * 0.55);
      root.position.x += Math.sin(this.time * 60) * this.lunge[hitKey] * 0.14;
      const monster = who === "ally" ? this.state.team[this.state.battle!.active] : this.state.battle!.enemy;
      root.rotation.z = lerp(root.rotation.z, monster.hp <= 0 ? 1.5 : 0, 0.12);
      m[who].update(this.time, this.lunge[who] > 0);
    }
  }

  dispose() {
    this.disposed = true;
    this.disposers.forEach((d) => d());
    this.renderer?.setAnimationLoop(null);
    this.sky?.dispose();
    this.pipeline?.dispose();
    this.renderer?.dispose();
  }
}
