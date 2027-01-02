import { Group, Vector3, WebGPURenderer } from "three/webgpu";
import { BattleDirector } from "../battle/director";
import { Vfx } from "../battle/vfx";
import { Creature3D } from "../creatures/creature3d";
import { setOutlines } from "../creatures/rig";
import { ITEMS } from "../data/items";
import { MOVES } from "../data/moves";
import { arenaOf } from "../data/arenas";
import { BADGES } from "../data/npcs";
import { DEX_ORDER, SPECIES } from "../data/species";
import { ContactShadows, createNpcs, createPickups, LanternLights, type Npc, type PickupMesh } from "../entities/population";
import { Player, turnTowards } from "../entities/player";
import { Wildlife, type SpawnContext, type Wild } from "../entities/wildlife";
import { TallGrass } from "../world/tall-grass";
import { Battle, type BattleAction } from "../logic/battle";
import { createCreature, evolve, gainXp, healFull, maxHp, pendingEvolution } from "../logic/creatures";
import type { Appearance, CreatureInstance, SaveData, SaveSummary, Season, WeatherId } from "../types";
import { SEASON_NAMES } from "../world/environment";
import { coastDistance, locationName, LOCATIONS } from "../world/layout";
import type { SignPost } from "../world/structures";
import { U } from "../world/uniforms";
import { Audio } from "./audio";
import { Input } from "./input";
import { renderWorldMap } from "./map";
import { Portraits } from "./portraits";
import { PostFx } from "./postfx";
import {
  type ImportStep,
  type SlotSave,
  applyImport,
  buildSaveFile,
  fetchSave,
  listSaves,
  localWins,
  markSynced,
  mergeSaves,
  offline,
  parseSaveFile,
  planImport,
  putSave,
  readBackup,
  readBackups,
  removeBackup,
  removeSave,
  writeBackup,
} from "./saves";
import { parseSaveData } from "@/lib/save-validation";
import { autoPreset, applyPreset, loadSettings, saveSettings, type GameSettings, effectiveGraphics } from "./settings";
import { makeView } from "../world/view-cull";
import { store, toast, type MenuTab, type Overlay } from "./store";
import { creatureView } from "./views";
import { buildWorld, type World } from "./world-scene";

type Mode = "title" | "explore" | "dialog" | "battle" | "menu" | "evolution";

type Interaction =
  | { kind: "npc"; npc: Npc }
  | { kind: "sign"; sign: SignPost }
  | { kind: "wild"; wild: Wild }
  | { kind: "fountain" };

interface DialogSession {
  speaker: string;
  lines: string[];
  index: number;
  choices?: string[];
  onDone?: (choice: number) => void;
  focus: Vector3 | null;
}

interface BattleSession {
  battle: Battle;
  director: BattleDirector;
  wild: Wild | null;
  npc: Npc | null;
  message: string;
  mode: "wait" | "action" | "switch";
}

const SPAWN_POINTS: Record<string, [number, number]> = {
  sakurahain: [3, 73],
  azurhafen: [-56, 372],
  moewenkap: [211, 448],
  spiegelsee: [-92, -98],
  fluesterwald: [-280, 20],
  nebelgipfel: [-30, -350],
  glutschrein: [256, -186],
  goldsand: [414, 48],
  rotfels: [343, 222],
  glutberg: [256, -186],
  ahornweiler: [-720, -44],
  ahornwald: [-748, -206],
  frostdorf: [-180, -730],
  frostland: [60, -786],
  voltheim: [760, 186],
  donnerheide: [748, -140],
  nebelbrueck: [-730, 360],
  nebelmoor: [-690, 342],
  palmendorf: [-420, 662],
  lagune: [-18, 718],
  aschekegel: [420, 640],
  mondturm: [-30, -360],
};

const DEFAULT_LOOK: Appearance = { hair: "#1f1a24", jacket: "#2f7fe0", cap: "#e8423a", skin: "#ffd9b8" };
// Saves made before the Ash outfit still carry the old brown hair + red outfit default.
const OLD_DEFAULT_LOOK: Appearance = { hair: "#5a3a2a", jacket: "#e8423a", cap: "#e8423a", skin: "#ffd9b8" };
const upgradeLook = (look: Appearance): Appearance =>
  look.hair === OLD_DEFAULT_LOOK.hair &&
  look.jacket === OLD_DEFAULT_LOOK.jacket &&
  look.cap === OLD_DEFAULT_LOOK.cap &&
  look.skin === OLD_DEFAULT_LOOK.skin
    ? { ...DEFAULT_LOOK }
    : look;


/** Chance per step in tall grass that a wild Pokemun jumps out. */
const GRASS_ENCOUNTER = 0.11;

export class Engine {
  private renderer!: WebGPURenderer;
  private world!: World;
  private input = new Input();
  private audio = new Audio();
  private player!: Player;
  private wildlife!: Wildlife;
  private tallGrass!: TallGrass;
  /** Where the last rustling step in tall grass happened. */
  private grassStep = new Vector3();
  private grassWarned = false;
  private npcs: Npc[] = [];
  private pickups: PickupMesh[] = [];
  private contact = new ContactShadows();
  private lanterns!: LanternLights;
  private vfx = new Vfx();
  private portraits!: Portraits;
  private postfx: PostFx | null = null;
  private settings!: GameSettings;
  private webgpu = false;
  private software = false;

  private mode: Mode = "title";
  private save: SaveData | null = null;
  private slot = 1;
  /** Last successfully loaded server list (kept when the server is unreachable). */
  private serverSaves: SaveSummary[] = [];
  private dialog: DialogSession | null = null;
  private session: BattleSession | null = null;
  private interaction: Interaction | null = null;
  /** Where a mouse click asked the player to walk to. */
  private moveTarget: { x: number; z: number; best: number; stall: number } | null = null;
  private busy = false;

  private camYaw = Math.PI;
  private camPitch = 0.3;
  private camDist = 6.6;
  private camPos = new Vector3(0, 30, 130);
  private camLook = new Vector3(0, 8, 60);
  private snapCamera = true;
  private titleTime = 0;

  private last = performance.now();
  private hudTimer = 0;
  private secondTimer = 0;
  private autosaveTimer = 0;
  private playTimer = 0;
  private fps = 60;
  /** Automatic resolution factor (1 = as configured). */
  private resScale = 1;
  private adaptTimer = 0;
  private slowTime = 0;
  private slowHinted = false;
  private frameNo = 0;
  private viewDir = new Vector3();
  private interactCooldown = 0;
  private trainerCooldown = 2;
  private disposed = false;
  private tweens: { t: number; d: number; fn: (k: number) => void; done: () => void }[] = [];
  private evolving: Creature3D | null = null;
  private mapUrl = "";
  private onResize = () => this.resize();

  private constructor(private canvas: HTMLCanvasElement) {}

  static async create(canvas: HTMLCanvasElement) {
    const engine = new Engine(canvas);
    await engine.init();
    return engine;
  }

  // ---------------------------------------------------------------------------
  // Setup
  // ---------------------------------------------------------------------------

  private async init() {
    const progress = (p: number, text: string) => store.set({ loading: { progress: p, text } });
    progress(0.02, "Initialisiere Grafik …");
    const { settings, stored } = loadSettings();
    this.settings = settings;

    const renderer = new WebGPURenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: "high-performance",
      forceWebGL: settings.graphics.forceWebGL,
    });
    await renderer.init();
    this.renderer = renderer;

    const backend = renderer.backend as any;
    this.webgpu = !!backend.isWebGPUBackend;
    let gpu = "";
    if (this.webgpu) {
      const info = backend.device?.adapterInfo;
      gpu = [info?.vendor, info?.architecture, info?.description].filter(Boolean).join(" ");
    } else {
      const gl = backend.gl as WebGL2RenderingContext | undefined;
      const ext = gl?.getExtension("WEBGL_debug_renderer_info");
      gpu = ext && gl ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
    }
    this.software = /swiftshader|llvmpipe|software/i.test(gpu);
    if (!stored) this.settings.graphics = applyPreset(this.settings.graphics, autoPreset(this.webgpu, gpu));
    renderer.info.autoReset = false;
    this.applyResolution();
    store.set({ settings: this.settings, backend: this.webgpu ? "WebGPU" : "WebGL 2", gpu });

    this.world = await buildWorld(renderer, this.settings.graphics, progress);
    const { scene, hf, colliders, structures } = this.world;

    progress(0.94, "Erwecke die Pokemuns …");
    await new Promise((r) => setTimeout(r, 0));
    this.player = new Player(DEFAULT_LOOK);
    this.player.teleport(3, 73, hf, Math.PI);
    scene.add(this.player.character.root);
    this.player.onStep = (surface) => this.audio.play(surface === "water" ? "splash" : surface === "hard" ? "stepHard" : "step");
    const entityGroup = new Group();
    scene.add(entityGroup);
    this.npcs = createNpcs(hf, colliders, entityGroup);
    this.pickups = createPickups(hf, entityGroup);
    this.wildlife = new Wildlife(hf, colliders);
    this.tallGrass = new TallGrass(hf, colliders);
    scene.add(this.wildlife.group, this.tallGrass.group, this.contact.mesh);
    this.lanterns = new LanternLights(entityGroup, structures.lanterns, 4);
    this.portraits = new Portraits(renderer, this.webgpu);
    this.applyWorldSettings();

    progress(0.97, "Kompiliere Shader …");
    await new Promise((r) => setTimeout(r, 30));
    this.buildPostFx();
    this.mapUrl = renderWorldMap(hf, structures.footprints, this.world.flora.instances, this.tallGrass.patches);

    this.input.attach(this.canvas);
    this.input.onFirstGesture = () => {
      this.audio.unlock();
      this.audio.setVolumes(this.settings.music, this.settings.sfx);
    };
    window.addEventListener("resize", this.onResize);
    this.wildlife.clear();
    this.world.env.time = 10.4;
    this.world.env.weather = "partly";
    this.world.env.snap();
    void this.refreshSaves();
    progress(1, "Fertig!");
    store.set({ phase: "title" });
    this.last = performance.now();
    void renderer.setAnimationLoop(() => this.frame());
    // A small hook that makes automated checks and debugging possible.
    (window as unknown as { __pocketlings?: Engine }).__pocketlings = this;
  }

  private get gfx() {
    return effectiveGraphics(this.settings.graphics);
  }

  private applyResolution() {
    const g = this.gfx;
    const ratio = Math.min(window.devicePixelRatio || 1, g.maxPixelRatio) * g.renderScale * this.resScale;
    this.renderer.setPixelRatio(Math.max(0.4, ratio));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  private resize() {
    this.applyResolution();
    const camera = this.world?.camera;
    if (!camera) return;
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.updateProjectionMatrix();
    this.world.csm?.updateFrustums();
  }

  /** Keeps the game fluid: resolution follows the frame rate, with a one-time hint. */
  private adaptQuality(seconds: number) {
    if (document.hidden) return;
    this.adaptTimer += seconds;
    if (this.adaptTimer < 1.5) return;
    this.adaptTimer = 0;
    const g = this.gfx;
    const before = this.resScale;
    if (!g.autoResolution) this.resScale = 1;
    else if (this.fps < 32) this.resScale = Math.max(0.8, this.resScale - 0.1);
    else if (this.fps > 50) this.resScale = Math.min(1, this.resScale + 0.1);
    if (before !== this.resScale) this.applyResolution();
    this.slowTime = this.fps < 28 && this.mode === "explore" ? this.slowTime + 1.5 : 0;
    if (this.slowTime >= 6 && !g.performanceMode && !this.slowHinted) {
      this.slowHinted = true;
      toast("Ruckelt es? Schalte unter ⚙️ Grafik den Performance-Modus ein.", "info", 9000);
    }
  }

  private applyWorldSettings(rebuild = true) {
    const g = this.gfx;
    this.world.env.sun.castShadow = this.renderer.shadowMap.enabled && g.shadows !== "off";
    this.world.env.fogScale = g.performanceMode ? 1.9 : 1;
    this.world.water.reflectionOn = g.planarReflections;
    setOutlines(g.outlines);
    this.world.vegetation.setDensity(g.grassDensity);
    this.world.terrain.lodBias = g.detailDistance;
    this.world.terrain.drawDistance = 500 + 420 * g.detailDistance;
    this.world.flora.distanceScale = g.detailDistance;
    this.world.decor.setDistanceScale(g.detailDistance);
    this.tallGrass.setDetail(g.detailDistance, g.grassDensity);
    this.contact.mesh.visible = g.contactShadows;
    if (!rebuild) return;
    this.world.terrain.update(this.camPos.x, this.camPos.z, true);
    this.world.flora.update(this.player.position.x, this.player.position.z, true);
  }

  private buildPostFx() {
    this.postfx?.dispose();
    this.postfx = null;
    try {
      this.postfx = new PostFx(this.renderer, this.world.scene, this.world.camera, this.gfx, this.world.detail, this.webgpu);
    } catch (error) {
      console.error("Post processing unavailable", error);
    }
  }

  applySettings(next: GameSettings) {
    const prev = this.settings;
    this.settings = next;
    saveSettings(next);
    store.set({ settings: next });
    this.audio.setVolumes(next.music, next.sfx);
    if (prev.graphics === next.graphics) return;
    const a = effectiveGraphics(prev.graphics);
    const g = effectiveGraphics(next.graphics);
    this.resScale = 1;
    this.applyResolution();
    this.world.csm?.updateFrustums();
    this.applyWorldSettings(a.detailDistance !== g.detailDistance);
    if (a.anisotropy !== g.anisotropy) {
      const value = Math.min(g.anisotropy, this.renderer.getMaxAnisotropy() || 1);
      for (const t of this.world.textures) {
        t.anisotropy = value;
        t.needsUpdate = true;
      }
    }
    if (a.parallax !== g.parallax) {
      const material = this.world.buildTerrainMaterial(g.parallax);
      const old = this.world.terrain.material;
      this.world.terrain.material = material;
      this.world.terrain.group.traverse((o) => {
        if ("isMesh" in o) (o as unknown as { material: typeof material }).material = material;
      });
      old.dispose();
    }
    const effects: (keyof typeof g)[] = [
      "ambientOcclusion", "ssr", "gi", "bloom", "godRays", "volumetricFog", "depthOfField", "inkLines", "antialiasing", "toneMapping", "saturation",
    ];
    if (effects.some((k) => a[k] !== g[k]) || a.sharpness > 0 !== g.sharpness > 0) this.buildPostFx();
    else this.postfx?.setGrading(g.contrast, g.sharpness);
  }

  // ---------------------------------------------------------------------------
  // Main loop
  // ---------------------------------------------------------------------------

  private frame() {
    if (this.disposed) return;
    const now = performance.now();
    const seconds = Math.min(1, (now - this.last) / 1000);
    const dt = Math.min(0.05, Math.max(0.001, seconds));
    this.last = now;
    this.fps += (1 / dt - this.fps) * 0.05;
    U.time.value += dt;
    this.adaptQuality(seconds);

    this.handleInput(dt);
    this.updateTweens(dt);

    const { env, camera, hf, terrain, flora, water, particles, structures } = this.world;
    const paused = this.mode === "menu";
    const player = this.player;

    if (this.mode === "explore") this.updateExplore(dt);
    else {
      player.character.speed = 0;
      player.character.airborne = false;
      this.moveTarget = null;
    }
    if (this.mode === "battle") this.session?.director.update(dt);
    else this.vfx.update(dt);
    if (!paused) {
      player.character.update(dt);
      this.updateNpcs(dt);
      this.evolving?.update(dt);
    }
    if (this.mode === "title" || this.mode === "dialog") this.updateAmbientLife(dt);

    this.updateCamera(dt);

    const focusPoint = this.mode === "title" ? this.camLook : player.position;
    const snap = this.world.shadowSnap;
    const sunFocus = new Vector3(Math.round(focusPoint.x / snap) * snap, focusPoint.y, Math.round(focusPoint.z / snap) * snap);
    env.update(dt, sunFocus, this.renderer, !paused);

    // Shared uniforms that follow the camera and the player.
    camera.updateMatrixWorld();
    U.camPos.value.copy(camera.position);
    U.camRight.value.setFromMatrixColumn(camera.matrixWorld, 0);
    U.camUp.value.setFromMatrixColumn(camera.matrixWorld, 1);
    if (this.mode === "title") U.playerPos.value.copy(this.camLook);
    else U.playerPos.value.copy(player.position);

    terrain.update(camera.position.x, camera.position.z);
    camera.getWorldDirection(this.viewDir);
    const view = makeView(camera.position.x, camera.position.z, this.viewDir.x, this.viewDir.z, camera.fov, camera.aspect);
    flora.update(U.playerPos.value.x, U.playerPos.value.z, false, view);
    flora.setSeason(env.season, false, dt);
    this.world.decor.update(U.playerPos.value.x, U.playerPos.value.z, view);
    this.world.ambient.update(U.time.value);
    water.update(camera.position.x, camera.position.z);
    structures.update(dt);
    const biome = hf.biome(player.position.x, player.position.z);
    const green = !["desert", "volcano", "canyon", "sea", "ash", "snow"].includes(biome);
    particles.update(env.season, U.nightFactor.value, env.params.rain, Math.max(env.snowfall, biome === "snow" ? 0.75 : 0), green, env.time);
    this.lanterns.update(dt, focusPoint, U.nightFactor.value);
    this.updateContactShadows();
    this.updateAudio(dt, green);

    this.renderer.toneMappingExposure = env.exposure * this.settings.graphics.exposure;
    this.renderer.info.reset();
    // Redraw the shadow map every other frame (cascaded shadows manage themselves).
    const shadow = env.sun.shadow;
    if (!this.world.csm && env.sun.castShadow) {
      shadow.autoUpdate = false;
      if ((this.frameNo++ & 1) === 0) shadow.needsUpdate = true;
    }
    if (this.postfx) {
      this.postfx.update(camera.position.distanceTo(this.camLook));
      this.postfx.render();
    } else {
      this.renderer.render(this.world.scene, camera);
    }

    this.hudTimer -= dt;
    if (this.hudTimer <= 0) {
      this.hudTimer = 0.25;
      this.publishHud();
    }
    this.input.endFrame();
  }

  /** Wild Pokemuns wait in the tall grass: every step there may wake one. */
  private walkInGrass() {
    const save = this.save!;
    const p = this.player.position;
    const patch = this.tallGrass.patchAt(p.x, p.z);
    if (!patch) {
      this.grassStep.copy(p);
      return false;
    }
    if (Math.hypot(p.x - this.grassStep.x, p.z - this.grassStep.z) < 1.15) return false;
    this.grassStep.copy(p);
    this.audio.play("grass");
    if (!save.team.length) {
      if (!this.grassWarned) toast("Im hohen Gras lauern wilde Pokemuns. Hol dir zuerst dein Starter-Pokemun bei Professorin Ume!", "info", 7000);
      this.grassWarned = true;
      return false;
    }
    if (this.wildlife.immunity > 0 || !save.team.some((c) => c.hp > 0) || Math.random() > GRASS_ENCOUNTER) return false;
    const yaw = this.player.character.root.rotation.y;
    const wild = this.wildlife.fromGrass(patch.biome, p.x + Math.sin(yaw) * 2.6, p.z + Math.cos(yaw) * 2.6, this.spawnContext());
    if (!wild) return false;
    void this.startBattle(wild, null);
    return true;
  }

  private handleInput(dt: number) {
    const input = this.input;
    this.interactCooldown -= dt;
    const sens = this.settings.sensitivity;
    if (this.mode === "explore" || this.mode === "dialog") {
      this.camYaw -= input.lookX * 0.0052 * sens;
      this.camPitch = Math.max(-0.12, Math.min(1.25, this.camPitch + input.lookY * 0.0042 * sens));
      this.camDist = Math.max(2.8, Math.min(18, this.camDist + input.zoom * 0.75));
      if (input.down("KeyQ")) this.camYaw += dt * 2;
      if (input.down("KeyR")) this.camYaw -= dt * 2;
    }
    if (this.mode === "explore") {
      if (input.hit("KeyE", "Enter") && this.interactCooldown <= 0) this.interact();
      else if (input.hit("Escape", "Tab")) this.openMenu();
      else if (input.hit("KeyM")) this.openMenu("map");
      else if (input.hit("KeyI", "KeyB")) this.openMenu("bag");
      else if (input.hit("KeyT")) this.openMenu("team");
      else if (input.hit("KeyP")) this.openMenu("dex");
      else if (input.hit("KeyG")) this.openMenu("graphics");
    } else if (this.mode === "menu") {
      if (input.hit("Escape", "Tab") && store.get().overlay !== "starter") this.closeOverlay();
    } else if (this.mode === "battle") {
      if (input.hit("Space", "Enter", "KeyE")) this.session?.director.skip();
    }
  }

  private updateExplore(dt: number) {
    const { hf, colliders } = this.world;
    const move = this.clickMove(this.input.move(), dt);
    const jump = this.input.hit("Space");
    if (jump) this.audio.play("jump");
    this.player.update(dt, { ...move, jump }, this.camYaw, hf, colliders);
    if (!this.save) return;

    this.playTimer += dt;
    this.autosaveTimer += dt;
    this.trainerCooldown -= dt;
    const pos = this.player.position;
    const moving = Math.hypot(move.x, move.y) > 0.1;

    const encounter = this.wildlife.update(dt, pos, moving, this.spawnContext());
    if (encounter && this.save.team.some((c) => c.hp > 0)) {
      void this.startBattle(encounter, null);
      return;
    }
    if (this.walkInGrass()) return;

    for (const p of this.pickups) {
      if (!p.mesh.visible) continue;
      p.mesh.rotation.y += dt * 1.6;
      p.mesh.position.y = p.y + Math.sin(U.time.value * 2.4 + p.def.x) * 0.09;
      if (Math.hypot(p.def.x - pos.x, p.def.z - pos.z) < 1.1) {
        p.mesh.visible = false;
        this.save.collected.push(p.def.id);
        this.addItem(p.def.item, p.def.count);
        this.audio.play("coin");
        this.vfx.sparkle(p.mesh.position.clone(), 0xffe06a, 0.8);
        this.world.scene.add(this.vfx.group);
        toast(`${ITEMS[p.def.item].icon} ${p.def.count}× ${ITEMS[p.def.item].name} gefunden!`, "good");
      }
    }

    // Trainers challenge you when you cross their path.
    if (this.trainerCooldown <= 0 && this.save.flags.starter && this.save.team.some((c) => c.hp > 0)) {
      for (const npc of this.npcs) {
        if (npc.def.role !== "trainer" || this.save.defeated.includes(npc.def.id) || this.missingJuniors(npc.def.id)) continue;
        if (Math.hypot(npc.position.x - pos.x, npc.position.z - pos.z) < 3.6) {
          this.challenge(npc);
          return;
        }
      }
    }

    this.interaction = this.findInteraction();

    this.secondTimer -= dt;
    if (this.secondTimer <= 0) {
      this.secondTimer = 1;
      for (const l of LOCATIONS) {
        if (!this.save.visited.includes(l.id) && Math.hypot(l.x - pos.x, l.z - pos.z) < l.r * 0.8) {
          this.save.visited.push(l.id);
          store.set({ visited: [...this.save.visited] });
          toast(`📍 Neuer Ort entdeckt: ${l.name}`, "info");
          this.audio.play("confirm");
        }
      }
    }
    if (this.autosaveTimer > 75) void this.saveGame(false);
  }

  /**
   * A mouse click makes the player walk to the point that was clicked.
   * Keyboard and joystick input win and drop the target.
   */
  private clickMove(move: { x: number; y: number; run: boolean }, dt: number) {
    const click = this.input.takeClick();
    if (click) {
      const hit = this.pickGround(click.x, click.y);
      this.moveTarget = hit ? { x: hit.x, z: hit.z, best: Infinity, stall: 0 } : null;
    }
    const target = this.moveTarget;
    if (!target) return move;
    if (Math.hypot(move.x, move.y) > 0.08) {
      this.moveTarget = null;
      return move;
    }
    const p = this.player.position;
    const dx = target.x - p.x;
    const dz = target.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.7) {
      this.moveTarget = null;
      return move;
    }
    // Blocked by a wall, a lake or a cliff: stop heading there instead of walking in place.
    if (d >= target.best - 0.15) target.stall += dt;
    else {
      target.stall = 0;
      target.best = d;
    }
    if (target.stall > 1) {
      this.moveTarget = null;
      return move;
    }
    // Turn the world direction back into the camera relative input Player.update expects.
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    const wx = dx / d;
    const wz = dz / d;
    return { x: -fz * wx + fx * wz, y: fx * wx + fz * wz, run: d > 8 };
  }

  /** Where does a screen point land on the ground? Marches the camera ray over the heightfield. */
  private pickGround(clientX: number, clientY: number) {
    const origin = this.world.camera.position;
    const aim = new Vector3(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1,
      0.5,
    ).unproject(this.world.camera);
    const dir = aim.sub(origin).normalize();
    if (dir.y > -0.05) return null; // Clicked the sky.
    const hf = this.world.hf;
    const below = (t: number) => origin.y + dir.y * t - hf.groundAt(origin.x + dir.x * t, origin.z + dir.z * t);
    let far = 0;
    for (let t = 1; t <= 170; t++) {
      if (below(t) <= 0) {
        far = t;
        break;
      }
    }
    if (!far) return null;
    let near = far - 1;
    for (let i = 0; i < 8; i++) {
      // Narrow down to the exact crossing.
      const mid = (near + far) / 2;
      if (below(mid) <= 0) far = mid;
      else near = mid;
    }
    const x = origin.x + dir.x * far;
    const z = origin.z + dir.z * far;
    return new Vector3(x, hf.groundAt(x, z), z);
  }

  private updateAmbientLife(dt: number) {
    for (const w of this.wildlife.list) {
      if (w.obj.root.visible) w.obj.update(dt);
    }
  }

  private updateNpcs(dt: number) {
    const pos = this.player.position;
    for (const npc of this.npcs) {
      const c = npc.character;
      if (!c) continue;
      const d = Math.hypot(npc.position.x - pos.x, npc.position.z - pos.z);
      const inBattle = this.session?.npc === npc;
      c.root.visible = d < 130 || this.mode === "title";
      if (!c.root.visible) continue;
      if (!inBattle) {
        const face = d < 6 && this.mode !== "title" ? Math.atan2(pos.x - npc.position.x, pos.z - npc.position.z) : npc.homeYaw;
        c.root.rotation.y = turnTowards(c.root.rotation.y, face, dt * 5);
      }
      c.update(dt);
      if (npc.marker) {
        const defeated = this.save?.defeated.includes(npc.def.id);
        const show =
          this.mode !== "battle" &&
          this.mode !== "title" &&
          !(npc.def.role === "trainer" && defeated) &&
          !(npc.def.role === "professor" && this.save?.flags.starter);
        npc.marker.visible = show && d < 70;
        npc.marker.rotation.y += dt * 2;
        npc.marker.position.y = c.root.position.y + 2.15 + Math.sin(U.time.value * 2.6 + npc.position.x) * 0.08;
      }
    }
  }

  private updateContactShadows() {
    const { hf } = this.world;
    const c = this.contact;
    c.begin();
    if (this.settings.graphics.contactShadows) {
      const focus = this.mode === "title" ? this.camLook : this.player.position;
      const add = (p: Vector3, r: number) => {
        if (Math.hypot(p.x - focus.x, p.z - focus.z) < 55) c.add(hf, p.x, p.y, p.z, r);
      };
      add(this.player.character.root.position, 0.45);
      for (const n of this.npcs) if (n.character) add(n.character.root.position, 0.45);
      for (const w of this.wildlife.list) if (w.obj.root.visible) add(w.obj.root.position, Math.min(1.2, 0.22 + w.obj.height * 0.32));
      if (this.session) {
        c.add(hf, this.session.director.playerSpot.x, this.session.director.playerSpot.y, this.session.director.playerSpot.z, 0.75);
        c.add(hf, this.session.director.foeSpot.x, this.session.director.foeSpot.y, this.session.director.foeSpot.z, 0.85);
      }
    }
    c.end();
  }

  private updateAudio(dt: number, green: boolean) {
    const env = this.world.env;
    const p = this.player.position;
    const ocean = Math.max(0, Math.min(1, (coastDistance(p.x, p.z) + 110) / 100));
    this.audio.ambience(dt, {
      wind: env.params.wind,
      rain: U.rain.value,
      ocean,
      birds: !env.isNight && env.params.rain < 0.2 && env.season !== "winter" && green ? 0.7 : 0.05,
      crickets: env.isNight && env.season !== "winter" && green ? 0.7 : 0,
    });
    if (this.mode === "battle") this.audio.music("battle");
    else if (this.mode === "title") this.audio.music("title");
    else this.audio.music(env.isNight ? "night" : "day");
  }

  private updateCamera(dt: number) {
    const camera = this.world.camera;
    const pos = new Vector3();
    const look = new Vector3();
    const hf = this.world.hf;
    let rate = 14;
    let fov = 56;
    const portrait = camera.aspect < 0.85;

    if (this.mode === "title") {
      this.titleTime += dt;
      const a = this.titleTime * 0.045 + 0.35;
      pos.set(Math.sin(a) * 62, 26 + Math.sin(this.titleTime * 0.11) * 5, 58 + Math.cos(a) * 62);
      look.set(-Math.sin(a) * 6, 9.5, 58 - Math.cos(a) * 6);
      rate = 3;
    } else if (this.mode === "battle" && this.session) {
      this.session.director.cameraPose(pos, look, portrait);
      rate = 4.5;
      fov = portrait ? 66 : 48;
    } else if (this.mode === "evolution" && this.evolving) {
      const p = this.evolving.root.position;
      const h = Math.max(0.8, this.evolving.height);
      pos.set(p.x + Math.sin(this.camYaw + Math.PI) * h * 3.2, p.y + h * 1.1 + 0.4, p.z + Math.cos(this.camYaw + Math.PI) * h * 3.2);
      look.set(p.x, p.y + h * 0.55, p.z);
      rate = 4;
      fov = 46;
    } else {
      const target = this.player.position;
      if (this.mode === "dialog" && this.dialog?.focus) {
        const f = this.dialog.focus;
        const dx = f.x - target.x;
        const dz = f.z - target.z;
        const d = Math.hypot(dx, dz) || 1;
        look.set(target.x + dx * 0.55, Math.max(target.y, f.y) + 1.25, target.z + dz * 0.55);
        pos.set(look.x - (dz / d) * 3.4 - (dx / d) * 1.2, look.y + 0.65, look.z + (dx / d) * 3.4 - (dz / d) * 1.2);
        if (this.world.colliders.insideBuilding(pos.x, pos.z)) {
          pos.set(look.x + (dz / d) * 3.4 - (dx / d) * 1.2, look.y + 0.65, look.z - (dx / d) * 3.4 - (dz / d) * 1.2);
        }
        rate = 5;
        fov = 48;
      } else {
        look.set(target.x, target.y + 1.35, target.z);
        const dist = this.camDist * (portrait ? 1.3 : 1);
        const cp = Math.cos(this.camPitch);
        pos.set(
          look.x - Math.sin(this.camYaw) * cp * dist,
          look.y + Math.sin(this.camPitch) * dist,
          look.z - Math.cos(this.camYaw) * cp * dist,
        );
        // Pull the camera in front of terrain and buildings.
        const probe = new Vector3();
        for (let i = 2; i <= 12; i++) {
          probe.lerpVectors(look, pos, i / 12);
          const blockedByGround = hf.heightAt(probe.x, probe.z) > probe.y - 0.35;
          const blockedByHouse = this.world.colliders.insideBuilding(probe.x, probe.z) && probe.y < hf.heightAt(probe.x, probe.z) + 5.4;
          if (blockedByGround || blockedByHouse) {
            pos.lerpVectors(look, pos, Math.max(0.16, (i - 1.4) / 12));
            break;
          }
        }
        const ground = hf.groundAt(pos.x, pos.z);
        if (pos.y < ground + 0.45) pos.y = ground + 0.45;
      }
    }
    const water = hf.waterAt(pos.x, pos.z);
    if (water !== null && pos.y < water + 0.4) pos.y = water + 0.4;

    if (this.snapCamera) {
      this.camPos.copy(pos);
      this.camLook.copy(look);
      this.snapCamera = false;
    } else {
      this.camPos.lerp(pos, 1 - Math.exp(-dt * rate));
      this.camLook.lerp(look, 1 - Math.exp(-dt * (rate + 3)));
    }
    camera.position.copy(this.camPos);
    camera.lookAt(this.camLook);
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov += (fov - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
    }
  }

  private tween(duration: number, fn: (k: number) => void = () => {}) {
    return new Promise<void>((done) => this.tweens.push({ t: 0, d: duration, fn, done }));
  }

  private updateTweens(dt: number) {
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const t = this.tweens[i];
      t.t += dt;
      const k = Math.min(1, t.t / t.d);
      t.fn(k);
      if (k >= 1) {
        this.tweens.splice(i, 1);
        t.done();
      }
    }
  }

  private async fade(on: boolean) {
    store.set({ fade: on });
    await this.tween(0.38);
  }

  // ---------------------------------------------------------------------------
  // HUD and publishing
  // ---------------------------------------------------------------------------

  private questText() {
    const s = this.save;
    if (!s) return "";
    if (!s.flags.starter) return "Sprich mit Professorin Ume (gelber Marker).";
    if (s.caught.length < 2) return "Lauf durchs hohe Gras und fange dein erstes wildes Pokemun!";
    if (!s.visited.includes("moewenkap")) return "Besuche den Leuchtturm am Möwenkap (Süden).";
    if (!s.flags.ignaron && s.badges.length >= 3) return "Wecke den Wächter am Glutschrein.";
    if (s.badges.length < Object.keys(BADGES).length) return `Fordere die Arenen heraus (${s.badges.length}/${Object.keys(BADGES).length} Siegel).`;
    if (s.caught.length < 15) return `Fülle deinen Pokemundex (${s.caught.length}/${DEX_ORDER.length}).`;
    return "Du bist Meister von Hanami! Erkunde frei die Welt.";
  }

  private promptText() {
    const it = this.interaction;
    if (!it || this.mode !== "explore") return null;
    switch (it.kind) {
      case "npc":
        return it.npc.def.role === "shrine" ? "Glutschrein untersuchen" : `Mit ${it.npc.def.name} sprechen`;
      case "sign":
        return "Schild lesen";
      case "wild":
        return `${SPECIES[it.wild.data.species].name} (Lv. ${it.wild.data.level}) herausfordern`;
      case "fountain":
        return "Am Brunnen rasten";
    }
  }

  private publishHud() {
    const { env, hf } = this.world;
    const p = this.player.position;
    store.set({
      hud: {
        location: locationName(p.x, p.z, hf.heightAt(p.x, p.z)),
        biome: hf.biome(p.x, p.z),
        clock: env.clock(),
        day: env.day,
        season: env.season,
        weather: env.weather,
        prompt: this.promptText(),
        quest: this.questText(),
        fps: Math.round(this.fps),
        drawCalls: this.renderer.info.render.drawCalls,
        triangles: this.renderer.info.render.triangles,
      },
    });
  }

  private publishAll() {
    const s = this.save;
    if (!s) return;
    store.set({
      team: s.team.map(creatureView),
      box: s.box.map(creatureView),
      inventory: { ...s.inventory },
      money: s.money,
      seen: [...s.seen],
      caught: [...s.caught],
      badges: [...s.badges],
      visited: [...s.visited],
      defeated: [...s.defeated],
      flags: { ...s.flags },
      playerName: s.playerName,
      appearance: s.appearance,
    });
  }

  getMapState() {
    const s = this.save;
    return {
      image: this.mapUrl,
      x: this.player.position.x,
      z: this.player.position.z,
      yaw: this.camYaw,
      heading: this.player.yaw,
      npcs: this.npcs
        .filter((n) => n.def.role !== "talk" && !(n.def.role === "trainer" && s?.defeated.includes(n.def.id)))
        .map((n) => ({ x: n.position.x, z: n.position.z, role: n.def.role })),
      wild: this.wildlife.list
        .filter((w) => Math.hypot(w.pos.x - this.player.position.x, w.pos.z - this.player.position.z) < 75)
        .map((w) => ({ x: w.pos.x, z: w.pos.z, caught: s?.caught.includes(w.data.species) ?? false, legendary: w.legendary })),
    };
  }

  portrait(species: string, shiny = false) {
    return this.portraits.get(species, shiny);
  }

  // ---------------------------------------------------------------------------
  // Game lifecycle
  // ---------------------------------------------------------------------------

  /** Server slots merged with the backups on this device, so the list never empties offline. */
  async refreshSaves() {
    const { backups, broken } = readBackups();
    if (broken.length) toast(`Beschädigte Sicherung (${broken.join(", ")}) wurde beiseitegelegt.`, "warn", 9000);
    store.set({ saves: mergeSaves(this.serverSaves, backups) });
    try {
      this.serverSaves = await listSaves();
    } catch {
      // Server unreachable: keep the previous list; local saves stay available.
    }
    store.set({ saves: mergeSaves(this.serverSaves, readBackups().backups) });
    store.set({ savesReady: true });
  }

  openOverlay(overlay: Overlay) {
    this.audio.play("click");
    store.set({ overlay });
  }

  private spawnContext(): SpawnContext {
    const env = this.world.env;
    return {
      night: env.isNight,
      raining: env.isRaining,
      badges: this.save?.badges.length ?? 0,
      nimbaraAvailable: !!this.save && !this.save.flags.nimbara,
      teamLevel: this.save?.team[0]?.level ?? 5,
      done: (species: string) => !!this.save?.flags[species],
    };
  }

  private startPlaying() {
    const s = this.save!;
    const { env, hf } = this.world;
    s.appearance = upgradeLook(s.appearance);
    this.player.setLook(s.appearance);
    this.player.teleport(s.position.x, s.position.z, hf, s.position.yaw);
    env.time = s.world.time;
    env.day = s.world.day;
    env.snap();
    this.camYaw = s.position.yaw;
    this.camPitch = 0.28;
    this.camDist = 6.4;
    this.snapCamera = true;
    this.mode = "explore";
    this.busy = false;
    this.wildlife.clear();
    this.wildlife.immunity = 3;
    this.trainerCooldown = 3;
    for (const p of this.pickups) p.mesh.visible = !s.collected.includes(p.def.id);
    this.world.terrain.update(s.position.x, s.position.z, true);
    this.world.flora.update(s.position.x, s.position.z, true);
    this.publishAll();
    store.set({ phase: "play", overlay: null, dialog: null, battle: null });
  }

  async newGame(name: string, look: Appearance, slot: number) {
    this.audio.unlock();
    this.audio.play("confirm");
    await this.fade(true);
    this.slot = slot;
    this.save = {
      version: 1,
      playerName: name.trim().slice(0, 16) || "Aki",
      appearance: look,
      position: { x: -9, z: 54, yaw: -2.25 },
      team: [],
      box: [],
      inventory: {},
      money: 1000,
      seen: [],
      caught: [],
      badges: [],
      defeated: [],
      flags: {},
      visited: ["sakurahain"],
      collected: [],
      world: { time: 9, day: 1, season: "spring" },
      respawn: { x: 13, z: 54 },
      playSeconds: 0,
    };
    this.playTimer = 0;
    this.startPlaying();
    await this.fade(false);
    this.talkTo(this.npcs.find((n) => n.def.id === "professor")!);
  }

  async continueGame(id?: string) {
    this.audio.unlock();
    this.audio.play("confirm");
    const saves = store.get().saves;
    const entry = id ? saves.find((e) => e.id === id) : saves[0];
    if (!entry) {
      toast("Kein Spielstand gefunden.", "warn");
      return;
    }
    const slot = entry.slot;
    const backup = readBackup(slot);
    const server = this.serverSaves.find((e) => e.slot === slot);
    let data: SaveData | null = null;
    if (server && !(backup && localWins(server, backup))) {
      try {
        data = parseSaveData((await fetchSave(server.id)).data);
      } catch {
        if (backup) toast("Server nicht erreichbar – lade lokale Sicherung.", "warn");
      }
    }
    data ??= backup?.data ?? null;
    if (!data) {
      toast("Spielstand konnte nicht geladen werden.", "warn");
      return;
    }
    await this.fade(true);
    this.slot = slot;
    this.save = data;
    this.playTimer = 0;
    this.startPlaying();
    await this.fade(false);
    toast(`Willkommen zurück, ${data.playerName}!`, "good");
    void this.checkEvolutions();
  }

  /** Removes a slot on the server and on this device. */
  async deleteSaveSlot(id: string) {
    const entry = store.get().saves.find((e) => e.id === id);
    if (!entry) return;
    const server = this.serverSaves.find((e) => e.slot === entry.slot);
    if (server) {
      try {
        await removeSave(server.id);
      } catch {
        toast("Löschen fehlgeschlagen – Server nicht erreichbar.", "warn");
        return;
      }
      this.serverSaves = this.serverSaves.filter((e) => e.slot !== entry.slot);
    }
    removeBackup(entry.slot);
    await this.refreshSaves();
  }

  private serialize(): SaveData {
    const s = this.save!;
    const { env } = this.world;
    const pos = this.session ? this.session.director.trainerSpot : this.player.position;
    s.position = { x: Math.round(pos.x * 10) / 10, z: Math.round(pos.z * 10) / 10, yaw: this.camYaw };
    s.world = { time: env.time, day: env.day, season: env.season };
    s.playSeconds += Math.round(this.playTimer);
    this.playTimer -= Math.round(this.playTimer);
    return s;
  }

  /** Every slot with its full data, from this device or the server. */
  private async collectSlots(): Promise<SlotSave[]> {
    const backups = readBackups().backups;
    const out: SlotSave[] = [];
    for (const { slot } of store.get().saves) {
      const local = backups.find((b) => b.slot === slot);
      const server = this.serverSaves.find((e) => e.slot === slot);
      if (server && !(local && localWins(server, local))) {
        try {
          out.push({ slot, savedAt: server.updatedAt, data: (await fetchSave(server.id)).data });
          continue;
        } catch {
          // Server gone meanwhile: fall back to the copy on this device.
        }
      }
      if (local) out.push({ slot, savedAt: local.savedAt, data: local.data });
    }
    return out;
  }

  async exportSaveFile(): Promise<string | null> {
    await this.saveGame(false);
    await this.refreshSaves();
    const slots = await this.collectSlots();
    return slots.length ? buildSaveFile(slots) : null;
  }

  async previewImport(text: string): Promise<ImportStep[] | null> {
    const incoming = parseSaveFile(text);
    return incoming && planImport(incoming, await this.collectSlots());
  }

  async confirmImport(steps: ImportStep[]): Promise<number> {
    try {
      const count = applyImport(steps);
      await this.refreshSaves();
      return count;
    } catch {
      toast("Der Browser lässt kein Speichern zu.", "warn");
      return 0;
    }
  }

  async saveGame(manual: boolean) {
    if (!this.save || this.mode === "title") return;
    this.autosaveTimer = 0;
    const data = this.serialize();
    const slot = this.slot;
    const savedAt = writeBackup(slot, data);
    const time = () => new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
    if (offline() && savedAt) {
      store.set({ saveStatus: `Auf diesem Gerät gespeichert um ${time()}` });
      if (manual) {
        toast("💾 Spielstand gespeichert!", "good");
        this.audio.play("confirm");
      }
      return;
    }
    store.set({ saveStatus: "Speichere …" });
    try {
      await putSave(slot, data);
      if (savedAt) markSynced(slot, savedAt);
      store.set({ saveStatus: `Gespeichert um ${new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}` });
      if (manual) {
        toast("💾 Spielstand gespeichert!", "good");
        this.audio.play("confirm");
      }
    } catch {
      store.set({ saveStatus: "Nur lokal gesichert (Server nicht erreichbar)" });
      if (manual) toast("Server nicht erreichbar – lokal gesichert.", "warn");
    }
  }

  async toTitle() {
    await this.saveGame(false);
    await this.fade(true);
    this.mode = "title";
    this.save = null;
    this.snapCamera = true;
    this.wildlife.clear();
    for (const p of this.pickups) p.mesh.visible = true;
    store.set({ phase: "title", overlay: null, dialog: null, battle: null });
    await this.refreshSaves();
    await this.fade(false);
  }

  // ---------------------------------------------------------------------------
  // Menus
  // ---------------------------------------------------------------------------

  openMenu(tab: MenuTab = store.get().menuTab) {
    if (this.mode !== "explore") return;
    this.mode = "menu";
    this.audio.play("click");
    store.set({ overlay: "menu", menuTab: tab });
    this.publishAll();
    this.publishHud();
  }

  setMenuTab(tab: MenuTab) {
    this.audio.play("click");
    store.set({ menuTab: tab });
  }

  closeOverlay() {
    this.audio.play("back");
    const s = store.get();
    store.set({ overlay: null });
    this.input.endFrame();
    this.interactCooldown = 0.3;
    if (s.phase === "play" && this.mode === "menu") {
      this.mode = "explore";
      this.wildlife.immunity = Math.max(this.wildlife.immunity, 1.5);
      void this.checkEvolutions();
    }
  }

  setWeatherMode(mode: WeatherId | "auto") {
    this.world.env.weatherMode = mode;
    store.set({ weatherMode: mode });
  }

  setSeasonMode(mode: Season | "auto") {
    this.world.env.seasonMode = mode;
    store.set({ seasonMode: mode });
    const env = this.world.env;
    if (mode !== "auto") env.setSeason(mode);
    toast(mode === "auto" ? "Jahreszeiten wechseln wieder automatisch." : `Jahreszeit: ${SEASON_NAMES[mode]}`);
  }

  setTimeOfDay(hours: number) {
    this.world.env.time = ((hours % 24) + 24) % 24;
    this.publishHud();
  }

  // ---------------------------------------------------------------------------
  // Dialog and interaction
  // ---------------------------------------------------------------------------

  private openDialog(speaker: string, lines: string[], opts: { choices?: string[]; onDone?: (choice: number) => void; focus?: Vector3 } = {}) {
    this.dialog = { speaker, lines, index: 0, choices: opts.choices, onDone: opts.onDone, focus: opts.focus ?? null };
    this.mode = "dialog";
    this.showDialogLine();
  }

  private showDialogLine() {
    const d = this.dialog!;
    const last = d.index === d.lines.length - 1;
    store.set({ dialog: { speaker: d.speaker, text: d.lines[d.index], choices: last ? d.choices : undefined } });
  }

  advanceDialog(choice = 0) {
    const d = this.dialog;
    if (!d || this.mode !== "dialog") return;
    this.audio.play("click");
    this.input.endFrame();
    this.interactCooldown = 0.3;
    if (d.index < d.lines.length - 1) {
      d.index += 1;
      this.showDialogLine();
      return;
    }
    this.dialog = null;
    this.mode = "explore";
    store.set({ dialog: null });
    d.onDone?.(choice);
  }

  private findInteraction(): Interaction | null {
    const p = this.player.position;
    let best: Interaction | null = null;
    let score = Infinity;
    const consider = (it: Interaction, x: number, z: number, range: number) => {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < range && d / range < score) {
        score = d / range;
        best = it;
      }
    };
    for (const npc of this.npcs) consider({ kind: "npc", npc }, npc.position.x, npc.position.z, npc.def.role === "shrine" ? 4.5 : 2.6);
    for (const sign of this.world.structures.signs) consider({ kind: "sign", sign }, sign.x, sign.z, 2.2);
    consider({ kind: "fountain" }, 0, 62, 4.6);
    if (!best && this.save?.team.some((c) => c.hp > 0)) {
      const wild = this.wildlife.nearest(p, 6);
      if (wild) best = { kind: "wild", wild };
    }
    return best;
  }

  interact() {
    if (this.mode !== "explore" || !this.save) return;
    const it = this.findInteraction();
    if (!it) return;
    this.audio.play("confirm");
    if (it.kind === "npc") this.talkTo(it.npc);
    else if (it.kind === "sign") this.openDialog(it.sign.title, [it.sign.text]);
    else if (it.kind === "wild") void this.startBattle(it.wild, null);
    else {
      this.openDialog("Brunnen", ["Das Wasser plätschert beruhigend. Du fühlst dich erfrischt."], {
        onDone: () => this.audio.play("splash"),
      });
    }
  }

  private healTeam() {
    for (const c of this.save!.team) healFull(c);
    this.audio.play("heal");
    this.publishAll();
    const p = this.player.position;
    for (let i = 0; i < 3; i++) this.vfx.sparkle(new Vector3(p.x, p.y + 0.6 + i * 0.4, p.z), 0x8fffb0, 0.8);
    this.world.scene.add(this.vfx.group);
  }

  private talkTo(npc: Npc) {
    const s = this.save!;
    const def = npc.def;
    const focus = npc.position;
    this.player.yaw = Math.atan2(npc.position.x - this.player.position.x, npc.position.z - this.player.position.z);
    this.player.character.root.rotation.y = this.player.yaw;
    const say = (lines: string[], onDone?: () => void) => this.openDialog(def.name, lines, { focus, onDone });

    switch (def.role) {
      case "professor": {
        if (!s.flags.starter) {
          say(
            [
              `Hallo, ${s.playerName}! Ich bin Professorin Ume.`,
              ...def.lines,
              "Ich erforsche die Pokemuns – und ich brauche deine Hilfe, um den Pokemundex zu füllen.",
              "Allein solltest du aber nicht losziehen. Wähle einen Partner!",
            ],
            () => {
              this.mode = "menu";
              store.set({ overlay: "starter" });
            },
          );
          return;
        }
        const milestones: [string, number, Record<string, number>][] = [
          ["reward3", 3, { superkugel: 5, supertrank: 2 }],
          ["reward8", 8, { ultrakugel: 5, bonbon: 1 }],
          ["reward15", 15, { bonbon: 3, hypertrank: 3 }],
        ];
        const reward = milestones.find(([flag, n]) => !s.flags[flag] && s.caught.length >= n);
        if (reward) {
          const [flag, n, items] = reward;
          say(
            [`Wunderbar! Schon ${s.caught.length} Arten im Pokemundex.`, `Für ${n} Arten habe ich eine Belohnung für dich.`],
            () => {
              s.flags[flag] = true;
              for (const [item, count] of Object.entries(items)) this.addItem(item, count);
              toast(`🎁 Belohnung: ${Object.entries(items).map(([i, c]) => `${c}× ${ITEMS[i].name}`).join(", ")}`, "good");
              this.audio.play("levelup");
            },
          );
          return;
        }
        say([
          `Du hast ${s.caught.length} von ${DEX_ORDER.length} Arten erfasst.`,
          "Manche Pokemuns zeigen sich nur nachts, andere nur bei Regen. Schau dich in allen Landschaften um!",
        ]);
        return;
      }
      case "healer":
        say([...def.lines, "… Fertig! Dein Team ist wieder topfit."], () => {
          s.respawn = { x: def.x - 1.5, z: def.z + 3 };
          this.healTeam();
          void this.saveGame(false);
        });
        return;
      case "shop":
        say(def.lines, () => {
          this.mode = "menu";
          this.publishAll();
          store.set({ overlay: "shop" });
        });
        return;
      case "trainer":
        if (s.defeated.includes(def.id)) say([def.winLine ?? "Das war ein toller Kampf!"]);
        else if (!s.team.some((c) => c.hp > 0)) say(["Ohne fittes Pokemun kannst du nicht kämpfen."]);
        else if (this.missingJuniors(def.id)) say([`Besiege zuerst meine beiden Arena-Trainer. Es fehlen noch ${this.missingJuniors(def.id)}.`]);
        else this.challenge(npc);
        return;
      case "shrine": {
        if (s.flags.ignaron) {
          this.openDialog("Glutschrein", ["Die Glut ruht friedlich. Der Wächter hat dich anerkannt."], { focus });
        } else if (s.badges.length < 3 || !s.team.some((c) => c.hp > 0)) {
          this.openDialog("Glutschrein", [`Die Glut ist still. Trage mindestens drei Siegel (${s.badges.length}/3).`]);
        } else {
          this.openDialog("Glutschrein", ["Die Glut lodert auf … Spürst du die Hitze?", "Den Wächter des Glutbergs wecken?"], {
            choices: ["Ja, ich bin bereit!", "Noch nicht"],
            onDone: (choice) => {
              if (choice !== 0) return;
              this.audio.play("thunder");
              const wild = this.wildlife.spawnLegendary("ignaron", 36, 274, -209);
              this.vfx.sparkle(wild.pos.clone().add(new Vector3(0, 1.5, 0)), 0xff7a20, 2.5);
              this.world.scene.add(this.vfx.group);
              void this.startBattle(wild, null);
            },
          });
        }
        return;
      }
      default: {
        const key = `talk_${def.id}`;
        const n = s.flags[key] ? 1 : 0;
        s.flags[key] = !s.flags[key];
        say([def.lines[n % def.lines.length]]);
      }
    }
  }

  /** Arena leaders only fight once both arena trainers are beaten. */
  private missingJuniors(npcId: string) {
    const arena = arenaOf(npcId);
    if (!arena || arena.leader !== npcId) return 0;
    return arena.juniors.filter((id) => !this.save!.defeated.includes(id)).length;
  }

  private challenge(npc: Npc) {
    this.audio.play("encounter");
    this.openDialog(npc.def.name, npc.def.lines, {
      focus: npc.position,
      onDone: () => void this.startBattle(null, npc),
    });
  }

  chooseStarter(species: string) {
    const s = this.save;
    if (!s || s.flags.starter) return;
    const starter = createCreature(species, 5, false);
    s.team.push(starter);
    s.flags.starter = true;
    s.seen.push(species);
    s.caught.push(species);
    s.inventory = { kugel: 10, trank: 5, kraut: 2 };
    this.publishAll();
    store.set({ overlay: null });
    this.audio.play("caught");
    const professor = this.npcs.find((n) => n.def.id === "professor")!;
    this.openDialog(professor.def.name, [
      `${SPECIES[species].name}! Eine ausgezeichnete Wahl. Ihr werdet ein tolles Team!`,
      "Hier sind 10 Fangkugeln, 5 Heiltränke und Heilkraut. Drücke T für dein Team, I für den Beutel und M für die Karte.",
      "Wilde Pokemuns verstecken sich im hohen Gras – lauf hindurch, dann springen sie hervor. Und acht Arenen warten auf dich!",
    ], { focus: professor.position, onDone: () => void this.saveGame(false) });
    this.wildlife.immunity = 4;
  }

  // ---------------------------------------------------------------------------
  // Items, team and shop
  // ---------------------------------------------------------------------------

  private addItem(id: string, count: number) {
    const s = this.save!;
    s.inventory[id] = (s.inventory[id] ?? 0) + count;
    store.set({ inventory: { ...s.inventory } });
  }

  buy(id: string, count: number) {
    const s = this.save;
    const item = ITEMS[id];
    if (!s || !item) return;
    const price = item.price * count;
    if (s.money < price) {
      toast("Dafür reicht dein Geld nicht.", "warn");
      return;
    }
    s.money -= price;
    this.addItem(id, count);
    store.set({ money: s.money });
    this.audio.play("coin");
  }

  private canUse(id: string, c: CreatureInstance) {
    const item = ITEMS[id];
    if (item.kind === "heal") return c.hp > 0 && c.hp < maxHp(c);
    if (item.kind === "revive") return c.hp <= 0;
    if (item.kind === "cure") return !!c.status && c.hp > 0;
    if (item.kind === "levelup") return c.level < 60 && c.hp > 0;
    return false;
  }

  useItemOutside(id: string, uid: string) {
    const s = this.save;
    if (!s || !(s.inventory[id] > 0)) return;
    const c = s.team.find((x) => x.uid === uid);
    if (!c || !this.canUse(id, c)) {
      toast("Das würde nichts bewirken.", "warn");
      return;
    }
    const item = ITEMS[id];
    const name = SPECIES[c.species].name;
    if (item.kind === "heal") c.hp = Math.min(maxHp(c), c.hp + item.value);
    else if (item.kind === "revive") c.hp = Math.floor(maxHp(c) * item.value);
    else if (item.kind === "cure") c.status = null;
    else {
      const res = gainXp(c, Math.max(1, Math.ceil(0.8 * Math.pow(c.level + 1, 3)) - c.xp));
      toast(`${name} erreicht Level ${c.level}!`, "good");
      for (const move of res.learned) toast(`${name} lernt ${MOVES[move].name}!`, "good");
    }
    s.inventory[id] -= 1;
    this.audio.play(item.kind === "levelup" ? "levelup" : "heal");
    this.publishAll();
  }

  moveTeam(uid: string, direction: -1 | 1) {
    const s = this.save;
    if (!s) return;
    const i = s.team.findIndex((c) => c.uid === uid);
    const j = i + direction;
    if (i < 0 || j < 0 || j >= s.team.length) return;
    [s.team[i], s.team[j]] = [s.team[j], s.team[i]];
    this.audio.play("click");
    this.publishAll();
  }

  toBox(uid: string) {
    const s = this.save;
    if (!s) return;
    const c = s.team.find((x) => x.uid === uid);
    if (!c) return;
    if (!s.team.some((x) => x.uid !== uid && x.hp > 0)) {
      toast("Mindestens ein kampffähiges Pokemun muss im Team bleiben.", "warn");
      return;
    }
    s.team = s.team.filter((x) => x !== c);
    s.box.push(c);
    this.audio.play("click");
    this.publishAll();
  }

  fromBox(uid: string) {
    const s = this.save;
    if (!s) return;
    const c = s.box.find((x) => x.uid === uid);
    if (!c) return;
    if (s.team.length >= 6) {
      toast("Dein Team ist voll (6 Pokemuns).", "warn");
      return;
    }
    s.box = s.box.filter((x) => x !== c);
    s.team.push(c);
    this.audio.play("click");
    this.publishAll();
  }

  async fastTravel(id: string) {
    const s = this.save;
    const point = SPAWN_POINTS[id];
    if (!s || !point || !s.visited.includes(id)) return;
    store.set({ overlay: null });
    await this.fade(true);
    this.player.teleport(point[0], point[1], this.world.hf, this.camYaw);
    this.snapCamera = true;
    this.mode = "explore";
    this.wildlife.clear();
    this.wildlife.immunity = 3;
    this.trainerCooldown = 3;
    this.world.terrain.update(point[0], point[1], true);
    this.world.flora.update(point[0], point[1], true);
    await this.tween(0.2);
    await this.fade(false);
  }

  // ---------------------------------------------------------------------------
  // Battles
  // ---------------------------------------------------------------------------

  private publishBattle() {
    const b = this.session;
    const s = this.save;
    if (!b || !s) return;
    const d = b.director.display;
    const mine = b.battle.team[d.playerIndex];
    const foe = b.battle.foes[d.foeIndex];
    const spec = SPECIES[foe.species];
    store.set({
      battle: {
        trainer: b.npc?.def.name ?? null,
        player: {
          ...creatureView(mine),
          level: d.playerLevel,
          hp: d.playerHp,
          maxHp: maxHp({ species: mine.species, level: d.playerLevel }),
          status: d.playerStatus,
        },
        foe: {
          species: foe.species,
          name: spec.name,
          level: foe.level,
          hp: d.foeHp,
          maxHp: maxHp(foe),
          status: d.foeStatus,
          shiny: foe.shiny,
          types: spec.types,
        },
        message: b.message,
        mode: b.mode,
        foeParty: b.npc ? b.battle.foes.map((c, i) => c.hp > 0 || (i === d.foeIndex && d.foeHp > 0)) : null,
        caughtBefore: s.caught.includes(foe.species),
      },
      team: s.team.map(creatureView),
      inventory: { ...s.inventory },
    });
  }

  private hooks() {
    return {
      message: (text: string) => {
        if (!this.session) return;
        this.session.message = text;
        this.publishBattle();
      },
      publish: () => this.publishBattle(),
    };
  }

  private markSeen(species: string) {
    const s = this.save!;
    if (!s.seen.includes(species)) s.seen.push(species);
  }

  private async startBattle(wild: Wild | null, npc: Npc | null) {
    const s = this.save;
    if (!s || this.busy || !s.team.some((c) => c.hp > 0)) return;
    this.busy = true;
    this.mode = "battle";
    this.audio.play("encounter");
    this.input.endFrame();
    store.set({ fade: true, dialog: null });
    await this.tween(0.34);

    const foes = wild ? [wild.data] : (npc!.def.team ?? []).map((t) => createCreature(t.species, t.level, false));
    const battle = new Battle(s.team, foes, { trainer: !!npc, trainerName: npc?.def.name });
    const director = new BattleDirector(this.vfx, this.audio, this.world.hf, this.world.colliders);
    this.world.scene.add(director.stage);
    const foePos = wild ? wild.pos : npc!.position;
    const arena = npc && arenaOf(npc.def.id);
    if (arena) director.court = { center: new Vector3(arena.x, this.world.hf.heightAt(arena.x, arena.z), arena.z), face: arena.face };
    director.setup(battle, this.player.position, foePos);
    this.session = { battle, director, wild, npc, message: "", mode: "wait" };
    for (const c of foes.slice(0, 1)) this.markSeen(c.species);

    // Stage the trainers and hide bystanders.
    const spot = director.trainerSpot;
    const yaw = Math.atan2(director.foeSpot.x - spot.x, director.foeSpot.z - spot.z);
    this.player.teleport(spot.x, spot.z, this.world.hf, yaw);
    this.player.position.y = spot.y;
    this.player.character.root.position.y = spot.y;
    this.camYaw = yaw;
    if (npc?.character) {
      npc.character.root.position.copy(director.foeTrainerSpot);
      npc.character.root.rotation.y = yaw + Math.PI;
    }
    this.wildlife.group.visible = false;
    director.onThrow = () => {
      this.player.character.airborne = true;
      void this.tween(0.25).then(() => (this.player.character.airborne = false));
    };
    this.snapCamera = true;
    this.publishBattle();
    store.set({ fade: false });

    const name = SPECIES[foes[0].species].name;
    const intro = npc
      ? `${npc.def.name} schickt ${name} in den Kampf!`
      : foes[0].shiny
        ? `✨ Ein schillerndes ${name} erscheint!`
        : wild!.legendary
          ? `Das legendäre ${name} erhebt sich!`
          : `Ein wildes ${name} erscheint!`;
    await director.intro(intro, this.hooks());
    if (!this.session) return;
    this.session.mode = "action";
    this.session.message = `Was soll ${SPECIES[battle.active.species].name} tun?`;
    this.publishBattle();
    this.busy = false;
  }

  async battleAction(action: BattleAction) {
    const b = this.session;
    const s = this.save;
    if (!b || !s || b.mode !== "action") return;
    if (action.kind === "item") {
      const item = ITEMS[action.itemId];
      if (!item || !(s.inventory[action.itemId] > 0)) return;
      if (item.kind === "ball" && b.npc) {
        b.message = "Die Pokemuns anderer Trainer kann man nicht fangen!";
        this.publishBattle();
        return;
      }
      if (item.kind !== "ball") {
        const target = s.team[action.targetIndex];
        if (!target || item.kind === "levelup" || !this.canUse(action.itemId, target)) {
          b.message = "Das würde nichts bewirken.";
          this.publishBattle();
          return;
        }
      }
      s.inventory[action.itemId] -= 1;
    }
    if (action.kind === "move") {
      const slot = b.battle.active.moves[action.index];
      if (!slot || (slot.pp <= 0 && b.battle.active.moves.some((m) => m.pp > 0))) return;
    }
    this.audio.play("confirm");
    b.mode = "wait";
    this.publishBattle();
    const events = b.battle.turn(action);
    await this.resolve(events);
  }

  async battleSwitch(index: number) {
    const b = this.session;
    if (!b) return;
    if (b.mode === "action") {
      await this.battleAction({ kind: "switch", index });
      return;
    }
    if (b.mode !== "switch") return;
    const events = b.battle.replaceFainted(index);
    if (!events.length) return;
    b.mode = "wait";
    this.publishBattle();
    await this.resolve(events);
  }

  private async resolve(events: ReturnType<Battle["turn"]>) {
    const b = this.session!;
    await b.director.play(events, this.hooks());
    if (this.session !== b) return;
    const { battle, director } = b;
    for (const c of battle.foes.slice(0, battle.foeIndex + 1)) this.markSeen(c.species);
    director.display.playerHp = battle.active.hp;
    director.display.playerLevel = battle.active.level;
    director.display.playerStatus = battle.active.status;
    director.display.foeHp = battle.foe.hp;
    director.display.foeStatus = battle.foe.status;
    if (battle.result) {
      await this.finishBattle();
      return;
    }
    if (battle.needsSwitch) {
      b.mode = "switch";
      b.message = "Welches Pokemun soll weiterkämpfen?";
    } else {
      b.mode = "action";
      b.message = `Was soll ${SPECIES[battle.active.species].name} tun?`;
    }
    this.publishBattle();
  }

  private async finishBattle() {
    const b = this.session!;
    const s = this.save!;
    const { battle, wild, npc, director } = b;
    const result = battle.result!;
    const lines: string[] = [];

    if (result === "win" && npc) {
      const reward = npc.def.reward ?? 300;
      s.money += reward;
      s.defeated.push(npc.def.id);
      lines.push(npc.def.winLine ?? "Gut gekämpft!", `Du erhältst ${reward} ¥ Preisgeld.`);
      if (npc.def.badge && !s.badges.includes(npc.def.badge)) {
        s.badges.push(npc.def.badge);
        const badge = BADGES[npc.def.badge];
        lines.push(`${badge.icon} Du hast das ${badge.name} erhalten! (${s.badges.length}/${Object.keys(BADGES).length})`);
      }
    } else if (result === "win" && wild) {
      const money = 20 + wild.data.level * 6;
      s.money += money;
      toast(`+${money} ¥ gefunden`, "info");
    }
    if (result === "caught" && wild) {
      const creature = wild.data;
      if (!s.caught.includes(creature.species)) {
        s.caught.push(creature.species);
        toast(`📖 ${SPECIES[creature.species].name} wurde im Pokemundex erfasst!`, "good");
      }
      if (s.team.length < 6) s.team.push(creature);
      else {
        s.box.push(creature);
        toast(`${SPECIES[creature.species].name} wurde in die Box gebracht.`, "info");
      }
    }
    if (wild?.legendary) {
      const species = wild.data.species;
      // The two old legends settle after a win; the new ones return until they are caught.
      if (result === "caught" || (result === "win" && (species === "ignaron" || species === "nimbara"))) s.flags[species] = true;
      else if (result === "win") toast(`${SPECIES[species].name} zieht sich zurück. Später kannst du es erneut versuchen.`, "info", 7000);
      if (species === "ignaron" && s.flags.ignaron) lines.push("Die Glut beruhigt sich. Der Wächter erkennt deine Stärke an!");
      this.wildlife.rest(species, result === "win" ? 180 : 40);
    }

    await this.tween(0.6);
    store.set({ fade: true });
    await this.tween(0.36);

    director.dispose();
    this.world.scene.remove(director.stage);
    this.session = null;
    store.set({ battle: null });
    this.wildlife.group.visible = true;
    if (wild && (wild.grass || result === "win" || result === "caught" || (wild.legendary && result !== "fled"))) this.wildlife.remove(wild);
    else if (wild) {
      wild.data.status = null;
      wild.obj.root.visible = true;
      if (wild.legendary) this.wildlife.remove(wild);
    }
    this.wildlife.immunity = 3.5;
    this.trainerCooldown = 4;
    if (npc?.character) {
      npc.character.root.position.copy(npc.position);
      npc.character.root.rotation.y = npc.homeYaw;
    }
    this.mode = "explore";
    this.busy = false;
    this.snapCamera = true;
    this.camPitch = 0.28;
    this.camDist = 6.4;

    if (result === "lose") {
      for (const c of s.team) healFull(c);
      s.money = Math.floor(s.money * 0.9);
      this.player.teleport(s.respawn.x, s.respawn.z, this.world.hf, Math.PI);
      this.camYaw = Math.PI;
      this.wildlife.clear();
    }
    this.publishAll();
    store.set({ fade: false });
    void this.saveGame(false);

    if (result === "lose") {
      this.openDialog("…", [
        "Dir wurde schwarz vor Augen …",
        "Jemand hat dich und deine Pokemuns ins Pflegehaus gebracht. Alle sind wieder fit!",
      ]);
    } else if (lines.length) {
      this.openDialog(npc?.def.name ?? "Legende", lines, {
        focus: npc?.position,
        onDone: () => void this.checkEvolutions(),
      });
      if (npc?.def.badge) this.audio.play("badge");
    } else await this.checkEvolutions();
  }

  // ---------------------------------------------------------------------------
  // Evolution
  // ---------------------------------------------------------------------------

  private async checkEvolutions() {
    const s = this.save;
    if (!s) return;
    for (const c of s.team) {
      const into = pendingEvolution(c);
      if (into && c.hp > 0 && this.mode === "explore") await this.runEvolution(c, into);
    }
  }

  private async runEvolution(c: CreatureInstance, into: string) {
    this.mode = "evolution";
    const from = c.species;
    store.set({ evolution: { from: SPECIES[from].name, to: "" } });
    this.wildlife.group.visible = false;
    const p = this.player.position;
    const creature = new Creature3D(from, c.shiny);
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    const x = p.x + fx * 2.6;
    const z = p.z + fz * 2.6;
    creature.root.position.set(x, this.world.hf.groundAt(x, z), z);
    creature.root.rotation.y = this.camYaw + Math.PI;
    this.world.scene.add(creature.root);
    this.evolving = creature;
    this.world.scene.add(this.vfx.group);
    this.player.character.root.visible = false;
    await this.tween(1.2);
    this.audio.play("evolve");
    creature.setWhite(true);
    let current = from;
    for (let i = 0; i < 12; i++) {
      current = current === from ? into : from;
      creature.setSpecies(current);
      this.vfx.sparkle(creature.root.position.clone().add(new Vector3(0, 0.6, 0)), 0xbfe8ff, 0.8);
      await this.tween(Math.max(0.09, 0.42 - i * 0.033), (k) => creature.root.scale.setScalar(0.8 + Math.sin(k * Math.PI) * 0.25));
    }
    creature.setSpecies(into);
    creature.root.scale.setScalar(1);
    creature.setWhite(false);
    const learned = evolve(c, into);
    if (!this.save!.seen.includes(into)) this.save!.seen.push(into);
    if (!this.save!.caught.includes(into)) this.save!.caught.push(into);
    this.vfx.sparkle(creature.root.position.clone().add(new Vector3(0, 1, 0)), 0xffe06a, 2);
    this.audio.play("caught");
    store.set({ evolution: { from: SPECIES[from].name, to: SPECIES[into].name } });
    await this.tween(3);
    creature.dispose();
    this.evolving = null;
    this.player.character.root.visible = true;
    this.wildlife.group.visible = true;
    store.set({ evolution: null });
    for (const move of learned) toast(`${SPECIES[into].name} lernt ${MOVES[move].name}!`, "good");
    this.mode = "explore";
    this.publishAll();
    void this.saveGame(false);
  }

  // ---------------------------------------------------------------------------
  // Touch helpers and teardown
  // ---------------------------------------------------------------------------

  touchMove(x: number, y: number, run: boolean) {
    this.input.touch.x = x;
    this.input.touch.y = y;
    this.input.touch.run = run;
  }

  press(code: string) {
    this.input.press(code);
  }

  playUi(name: "click" | "confirm" | "back") {
    this.audio.unlock();
    this.audio.play(name);
  }

  get isSoftwareRenderer() {
    return this.software;
  }

  dispose() {
    this.disposed = true;
    void this.renderer?.setAnimationLoop(null);
    window.removeEventListener("resize", this.onResize);
    this.input.dispose();
    this.audio.dispose();
    this.postfx?.dispose();
    this.world?.env.dispose();
    this.world?.water.dispose();
    this.portraits?.dispose();
    this.renderer?.dispose();
  }
}
