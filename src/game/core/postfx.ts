import {
  Fn,
  Loop,
  abs,
  clamp,
  diffuseColor,
  dot,
  exp,
  float,
  fract,
  getViewPosition,
  interleavedGradientNoise,
  length,
  max,
  metalness,
  min,
  mix,
  mrt,
  normalView,
  normalize,
  output,
  packNormalToRGB,
  pass,
  pow,
  renderOutput,
  roughness,
  rtt,
  sample,
  saturate,
  screenCoordinate,
  screenSize,
  screenUV,
  smoothstep,
  step,
  texture,
  uniform,
  unpackRGBToNormal,
  uv,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import {
  ACESFilmicToneMapping,
  AgXToneMapping,
  Matrix4,
  NeutralToneMapping,
  PerspectiveCamera,
  RenderPipeline,
  Scene,
  UnsignedByteType,
  Vector2,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { denoise } from "three/addons/tsl/display/DenoiseNode.js";
import { dof } from "three/addons/tsl/display/DepthOfFieldNode.js";
import { fxaa } from "three/addons/tsl/display/FXAANode.js";
import { smaa } from "three/addons/tsl/display/SMAANode.js";
import { ssgi } from "three/addons/tsl/display/SSGINode.js";
import { ssr } from "three/addons/tsl/display/SSRNode.js";
import type { DetailTextures } from "../world/textures";
import { U } from "../world/uniforms";
import type { GraphicsSettings, ToneMappingId } from "./settings";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

const TONE: Record<ToneMappingId, number> = {
  aces: ACESFilmicToneMapping,
  agx: AgXToneMapping,
  neutral: NeutralToneMapping,
};

export class PostFx {
  private pipeline: RenderPipeline;
  private sunUv = uniform(new Vector2(0.5, 0.2));
  private sunVisible = uniform(0);
  private focus = uniform(8);
  private saturation = uniform(1.1);
  private contrast = uniform(1.1);
  private sharpness = uniform(0.35);
  private camWorld = uniform(new Matrix4());
  private camProjInv = uniform(new Matrix4());
  private camPos = uniform(new Vector3());
  private disposables: { dispose?: () => void }[] = [];
  private tmp = new Vector3();
  private forward = new Vector3();

  constructor(
    renderer: WebGPURenderer,
    scene: Scene,
    private camera: PerspectiveCamera,
    settings: GraphicsSettings,
    detail: DetailTextures,
    webgpu: boolean,
  ) {
    renderer.toneMapping = TONE[settings.toneMapping] as typeof renderer.toneMapping;
    this.saturation.value = settings.saturation;
    this.setGrading(settings.contrast, settings.sharpness);
    this.pipeline = new RenderPipeline(renderer);

    const scenePass: N = pass(scene, camera, { samples: 0 });
    this.disposables.push(scenePass);
    const useGi = settings.gi && webgpu;
    const needNormal = settings.ambientOcclusion || settings.ssr || useGi || settings.inkLines;
    const targets: Record<string, N> = { output };
    if (needNormal) targets.normal = packNormalToRGB(normalView);
    if (settings.ssr) targets.material = vec2(metalness, roughness);
    if (useGi) targets.albedo = diffuseColor;
    if (Object.keys(targets).length > 1) scenePass.setMRT(mrt(targets));
    if (needNormal) scenePass.getTexture("normal").type = UnsignedByteType;
    if (settings.ssr) scenePass.getTexture("material").type = UnsignedByteType;
    if (useGi) scenePass.getTexture("albedo").type = UnsignedByteType;

    const colorTex: N = scenePass.getTextureNode("output");
    const depthTex: N = scenePass.getTextureNode("depth");
    const normalTex: N = needNormal ? scenePass.getTextureNode("normal") : null;
    const viewNormal: N = needNormal ? sample((u: N) => unpackRGBToNormal(normalTex.sample(u))) : null;
    const depthAt = (u: N): N => depthTex.sample(u).r;

    const depth: N = depthAt(screenUV);
    const viewPos: N = getViewPosition(screenUV, depth, this.camProjInv);
    const viewDist: N = length(viewPos);
    const sky: N = step(0.99999, depth);
    const geometry: N = float(1).sub(sky);

    let color: N = colorTex.rgb;

    if (useGi) {
      const gi: N = ssgi(colorTex, depthTex, viewNormal, camera);
      gi.sliceCount.value = 2;
      gi.stepCount.value = 8;
      gi.radius.value = 9;
      gi.giIntensity.value = 7;
      gi.useTemporalFiltering = false;
      this.disposables.push(gi);
      const smooth: N = denoise(gi.getGINode(), { depth: depthTex, normal: viewNormal, camera });
      this.disposables.push(smooth);
      const occl: N = gi.getAONode().sample(screenUV).r;
      const albedo: N = scenePass.getTextureNode("albedo").rgb;
      const near: N = smoothstep(45, 110, viewDist).oneMinus().mul(geometry);
      color = color.mul(mix(float(1), occl, near.mul(0.85))).add(albedo.mul(smooth.rgb).mul(near).mul(0.55));
    } else if (settings.ambientOcclusion) {
      const aoPass: N = ao(depthTex, viewNormal, camera);
      aoPass.resolutionScale = 0.5;
      aoPass.radius.value = 0.7;
      aoPass.thickness.value = 1.2;
      aoPass.distanceFallOff.value = 1;
      aoPass.samples.value = 14;
      this.disposables.push(aoPass);
      const occl: N = aoPass.getTextureNode().sample(screenUV).r;
      const strength: N = smoothstep(40, 120, viewDist).oneMinus().mul(geometry).mul(0.85);
      color = color.mul(mix(float(1), pow(occl, 1.25), strength));
    }

    if (settings.ssr) {
      const mat: N = scenePass.getTextureNode("material");
      const rough: N = sample((u: N) => mat.sample(u).g);
      const metal: N = sample((u: N) => mat.sample(u).r);
      const reflections: N = ssr(colorTex, depthTex, viewNormal, {
        metalnessNode: metal,
        roughnessNode: rough,
        reflectNonMetals: true,
        camera,
      });
      reflections.resolutionScale = 0.5;
      reflections.maxDistance.value = 22;
      reflections.thickness.value = 0.35;
      this.disposables.push(reflections);
      const n: N = viewNormal.sample(screenUV).xyz;
      const v: N = normalize(viewPos.negate());
      const fresnel: N = float(0.06).add(pow(float(1).sub(saturate(dot(n, v))), 4).mul(0.94));
      const r: N = mat.sample(screenUV).g;
      // Only glossy surfaces; unlit materials write zero roughness and are skipped.
      const gloss: N = smoothstep(0.08, 0.34, r).oneMinus().mul(step(0.004, r)).mul(geometry);
      color = color.add(reflections.getTextureNode().rgb.mul(fresnel).mul(gloss).mul(0.9));
    }

    if (settings.volumetricFog) {
      const noise = detail.macro;
      const volumetric = Fn(() => {
        const d: N = depthAt(uv());
        const vp: N = getViewPosition(uv(), d, this.camProjInv);
        const world: N = this.camWorld.mul(vec4(vp, 1)).xyz;
        const ray: N = world.sub(this.camPos);
        const full: N = length(ray);
        const dir: N = ray.div(max(full, 0.001));
        const maxDist: N = full.min(110);
        const steps = 18;
        const stepLen: N = maxDist.div(steps);
        const jitter: N = fract(interleavedGradientNoise(screenCoordinate.xy));
        const cosA: N = dot(dir, U.sunDir);
        const g = 0.62;
        const phase: N = float((1 - g * g) / 7).div(pow(float(1 + g * g).sub(cosA.mul(2 * g)).max(0.05), 1.5));
        const light: N = U.skyLight.mul(0.3).add(U.sunColor.mul(U.sunStrength).mul(phase.add(0.08)));
        const transmittance: N = float(1).toVar();
        const scatter: N = vec3(0).toVar();
        Loop(steps, ({ i }: { i: N }) => {
          const p: N = this.camPos.add(dir.mul(stepLen.mul(float(i).add(jitter))));
          const height: N = exp(max(p.y.sub(7), 0).mul(-0.14));
          const wisps: N = (texture(noise, p.xz.div(62).add(vec2(U.time.mul(0.006), p.y.mul(0.018)))) as N).level(0).r;
          const density: N = height.mul(smoothstep(0.3, 0.85, wisps)).mul(U.mist.mul(0.0085).add(0.00022));
          const absorbed: N = exp(density.mul(stepLen).negate());
          scatter.addAssign(light.mul(transmittance).mul(float(1).sub(absorbed)));
          transmittance.mulAssign(absorbed);
        });
        return vec4(scatter, transmittance);
      })();
      const fogTex: N = rtt(volumetric, null, null, { resolutionScale: 0.5 });
      this.disposables.push(fogTex);
      const fogSample: N = fogTex.sample(screenUV);
      color = color.mul(fogSample.a).add(fogSample.rgb);
    }

    if (settings.godRays) {
      const rays = Fn(() => {
        const start: N = uv();
        const samples = 36;
        const delta: N = this.sunUv.sub(start).div(samples).mul(0.92);
        const jitter: N = interleavedGradientNoise(screenCoordinate.xy);
        const aspect: N = vec2(1.7, 1);
        const acc: N = float(0).toVar();
        const weight: N = float(1).toVar();
        Loop(samples, ({ i }: { i: N }) => {
          const p: N = start.add(delta.mul(float(i).add(jitter)));
          const open: N = step(0.99999, depthTex.sample(p).r);
          const glow: N = smoothstep(0.0, 0.5, length(p.sub(this.sunUv).mul(aspect))).oneMinus();
          acc.addAssign(open.mul(glow).mul(weight));
          weight.mulAssign(0.958);
        });
        return vec4(vec3(acc.div(samples)), 1);
      })();
      const rayTex: N = rtt(rays, null, null, { resolutionScale: 0.5 });
      this.disposables.push(rayTex);
      const rayStrength: N = float(0.9).sub(U.twilight.mul(0.5));
      color = color.add(rayTex.sample(screenUV).r.mul(U.sunColor).mul(this.sunVisible).mul(rayStrength));
    }

    let graded: N = vec4(color, 1);

    if (settings.depthOfField) {
      const viewZ: N = scenePass.getViewZNode();
      const blurred: N = dof(graded, viewZ, this.focus, uniform(26), uniform(1.6));
      this.disposables.push(blurred);
      graded = blurred;
    }

    if (settings.bloom) {
      const source: N = settings.depthOfField ? graded : colorTex;
      const bloomPass: N = bloom(source, 0.34, 0.55, 1.08);
      this.disposables.push(bloomPass);
      graded = vec4(graded.rgb.add(bloomPass.rgb), 1);
    }

    let rgb: N = graded.rgb;

    if (settings.inkLines && needNormal) {
      const size: N = vec2(1).div(scenePass.getTextureNode("output").size(0).toVec2());
      const offsets = [vec2(1, 0), vec2(-1, 0), vec2(0, 1), vec2(0, -1)];
      const linear = (u: N): N => length(getViewPosition(u, depthAt(u), this.camProjInv));
      const centre: N = normalTex.sample(screenUV).xyz;
      let depthSum: N = float(0);
      let normalSum: N = float(0);
      for (const o of offsets) {
        const u: N = screenUV.add(o.mul(size));
        depthSum = depthSum.add(linear(u));
        normalSum = normalSum.add(length(normalTex.sample(u).xyz.sub(centre)));
      }
      const depthEdge: N = smoothstep(0.035, 0.09, abs(depthSum.sub(viewDist.mul(4))).div(viewDist));
      const normalEdge: N = smoothstep(1.1, 2.0, normalSum);
      const edge: N = saturate(depthEdge.add(normalEdge.mul(0.45))).mul(smoothstep(12, 55, viewDist).oneMinus()).mul(geometry);
      rgb = rgb.mul(mix(float(1), float(0.5), edge));
    }

    // Colour grading: vivid anime palette with a soft vignette.
    const luma: N = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
    rgb = max(mix(vec3(luma), rgb, this.saturation), 0);
    // Warm golden hour, cool blue nights.
    rgb = rgb.mul(mix(vec3(1), vec3(1.07, 0.985, 0.9), U.twilight));
    rgb = rgb.mul(mix(vec3(1), vec3(0.9, 0.97, 1.13), U.nightFactor.mul(0.7)));
    const vignette: N = float(1).sub(smoothstep(0.45, 1.0, length(screenUV.sub(0.5))).mul(0.24));
    rgb = rgb.mul(vignette);

    this.pipeline.outputColorTransform = false;
    let out: N = renderOutput(vec4(rgb, 1), renderer.toneMapping, renderer.outputColorSpace);
    if (settings.antialiasing === "fxaa") {
      out = fxaa(out);
      this.disposables.push(out);
    } else if (settings.antialiasing === "smaa") {
      out = smaa(out);
      this.disposables.push(out);
    }
    if (settings.sharpness > 0) {
      // Sharpen against the four neighbours, limited to their range (no halos).
      const src: N = rtt(out);
      this.disposables.push(src);
      const px: N = vec2(1).div(screenSize);
      const c: N = src.sample(screenUV).rgb;
      const n: N = src.sample(screenUV.add(vec2(0, px.y))).rgb;
      const s: N = src.sample(screenUV.sub(vec2(0, px.y))).rgb;
      const e: N = src.sample(screenUV.add(vec2(px.x, 0))).rgb;
      const w: N = src.sample(screenUV.sub(vec2(px.x, 0))).rgb;
      const lo: N = min(c, min(min(n, s), min(e, w)));
      const hi: N = max(c, max(max(n, s), max(e, w)));
      const detail: N = c.mul(4).sub(n).sub(s).sub(e).sub(w);
      out = vec4(vec3(clamp(c.add(detail.mul(this.sharpness)), lo, hi)), 1);
    }
    // Contrast as a soft S-curve: darker shadows and brighter lights without clipping.
    const base: N = saturate(out.rgb);
    const curve: N = base.mul(base).mul(vec3(3).sub(base.mul(2)));
    this.pipeline.outputNode = vec4(vec3(mix(base, curve, this.contrast.sub(1).mul(3))), 1);
  }

  /** Live values; only switching sharpening on or off needs a rebuild. */
  setGrading(contrast: number, sharpness: number) {
    this.contrast.value = contrast;
    this.sharpness.value = sharpness * 0.55;
  }

  /** Update camera dependent uniforms; call right before rendering. */
  update(focusDistance: number) {
    const camera = this.camera;
    camera.updateMatrixWorld();
    this.camWorld.value.copy(camera.matrixWorld);
    this.camProjInv.value.copy(camera.projectionMatrixInverse);
    this.camPos.value.setFromMatrixPosition(camera.matrixWorld);
    this.focus.value = focusDistance;

    const sun = U.sunDir.value as Vector3;
    camera.getWorldDirection(this.forward);
    const facing = this.forward.dot(sun);
    this.tmp.copy(this.camPos.value).addScaledVector(sun, 1000).project(camera);
    this.sunUv.value.set(this.tmp.x * 0.5 + 0.5, 0.5 - this.tmp.y * 0.5);
    const low = 1 + (1 - Math.min(1, Math.max(0, sun.y * 2.2))) * 0.8;
    this.sunVisible.value = Math.max(0, Math.min(1, (facing - 0.15) * 2.2)) * (U.sunStrength.value as number) * low * (sun.y > -0.03 ? 1 : 0);
  }

  render() {
    this.pipeline.render();
  }

  dispose() {
    for (const d of this.disposables) d.dispose?.();
    this.disposables = [];
    this.pipeline.dispose();
  }
}
