/** Post-Processing: GTAO, SSR, God Rays, Bloom, Farbkorrektur, SMAA. */
import * as THREE from "three/webgpu";
import { float, metalness, mrt, normalView, output, pass, renderOutput, screenUV, smoothstep, saturation, vec4, length } from "three/tsl";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { godrays } from "three/addons/tsl/display/GodraysNode.js";
import { ssgi } from "three/addons/tsl/display/SSGINode.js";
import { ssr } from "three/addons/tsl/display/SSRNode.js";
import { smaa } from "three/addons/tsl/display/SMAANode.js";
import { env } from "../world/env";
import type { Settings } from "../settings";

export function createPipeline(renderer: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, sun: THREE.DirectionalLight, s: Settings) {
  renderer.toneMapping = s.toneMapping === "agx" ? THREE.AgXToneMapping : s.toneMapping === "neutral" ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = s.exposure;

  const scenePass = pass(scene, camera);
  if (s.ao || s.ssr || s.ssgi) scenePass.setMRT(mrt({ output, normal: normalView, metal: metalness }));
  const beauty = scenePass.getTextureNode("output");
  const depth = scenePass.getTextureNode("depth");
  let rgb = beauty.rgb;

  if (s.ao) {
    const aoPass = ao(depth, scenePass.getTextureNode("normal"), camera);
    aoPass.radius.value = 1.1;
    aoPass.thickness.value = 1.5;
    aoPass.resolutionScale = s.quality === "ultra" ? 1 : 0.5;
    rgb = rgb.mul(aoPass.getTextureNode().r.mul(0.8).add(0.2));
  }
  if (s.ssgi) {
    // Screen-Space Global Illumination: farbiges Licht, das von Flächen zurückprallt
    const gi = ssgi(beauty as never, depth, scenePass.getTextureNode("normal") as never, camera);
    gi.useTemporalFiltering = false;
    gi.sliceCount.value = 2;
    gi.stepCount.value = 8;
    gi.radius.value = 6;
    rgb = rgb.add(beauty.rgb.mul(gi.getGINode().rgb).mul(0.12));
  }
  if (s.ssr) {
    const mask = scenePass.getTextureNode("metal").r.mul(50).clamp(0, 1);
    const reflections = ssr(beauty as never, depth, scenePass.getTextureNode("normal") as never, { metalnessNode: mask, camera });
    reflections.maxDistance.value = 30;
    reflections.thickness.value = 0.6;
    rgb = rgb.add(reflections.rgb.mul(mask).mul(0.55));
  }
  if (s.godrays && sun.castShadow) {
    const rays = godrays(depth, camera, sun);
    rays.raymarchSteps.value = s.quality === "ultra" ? 64 : 36;
    rays.density.value = 0.5;
    rays.maxDensity.value = 0.6;
    rays.distanceAttenuation.value = 2.2;
    rays.resolutionScale = 0.5;
    rgb = rgb.add(env.sunColor.mul(rays.getTextureNode().r).mul(0.16).mul(float(1).sub(env.night)).mul(float(1).sub(env.cloud.mul(0.8))));
  }
  if (s.bloom) rgb = rgb.add(bloom(vec4(rgb, 1), 0.32, 0.45, 1.05).rgb);

  // Kräftige Anime-Farben und leichte Vignette
  const vignette = smoothstep(0.95, 0.35, length(screenUV.sub(0.5))).mul(0.18).add(0.82);
  let out = renderOutput(vec4(rgb, 1));
  out = vec4(saturation(out.rgb, float(1.14)).mul(vignette), 1) as unknown as typeof out;

  const pipeline = new THREE.RenderPipeline(renderer);
  pipeline.outputColorTransform = false;
  pipeline.outputNode = s.antialias ? smaa(out) : out;
  return pipeline;
}
