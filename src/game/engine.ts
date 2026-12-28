import * as THREE from "three/webgpu";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildTerrainMesh, buildWater, createDetailTexture } from "./terrain";
import { buildProps, type PropHandles } from "./props";
import { Environment, SKY_RADIUS } from "./environment";
import { HALF_WORLD, dominantBiome, nearestLandmark, sampleTerrain } from "./world";
import type { GraphicsSettings, Season, Weather } from "./settings";

export interface EngineHud {
  backend: string;
  location: string;
  biome: string;
  hour: number;
  timeLabel: string;
  season: Season;
  weather: Weather;
}

const BIOME_LABELS: Record<string, string> = {
  meadow: "Meadows",
  forest: "Forest",
  mountain: "Mountains",
  canyon: "Red Canyon",
  desert: "Desert",
  volcano: "Volcanic slopes",
  beach: "Coast",
  mud: "Riverbank",
  sea: "Open sea",
};

/** True when the browser exposes the WebGPU entry point. */
function hasWebGPU(): boolean {
  return typeof navigator !== "undefined" && "gpu" in navigator && Boolean((navigator as { gpu?: unknown }).gpu);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function buildSky(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(SKY_RADIUS, 32, 16);
  geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false }),
  );
  mesh.name = "sky";
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Owns the Three.js WebGPU renderer (automatic WebGL 2 fallback), the scene,
 * the camera rig, the environment (time, weather, seasons) and the frame loop.
 */
export class PocketlingsEngine {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.5, 2200);
  readonly sun = new THREE.DirectionalLight("#fff1d6", 2.8);
  readonly hemi = new THREE.HemisphereLight("#cfe9ff", "#4d7a33", 1.1);
  onHud: ((hud: EngineHud) => void) | null = null;
  backend = "";

  private renderer: THREE.WebGPURenderer | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private props: PropHandles | null = null;
  private environment: Environment | null = null;
  private terrainMaterial: THREE.MeshStandardMaterial | null = null;
  private terrainTex: THREE.CanvasTexture | null = null;
  private sky: THREE.Mesh | null = null;
  private clock = new THREE.Clock();
  private keys = new Set<string>();
  private yaw = 0.7;
  private pitch = 0.5;
  private dist = 46;
  private focus = new THREE.Vector3(10, 4, 30);
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private hudTimer = 0;
  private disposed = false;
  private tmp = new THREE.Vector3();

  private onKeyDown = (e: KeyboardEvent) => this.keys.add(e.key.toLowerCase());
  private onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase());
  private onPointerDown = (e: PointerEvent) => {
    this.dragging = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };
  private onPointerUp = () => {
    this.dragging = false;
  };
  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    this.yaw -= (e.clientX - this.lastX) * 0.005;
    this.pitch = clamp(this.pitch + (e.clientY - this.lastY) * 0.004, 0.15, 1.35);
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };
  private onWheel = (e: WheelEvent) => {
    this.dist = clamp(this.dist * (1 + Math.sign(e.deltaY) * 0.08), 12, 140);
    e.preventDefault();
  };
  private onResize = () => this.resize();

  constructor(
    private container: HTMLElement,
    public settings: GraphicsSettings,
  ) {}

  /** Creates the renderer (WebGPU, else WebGL 2) and builds the world. */
  async init(): Promise<void> {
    const { renderer, backend } = await this.createRenderer();
    if (this.disposed) {
      renderer.dispose();
      renderer.domElement.remove();
      return;
    }
    const r = renderer;
    this.renderer = r;
    this.backend = backend;
    this.canvas = r.domElement;

    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.settings.pixelRatioCap));
    r.setSize(Math.max(1, this.container.clientWidth), Math.max(1, this.container.clientHeight), false);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = this.settings.shadows;
    r.shadowMap.type = THREE.PCFSoftShadowMap;

    // Image-based lighting from a generated studio environment (HDR-style reflections).
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    this.scene.fog = new THREE.FogExp2("#bfdcef", this.settings.fogDensity);
    this.sky = buildSky();
    this.scene.add(this.sky);
    this.scene.add(this.hemi);

    this.sun.castShadow = this.settings.shadows;
    this.sun.shadow.mapSize.set(this.settings.shadowMapSize, this.settings.shadowMapSize);
    const sc = this.sun.shadow.camera;
    sc.left = -110;
    sc.right = 110;
    sc.top = 110;
    sc.bottom = -110;
    sc.near = 10;
    sc.far = 420;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);

    this.terrainTex = createDetailTexture(this.settings.anisotropy);
    const terrain = buildTerrainMesh(this.terrainTex, this.settings.bumpScale);
    this.terrainMaterial = terrain.material as THREE.MeshStandardMaterial;
    this.scene.add(terrain);
    this.scene.add(buildWater());
    this.props = buildProps();
    this.scene.add(this.props.group);

    this.environment = new Environment(
      {
        scene: this.scene,
        sun: this.sun,
        hemi: this.hemi,
        sky: this.sky,
        props: this.props,
        terrainMaterial: this.terrainMaterial,
      },
      this.settings.fogDensity,
      this.settings.particles,
    );
    this.environment.setHour(9);
    this.environment.update(0, this.focus);

    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("resize", this.onResize);
    this.resize();
  }

  private async createRenderer(): Promise<{ renderer: THREE.WebGPURenderer; backend: string }> {
    const make = (forceWebGL: boolean) => {
      const canvas = document.createElement("canvas");
      canvas.className = "block h-full w-full outline-none";
      this.container.appendChild(canvas);
      const renderer = new THREE.WebGPURenderer({
        canvas,
        antialias: true,
        forceWebGL,
        powerPreference: "high-performance",
      });
      return { canvas, renderer };
    };

    const first = make(false);
    try {
      await first.renderer.init();
      return { renderer: first.renderer, backend: hasWebGPU() ? "WebGPU" : "WebGL 2" };
    } catch (error) {
      console.warn("[pocketlings] WebGPU unavailable, using WebGL 2 fallback.", error);
      first.renderer.dispose();
      first.canvas.remove();
    }

    // A canvas can hold only one context type, so the fallback gets a fresh canvas.
    const second = make(true);
    await second.renderer.init();
    return { renderer: second.renderer, backend: "WebGL 2" };
  }

  /** Starts the render loop. */
  start(): void {
    if (!this.renderer) return;
    this.clock.start();
    this.renderer.setAnimationLoop(() => this.tick());
  }

  private tick(): void {
    if (!this.renderer) return;
    const dt = Math.min(0.05, this.clock.getDelta());
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  private update(dt: number): void {
    // Camera-relative movement on the ground plane (WASD / arrows).
    let mx = 0;
    let mz = 0;
    if (this.keys.has("w") || this.keys.has("arrowup")) mz -= 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) mz += 1;
    if (this.keys.has("a") || this.keys.has("arrowleft")) mx -= 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) mx += 1;
    if (mx !== 0 || mz !== 0) {
      const len = Math.hypot(mx, mz);
      mx /= len;
      mz /= len;
      const speed = 34 * (this.dist / 46) * dt;
      const fx = -Math.sin(this.yaw);
      const fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw);
      const rz = -Math.sin(this.yaw);
      this.focus.x += (rx * mx + fx * -mz) * speed;
      this.focus.z += (rz * mx + fz * -mz) * speed;
    }
    this.focus.x = clamp(this.focus.x, -HALF_WORLD + 8, HALF_WORLD - 8);
    this.focus.z = clamp(this.focus.z, -HALF_WORLD + 8, HALF_WORLD - 8);
    const ground = sampleTerrain(this.focus.x, this.focus.z).h;
    this.focus.y += (Math.max(ground, 0.6) + 2 - this.focus.y) * Math.min(1, dt * 5);

    // Time, weather, sun, sky and particles.
    this.environment?.update(dt, this.focus);

    // Orbit camera, kept above the terrain.
    const cp = Math.cos(this.pitch);
    this.tmp.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp).multiplyScalar(this.dist);
    const pos = this.camera.position.copy(this.focus).add(this.tmp);
    const camGround = sampleTerrain(pos.x, pos.z).h;
    if (pos.y < camGround + 1.5) pos.y = camGround + 1.5;
    this.camera.lookAt(this.focus);
    if (this.sky) this.sky.position.copy(this.camera.position);

    this.hudTimer -= dt;
    if (this.hudTimer <= 0 && this.onHud && this.environment) {
      this.hudTimer = 0.25;
      const s = sampleTerrain(this.focus.x, this.focus.z);
      const { landmark, distance } = nearestLandmark(this.focus.x, this.focus.z);
      const biome = dominantBiome(s);
      const d = this.environment.describe();
      this.onHud({
        backend: this.backend,
        location: distance < landmark.radius + 6 ? landmark.name : BIOME_LABELS[biome] ?? "Wilds",
        biome: BIOME_LABELS[biome] ?? "Wilds",
        hour: d.hour,
        timeLabel: d.timeLabel,
        season: d.season,
        weather: d.weather,
      });
    }
  }

  /** Manual weather override (the environment changes it again later on its own). */
  setWeather(w: Weather): void {
    this.environment?.setWeather(w);
  }

  setSeason(s: Season): void {
    this.environment?.setSeason(s);
  }

  setHour(h: number): void {
    this.environment?.setHour(h);
  }

  setTimeScale(s: number): void {
    this.environment?.setTimeScale(s);
  }

  /** Applies graphics settings at runtime without rebuilding the world. */
  applySettings(next: GraphicsSettings): void {
    const prev = this.settings;
    this.settings = next;
    if (!this.renderer) return;
    const r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, next.pixelRatioCap));
    r.shadowMap.enabled = next.shadows;
    this.sun.castShadow = next.shadows;
    if (next.shadowMapSize !== prev.shadowMapSize) {
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
      this.sun.shadow.mapSize.set(next.shadowMapSize, next.shadowMapSize);
    }
    if (this.terrainTex) {
      this.terrainTex.anisotropy = next.anisotropy;
      this.terrainTex.needsUpdate = true;
    }
    if (this.terrainMaterial) this.terrainMaterial.bumpScale = next.bumpScale;
    this.environment?.setBaseFog(next.fogDensity);
    this.environment?.setParticleDensity(next.particles);
    if (this.scene.fog instanceof THREE.FogExp2) this.scene.fog.density = next.fogDensity;
    this.resize();
  }

  private resize(): void {
    if (!this.renderer) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Stops the loop, removes listeners and frees GPU resources. */
  dispose(): void {
    this.disposed = true;
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("resize", this.onResize);
    if (this.canvas) {
      this.canvas.removeEventListener("pointerdown", this.onPointerDown);
      this.canvas.removeEventListener("wheel", this.onWheel);
    }
    if (this.renderer) {
      this.renderer.setAnimationLoop(null);
      this.scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh || (obj as THREE.Points).isPoints || (obj as THREE.LineSegments).isLineSegments) {
          mesh.geometry?.dispose();
          const mat = mesh.material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else if (mat) mat.dispose();
        }
      });
      this.renderer.dispose();
      this.canvas?.remove();
      this.renderer = null;
    }
  }
}
