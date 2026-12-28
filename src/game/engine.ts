/** Spielschleife, Welt-Aufbau, Steuerung, NPCs und wilde Pocketlings. */
import * as THREE from "three/webgpu";
import { initAudio, audioState, disposeAudio, setRain, sfx } from "./audio";
import { Battle } from "./battle";
import { ITEMS, SPECIES, STARTERS, TRAINERS, species, type ItemId, type Trainer } from "./data";
import { createMon, evolve, healAll, loadSave, monName, newSave, registerCatch, useItem, writeSave, type Save } from "./logic";
import { animateRig, buildCreature, buildHuman, type Rig } from "./models";
import { POST_KEYS, loadSettings, storeSettings, type Settings } from "./settings";
import { Store, type Menu } from "./store";
import { Pipeline } from "./render/pipeline";
import { U } from "./render/uniforms";
import { addCircle, groundAt, insideBuilding, resetColliders, resolve } from "./world/collision";
import { Environment, type Weather } from "./world/environment";
import { BIOME_NAMES, HALF, LAKE, POIS, bakeFields, biomeAt, heightAt, slopeAt } from "./world/map";
import { createStructures, type Spot } from "./world/structures";
import { Terrain, makeFieldTextures, terrainMaterial } from "./world/terrain";
import { bakeTextures } from "./world/textures";
import { Vegetation, createGrass, vegetationMaterial } from "./world/vegetation";
import { createWater } from "./world/water";

interface Npc {
  id: string;
  name: string;
  rig: Rig;
  x: number;
  z: number;
  lines: string[];
  trainer?: Trainer;
  role?: "nurse" | "shop" | "prof";
}
export interface Wild {
  sp: number;
  lvl: number;
  rig: Rig;
  home: THREE.Vector2;
  target: THREE.Vector2;
  wait: number;
}

const VILLAGERS: [string, number, number, number, string[]][] = [
  ["Opa Haru", -5, 10, 0x8b7355, ["Schau dir die Kirschblüten an. Jede Jahreszeit hat hier ihren eigenen Zauber.", "Nachts kommen andere Pocketlings heraus, sagt man."]],
  ["Lina", 14, 4, 0xec4899, ["Die vier Arenen findest du im Flüsterwald, in Azurin, am Glutberg und in Wolkenrast.", "Drück M für die Karte. Entdeckte Orte kannst du direkt ansteuern."]],
  ["Fischer Jun", 48, 506, 0x0ea5e9, ["Bei Regen beißen die Wasser-Pocketlings besonders gern.", "Ihre Attacken sind dann auch stärker."]],
  ["Forscherin Ida", 448, 292, 0xf97316, ["Sandur graben sich durch die Dünen. Halt die Augen offen!", "Wasser ist gegen Stein sehr effektiv."]],
  ["Wärter Sora", -420, 578, 0x1d4ed8, ["Von hier sieht man abends, wie der Leuchtturm sein Licht über das Meer schickt.", "Hier, nimm das. Für gute Zuhörer."]],
];

export class Engine {
  store = new Store();
  save: Save = newSave();
  settings: Settings = loadSettings();
  renderer!: THREE.WebGPURenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(55, 1, 0.3, 2600);
  pipeline!: Pipeline;
  env!: Environment;
  spots: Spot[] = [];
  player!: Rig;
  wild: Wild[] = [];
  npcs: Npc[] = [];
  battle: Battle | null = null;
  pos = new THREE.Vector3(6, 6, 8);

  private terrain!: Terrain;
  private veg!: Vegetation;
  private water!: ReturnType<typeof createWater>;
  private beams!: THREE.Group;
  private grass: THREE.Object3D[] = [];
  private follower: { rig: Rig; sp: number; pos: THREE.Vector3 } | null = null;
  private keys = new Set<string>();
  private yaw = Math.PI;
  private pitch = 0.32;
  private dist = 9;
  private heading = 0;
  private vy = 0;
  private air = 0;
  private speed = 0;
  private stick = new THREE.Vector2();
  private t = 0;
  private hudTimer = 0;
  private spawnTimer = 0;
  private grace = 3;
  private autosave = 30;
  private stepDist = 0;
  private dialogDone: (() => void) | null = null;
  private frames = 0;
  private fpsTime = 0;
  private fps = 0;
  private disposed = false;
  private cleanup: (() => void)[] = [];
  private toastId = 0;
  private lastTime = 0;

  async init(container: HTMLElement) {
    const s = this.settings;
    const progress = (p: number, text: string) => this.store.set({ progress: p, loadingText: text });
    progress(0.02, "Initialisiere Grafik …");

    const renderer = new THREE.WebGPURenderer({ antialias: false, forceWebGL: s.forceWebGL, powerPreference: "high-performance" });
    await renderer.init();
    if (this.disposed) return renderer.dispose();
    this.renderer = renderer;
    const gpu = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend;
    this.store.set({ backend: gpu ? "WebGPU" : "WebGL2" });
    renderer.shadowMap.enabled = s.shadows > 0;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * s.renderScale);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.className = "block h-full w-full touch-none";
    container.appendChild(renderer.domElement);
    this.camera.aspect = container.clientWidth / Math.max(container.clientHeight, 1);
    this.camera.fov = s.fov;
    this.camera.updateProjectionMatrix();

    resetColliders();
    const fields = await bakeFields((p) => progress(0.05 + p * 0.35, "Forme Berge, Täler und Küsten …"));
    const tex = await bakeTextures(s.textureSize, s.anisotropy, (p) => progress(0.4 + p * 0.25, "Male PBR-Texturen …"));
    const ft = makeFieldTextures(fields);

    progress(0.68, "Baue Terrain und Gewässer …");
    await this.yield();
    this.terrain = new Terrain(terrainMaterial(tex, ft, s.parallax));
    this.water = createWater(tex, ft, s.planarReflections);
    this.scene.add(this.terrain.group, this.water.mesh);
    if (this.water.mirror) this.scene.add(this.water.mirror);

    progress(0.76, "Errichte Dörfer und Städte …");
    await this.yield();
    const structures = createStructures();
    this.spots = structures.spots;
    this.beams = structures.beams;
    this.scene.add(structures.group);

    progress(0.84, "Pflanze Wälder und Wiesen …");
    await this.yield();
    this.veg = new Vegetation(vegetationMaterial(), s.treeDensity);
    this.scene.add(this.veg.group);
    if (s.grass > 0) {
      this.grass = [createGrass(ft, s.grass, false), createGrass(ft, Math.round(s.grass / 22), true)];
      this.scene.add(...this.grass);
    }

    progress(0.92, "Rufe Wetter und Bewohner …");
    await this.yield();
    this.env = new Environment(renderer, this.scene, s.shadows);
    this.scene.fog = null;

    this.player = buildHuman({ shirt: 0x2563eb, hair: 0x4a2c1d, cap: 0xef4444 });
    this.scene.add(this.player.root);
    this.spawnNpcs();

    this.pipeline = new Pipeline(renderer, this.scene, this.camera, s);
    this.pipeline.uSaturation.value = s.saturation;
    audioState.music = s.music;
    audioState.sound = s.sound;

    this.bindInput(container);
    const existing = loadSave();
    this.pos.set(this.save.pos[0], 0, this.save.pos[1]);
    this.pos.y = groundAt(this.pos.x, this.pos.z);
    this.env.update(0, this.pos, true);
    this.terrain.update(this.pos.x, this.pos.z, s.detail, 40);

    progress(1, "Fertig");
    renderer.setAnimationLoop((time: number) => this.frame(time));
    this.store.set({ screen: "title", hasSave: !!existing });
  }

  private yield() {
    return new Promise((r) => setTimeout(r, 20));
  }

  dispose() {
    this.disposed = true;
    this.cleanup.forEach((c) => c());
    disposeAudio();
    if (this.renderer) {
      void this.renderer.setAnimationLoop(null);
      this.renderer.domElement.remove();
      this.renderer.dispose();
    }
  }

  /* ---------- Start / Speichern ---------- */
  start(load: boolean) {
    initAudio();
    this.save = (load && loadSave()) || newSave();
    this.pos.set(this.save.pos[0], 0, this.save.pos[1]);
    this.pos.y = groundAt(this.pos.x, this.pos.z);
    this.env.hour = this.save.hour;
    this.env.day = this.save.day;
    this.env.update(0, this.pos, true);
    this.yaw = load ? this.yaw : 0;
    this.heading = Math.PI;
    this.wild.forEach((w) => this.scene.remove(w.rig.root));
    this.wild = [];
    this.grace = 3;
    this.store.set({ screen: "play", menu: null, battle: null, dialog: null });
    this.store.bump();
    if (!this.save.party.length)
      this.say("Professorin Linde", [
        "Willkommen in Blütenhain! Diese Insel ist voller Pocketlings.",
        "Bevor du losziehst, brauchst du einen Partner. Wähle einen von diesen drei!",
      ], () => this.openMenu("starter"));
  }

  chooseStarter(id: number) {
    if (this.save.party.length || !STARTERS.includes(id)) return;
    registerCatch(this.save, createMon(id, 6));
    this.openMenu(null);
    sfx("catch");
    this.say("Professorin Linde", [
      `${species(id).name} – eine tolle Wahl!`,
      "Lauf mit WASD, renne mit Shift, springe mit Leertaste und sprich mit E.",
      "Wilde Pocketlings laufen frei herum. Berühre eines, um zu kämpfen. M öffnet die Karte, Esc das Menü.",
    ]);
    this.persist();
  }

  persist(toast = false) {
    if (!this.save.party.length) return;
    this.save.pos = [this.pos.x, this.pos.z];
    this.save.hour = this.env.hour;
    this.save.day = this.env.day;
    const ok = writeSave(this.save);
    if (toast) this.toast(ok ? "Spiel gespeichert." : "Speichern nicht möglich (Browser blockiert Speicher).");
  }

  toast(text: string) {
    const id = ++this.toastId;
    this.store.set({ toast: { text, id } });
    setTimeout(() => this.store.state.toast?.id === id && this.store.set({ toast: null }), 3500);
  }

  /* ---------- Dialoge / Menues ---------- */
  say(name: string, lines: string[], done?: () => void) {
    this.dialogDone = done ?? null;
    this.keys.clear();
    this.store.set({ dialog: { name, lines, index: 0 }, prompt: null });
  }
  advance() {
    const d = this.store.state.dialog;
    if (!d) return;
    sfx("select");
    if (d.index < d.lines.length - 1) this.store.set({ dialog: { ...d, index: d.index + 1 } });
    else {
      this.store.set({ dialog: null });
      const done = this.dialogDone;
      this.dialogDone = null;
      done?.();
    }
  }
  openMenu(menu: Menu) {
    this.keys.clear();
    this.stick.set(0, 0);
    if (this.store.state.menu === "starter" && menu !== null) return;
    this.store.set({ menu });
  }

  /* ---------- Menue-Aktionen ---------- */
  buy(item: ItemId) {
    const price = ITEMS[item].price;
    if (this.save.money < price) return this.toast("Nicht genug Geld.");
    this.save.money -= price;
    this.save.bag[item]++;
    sfx("select");
    this.store.bump();
  }
  useOnMon(item: ItemId, index: number) {
    const m = this.save.party[index];
    if (!m || this.save.bag[item] <= 0) return;
    const msg = useItem(m, item);
    if (!msg) return this.toast("Das hätte keine Wirkung.");
    this.save.bag[item]--;
    sfx("heal");
    this.toast(msg);
    this.store.bump();
  }
  setLead(index: number) {
    const [m] = this.save.party.splice(index, 1);
    this.save.party.unshift(m);
    this.store.bump();
  }
  swapBox(boxIndex: number) {
    const m = this.save.box[boxIndex];
    if (this.save.party.length < 6) this.save.party.push(...this.save.box.splice(boxIndex, 1));
    else this.save.box[boxIndex] = this.save.party.splice(5, 1, m)[0];
    this.store.bump();
  }
  travel(id: string) {
    const p = POIS.find((x) => x.id === id);
    if (!p || !this.save.discovered.includes(id) || this.battle) return;
    const off: Record<string, [number, number]> = { leuchtturm: [12, -10] };
    const [ox, oz] = off[id] ?? [6, 8];
    this.pos.set(p.x + ox, 0, p.z + oz);
    this.pos.y = groundAt(this.pos.x, this.pos.z);
    this.wild.forEach((w) => this.scene.remove(w.rig.root));
    this.wild = [];
    this.follower?.pos.copy(this.pos);
    this.grace = 3;
    this.terrain.update(this.pos.x, this.pos.z, this.settings.detail, 12);
    this.openMenu(null);
  }
  setWeather(w: Weather | null) {
    this.env.weatherOverride = w;
    this.store.bump();
  }
  setSeason(i: number) {
    this.env.seasonOverride = i;
    this.store.bump();
  }
  setHour(h: number) {
    this.env.hour = h;
    this.env.update(0, this.pos, true);
    this.store.bump();
  }

  applySettings(patch: Partial<Settings>) {
    this.settings = { ...this.settings, ...patch };
    const s = this.settings;
    storeSettings(s);
    audioState.music = s.music;
    audioState.sound = s.sound;
    this.renderer.toneMappingExposure = s.exposure;
    this.pipeline.uSaturation.value = s.saturation;
    this.camera.fov = s.fov;
    this.camera.updateProjectionMatrix();
    if ("renderScale" in patch) {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * s.renderScale);
      this.onResize();
    }
    if (POST_KEYS.some((k) => k in patch)) this.pipeline.build(s);
    this.store.bump();
  }

  /* ---------- Eingabe ---------- */
  private onResize = () => {
    const el = this.renderer.domElement.parentElement;
    if (!el) return;
    this.renderer.setSize(el.clientWidth, el.clientHeight);
    this.camera.aspect = el.clientWidth / Math.max(el.clientHeight, 1);
    this.camera.updateProjectionMatrix();
  };

  private bindInput(container: HTMLElement) {
    const on = <K extends keyof WindowEventMap>(k: K, f: (e: WindowEventMap[K]) => void, opt?: AddEventListenerOptions) => {
      window.addEventListener(k, f, opt);
      this.cleanup.push(() => window.removeEventListener(k, f, opt));
    };
    on("resize", this.onResize);
    on("beforeunload", () => this.store.state.screen === "play" && !this.battle && this.persist());
    on("blur", () => this.keys.clear());
    on("keydown", (e) => {
      if (this.store.state.screen !== "play") return;
      const k = e.code;
      if (k === "Space" || k.startsWith("Arrow") || k === "Tab") e.preventDefault();
      const st = this.store.state;
      if (st.dialog) {
        if (!e.repeat && (k === "KeyE" || k === "Space" || k === "Enter")) this.advance();
        return;
      }
      if (this.battle) return;
      if (st.menu) {
        if (k === "Escape" && st.menu !== "starter") this.openMenu(null);
        if (k === "KeyM" && st.menu === "map") this.openMenu(null);
        return;
      }
      if (k === "Escape") this.openMenu("pause");
      else if (k === "KeyM") this.openMenu("map");
      else if (k === "KeyT") this.openMenu("team");
      else if (k === "KeyI") this.openMenu("bag");
      else if (k === "KeyP") this.openMenu("dex");
      else if (k === "KeyE" && !e.repeat) this.interact();
      else this.keys.add(k);
    });
    on("keyup", (e) => this.keys.delete(e.code));

    const pointers = new Map<number, { x: number; y: number; sx: number; sy: number; move: boolean }>();
    const down = (e: PointerEvent) => {
      if (this.store.state.screen !== "play") return;
      const move = e.pointerType === "touch" && e.clientX < window.innerWidth * 0.45;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, move });
    };
    container.addEventListener("pointerdown", down);
    this.cleanup.push(() => container.removeEventListener("pointerdown", down));
    on("pointermove", (e) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      if (p.move) this.stick.set((e.clientX - p.sx) / 60, (e.clientY - p.sy) / 60).clampLength(0, 1.3);
      else {
        this.yaw -= (e.clientX - p.x) * 0.006;
        this.pitch = THREE.MathUtils.clamp(this.pitch + (e.clientY - p.y) * 0.004, -0.08, 1.25);
      }
      p.x = e.clientX;
      p.y = e.clientY;
    });
    const up = (e: PointerEvent) => {
      if (pointers.get(e.pointerId)?.move) this.stick.set(0, 0);
      pointers.delete(e.pointerId);
    };
    on("pointerup", up);
    on("pointercancel", up);
    const wheel = (e: WheelEvent) => {
      this.dist = THREE.MathUtils.clamp(this.dist * (1 + Math.sign(e.deltaY) * 0.1), 3.5, 28);
    };
    container.addEventListener("wheel", wheel, { passive: true });
    this.cleanup.push(() => container.removeEventListener("wheel", wheel));
  }

  /* ---------- NPCs ---------- */
  private addNpc(n: Omit<Npc, "rig">, look: Parameters<typeof buildHuman>[0]) {
    const rig = buildHuman(look);
    rig.root.position.set(n.x, groundAt(n.x, n.z), n.z);
    this.scene.add(rig.root);
    addCircle(n.x, n.z, 0.5);
    this.npcs.push({ ...n, rig });
  }
  private spawnNpcs() {
    for (const t of TRAINERS)
      this.addNpc({ id: t.id, name: t.name, x: t.x, z: t.z, lines: [t.intro], trainer: t }, { shirt: t.color, hair: t.badge ? 0x2d2a55 : 0x7c4a1e, coat: !!t.badge, cap: t.badge ? undefined : 0xfacc15 });
    for (const [name, x, z, shirt, lines] of VILLAGERS) this.addNpc({ id: name, name, x, z, lines }, { shirt, hair: shirt === 0x8b7355 ? 0xe5e7eb : 0x3f2413 });
    for (const s of this.spots) {
      if (s.kind === "heal") this.addNpc({ id: s.id, name: "Heilerin Momo", x: s.x, z: s.z, lines: [], role: "nurse" }, { shirt: 0xff8fc7, hair: 0xd9467a, coat: true });
      if (s.kind === "shop") this.addNpc({ id: s.id, name: "Händler Bo", x: s.x, z: s.z, lines: [], role: "shop" }, { shirt: 0x0f766e, hair: 0x1f2937, cap: 0x1d4ed8 });
      if (s.kind === "lab") this.addNpc({ id: s.id, name: "Professorin Linde", x: s.x, z: s.z, lines: [], role: "prof" }, { shirt: 0xf8fafc, hair: 0x6b3fa0, coat: true });
    }
  }

  private nearest(): { label: string; run: () => void } | null {
    for (const n of this.npcs) if (Math.hypot(n.x - this.pos.x, n.z - this.pos.z) < 3.2) return { label: `Mit ${n.name} sprechen`, run: () => this.talk(n) };
    for (const s of this.spots)
      if (s.kind === "sign" && Math.hypot(s.x - this.pos.x, s.z - this.pos.z) < 3) return { label: "Schild lesen", run: () => this.say("Wegweiser", [s.label]) };
    const w = this.wild.find((w) => w.rig.root.position.distanceTo(this.pos) < 4.5);
    if (w) return { label: `${species(w.sp).name} herausfordern`, run: () => this.startWild(w) };
    return null;
  }

  interact() {
    if (this.battle || this.store.state.menu || this.store.state.dialog) return;
    this.nearest()?.run();
  }

  private talk(n: Npc) {
    n.rig.root.rotation.y = Math.atan2(this.pos.x - n.x, this.pos.z - n.z);
    if (n.role === "nurse") {
      this.say(n.name, ["Willkommen im Heilhaus! Ich kümmere mich um dein Team."], () => {
        healAll(this.save);
        this.save.heal = [n.x, n.z + 2];
        sfx("heal");
        this.persist();
        this.toast("Dein Team ist wieder topfit.");
        this.store.bump();
      });
    } else if (n.role === "shop") this.say(n.name, ["Kugeln, Tränke, alles frisch!"], () => this.openMenu("shop"));
    else if (n.role === "prof") {
      const c = this.save.caught.length;
      const gift = c >= 8 && !this.save.beaten.includes("gift-prof");
      this.say(n.name, [
        `Du hast ${c} von ${SPECIES.length} Arten gefangen und ${this.save.badges.length} von 4 Orden.`,
        gift ? "Beeindruckend! Hier sind fünf Superkugeln." : "Fange mindestens 8 Arten, dann habe ich ein Geschenk für dich.",
      ], () => {
        if (!gift) return;
        this.save.beaten.push("gift-prof");
        this.save.bag.superkugel += 5;
        this.store.bump();
      });
    } else if (n.trainer) this.challenge(n);
    else
      this.say(n.name, n.lines, () => {
        if (n.id === "Wärter Sora" && !this.save.beaten.includes("gift-sora")) {
          this.save.beaten.push("gift-sora");
          this.save.bag.supertrank += 3;
          this.toast("3× Supertrank erhalten!");
          this.store.bump();
        }
      });
  }

  private challenge(n: Npc) {
    const t = n.trainer!;
    if (this.save.beaten.includes(t.id)) return this.say(t.name, [t.win]);
    if (!this.save.party.some((m) => m.hp > 0)) return this.say(t.name, ["Heile erst dein Team!"]);
    this.say(t.name, [t.intro], () => {
      const dir = new THREE.Vector3(t.x - this.pos.x, 0, t.z - this.pos.z).normalize();
      this.battle = new Battle(this, t.team.map(([sp, l]) => createMon(sp, l)), dir, t);
      void this.battle.run();
    });
  }

  startWild(w: Wild) {
    if (this.battle || !this.save.party.some((m) => m.hp > 0)) return;
    const p = w.rig.root.position;
    const dir = new THREE.Vector3(p.x - this.pos.x, 0, p.z - this.pos.z).normalize();
    this.scene.remove(w.rig.root);
    this.wild = this.wild.filter((x) => x !== w);
    this.battle = new Battle(this, [createMon(w.sp, w.lvl)], dir);
    void this.battle.run();
  }

  endBattle(lost: boolean) {
    this.battle = null;
    this.grace = 4;
    audioState.battle = false;
    this.store.set({ battle: null });
    this.store.bump();
    if (lost) {
      healAll(this.save);
      this.pos.set(this.save.heal[0], 0, this.save.heal[1]);
      this.pos.y = groundAt(this.pos.x, this.pos.z);
      this.say("Heilerin Momo", ["Du bist zurück! Keine Sorge, dein Team ist wieder gesund."]);
    }
    this.persist();
  }

  evolveNow(uid: string, into: number) {
    const m = this.save.party.find((x) => x.uid === uid);
    if (!m) return "";
    const old = monName(m);
    evolve(m, into);
    if (!this.save.caught.includes(into)) this.save.caught.push(into);
    if (!this.save.seen.includes(into)) this.save.seen.push(into);
    return `${old} hat sich zu ${species(into).name} entwickelt!`;
  }

  /* ---------- Wilde Pocketlings ---------- */
  private levelAt(x: number, z: number) {
    const d = Math.hypot(x, z);
    return Math.max(2, Math.min(30, Math.round(2 + d / 30 + Math.random() * 3)));
  }

  private trySpawn() {
    if (this.wild.length >= 14) return;
    const a = Math.random() * Math.PI * 2;
    const d = 18 + Math.random() * 55;
    const x = this.pos.x + Math.cos(a) * d;
    const z = this.pos.z + Math.sin(a) * d;
    if (Math.abs(x) > HALF - 20 || Math.abs(z) > HALF - 20) return;
    const h = heightAt(x, z);
    if (h < 0.5 || slopeAt(x, z) > 0.7) return;
    if (POIS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r * 0.85)) return;
    let biome = biomeAt(x, z);
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 30) biome = "kueste";
    const night = this.env.isNight;
    const pool = SPECIES.filter((s) => s.biomes.includes(biome) && (!s.night || night));
    if (!pool.length) return;
    const boost = (t: string) => (this.env.weather === "regen" && (t === "Wasser" || t === "Elektro") ? 2.5 : 1);
    let r = Math.random() * pool.reduce((n, s) => n + s.rarity * boost(s.type), 0);
    const sp = pool.find((s) => (r -= s.rarity * boost(s.type)) <= 0) ?? pool[0];
    this.addWild(sp.id, this.levelAt(x, z), x, z);
  }

  addWild(sp: number, lvl: number, x: number, z: number) {
    const rig = buildCreature(sp);
    rig.root.position.set(x, groundAt(x, z), z);
    rig.root.rotation.y = Math.random() * 6;
    this.scene.add(rig.root);
    this.wild.push({ sp, lvl, rig, home: new THREE.Vector2(x, z), target: new THREE.Vector2(x, z), wait: Math.random() * 3 });
  }

  private updateWild(dt: number) {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 0.35;
      this.trySpawn();
    }
    for (let i = this.wild.length - 1; i >= 0; i--) {
      const w = this.wild[i];
      const p = w.rig.root.position;
      const dp = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
      if (dp > 100) {
        this.scene.remove(w.rig.root);
        this.wild.splice(i, 1);
        continue;
      }
      let speed = 0;
      const dx = w.target.x - p.x;
      const dz = w.target.y - p.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.4) {
        w.wait -= dt;
        if (w.wait <= 0) {
          w.wait = 1 + Math.random() * 4;
          const nx = w.home.x + (Math.random() - 0.5) * 16;
          const nz = w.home.y + (Math.random() - 0.5) * 16;
          if (heightAt(nx, nz) > 0.5) w.target.set(nx, nz);
        }
      } else {
        speed = 1.6;
        p.x += (dx / d) * speed * dt;
        p.z += (dz / d) * speed * dt;
        resolve(p, 0.5);
        const want = Math.atan2(dx, dz);
        w.rig.root.rotation.y += Math.atan2(Math.sin(want - w.rig.root.rotation.y), Math.cos(want - w.rig.root.rotation.y)) * Math.min(1, dt * 6);
      }
      p.y = groundAt(p.x, p.z);
      w.rig.root.visible = dp < 90;
      animateRig(w.rig, this.t + i, speed);
      if (dp < 1.5 && this.grace <= 0 && this.save.party.some((m) => m.hp > 0)) {
        this.startWild(w);
        break;
      }
    }
  }

  private updateFollower(dt: number) {
    const lead = this.save.party.find((m) => m.hp > 0);
    const playing = this.store.state.screen === "play" && !this.battle;
    if (!lead || !playing) {
      if (this.follower) this.follower.rig.root.visible = false;
      return;
    }
    if (!this.follower || this.follower.sp !== lead.sp) {
      if (this.follower) this.scene.remove(this.follower.rig.root);
      const rig = buildCreature(lead.sp);
      this.scene.add(rig.root);
      this.follower = { rig, sp: lead.sp, pos: this.pos.clone().add(new THREE.Vector3(1.6, 0, 0.5)) };
    }
    const f = this.follower;
    const dx = this.pos.x - f.pos.x;
    const dz = this.pos.z - f.pos.z;
    const d = Math.hypot(dx, dz);
    let speed = 0;
    if (d > 2.4) {
      speed = Math.min(14, (d - 2.2) * 3);
      f.pos.x += (dx / d) * speed * dt;
      f.pos.z += (dz / d) * speed * dt;
      f.rig.root.rotation.y = Math.atan2(dx, dz);
    }
    if (d > 30) f.pos.copy(this.pos);
    f.pos.y = groundAt(f.pos.x, f.pos.z);
    f.rig.root.position.copy(f.pos);
    f.rig.root.visible = true;
    animateRig(f.rig, this.t, speed);
  }

  /* ---------- Spieler und Kamera ---------- */
  private updatePlayer(dt: number) {
    const st = this.store.state;
    const free = st.screen === "play" && !st.menu && !st.dialog && !this.battle;
    let mx = 0;
    let mz = 0;
    if (free) {
      const k = this.keys;
      mx = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0) + this.stick.x;
      mz = (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0) - (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) + this.stick.y;
      if (k.has("KeyQ")) this.yaw += dt * 2;
      if (k.has("KeyR")) this.yaw -= dt * 2;
    }
    const len = Math.hypot(mx, mz);
    const run = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.stick.length() > 1.1;
    this.speed = len > 0.1 ? (run ? 11 : 5.2) * Math.min(1, len) : 0;
    if (this.speed > 0) {
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      const dx = (mx * cos + mz * sin) / len;
      const dz = (-mx * sin + mz * cos) / len;
      const next = { x: this.pos.x + dx * this.speed * dt, z: this.pos.z + dz * this.speed * dt };
      resolve(next, 0.42);
      const h = groundAt(next.x, next.z);
      const rise = (h - groundAt(this.pos.x, this.pos.z)) / Math.max(Math.hypot(next.x - this.pos.x, next.z - this.pos.z), 1e-3);
      const tooSteep = rise > 1.35 && this.air <= 0;
      if (h > -0.9 && !tooSteep && Math.abs(next.x) < HALF - 10 && Math.abs(next.z) < HALF - 10) {
        this.pos.x = next.x;
        this.pos.z = next.z;
      }
      this.heading = Math.atan2(dx, dz);
      this.stepDist += this.speed * dt;
      if (this.stepDist > 2.2) {
        this.stepDist = 0;
        sfx("step");
      }
    }
    if (free && this.keys.has("Space") && this.air <= 0) {
      this.vy = 7.5;
      this.air = 0.001;
      sfx("jump");
    }
    const ground = groundAt(this.pos.x, this.pos.z);
    if (this.air > 0) {
      this.vy -= 20 * dt;
      this.air += this.vy * dt;
      if (this.air <= 0) {
        this.air = 0;
        this.vy = 0;
      }
    }
    this.pos.y = ground;
    const r = this.player.root;
    r.position.set(this.pos.x, ground + this.air, this.pos.z);
    r.rotation.y += Math.atan2(Math.sin(this.heading - r.rotation.y), Math.cos(this.heading - r.rotation.y)) * Math.min(1, dt * 12);
    animateRig(this.player, this.t, this.air > 0 ? 0.5 : this.speed);
  }

  private updateCamera(dt: number) {
    if (this.store.state.screen === "title") {
      const a = this.t * 0.035;
      this.camera.position.set(Math.sin(a) * 95, 38, Math.cos(a) * 95);
      this.camera.lookAt(0, 8, -10);
      return;
    }
    if (this.battle) {
      this.battle.updateCamera(this.camera, dt);
      return;
    }
    const target = new THREE.Vector3(this.pos.x, this.pos.y + 1.6 + this.air * 0.5, this.pos.z);
    const cp = Math.cos(this.pitch);
    const want = new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp).multiplyScalar(this.dist).add(target);
    // Kamera naeher heranholen, wenn ein Gebaeude im Weg steht
    const probe = new THREE.Vector3();
    for (let f = 0.15; f <= 1; f += 0.07) {
      probe.lerpVectors(target, want, f);
      if (probe.y < groundAt(probe.x, probe.z) + 9 && insideBuilding(probe.x, probe.z)) {
        want.lerpVectors(target, want, Math.max(0.18, f - 0.09));
        break;
      }
    }
    want.y = Math.max(want.y, groundAt(want.x, want.z) + 0.7, 0.8);
    this.camera.position.lerp(want, Math.min(1, dt * 14));
    if (this.camera.position.distanceTo(want) > 30) this.camera.position.copy(want);
    this.camera.lookAt(target);
    U.seeTarget.value.set(this.pos.x, this.pos.y, this.pos.z);
    U.seeRadius.value = 1.6;
    U.seeEnd.value = 0.88;
    this.pipeline.uFocus.value = this.dist;
  }

  private discover() {
    for (const p of POIS)
      if (!this.save.discovered.includes(p.id) && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < p.r + 10) {
        this.save.discovered.push(p.id);
        this.toast(`Neuer Ort entdeckt: ${p.name}`);
        sfx("level");
      }
  }

  private frame(time: number) {
    const dt = Math.min(0.05, this.lastTime ? (time - this.lastTime) / 1000 : 0.016);
    this.lastTime = time;
    this.t += dt;
    const st = this.store.state;
    const playing = st.screen === "play";
    const paused = st.menu === "pause" || st.menu === "settings";

    this.updatePlayer(dt);
    if (playing && !this.battle && !st.menu && !st.dialog) {
      this.grace -= dt;
      this.updateWild(dt);
      this.autosave -= dt;
      if (this.autosave <= 0) {
        this.autosave = 30;
        this.persist();
      }
      for (const n of this.npcs)
        if (n.trainer && !n.trainer.badge && this.grace <= 0 && !this.save.beaten.includes(n.id) && this.save.party.some((m) => m.hp > 0) && Math.hypot(n.x - this.pos.x, n.z - this.pos.z) < 6) {
          this.challenge(n);
          break;
        }
    }
    this.updateFollower(dt);
    for (const n of this.npcs) {
      const d = Math.hypot(n.x - this.pos.x, n.z - this.pos.z);
      n.rig.root.visible = d < 85;
      if (d < 40) animateRig(n.rig, this.t + n.x, 0);
    }
    this.battle?.update(dt, this.t);
    this.updateCamera(dt);

    const focus = st.screen === "title" ? new THREE.Vector3(0, 6, 0) : this.pos;
    this.env.update(paused ? 0 : dt, focus);
    this.terrain.update(focus.x, focus.z, this.settings.detail, 1);
    this.veg.update(focus.x, focus.z, this.settings.detail, this.settings.viewDistance);
    this.beams.rotation.y += dt * 0.6;
    this.beams.visible = U.night.value > 0.2;
    // sanfte Belichtungsanpassung (Auge gewoehnt sich an Nacht/Tag)
    const exposure = this.settings.exposure * (1 + U.night.value * 0.25);
    this.renderer.toneMappingExposure += (exposure - this.renderer.toneMappingExposure) * Math.min(1, dt);
    setRain(U.rain.value);

    this.pipeline.render();

    this.frames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 0.5) {
      this.fps = Math.round(this.frames / this.fpsTime);
      this.frames = 0;
      this.fpsTime = 0;
    }
    this.hudTimer -= dt;
    if (this.hudTimer <= 0 && playing) {
      this.hudTimer = 0.2;
      this.discover();
      const near = !st.menu && !st.dialog && !this.battle ? this.nearest() : null;
      this.store.set({
        prompt: near?.label ?? null,
        hud: {
          biome: BIOME_NAMES[biomeAt(this.pos.x, this.pos.z)], hour: this.env.hour, season: this.env.season,
          weather: this.env.weatherOverride ?? this.env.weather, fps: this.fps, x: this.pos.x, z: this.pos.z, yaw: this.yaw,
        },
      });
    }
  }
}
