import { PCFShadowMap, PerspectiveCamera, Scene, type Texture, WebGPURenderer } from "three/webgpu";
import { CSMShadowNode } from "three/addons/csm/CSMShadowNode.js";
import { Ambient } from "../world/ambient";
import { Colliders } from "../world/colliders";
import { Environment } from "../world/environment";
import { Flora } from "../world/flora";
import { Heightfield } from "../world/heightfield";
import { createHorizon } from "../world/horizon";
import { VOLCANO } from "../world/layout";
import { ParticleSystems } from "../world/particles";
import { Props } from "../world/props";
import { skyBackground } from "../world/sky";
import { shadowedSunColor } from "../world/sky-effects";
import { Structures } from "../world/structures";
import { createSplatTexture, createTerrainMaterial, Terrain } from "../world/terrain";
import {
  createDetailTextures,
  createPropTextures,
  createTerrainTextures,
  type DetailTextures,
  type PropTextures,
  type TerrainTextures,
} from "../world/textures";
import { Vegetation } from "../world/vegetation";
import { createHeightTexture, Water } from "../world/water";
import type { GraphicsSettings } from "./settings";

export interface World {
  scene: Scene;
  camera: PerspectiveCamera;
  hf: Heightfield;
  colliders: Colliders;
  env: Environment;
  terrain: Terrain;
  water: Water;
  vegetation: Vegetation;
  flora: Flora;
  structures: Structures;
  particles: ParticleSystems;
  decor: Props;
  ambient: Ambient;
  detail: DetailTextures;
  props: PropTextures;
  terrainTextures: TerrainTextures;
  csm: CSMShadowNode | null;
  shadowSnap: number;
  buildTerrainMaterial: (parallax: boolean) => ReturnType<typeof createTerrainMaterial>;
  textures: Texture[];
}

const nextFrame = () => new Promise<void>((r) => setTimeout(r, 0));

function setupShadows(renderer: WebGPURenderer, env: Environment, settings: GraphicsSettings) {
  const quality = settings.shadows;
  renderer.shadowMap.enabled = quality !== "off";
  renderer.shadowMap.type = PCFShadowMap;
  if (quality === "off") return { csm: null, snap: 1 };
  const sun = env.sun;
  sun.castShadow = true;
  const size = quality === "low" ? 1024 : 2048;
  const radius = quality === "low" ? 34 : 56;
  sun.shadow.mapSize.set(size, size);
  const cam = sun.shadow.camera;
  cam.left = -radius;
  cam.right = radius;
  cam.top = radius;
  cam.bottom = -radius;
  cam.near = 10;
  cam.far = 380;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = quality === "low" ? 0.14 : 0.08;
  sun.shadow.radius = 2.6;
  let csm: CSMShadowNode | null = null;
  if (quality === "ultra") {
    csm = new CSMShadowNode(sun, { cascades: 3, maxFar: 230, mode: "practical", lightMargin: 160 });
    csm.fade = true;
    sun.shadow.shadowNode = csm;
  }
  return { csm, snap: ((radius * 2) / size) * 6 };
}

export async function buildWorld(
  renderer: WebGPURenderer,
  settings: GraphicsSettings,
  onProgress: (p: number, text: string) => void,
): Promise<World> {
  const scene = new Scene();
  const camera = new PerspectiveCamera(56, window.innerWidth / Math.max(1, window.innerHeight), 0.3, 3000);
  const colliders = new Colliders();
  const anisotropy = Math.min(settings.anisotropy, renderer.getMaxAnisotropy() || 1);

  onProgress(0.05, "Forme Inseln, Berge und Canyons …");
  await nextFrame();
  const hf = new Heightfield();
  await hf.generate((p) => onProgress(0.05 + p * 0.3, "Forme Inseln, Berge und Canyons …"));

  onProgress(0.36, "Male hochauflösende PBR-Texturen …");
  await nextFrame();
  const terrainTextures = await createTerrainTextures(settings.textureQuality, anisotropy, (p) =>
    onProgress(0.36 + p * 0.3, "Male hochauflösende PBR-Texturen …"),
  );
  const detail = createDetailTextures(anisotropy);
  const props = createPropTextures(anisotropy);

  onProgress(0.69, "Baue Dörfer und den Leuchtturm …");
  await nextFrame();
  const splatA = createSplatTexture(hf.splatA);
  const splatB = createSplatTexture(hf.splatB);
  const buildTerrainMaterial = (parallax: boolean) =>
    createTerrainMaterial(splatA, splatB, terrainTextures, detail, parallax);
  const terrain = new Terrain(hf, buildTerrainMaterial(settings.parallax));
  scene.add(terrain.group);
  const heightTex = createHeightTexture(hf);
  const env = new Environment(scene);
  scene.backgroundNode = skyBackground(detail.clouds);
  // Drifting cloud shadows: the sun light colour depends on the world position.
  (env.sun as unknown as { colorNode: unknown }).colorNode = shadowedSunColor(detail.clouds);
  const shadows = setupShadows(renderer, env, settings);
  const structures = new Structures(hf, colliders, props);
  scene.add(structures.group);

  onProgress(0.77, "Lasse Flüsse, Seen und das Meer fluten …");
  await nextFrame();
  const water = new Water(hf, heightTex, detail, settings.planarReflections, 0.4);
  scene.add(water.group);

  onProgress(0.82, "Pflanze Wälder und Kirschbäume …");
  await nextFrame();
  const flora = new Flora(hf, colliders, props, terrainTextures);
  flora.plant([
    ["sakura", -13, 74, 1.15],
    ["sakura", 14, 76, 1.05],
    ["sakura", -26, 58, 1.2],
    ["sakura", 24, 56, 0.95],
    ["sakura", -9, 26, 1.1],
    ["sakura", 16, 27, 1.2],
    ["maple", 40, 62, 1],
    ["sakura", -40, 40, 1.1],
    ["sakura", -45, 96, 1],
    ["maple", 10, 112, 1.1],
    ["sakura", -18, 110, 1.15],
    ["sakura", -78, 408, 1],
    ["palm", -30, 414, 1],
    ["palm", -90, 418, 1.1],
    ["sakura", 241, 462, 0.8],
    ["maple", 254, -188, 1.1],
    ["maple", 283, -192, 1],
    ["sakura", -38, -354, 0.8],
    ["sakura", -22, -356, 0.9],
  ]);
  flora.populate();
  scene.add(flora.group);
  const decor = new Props(hf, colliders);
  const ambient = new Ambient(heightTex);
  scene.add(decor.group, ambient.group, createHorizon());

  onProgress(0.9, "Säe Gras, Blumen und Wetter …");
  await nextFrame();
  const vegetation = new Vegetation({ splatA, height: heightTex, detail });
  scene.add(vegetation.group);
  const particles = new ParticleSystems(
    heightTex,
    detail,
    {
      chimneys: structures.chimneys,
      flames: structures.flames,
      waterfall: water.waterfallBase,
      craterY: hf.heightAt(VOLCANO.x, VOLCANO.z) + 3.5,
    },
    settings.particles,
  );
  scene.add(particles.group);

  // Layer 1 = small things the water mirror does not need to draw again.
  for (const group of [vegetation.group, decor.group, particles.group, ambient.group]) group.traverse((o) => o.layers.set(1));
  camera.layers.enable(1);
  water.excludeFromReflection(camera);

  return {
    scene,
    camera,
    hf,
    colliders,
    env,
    terrain,
    water,
    vegetation,
    flora,
    structures,
    particles,
    decor,
    ambient,
    detail,
    props,
    terrainTextures,
    csm: shadows.csm,
    shadowSnap: shadows.snap,
    buildTerrainMaterial,
    textures: [
      terrainTextures.albedo,
      terrainTextures.normal,
      detail.macro,
      detail.waterNormal,
      detail.clouds,
      props.plaster.map,
      props.wood.map,
      props.roof.map,
      props.brick.map,
      props.bark.map,
      props.leafBlossom,
      props.leafBroad,
      props.leafMaple,
      props.leafPine,
      props.leafBamboo,
    ],
  };
}
