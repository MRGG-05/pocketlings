/* eslint-disable @typescript-eslint/no-explicit-any */
/** Engine: Welt aufbauen, Spielschleife, Steuerung, Begegnungen, Kampfinszenierung. */
import * as THREE from "three/webgpu";
import { findArena } from "./arena";
import { Battle, type Action, type BattleEvent, type Fx } from "./battle";
import { SPECIES, species, STARTERS } from "./data";
import { createPocketling, createTrainer, type Model, type Outfit, toon } from "./models";
import { create, heal, newSave, type Pocketling, type SaveData } from "./rules";
import { createPipeline, createRenderer, focusDistance, sunScreen } from "./render";
import type { Season, Settings, Weather } from "./state";
import { Sky } from "./world/sky";
import { createStructures, groundAt, type Structures } from "./world/structures";
import { biomeAt, heightAt, PLACES, WORLD_HALF, type Biome, type PlaceId } from "./world/terrain";
import { createTerrainMaterial, Terrain } from "./world/terrainMesh";
import { createSurfaceTextures, type SurfaceTextures } from "./world/textures";
import { U } from "./world/uniforms";
import { type Collider, createVegetation, GrassField } from "./world/vegetation";
import { createWater } from "./world/water";

export interface Dialog {
  title: string;
  text: string;
  options: { id: string; label: string }[];
}

export interface BattleView {
  player: Pocketling;
  enemy: Pocketling;
  text: string;
  busy: boolean;
  trainer: string | null;
  mustSwitch: boolean;
}

export interface Snapshot {
  save: SaveData;
  time: number;
  season: Season;
  weather: Weather;
  biome: Biome;
  place: string;
  prompt: string | null;
  dialog: Dialog | null;
  battle: BattleView | null;
  needStarter: boolean;
  pos: { x: number; z: number; heading: number };
  fps: number;
  backend: string;
}

interface Npc {
  id: string;
  name: string;
  x: number;
  z: number;
  model: Model;
  line: string;
  team?: [number, number][];
  kind: "healer" | "shop" | "trainer" | "talk";
}

interface Wild {
  mon: Pocketling;
  model: Model;
  tx: number;
  tz: number;
  wait: number;
}

const BIOME_NAMES: Record<Biome, string> = { wiese: "Blumenwiese", wald: "Flüsterwald", gebirge: "Wolkenkamm", vulkan: "Glutberg", wueste: "Ockerschlucht", kueste: "Küste", see: "Flussufer" };

export class Game {
  save: SaveData;
  private renderer!: THREE.WebGPURenderer;
  private webgpu = false;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(55, 1, 0.3, 2000);
  private pipeline!: ReturnType<typeof createPipeline>;
  private textures!: SurfaceTextures;
  private sky!: Sky;
  private terrain!: Terrain;
  private structures!: Structures;
  private vegetation!: THREE.Group;
  private grass!: GrassField;
  private colliders: Collider[] = [];
  private player = createTrainer();
  private pos = new THREE.Vector3();
  private heading = Math.PI;
  private yaw = 0;
  private pitch = 0.3;
  private dist = 8;
  private keys = new Set<string>();
  stick = { x: 0, y: 0 };
  private wild: Wild[] = [];
  private npcs: Npc[] = [];
  private battle: Battle | null = null;
  private battleView: BattleView | null = null;
  private queue: BattleEvent[] = [];
  private queueTimer = 0;
  private enemyModel: Model | null = null;
  private allyModel: Model | null = null;
  private battleBase = new THREE.Vector3();
  private battleDir = new THREE.Vector3(0, 0, -1);
  private fx: { kind: Fx; t: number } | null = null;
  private ball: THREE.Mesh;
  private dialog: Dialog | null = null;
  private dialogNpc: Npc | null = null;
  private cooldown = 3;
  private spawnTimer = 0;
  private last = 0;
  private emitTimer = 0;
  private fps = 60;
  private realDt = 0.016;
  private disposed = false;
  private cleanup: (() => void)[] = [];
  private time = 0;
  private dirty = false;

  constructor(
    private canvas: HTMLCanvasElement,
    public settings: Settings,
    save: SaveData | null,
    private onChange: (s: Snapshot) => void,
    private onSave: (s: SaveData) => void,
  ) {
    this.save = save ?? newSave();
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), toon("#ff4d6d", 0.3));
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 28), toon("#ffffff", 0.4));
    band.rotation.x = Math.PI / 2;
    this.ball.add(band);
    this.ball.visible = false;
  }

  async init(progress: (p: number, label: string) => void) {
    const step = async (p: number, label: string) => {
      progress(p, label);
      await new Promise((r) => setTimeout(r, 20));
    };
    await step(0.05, "Renderer starten …");
    const { renderer, webgpu } = await createRenderer(this.canvas, this.settings.forceWebGL);
    if (this.disposed) return renderer.dispose();
    this.renderer = renderer;
    this.webgpu = webgpu;
    const texSize = this.settings.quality === "ultra" ? 2048 : this.settings.quality === "niedrig" ? 512 : 1024;
    this.textures = await createSurfaceTextures(texSize, this.settings.anisotropy, (p) => progress(0.1 + p * 0.45, "Texturen malen …"));
    await step(0.6, "Landschaft formen …");
    this.sky = new Sky(renderer, this.scene);
    this.terrain = new Terrain(createTerrainMaterial(this.textures, this.settings.parallax), this.settings.quality === "niedrig" ? [60, 24, 10] : [120, 40, 14]);
    this.scene.add(this.sky.group, this.terrain.group, createWater(this.settings.quality === "niedrig" ? 220 : 420));
    await step(0.72, "Wälder pflanzen …");
    this.buildVegetation();
    await step(0.86, "Dörfer bauen …");
    this.structures = createStructures(this.textures);
    this.scene.add(this.structures.group, this.player.root, this.ball);
    this.colliders.push(...this.structures.colliders);
    this.createNpcs();
    this.pos.set(this.save.pos.x, groundAt(this.save.pos.x, this.save.pos.z), this.save.pos.z);
    this.terrain.update(this.pos.x, this.pos.z, 9);
    this.applyGraphics();
    this.bindInput();
    await step(0.95, "Shader kompilieren …");
    if (this.disposed) return;
    renderer.setAnimationLoop((t) => this.frame(t));
    this.emit();
    progress(1, "Fertig");
  }

  private buildVegetation() {
    if (this.vegetation) this.scene.remove(this.vegetation, this.grass.mesh);
    const v = createVegetation(this.settings.vegetation);
    this.vegetation = v.group;
    this.grass = new GrassField(this.settings.vegetation);
    this.colliders = [...v.colliders, ...(this.structures?.colliders ?? [])];
    this.scene.add(this.vegetation, this.grass.mesh);
  }

  applySettings(next: Settings) {
    const old = this.settings;
    this.settings = next;
    if (!this.renderer || !this.pipeline) return;
    if (old.vegetation !== next.vegetation) this.buildVegetation();
    if (old.parallax !== next.parallax) this.terrain.setMaterial(createTerrainMaterial(this.textures, next.parallax));
    if (old.anisotropy !== next.anisotropy)
      for (const t of [this.textures.albedo, this.textures.normal]) {
        t.anisotropy = next.anisotropy;
        t.needsUpdate = true;
      }
    this.applyGraphics();
  }

  private applyGraphics() {
    const s = this.settings;
    this.sky.setShadows(s.shadows, s.quality === "ultra" ? 4096 : s.quality === "hoch" ? 2048 : 1024);
    this.pipeline?.dispose();
    this.resize();
    this.pipeline = createPipeline(this.renderer, this.scene, this.camera, s);
  }

  setEnvironment(e: { season?: Season | "auto"; weather?: Weather | "auto"; time?: number | "auto" }) {
    const sky = this.sky;
    if (!sky) return;
    if (e.season) {
      sky.auto.season = e.season === "auto";
      if (e.season !== "auto") sky.season = e.season;
    }
    if (e.weather) {
      sky.auto.weather = e.weather === "auto";
      if (e.weather !== "auto") sky.weather = e.weather;
    }
    if (e.time !== undefined) {
      sky.auto.time = e.time === "auto";
      if (e.time !== "auto") sky.time = e.time;
    }
    sky.settle();
    this.emit();
  }

  /* ---------- Eingabe ---------- */

  private resize = () => {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * this.settings.renderScale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  private bindInput() {
    const on = <K extends keyof WindowEventMap>(target: Window | HTMLElement, type: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions) => {
      target.addEventListener(type, fn as EventListener, opts);
      this.cleanup.push(() => target.removeEventListener(type, fn as EventListener));
    };
    on(window, "resize", this.resize);
    on(window, "keydown", (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
      this.keys.add(e.code);
      if (e.code === "KeyE") this.interact();
    });
    on(window, "keyup", (e) => this.keys.delete(e.code));
    on(window, "blur", () => this.keys.clear());
    let drag: number | null = null;
    let lx = 0;
    let ly = 0;
    on(this.canvas, "pointerdown", (e) => {
      drag = e.pointerId;
      lx = e.clientX;
      ly = e.clientY;
      this.canvas.setPointerCapture(e.pointerId);
    });
    on(this.canvas, "pointermove", (e) => {
      if (drag !== e.pointerId) return;
      this.yaw -= (e.clientX - lx) * 0.006;
      this.pitch = THREE.MathUtils.clamp(this.pitch + (e.clientY - ly) * 0.004, -0.15, 1.3);
      lx = e.clientX;
      ly = e.clientY;
    });
    on(this.canvas, "pointerup", () => (drag = null));
    on(this.canvas, "pointercancel", () => (drag = null));
    on(this.canvas, "wheel", (e) => (this.dist = THREE.MathUtils.clamp(this.dist + e.deltaY * 0.01, 3.5, 40)), { passive: true });
  }

  /* ---------- Figuren ---------- */

  private createNpcs() {
    const d = PLACES.dorf;
    const c = PLACES.stadt;
    const add = (id: string, name: string, kind: Npc["kind"], x: number, z: number, outfit: Outfit, line: string, team?: [number, number][]) => {
      const model = createTrainer(outfit);
      model.root.position.set(x, groundAt(x, z), z);
      model.root.scale.setScalar(1.05);
      this.scene.add(model.root);
      this.colliders.push({ x, z, r: 0.5 });
      this.npcs.push({ id, name, kind, x, z, model, line, team });
    };
    add("heilerin", "Heilerin Momo", "healer", d.x - 14.5, d.z - 5, { shirt: "#ffffff", pants: "#ff7ba5", hair: "#ff6f91", cap: "#ffffff" }, "Willkommen im Heilhaus! Soll ich dein Team aufpäppeln?");
    add("haendler", "Händler Ben", "shop", d.x + 15, d.z - 4.5, { shirt: "#2f7fd6", pants: "#2c2c3a", hair: "#7a4a22", cap: "#2f7fd6" }, "Frische Kapseln und Tränke!");
    add("prof", "Professorin Linde", "talk", d.x - 5, d.z + 6, { shirt: "#f5f5f5", pants: "#4a5568", hair: "#9b9bb0", cap: "#34a27a" }, "Fülle den Pocketdex! Jede Gegend hat eigene Pocketlings. Besiege die drei Trainer, dann stelle dich in Azurhafen der Arena. Auf dem Wolkenkamm soll ein legendäres Wesen leben.");
    add("mika", "Förster Mika", "trainer", PLACES.wald.x + 20, PLACES.wald.z + 6, { shirt: "#4c8c3a", pants: "#5a3a22", hair: "#2a1a10", cap: "#7aa832" }, "Der Wald hat mich stark gemacht!", [[14, 8], [5, 9]]);
    add("sana", "Wüstenläuferin Sana", "trainer", PLACES.wueste.x - 22, PLACES.wueste.z - 3, { shirt: "#e8a33a", pants: "#8a5a2a", hair: "#1c1c28", cap: "#fff0cc" }, "Hält dein Team die Hitze aus?", [[11, 11], [8, 12]]);
    add("juro", "Bergmönch Juro", "trainer", -9, -150, { shirt: "#d9662c", pants: "#d9662c", hair: "#dddddd", cap: "#8a3a1a" }, "Nur wer ruhig bleibt, erreicht den Gipfel.", [[9, 13], [10, 14], [8, 14]]);
    add("arena", "Arenaleiterin Yuki", "trainer", c.x, c.z - 25, { shirt: "#7a4ad9", pants: "#20203a", hair: "#4fd8e8", cap: "#e8b32c" }, "Ich bin Yuki. Zeig mir den Zusammenhalt deines Teams!", [[13, 15], [7, 16], [12, 17], [4, 18]]);
    add("waerter", "Leuchtturmwärter Ole", "talk", PLACES.leuchtturm.x - 3, PLACES.leuchtturm.z + 5, { shirt: "#f2c230", pants: "#2b3a55", hair: "#e8e8e8", cap: "#23406a" }, "Nachts sieht man mein Licht bis zum Glutberg. Bei Regen kommen die Zappel aus ihren Verstecken.");
  }

  private nearNpc(): Npc | null {
    return this.npcs.find((n) => Math.hypot(n.x - this.pos.x, n.z - this.pos.z) < 3) ?? null;
  }

  interact() {
    if (this.battle || this.dialog || !this.save.team.length) return;
    const npc = this.nearNpc();
    if (!npc) return;
    this.keys.clear();
    this.dialogNpc = npc;
    const close = { id: "close", label: "Tschüss" };
    const beaten = this.save.defeated.includes(npc.id);
    const options =
      npc.kind === "healer" ? [{ id: "heal", label: "Team heilen" }, close]
      : npc.kind === "shop" ? [{ id: "capsule", label: "5 Kapseln (100 Münzen)" }, { id: "potion", label: "Trank (50 Münzen)" }, close]
      : npc.kind === "trainer" ? [{ id: "duel", label: beaten ? "Revanche!" : "Duell annehmen" }, close]
      : [close];
    const badge = npc.id === "arena" && beaten ? " Du trägst bereits das Azur-Abzeichen." : "";
    this.dialog = { title: npc.name, text: npc.line + badge, options };
    this.emit();
  }

  choose(id: string) {
    const npc = this.dialogNpc;
    if (!npc || !this.dialog) return;
    const s = this.save;
    if (id === "close") this.dialog = null;
    else if (id === "heal") {
      heal(s.team);
      this.dialog = { title: npc.name, text: "Alle sind wieder putzmunter!", options: [{ id: "close", label: "Danke!" }] };
      this.persist();
    } else if (id === "capsule" || id === "potion") {
      const price = id === "capsule" ? 100 : 50;
      if (s.coins < price) this.dialog = { ...this.dialog, text: "Dafür reichen deine Münzen nicht." };
      else {
        s.coins -= price;
        if (id === "capsule") s.capsules += 5;
        else s.potions += 1;
        this.dialog = { ...this.dialog, text: `Gekauft! (${s.capsules} Kapseln, ${s.potions} Tränke, ${s.coins} Münzen)` };
        this.persist();
      }
    } else if (id === "duel") {
      this.dialog = null;
      if (s.team.every((p) => p.hp <= 0)) heal(s.team);
      this.startBattle(npc.team!.map(([sp, lv]) => create(sp, lv)), npc.name, null);
    }
    this.emit();
  }

  pickStarter(id: number) {
    if (this.save.team.length || !STARTERS.includes(id)) return;
    this.save.team.push(create(id, 6));
    this.save.seen.push(id);
    this.save.caught.push(id);
    this.cooldown = 4;
    this.persist();
    this.emit();
  }

  setLead(index: number) {
    const t = this.save.team;
    if (this.battle || !t[index]) return;
    [t[0], t[index]] = [t[index], t[0]];
    this.persist();
    this.emit();
  }

  swapBox(boxIndex: number) {
    const { team, box } = this.save;
    if (this.battle || !box[boxIndex]) return;
    if (team.length < 6) team.push(...box.splice(boxIndex, 1));
    else [team[5], box[boxIndex]] = [box[boxIndex], team[5]];
    this.persist();
    this.emit();
  }

  travel(id: PlaceId) {
    if (this.battle || !this.save.visited.includes(id)) return;
    const p = PLACES[id];
    this.teleport(p.x + 3, p.z + 8);
  }

  teleport(x: number, z: number) {
    this.pos.set(x, groundAt(x, z), z);
    this.clearWild();
    this.terrain.update(x, z, 9);
    this.sky.refresh();
    this.cooldown = 3;
    this.emit();
  }

  readonly uniforms = U;

  /** Nur für Tests und Screenshots. */
  setView(yaw: number, pitch: number, dist: number) {
    this.yaw = yaw;
    this.pitch = pitch;
    this.dist = dist;
  }

  /* ---------- Wilde Pocketlings ---------- */

  private clearWild() {
    this.wild.forEach((w) => this.scene.remove(w.model.root));
    this.wild = [];
  }

  private spawn(x: number, z: number, id: number, level: number) {
    const model = createPocketling(id);
    model.root.position.set(x, heightAt(x, z), z);
    this.scene.add(model.root);
    this.wild.push({ mon: create(id, level), model, tx: x, tz: z, wait: Math.random() * 3 });
  }

  private populate() {
    const g = PLACES.gebirge;
    if (!this.save.caught.includes(15) && Math.hypot(this.pos.x - g.x, this.pos.z - g.z) < 90 && !this.wild.some((w) => w.mon.species === 15))
      this.spawn(g.x, g.z - 12, 15, 25);
    this.wild = this.wild.filter((w) => {
      const far = Math.hypot(w.model.root.position.x - this.pos.x, w.model.root.position.z - this.pos.z) > 110;
      if (far) this.scene.remove(w.model.root);
      return !far;
    });
    for (let tries = 0; tries < 6 && this.wild.length < 14; tries++) {
      const a = Math.random() * Math.PI * 2;
      const r = 14 + Math.random() * 55;
      const x = this.pos.x + Math.sin(a) * r;
      const z = this.pos.z + Math.cos(a) * r;
      if (Math.abs(x) > WORLD_HALF || Math.abs(z) > WORLD_HALF || heightAt(x, z) < 0.8) continue;
      if (Math.hypot(x - PLACES.dorf.x, z - PLACES.dorf.z) < 55 || Math.hypot(x - PLACES.stadt.x, z - PLACES.stadt.z) < 65) continue;
      const biome = biomeAt(x, z);
      const pool = SPECIES.filter((s) => s.habitat.includes(biome) && s.id !== 15);
      if (biome === "wiese") pool.push(species(7), species(10), species(5));
      if (this.sky.weather === "regen") pool.push(...pool.filter((s) => s.rareWeather === "regen"), ...pool.filter((s) => s.type === "Wasser"));
      if (!pool.length) continue;
      const sp = pool[Math.floor(Math.random() * pool.length)];
      const level = Math.max(3, Math.min(18, Math.round(3 + Math.hypot(x - PLACES.dorf.x, z - PLACES.dorf.z) / 30 + Math.random() * 2 - 1)));
      this.spawn(x, z, sp.id, level);
    }
  }

  private updateWild(dt: number) {
    for (const w of this.wild) {
      const p = w.model.root.position;
      let moving = false;
      if ((w.wait -= dt) < 0 && w.mon.species !== 15) {
        const dx = w.tx - p.x;
        const dz = w.tz - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.3) {
          w.wait = 1 + Math.random() * 3;
          const a = Math.random() * 6.28;
          const nx = p.x + Math.sin(a) * 7;
          const nz = p.z + Math.cos(a) * 7;
          if (heightAt(nx, nz) > 0.8) [w.tx, w.tz] = [nx, nz];
        } else {
          p.x += (dx / d) * dt * 1.6;
          p.z += (dz / d) * dt * 1.6;
          w.model.root.rotation.y = Math.atan2(dx, dz);
          moving = true;
        }
      }
      p.y = heightAt(p.x, p.z);
      w.model.animate(this.time, moving);
      if (this.cooldown <= 0 && !this.dialog && this.save.team.some((m) => m.hp > 0) && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 1.5) {
        this.startBattle([w.mon], null, w);
        return;
      }
    }
  }

  /* ---------- Kampf ---------- */

  private startBattle(enemies: Pocketling[], trainer: string | null, from: Wild | null) {
    this.keys.clear();
    this.stick = { x: 0, y: 0 };
    const weather = this.sky.weather;
    this.battle = new Battle(this.save, enemies, trainer, weather);
    const dir = from
      ? from.model.root.position.clone().sub(this.pos).setY(0).normalize()
      : new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    const arena = findArena(this.pos.x, this.pos.z, Math.atan2(dir.x, dir.z), groundAt);
    this.pos.set(arena.x, groundAt(arena.x, arena.z), arena.z);
    dir.set(Math.sin(arena.angle), 0, Math.cos(arena.angle));
    this.battleDir.copy(dir);
    this.battleBase.copy(this.pos);
    this.heading = Math.atan2(dir.x, dir.z);
    if (from) {
      this.scene.remove(from.model.root);
      this.wild = this.wild.filter((w) => w !== from);
    }
    this.wild.forEach((w) => (w.model.root.visible = false));
    this.showMon("enemy", this.battle.enemy.species);
    this.showMon("ally", this.battle.player.species);
    const name = species(this.battle.enemy.species).name;
    this.battleView = {
      player: { ...this.battle.player }, enemy: { ...this.battle.enemy }, trainer, busy: false, mustSwitch: false,
      text: trainer ? `${trainer} schickt ${name}!` : `Ein wildes ${name} erscheint!`,
    };
    this.queue = [];
    this.emit();
  }

  private showMon(side: "ally" | "enemy", id: number) {
    const key = side === "ally" ? "allyModel" : "enemyModel";
    if (this[key]) this.scene.remove(this[key]!.root);
    const model = createPocketling(id);
    const at = this.battleBase.clone().addScaledVector(this.battleDir, side === "ally" ? 1.8 : 6.2);
    model.root.position.set(at.x, groundAt(at.x, at.z), at.z);
    const face = side === "ally" ? this.battleDir : this.battleDir.clone().negate();
    model.root.rotation.y = Math.atan2(face.x, face.z);
    model.root.userData.home = model.root.position.clone();
    this.scene.add(model.root);
    this[key] = model;
  }

  battleAction(action: Action) {
    if (!this.battle || this.queue.length || this.battleView?.busy || this.battle.outcome) return;
    const events = this.battle.act(action);
    if (!events.length) return;
    this.queue = events;
    this.queueTimer = 0;
    this.battleView!.busy = true;
    this.emit();
  }

  private updateBattle(dt: number) {
    const b = this.battle!;
    // Meldungen laufen nach Echtzeit, damit schwache Geräte nicht ausgebremst werden
    if (this.battleView!.busy && (this.queueTimer -= this.realDt) <= 0) {
      const e = this.queue.shift();
      if (e) {
        this.queueTimer = 1.05;
        this.battleView = { ...this.battleView!, player: e.player, enemy: e.enemy, text: e.text };
        if (e.fx) this.fx = { kind: e.fx, t: 0 };
        if (e.fx === "swapPlayer") this.showMon("ally", e.player.species);
        if (e.fx === "swapEnemy") this.showMon("enemy", e.enemy.species);
        this.emit();
      } else if (b.outcome) {
        this.endBattle();
        return;
      } else {
        this.battleView = { ...this.battleView!, busy: false, mustSwitch: b.mustSwitch, text: b.mustSwitch ? "Wähle das nächste Pocketling." : "Was soll als Nächstes passieren?" };
        this.emit();
      }
    }
    this.animateBattle(dt);
  }

  private animateBattle(dt: number) {
    const ally = this.allyModel!;
    const enemy = this.enemyModel!;
    for (const m of [ally, enemy]) {
      m.animate(this.time, false);
      const home = m.root.userData.home as THREE.Vector3;
      m.root.position.x = home.x;
      m.root.position.z = home.z;
    }
    const fx = this.fx;
    if (!fx) return;
    fx.t += dt;
    const k = Math.min(1, fx.t / 0.55);
    const lunge = Math.sin(k * Math.PI);
    if (fx.kind === "playerAttack") ally.root.position.addScaledVector(this.battleDir, lunge * 3);
    if (fx.kind === "enemyAttack") enemy.root.position.addScaledVector(this.battleDir, -lunge * 3);
    if (fx.kind === "heal") ally.root.position.y = (ally.root.userData.home as THREE.Vector3).y + lunge * 0.7;
    if (fx.kind === "faintPlayer") ally.root.scale.setScalar(Math.max(0.01, 1 - k));
    if (fx.kind === "faintEnemy") enemy.root.scale.setScalar(Math.max(0.01, 1 - k));
    if (fx.kind === "capsule") {
      this.ball.visible = true;
      const from = this.pos.clone().setY(this.pos.y + 1.3);
      const to = enemy.root.position.clone().setY(enemy.root.position.y + 0.6);
      this.ball.position.lerpVectors(from, to, k).setY(THREE.MathUtils.lerp(from.y, to.y, k) + lunge * 2.5);
      this.ball.rotation.x += dt * 12;
      enemy.root.scale.setScalar(k > 0.85 ? 0.05 : 1);
    }
    if (fx.kind === "breakout") {
      this.ball.visible = false;
      enemy.root.scale.setScalar(k);
    }
    if (fx.kind === "caught") this.ball.rotation.z = Math.sin(fx.t * 14) * 0.5;
  }

  private endBattle() {
    const b = this.battle!;
    if (b.outcome === "won" && b.trainer) {
      const npc = this.npcs.find((n) => n.name === b.trainer);
      if (npc && !this.save.defeated.includes(npc.id)) this.save.defeated.push(npc.id);
    }
    this.battle = null;
    this.battleView = null;
    this.fx = null;
    this.ball.visible = false;
    this.scene.remove(this.allyModel!.root, this.enemyModel!.root);
    this.allyModel = this.enemyModel = null;
    this.wild.forEach((w) => (w.model.root.visible = true));
    this.cooldown = 4;
    if (b.outcome === "lost") {
      heal(this.save.team);
      this.teleport(PLACES.dorf.x - 14, PLACES.dorf.z - 1);
      this.dialogNpc = this.npcs[0];
      this.dialog = { title: "Heilerin Momo", text: "Zum Glück hat man dich hergebracht. Dein Team ist wieder fit.", options: [{ id: "close", label: "Danke!" }] };
    }
    this.persist();
    this.emit();
  }

  /* ---------- Schleife ---------- */

  private persist() {
    this.save.pos = { x: this.pos.x, z: this.pos.z };
    this.onSave(this.save);
    this.dirty = false;
  }

  private movePlayer(dt: number) {
    const k = this.keys;
    if (k.has("KeyQ")) this.yaw += dt * 1.8;
    if (k.has("KeyR")) this.yaw -= dt * 1.8;
    let fwd = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0) - this.stick.y;
    let side = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0) + this.stick.x;
    const len = Math.hypot(fwd, side);
    if (len < 0.15 || this.dialog || !this.save.team.length) return false;
    fwd /= Math.max(1, len);
    side /= Math.max(1, len);
    const speed = k.has("ShiftLeft") || k.has("ShiftRight") ? 13 : 6.5;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const dx = (-sin * fwd + cos * side) * speed * dt;
    const dz = (-cos * fwd - sin * side) * speed * dt;
    let x = this.pos.x + dx;
    let z = this.pos.z + dz;
    for (const c of this.colliders) {
      const ox = x - c.x;
      const oz = z - c.z;
      const min = c.r + 0.35;
      if (Math.abs(ox) > min || Math.abs(oz) > min) continue;
      const d = Math.hypot(ox, oz);
      if (d < min && d > 0.001) {
        x = c.x + (ox / d) * min;
        z = c.z + (oz / d) * min;
      }
    }
    const h = groundAt(x, z);
    if (h > -0.7 && Math.abs(x) < 400 && Math.abs(z) < 400) this.pos.set(x, h, z);
    this.heading = Math.atan2(dx, dz);
    this.dirty = true;
    return true;
  }

  private frame(now: number) {
    const dt = Math.min(0.1, (now - this.last) / 1000 || 0.016);
    this.fps = this.fps * 0.95 + (1000 / Math.max(1, now - this.last)) * 0.05;
    this.realDt = this.last ? Math.min(1, (now - this.last) / 1000) : 0.016;
    this.last = now;
    this.time += dt;
    this.cooldown -= dt;

    let moving = false;
    if (this.battle) this.updateBattle(dt);
    else {
      moving = this.movePlayer(dt);
      if ((this.spawnTimer -= dt) < 0) {
        this.spawnTimer = 1.5;
        this.populate();
        for (const [id, p] of Object.entries(PLACES))
          if (!this.save.visited.includes(id) && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 45) {
            this.save.visited.push(id);
            this.persist();
          }
        if (this.dirty && Math.floor(this.time) % 10 < 2) this.persist();
      }
      this.updateWild(dt);
    }

    this.player.root.position.copy(this.pos);
    this.player.root.rotation.y = this.heading;
    this.player.animate(this.time, moving);
    for (const n of this.npcs) {
      n.model.animate(this.time + n.x, false);
      const dx = this.pos.x - n.x;
      const dz = this.pos.z - n.z;
      if (dx * dx + dz * dz < 100) n.model.root.rotation.y = Math.atan2(dx, dz);
    }

    this.updateCamera(dt);
    this.terrain.update(this.pos.x, this.pos.z);
    this.grass.update(this.pos.x, this.pos.z);
    this.structures.update();
    const biome = biomeAt(this.pos.x, this.pos.z);
    const exposure = this.sky.update(dt, this.pos, this.camera, biome === "wueste" || biome === "vulkan" ? 1 : 0);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(this.renderer.toneMappingExposure, exposure, 0.05);

    const sun = this.camera.position.clone().addScaledVector(U.sunDir.value, 1000).project(this.camera);
    const facing = this.camera.getWorldDirection(new THREE.Vector3()).dot(U.sunDir.value);
    const strength = facing > 0 ? facing * (1 - U.night.value) * (1 - U.cloudCover.value * 0.8) : 0;
    sunScreen.value.set(sun.x * 0.5 + 0.5, 0.5 - sun.y * 0.5, strength);

    this.pipeline.render();
    if ((this.emitTimer -= dt) < 0) {
      this.emitTimer = 0.25;
      this.emit();
    }
  }

  /** Zieht die Kamera heran, wenn Baumkronen oder Gelände die Sicht versperren. */
  private avoidOcclusion(target: THREE.Vector3, want: THREE.Vector3) {
    const offset = want.clone().sub(target);
    const length = offset.length();
    const near = this.colliders.filter((c) => c.tall && Math.hypot(c.x - this.pos.x, c.z - this.pos.z) < length + 4);
    const p = new THREE.Vector3();
    for (let d = 3; d <= length; d += 0.7) {
      p.copy(target).addScaledVector(offset, d / length);
      const blocked =
        p.y < groundAt(p.x, p.z) + 0.3 ||
        near.some((c) => Math.hypot(p.x - c.x, p.z - c.z) < c.r * 4.5 && p.y - heightAt(c.x, c.z) < 8);
      if (blocked) {
        want.copy(target).addScaledVector(offset, Math.max(3, d - 0.8) / length);
        return;
      }
    }
  }

  private updateCamera(dt: number) {
    const target = this.pos.clone().setY(this.pos.y + 1.5);
    const want = new THREE.Vector3();
    if (this.battle) {
      const side = new THREE.Vector3(-this.battleDir.z, 0, this.battleDir.x);
      target.addScaledVector(this.battleDir, 3.6).setY(this.pos.y + 0.7);
      want.copy(this.battleBase).addScaledVector(this.battleDir, -2.2).addScaledVector(side, 6).setY(this.pos.y + 3.8);
      focusDistance.value = want.distanceTo(target);
    } else {
      const c = Math.cos(this.pitch);
      want.set(Math.sin(this.yaw) * c, Math.sin(this.pitch), Math.cos(this.yaw) * c).multiplyScalar(this.dist).add(target);
      focusDistance.value = this.dist;
    }
    if (!this.battle) this.avoidOcclusion(target, want);
    want.y = Math.max(want.y, groundAt(want.x, want.z) + 0.6, 0.6);
    if (this.camera.position.distanceTo(want) > 30) this.camera.position.copy(want);
    else this.camera.position.lerp(want, 1 - Math.exp(-dt * 9));
    this.camera.lookAt(target);
  }

  private emit() {
    if (!this.sky) return;
    const biome = biomeAt(this.pos.x, this.pos.z);
    const near = Object.values(PLACES).find((p) => Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 45);
    const npc = !this.battle && !this.dialog ? this.nearNpc() : null;
    this.onChange({
      save: structuredClone(this.save),
      time: this.sky.time,
      season: this.sky.season,
      weather: this.sky.weather,
      biome,
      place: near?.name ?? BIOME_NAMES[biome],
      prompt: npc ? `E – mit ${npc.name} sprechen` : null,
      dialog: this.dialog,
      battle: this.battleView,
      needStarter: this.save.team.length === 0,
      pos: { x: this.pos.x, z: this.pos.z, heading: this.heading },
      fps: Math.round(this.fps),
      backend: this.webgpu ? "WebGPU" : "WebGL2",
    });
  }

  dispose() {
    this.disposed = true;
    this.cleanup.forEach((fn) => fn());
    if (this.renderer) {
      this.renderer.setAnimationLoop(null);
      this.pipeline?.dispose();
      this.renderer.dispose();
    }
  }
}
