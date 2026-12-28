// @ts-nocheck
import * as THREE from 'three/webgpu';
import { Engine } from './engine/engine';
import { settings } from './settings';
import { WorldMap, POIS } from './world/map';
import { makeTextureBank, type TextureBank } from './world/textures';
import { Terrain } from './world/terrain';
import { Water } from './world/water';
import { Environment } from './world/environment';

export type Progress = (p: number, label: string) => void;

export class Game {
  engine!: Engine;
  map!: WorldMap;
  bank!: TextureBank;
  terrain!: Terrain;
  water!: Water;
  env!: Environment;
  player = new THREE.Vector3(0, 8, 40);
  running = false;
  last = 0;
  fps = 60;
  frame = 0;
  camTarget = new THREE.Vector3(0, 8, 0);
  camPos = new THREE.Vector3(0, 12, 50);
  unsub: (() => void) | null = null;

  static async create(container: HTMLElement, onProgress: Progress) {
    const g = new Game();
    const s = settings.get();
    onProgress(0.01, 'Renderer wird gestartet …');
    g.engine = await Engine.create(container, s);
    onProgress(0.05, `Renderer: ${g.engine.backend}`);
    g.map = new WorldMap(1337);
    await g.map.build(p => onProgress(0.05 + p * 0.2, 'Welt wird geformt …'));
    g.bank = await makeTextureBank(s.textureRes, Math.min(s.anisotropy, g.engine.renderer.getMaxAnisotropy?.() ?? 16), p => onProgress(0.25 + p * 0.25, 'Texturen werden gemalt …'));
    g.terrain = new Terrain(g.map, g.bank);
    g.engine.scene.add(g.terrain.group);
    g.water = new Water(g.map, g.bank);
    g.engine.scene.add(g.water.group);
    g.env = new Environment(g.engine.scene, g.engine.renderer);
    g.env.bind(g.terrain.uniforms, g.water.uniforms);
    const start = POIS[0];
    g.player.set(start.x, g.map.height(start.x, start.z + 30), start.z + 30);
    g.terrain.viewDistance = s.viewDistance;
    await g.terrain.prime(g.player.x, g.player.z, p => onProgress(0.5 + p * 0.3, 'Gelände wird aufgebaut …'));
    g.applyGfx();
    g.unsub = settings.subscribe((_s, changed) => g.onSettings(changed));
    onProgress(1, 'Fertig');
    return g;
  }

  applyGfx() {
    const s = settings.get();
    this.terrain.viewDistance = s.viewDistance;
    this.terrain.uniforms.parallax.value = s.parallax ? 0.14 : 0;
    this.env.sun.shadow.mapSize.set(s.shadowRes, s.shadowRes);
    this.engine.buildPipeline(s, this.env);
    this.engine.scene.fog = null;
  }

  onSettings(changed: string[]) {
    const rebuild = ['preset', 'post', 'ao', 'ssr', 'bloom', 'godrays', 'volumetricFog', 'dof', 'fxaa', 'vignette', 'grain', 'toneMapping', 'shadows', 'shadowRes', 'renderScale', 'maxPixelRatio'];
    if (changed.some(k => rebuild.includes(k))) this.applyGfx();
    else { this.engine.applySettings(settings.get()); this.terrain.viewDistance = settings.get().viewDistance; }
  }

  debugCam(x: number, y: number, z: number, tx: number, ty: number, tz: number) {
    this.camPos.set(x, y, z); this.camTarget.set(tx, ty, tz);
  }

  start() {
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.fps += (1 / Math.max(dt, 1e-4) - this.fps) * 0.05;
      this.update(dt);
      this.engine.render();
      this.frame++;
    };
    requestAnimationFrame(loop);
    window.addEventListener('resize', this.onResize);
  }
  onResize = () => this.engine.resize();

  update(dt: number) {
    const s = settings.get();
    this.env.update(dt, this.engine.camera.position, this.player, this.map.biome(this.player.x, this.player.z), s);
    const e = this.engine;
    e.camera.position.copy(this.camPos);
    e.camera.lookAt(this.camTarget);
    this.terrain.update(e.camera.position.x, e.camera.position.z, 2);
    this.water.update(e.camera.position.x, e.camera.position.z);
    // exposure
    const target = this.env.exposureTarget * s.exposure * (s.autoExposure ? 1 : 1 / this.env.exposureTarget);
    e.exposure += (target - e.exposure) * Math.min(1, dt * 1.5);
    e.renderer.toneMappingExposure = e.exposure;
  }

  dispose() {
    this.running = false;
    this.unsub?.();
    window.removeEventListener('resize', this.onResize);
    this.engine.dispose();
  }
}
