import {
  Box3,
  Color,
  DirectionalLight,
  HemisphereLight,
  PerspectiveCamera,
  RenderTarget,
  Scene,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import { Creature3D } from "../creatures/creature3d";

const SIZE = 192;

/** Renders creature portraits from their 3D models for menus and battle UI. */
export class Portraits {
  private scene = new Scene();
  private camera = new PerspectiveCamera(26, 1, 0.05, 60);
  private target = new RenderTarget(SIZE, SIZE, { samples: 4 });
  private cache = new Map<string, string>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private renderer: WebGPURenderer,
    private webgpu: boolean,
  ) {
    const sun = new DirectionalLight(0xfff2dd, 2.6);
    sun.position.set(1.5, 2.5, 2.2);
    this.scene.add(sun, new HemisphereLight(0xcfe4ff, 0x7a6a55, 1.5));
  }

  get(species: string, shiny = false): Promise<string> {
    const key = `${species}:${shiny ? 1 : 0}`;
    const hit = this.cache.get(key);
    if (hit) return Promise.resolve(hit);
    const job = this.queue.then(() => this.cache.get(key) ?? this.draw(species, shiny, key));
    this.queue = job.catch(() => undefined);
    return job;
  }

  private async draw(species: string, shiny: boolean, key: string) {
    const creature = new Creature3D(species, shiny);
    creature.root.rotation.y = 0.5;
    creature.update(0.001);
    this.scene.add(creature.root);
    creature.root.updateMatrixWorld(true);
    const box = new Box3().setFromObject(creature.root);
    const center = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    const radius = Math.max(size.x, size.y, size.z * 0.8) * 0.56 + 0.04;
    const dist = radius / Math.tan((this.camera.fov * Math.PI) / 360);
    this.camera.position.set(center.x, center.y + dist * 0.14, center.z + dist);
    this.camera.lookAt(center);

    const renderer = this.renderer;
    const previous = renderer.getRenderTarget();
    const clear = renderer.getClearColor(new Color() as never).clone();
    const alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(previous);
    renderer.setClearColor(clear, alpha);
    this.scene.remove(creature.root);

    const pixels = (await renderer.readRenderTargetPixelsAsync(this.target, 0, 0, SIZE, SIZE)) as Uint8Array;
    creature.dispose();

    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext("2d")!;
    const img = ctx.createImageData(SIZE, SIZE);
    const toSrgb = (v: number) => {
      const c = Math.min(1, v / 255);
      return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));
    };
    // WebGPU rows are padded to 256 bytes; WebGL rows are bottom-up.
    const rowBytes = pixels.length >= SIZE * SIZE * 4 ? (this.webgpu ? Math.ceil((SIZE * 4) / 256) * 256 : SIZE * 4) : SIZE * 4;
    for (let y = 0; y < SIZE; y++) {
      const sy = this.webgpu ? y : SIZE - 1 - y;
      for (let x = 0; x < SIZE; x++) {
        const s = sy * rowBytes + x * 4;
        const d = (y * SIZE + x) * 4;
        const a = pixels[s + 3] ?? 0;
        const unmul = a > 0 ? 255 / a : 0;
        img.data[d] = toSrgb((pixels[s] ?? 0) * unmul);
        img.data[d + 1] = toSrgb((pixels[s + 1] ?? 0) * unmul);
        img.data[d + 2] = toSrgb((pixels[s + 2] ?? 0) * unmul);
        img.data[d + 3] = a;
      }
    }
    ctx.putImageData(img, 0, 0);
    const url = canvas.toDataURL("image/png");
    this.cache.set(key, url);
    return url;
  }

  dispose() {
    this.target.dispose();
  }
}
