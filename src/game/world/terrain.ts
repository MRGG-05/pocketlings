/** Geländemesh in Chunks mit Splat-PBR-Material. */
import * as THREE from "three/webgpu";
import {
  attribute, cameraPosition, float, mix, mx_noise_float, normalWorldGeometry, normalize, positionWorld,
  smoothstep, texture, transformNormalToView, vec3, max, color, sin, fract, length, abs,
} from "three/tsl";
import { env } from "./env";
import { HALF, VOLCANO, heightAt, pathDistance, regions, PLACES } from "./map";
import { clamp, fbm, noise2, smooth } from "./noise";
import { createTextureSet } from "./textures";

export const CHUNKS = 10;

export interface TerrainData {
  group: THREE.Group;
  /** R = Höhe, G = Grasdichte (HalfFloat) für GPU-Gras und Wasser */
  heightTexture: THREE.DataTexture;
  grid: number;
  /** Top-Down-Farbkarte für die Minimap */
  minimap: HTMLCanvasElement;
}

export function buildTerrain(segments: number, texSize: number, aniso: number): TerrainData {
  const n = CHUNKS * segments + 1;
  const step = (HALF * 2) / (n - 1);
  const heights = new Float32Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) heights[j * n + i] = heightAt(-HALF + i * step, -HALF + j * step);
  const H = (i: number, j: number) => heights[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)];

  const normals = new Float32Array(n * n * 3);
  const splatA = new Float32Array(n * n * 4);
  const splatB = new Float32Array(n * n * 4);
  const tex = new Uint16Array(n * n * 4);
  const mini = document.createElement("canvas");
  mini.width = mini.height = n;
  const mctx = mini.getContext("2d")!;
  const img = mctx.createImageData(n, n);

  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const x = -HALF + i * step, z = -HALF + j * step, h = heights[k];
      const nx = H(i - 1, j) - H(i + 1, j), nz = H(i, j - 1) - H(i, j + 1), ny = 2 * step;
      const l = Math.hypot(nx, ny, nz);
      normals.set([nx / l, ny / l, nz / l], k * 3);
      const up = ny / l;
      const reg = regions(x, z);
      const steep = 1 - smooth(0.68, 0.86, up);

      let sand = Math.max(reg.desert, 1 - smooth(0.7, 2.2, h + noise2(x * 0.1, z * 0.1, 3) * 0.6));
      const snow = smooth(38, 52, h + fbm(x * 0.04, z * 0.04, 3, 4) * 14) * (1 - reg.volcano) * smooth(0.5, 0.75, up);
      const ash = reg.volcano * smooth(3, 14, h);
      const red = Math.max(reg.canyon, reg.desert * steep);
      let rock = Math.max(steep, smooth(24, 40, h) * (1 - snow));
      let dirt = (1 - smooth(1.8, 3.4, pathDistance(x, z) + noise2(x * 0.3, z * 0.3, 5))) * (h > 0.6 ? 1 : 0);
      for (const p of PLACES) if (p.r) dirt = Math.max(dirt, (1 - smooth(p.r * 0.2, p.r * 0.5, Math.hypot(x - p.x, z - p.z))) * 0.9);
      if (reg.forest > 0.5) dirt = Math.max(dirt, smooth(0.25, 0.5, noise2(x * 0.08, z * 0.08, 6)) * 0.45);

      rock = clamp(rock) * (1 - dirt * 0.8);
      sand = clamp(sand) * (1 - rock) * (1 - ash);
      dirt = clamp(dirt) * (1 - rock * 0.5);
      const grass = clamp(1 - Math.max(rock, sand, dirt, snow, ash, reg.canyon));

      let lava = 0;
      const dv = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
      if (dv < VOLCANO.radius) {
        const ang = Math.atan2(z - VOLCANO.z, x - VOLCANO.x);
        const stream = Math.abs(noise2(ang * 4.5 + noise2(dv * 0.04, ang, 8) * 0.8, dv * 0.012, 9));
        lava = (1 - smooth(0.02, 0.085, stream)) * (1 - smooth(60, 120, dv));
        lava = Math.max(lava, 1 - smooth(VOLCANO.crater * 0.7, VOLCANO.crater * 0.95, dv));
      }

      splatA.set([grass, sand, rock, dirt], k * 4);
      splatB.set([snow, ash, red, lava], k * 4);

      const density = grass > 0.6 && h > 0.9 && h < 30 ? grass * (1 - reg.canyon) * (1 - reg.volcano) : 0;
      tex[k * 4] = THREE.DataUtils.toHalfFloat(h);
      tex[k * 4 + 1] = THREE.DataUtils.toHalfFloat(density);
      tex[k * 4 + 3] = THREE.DataUtils.toHalfFloat(1);

      // Minimap-Farbe
      let c: number[] = [104, 178, 66];
      if (reg.forest > 0.5) c = [52, 128, 58];
      if (sand > 0.4) c = [232, 205, 130];
      if (red > 0.4) c = [196, 100, 60];
      if (rock > 0.5) c = red > 0.4 ? [168, 80, 52] : [130, 128, 130];
      if (ash > 0.4) c = [86, 64, 66];
      if (snow > 0.4) c = [240, 246, 255];
      if (dirt > 0.45) c = [198, 164, 110];
      if (lava > 0.4) c = [255, 120, 30];
      if (h < 0.1) c = [56, 140 + Math.max(-60, h * 8), 214];
      const shade = clamp(0.95 + (nx / l) * 0.7 + (nz / l) * 0.3, 0.6, 1.2);
      img.data.set([c[0] * shade, c[1] * shade, c[2] * shade, 255], k * 4);
    }
  }
  mctx.putImageData(img, 0, 0);

  const heightTexture = new THREE.DataTexture(tex, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
  heightTexture.magFilter = heightTexture.minFilter = THREE.LinearFilter;
  heightTexture.needsUpdate = true;

  const material = createTerrainMaterial(texSize, aniso);
  const group = new THREE.Group();
  const side = segments + 1;
  for (let cz = 0; cz < CHUNKS; cz++) {
    for (let cx = 0; cx < CHUNKS; cx++) {
      const pos = new Float32Array(side * side * 3);
      const nor = new Float32Array(side * side * 3);
      const a = new Float32Array(side * side * 4);
      const b = new Float32Array(side * side * 4);
      for (let j = 0; j < side; j++) {
        for (let i = 0; i < side; i++) {
          const gi = cx * segments + i, gj = cz * segments + j, g = gj * n + gi, k = j * side + i;
          pos.set([-HALF + gi * step, heights[g], -HALF + gj * step], k * 3);
          nor.set(normals.subarray(g * 3, g * 3 + 3), k * 3);
          a.set(splatA.subarray(g * 4, g * 4 + 4), k * 4);
          b.set(splatB.subarray(g * 4, g * 4 + 4), k * 4);
        }
      }
      const index: number[] = [];
      for (let j = 0; j < segments; j++)
        for (let i = 0; i < segments; i++) {
          const k = j * side + i;
          index.push(k, k + side, k + 1, k + 1, k + side, k + side + 1);
        }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
      geo.setAttribute("splatA", new THREE.BufferAttribute(a, 4));
      geo.setAttribute("splatB", new THREE.BufferAttribute(b, 4));
      geo.setIndex(index);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, material);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      group.add(mesh);
    }
  }
  return { group, heightTexture, grid: n, minimap: mini };
}

function createTerrainMaterial(texSize: number, aniso: number) {
  const grass = createTextureSet("grass", texSize, aniso, 2.5);
  const sand = createTextureSet("sand", texSize, aniso, 2);
  const rock = createTextureSet("rock", texSize, aniso, 6);
  const dirt = createTextureSet("dirt", texSize, aniso, 4);

  const a = attribute<"vec4">("splatA", "vec4");
  const b = attribute<"vec4">("splatB", "vec4");
  const p = positionWorld;
  const ng = normalWorldGeometry;
  const view = normalize(cameraPosition.sub(p));
  const baseUv = p.xz.mul(0.17);
  // Parallax-Versatz in Welt-XZ, abhängig von der Höhe im Alphakanal
  const h0 = texture(dirt.map, baseUv).a.mul(a.w).add(texture(grass.map, baseUv).a.mul(a.x)).add(texture(sand.map, baseUv).a.mul(a.y));
  const uv = baseUv.add(view.xz.div(max(view.y, float(0.35))).mul(h0.sub(0.5)).mul(0.035).mul(env.parallax));

  const tg = texture(grass.map, uv), ts = texture(sand.map, uv), td = texture(dirt.map, uv);
  // Triplanar für Fels, damit Steilwände nicht verzerren
  const tw0 = abs(ng).pow(vec3(4, 4, 4));
  const tw = tw0.div(tw0.x.add(tw0.y).add(tw0.z));
  const rs = float(0.075);
  const tri = (t: THREE.Texture) =>
    texture(t, p.zy.mul(rs)).mul(tw.x).add(texture(t, p.xz.mul(rs)).mul(tw.y)).add(texture(t, p.xy.mul(rs)).mul(tw.z));
  const tr = tri(rock.map);

  const macro = mx_noise_float(p.xz.mul(0.035));
  const macro2 = mx_noise_float(p.xz.mul(0.11));
  const grassTint = mix(env.grassColor, env.grassColor2, smoothstep(-0.4, 0.6, macro.add(macro2.mul(0.5))));
  const strata = sin(p.y.mul(1.15).add(macro2.mul(1.5))).mul(0.5).add(0.5);
  const redTint = mix(color("#b4472a"), color("#eda45c"), strata);
  const rockTint = mix(mix(color("#8c8a92"), color("#a79c8c"), smoothstep(-0.3, 0.5, macro)), redTint, b.z);
  const sandTint = mix(color("#f6dc98"), color("#e89a5e"), b.z);

  // Höhenbasiertes Material-Blending
  const w = (weight: THREE.Node<"float">, height: THREE.Node<"float">) => weight.mul(height.add(0.35)).pow(3);
  const wg = w(a.x, tg.a), ws = w(a.y, ts.a), wr = w(a.z, tr.a), wd = w(a.w, td.a);
  const redBase = b.z.mul(float(1).sub(a.z)).mul(float(1).sub(a.y)).mul(float(1).sub(a.w)).pow(3);
  const sum = wg.add(ws).add(wr).add(wd).add(redBase).add(0.0001);

  let albedo = tg.rgb.mul(grassTint).mul(wg)
    .add(ts.rgb.mul(sandTint).mul(ws))
    .add(tr.rgb.mul(rockTint).mul(wr))
    .add(td.rgb.mul(color("#c79a64")).mul(wd))
    .add(ts.rgb.mul(color("#d67a45")).mul(redBase))
    .div(sum);

  // Vulkanasche
  albedo = mix(albedo, tr.rgb.mul(color("#54423f")), b.y);
  // Schnee (Höhenlage oder Winter)
  const flat = smoothstep(0.78, 0.94, ng.y);
  const seasonal = env.snow.mul(flat).mul(float(1).sub(b.y)).mul(float(1).sub(b.z)).mul(float(1).sub(a.y)).mul(float(1).sub(a.w.mul(0.6)));
  const snow = max(b.x, seasonal.mul(smoothstep(-0.7, 0.2, macro2))).clamp(0, 1);
  albedo = mix(albedo, ts.rgb.mul(color("#eef5ff")).mul(1.1), snow);

  // Nässe und Pfützen
  const shore = float(1).sub(smoothstep(0.15, 0.9, p.y));
  const wet = max(env.wet.mul(float(1).sub(b.y.mul(0.3))), shore).mul(float(1).sub(snow));
  const puddleNoise = mx_noise_float(p.xz.mul(0.16)).add(mx_noise_float(p.xz.mul(0.47)).mul(0.35));
  const puddle = smoothstep(0.08, 0.3, puddleNoise)
    .mul(smoothstep(0.965, 0.995, ng.y))
    .mul(smoothstep(0.35, 0.9, env.wet))
    .mul(float(1).sub(a.y))
    .mul(float(1).sub(snow))
    .mul(float(1).sub(b.y));
  albedo = albedo.mul(float(1).sub(wet.mul(0.3))).mul(float(1).sub(puddle.mul(0.35)));

  // Lava
  const flow = mx_noise_float(vec3(p.xz.mul(0.22), env.time.mul(0.25)));
  const lavaMask = smoothstep(0.25, 0.75, b.w.add(flow.mul(0.25))).mul(smoothstep(0.05, 0.3, b.w));
  const lavaColor = mix(color("#c81e00"), color("#ffb020"), smoothstep(-0.2, 0.6, flow));
  albedo = mix(albedo, vec3(0.05, 0.02, 0.01), lavaMask);

  // Normalen: Detailnormalen der Layer in den Weltraum addieren
  const nm = (t: THREE.Texture) => texture(t, uv).xy.mul(2).sub(1);
  const flatDetail = nm(grass.normal).mul(wg).add(nm(sand.normal).mul(ws)).add(nm(dirt.normal).mul(wd)).add(nm(sand.normal).mul(redBase)).div(sum);
  const rn = tri(rock.normal).xy.mul(2).sub(1);
  const rockAmount = wr.div(sum).add(b.y).clamp(0, 1);
  const detail = mix(flatDetail, rn.mul(1.4), rockAmount).mul(float(1).sub(snow.mul(0.6))).mul(float(1).sub(puddle));
  // Regentropfen-Ringe in Pfützen
  const cell = p.xz.mul(1.4);
  const ringT = fract(env.time.mul(1.3).add(mx_noise_float(cell.floor().mul(7.31)).mul(3)));
  const dlt = fract(cell).sub(0.5);
  const d = length(dlt);
  const ring = smoothstep(0.08, 0.0, abs(d.sub(ringT.mul(0.45)))).mul(float(1).sub(ringT)).mul(env.rain).mul(puddle);
  const ripple = dlt.mul(ring).mul(2.5);
  const worldN = normalize(ng.add(vec3(detail.x.add(ripple.x), 0, detail.y.add(ripple.y))));

  const rough = wg.mul(0.88).add(ws.mul(0.93)).add(wr.mul(0.76)).add(wd.mul(0.9)).add(redBase.mul(0.9)).div(sum);
  let roughness = mix(rough.add(tg.a.sub(0.5).mul(0.2)), float(0.5), snow);
  roughness = mix(roughness, float(0.38), wet.mul(0.8));
  roughness = mix(roughness, float(0.04), puddle);

  const m = new THREE.MeshStandardNodeMaterial();
  m.colorNode = albedo;
  m.roughnessNode = roughness.clamp(0.03, 1);
  // Kleiner Metallwert dient als SSR-Maske für Pfützen
  m.metalnessNode = puddle.mul(0.02);
  m.normalNode = transformNormalToView(worldN);
  m.emissiveNode = lavaColor.mul(lavaMask).mul(2.6);
  // Schatten aus der Vorderseite, um Löcher an Graten zu vermeiden
  m.shadowSide = THREE.FrontSide;
  return m;
}
