/* eslint-disable @typescript-eslint/no-explicit-any */
/** Renderer (WebGPU, sonst WebGL2) und Post-Processing-Kette. */
import * as THREE from "three/webgpu";
import {
  abs, float, getViewPosition, cameraProjectionMatrixInverse, interleavedGradientNoise, Loop, max, mix, mrt,
  normalView, output, pass, roughness, metalness, screenCoordinate, screenUV, smoothstep, step, uniform, vec2, vec3, vec4,
} from "three/tsl";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { ssr } from "three/addons/tsl/display/SSRNode.js";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { fxaa } from "three/addons/tsl/display/FXAANode.js";
import { dof } from "three/addons/tsl/display/DepthOfFieldNode.js";
import type { Settings } from "./state";
import { U } from "./world/uniforms";

const v4 = vec4 as any;
export const sunScreen = uniform(new THREE.Vector3(0.5, 0.8, 0));
export const focusDistance = uniform(12);

export async function createRenderer(canvas: HTMLCanvasElement, forceWebGL: boolean) {
  const make = async (force: boolean) => {
    const r = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: force, powerPreference: "high-performance" });
    await r.init();
    return r;
  };
  let renderer: THREE.WebGPURenderer;
  try {
    renderer = await make(forceWebGL || !("gpu" in navigator));
  } catch (error) {
    console.warn("WebGPU nicht verfügbar, nutze WebGL2", error);
    renderer = await make(true);
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const webgpu = (renderer.backend as any).isWebGPUBackend === true;
  return { renderer, webgpu };
}

export function createPipeline(renderer: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, s: Settings) {
  const pipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera);
  if (s.ssr || s.ao) scenePass.setMRT(mrt({ output, normal: normalView, material: vec2(metalness, roughness) }));
  const depth = scenePass.getTextureNode("depth");
  const color = scenePass.getTextureNode("output");
  const disposables: { dispose(): void }[] = [scenePass];
  let col: any = color;

  if (s.ao) {
    const aoPass = ao(depth, scenePass.getTextureNode("normal") as any, camera);
    aoPass.resolutionScale = 0.5;
    aoPass.radius.value = 0.9;
    aoPass.samples.value = s.quality === "ultra" ? 16 : 10;
    const occlusion = (aoPass.getTextureNode() as any).r;
    col = v4(col.rgb.mul(mix(float(0.35), float(1), occlusion)), 1);
    disposables.push(aoPass);
  }

  if (s.ssr) {
    const material = scenePass.getTextureNode("material") as any;
    // Rauheit 0 melden nur Toon-/Basic-Materialien: die dürfen nicht spiegeln
    const reflectivity = smoothstep(0.34, 0.04, material.g).mul(step(0.012, material.g)).mul(0.65);
    const ssrPass = ssr(color as any, depth as any, scenePass.getTextureNode("normal") as any, {
      metalnessNode: reflectivity,
      roughnessNode: material.g,
      camera,
    } as any);
    ssrPass.resolutionScale = s.quality === "ultra" ? 0.75 : 0.5;
    ssrPass.maxDistance.value = 35;
    ssrPass.thickness.value = 1.2;
    const reflection = ssrPass.getTextureNode() as any;
    col = v4(mix(col.rgb, reflection.rgb, reflection.a.clamp(0, 1).mul(reflectivity)), 1);
    disposables.push(ssrPass as any);
  }

  if (s.outlines) {
    // Tiefenkanten: klare Linien im Anime-Stil
    const texel = vec2(1 / Math.max(640, window.innerWidth), 1 / Math.max(360, window.innerHeight)).mul(1.1);
    const viewZ = (offset: any) => {
      const uv = screenUV.add(offset);
      return getViewPosition(uv, (depth.sample(uv) as any).r, cameraProjectionMatrixInverse).z.negate();
    };
    const center = scenePass.getViewZNode().negate() as any;
    const lap = viewZ(vec2(texel.x, 0)).add(viewZ(vec2(texel.x.negate(), 0))).add(viewZ(vec2(0, texel.y))).add(viewZ(vec2(0, texel.y.negate()))).sub(center.mul(4));
    const edge = smoothstep(0.035, 0.11, abs(lap).div(center)).mul(smoothstep(130, 35, center));
    col = v4(mix(col.rgb, col.rgb.mul(vec3(0.22, 0.18, 0.3)), edge.mul(0.85)), 1);
  }

  if (s.godrays) {
    // Lichtstrahlen: radiales Sammeln freier Himmelspixel in Richtung Sonne
    const steps = s.quality === "ultra" ? 48 : 28;
    const sun = sunScreen as any;
    const delta = sun.xy.sub(screenUV).div(steps).mul(0.9);
    const jitter = interleavedGradientNoise(screenCoordinate);
    const rays = float(0).toVar() as any;
    const march = () => {
      Loop(steps, ({ i }: any) => {
        const uv = screenUV.add(delta.mul(float(i).add(jitter)));
        const sky = (depth.sample(uv) as any).r.greaterThan(0.99999).toFloat();
        const lum = (color.sample(uv) as any).rgb.dot(vec3(0.3, 0.6, 0.1)).min(2.5);
        const fall = max(float(1).sub(uv.sub(sun.xy).length().mul(1.6)), 0.0);
        rays.addAssign(sky.mul(lum).mul(fall));
      });
      return rays.div(steps);
    };
    const shafts = (march as any)();
    col = v4(col.rgb.add((U.sunColor as any).mul(shafts).mul(sun.z).mul(0.55)), 1);
  }

  if (s.dof) {
    const dofPass = dof(col, scenePass.getViewZNode(), focusDistance, float(60), float(1.6));
    col = dofPass;
    disposables.push(dofPass as any);
  }

  if (s.bloom) {
    const glow = bloom(col, 0.32, 0.45, 1.05);
    col = col.add(glow);
    disposables.push(glow as any);
  }

  // Farbkorrektur: kräftige Farben + Vignette
  const lum = col.rgb.dot(vec3(0.2126, 0.7152, 0.0722));
  const vignette = smoothstep(1.05, 0.35, screenUV.sub(0.5).length()).mul(0.25).add(0.75);
  const graded = v4(mix(vec3(lum), col.rgb, 1.2).max(0).mul(vignette), 1);

  // Kantenglättung nach dem Tone Mapping
  pipeline.outputColorTransform = false;
  const mapped = (graded as any).toneMapping(renderer.toneMapping).workingToColorSpace(THREE.SRGBColorSpace);
  const aa = fxaa(mapped);
  pipeline.outputNode = aa;

  return {
    render: () => pipeline.render(),
    dispose() {
      disposables.forEach((d) => d.dispose());
      pipeline.dispose();
    },
  };
}
