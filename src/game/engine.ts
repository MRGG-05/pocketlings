import * as THREE from "three/webgpu";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildTerrainMesh, buildWater, createDetailTexture } from "./terrain";
import { buildProps, type PropHandles } from "./props";
import { HALF_WORLD, dominantBiome, nearestLandmark, sampleTerrain } from "./world";
import type { GraphicsSettings } from "./settings";

export interface EngineHud {
  backend: string;
  location: string;
  biome: string;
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
  const radius = 900;
  const geo = new THREE.SphereGeometry(radius, 32, 16);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const zenith = new THREE.Color("#2f78d6");
  const horizon = new THREE.Color("#bfe3fb");
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / radius;
    const t = Math.pow(Math.max(0, y), 0.6);
    c.copy(horizon).lerp(zenith, t);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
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
 * the camera rig and the frame loop.
 */
export class PocketlingsEngine {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.5, 2200);
  readonly sun = new THREE.DirectionalLight("#fff1d6", 2.8);
  readonly hemi = new THREE.HemisphereLight("#cfe9ff", "#4d7a33", 1.1);
  onHud: ((hud: EngineHud) => void) | null = null;
  backend = "";

  private renderer: THREE.WebGPURenderer | null = null;
  private props: PropHandles | null = null;
  private sky: THREE.Mesh | null = null;
  private clock = new THREE.Clock();
  private keys = new Set<string>();
  private yaw = 0.7;
  private pitch = 0.5;
  private dist = 46;
  private focus = new THREE.Vector3(10, 4, 30);
  private sunDir = new THREE.Vector3(0.5, 0.8, 0.35).normalize();
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private hudTimer = 0;
  private disposed = false;
  private tmp = new THREE.Vector3();
  private canvas: HTMLCanvasElement | null = null;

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
      return;
    }
    this.renderer = renderer;
    this.backend = backend;
    this.canvas = renderer.domElement;
    const r = renderer;
    const size = this.settings.shadowMapSize;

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
    this.sun.shadow.mapSize.set(size, size);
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

    const detail = createDetailTexture(this.settings.anisotropy);
    this.scene.add(buildTerrainMesh(detail, this.settings.bumpScale));
    this.scene.add(buildWater());
    this.props = buildProps();
    this.scene.add(this.props.group);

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

    // Orbit camera, kept above the terrain.
    const cp = Math.cos(this.pitch);
    this.tmp.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp).multiplyScalar(this.dist);
    const pos = this.camera.position.copy(this.focus).add(this.tmp);
    const camGround = sampleTerrain(pos.x, pos.z).h;
    if (pos.y < camGround + 1.5) pos.y = camGround + 1.5;
    this.camera.lookAt(this.focus);

    // Sun follows the focus so shadows stay around the player.
    this.sun.position.copy(this.focus).addScaledVector(this.sunDir, 160);
    this.sun.target.position.copy(this.focus);
    this.sun.target.updateMatrixWorld();
    if (this.sky) this.sky.position.copy(this.camera.position);

    this.hudTimer -= dt;
    if (this.hudTimer <= 0 && this.onHud) {
      this.hudTimer = 0.25;
      const s = sampleTerrain(this.focus.x, this.focus.z);
      const { landmark, distance } = nearestLandmark(this.focus.x, this.focus.z);
      const biome = dominantBiome(s);
      const biomeLabel = BIOME_LABELS[biome] ?? "Wilds";
      const location = distance < landmark.radius + 6 ? landmark.name : biomeLabel;
      this.onHud({ backend: this.backend, location, biome: biomeLabel });
    }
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
        if (mesh.isMesh) {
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
