/** Kartenbild aus den gebackenen Hoehendaten. */
import { GRID, bakeFields } from "../game/world/map";

let cache: HTMLCanvasElement | null = null;
export const MAP_PX = 400;

export async function mapImage() {
  if (cache) return cache;
  const f = await bakeFields(() => {});
  const c = document.createElement("canvas");
  c.width = c.height = MAP_PX;
  const g = c.getContext("2d")!;
  const img = g.createImageData(MAP_PX, MAP_PX);
  const s = (GRID - 1) / MAP_PX;
  for (let y = 0; y < MAP_PX; y++)
    for (let x = 0; x < MAP_PX; x++) {
      const k = Math.floor(y * s) * GRID + Math.floor(x * s);
      const h = f.height[k];
      const [sand, rock, snow, path] = [0, 1, 2, 3].map((i) => f.splat[k * 4 + i] / 255);
      const forest = f.aux[k * 4 + 1] / 255;
      const canyon = f.aux[k * 4 + 2] / 255;
      const ash = f.aux[k * 4 + 3] / 255;
      const lava = f.aux[k * 4] / 255;
      let col = [122, 200, 80];
      const mix = (t: number[], a: number) => (col = col.map((v, i) => v + (t[i] - v) * a));
      mix([52, 130, 70], forest * 0.8);
      mix([240, 210, 140], sand);
      mix([205, 115, 70], canyon);
      mix([150, 140, 135], rock);
      mix([95, 75, 78], ash);
      mix([250, 252, 255], snow);
      mix([240, 225, 180], path);
      mix([255, 120, 20], lava);
      if (h < 0) col = h < -5 ? [40, 112, 200] : [80, 180, 225];
      const shade = h < 0 ? 1 : 1 + Math.max(-0.3, Math.min(0.3, (h - f.height[Math.max(0, k - GRID * 2 - 2)]) * 0.05));
      img.data.set([col[0] * shade, col[1] * shade, col[2] * shade, 255], (y * MAP_PX + x) * 4);
    }
  g.putImageData(img, 0, 0);
  cache = c;
  return c;
}
