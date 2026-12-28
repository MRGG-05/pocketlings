/** Post-Processing-Kette (WebGPU und WebGL2 ueber TSL). */
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from "three/webgpu";
import {
  Fn, Loop, convertToTexture, dot, exp, float, getViewPosition, max, mix, mrt, mx_noise_float, normalView, output, pass,
  renderOutput, roughness, metalness, screenUV, smoothstep, step, time, uniform, vec2, vec3, vec4, abs, clamp, pow,
} from "three/tsl";
import { ao } from "three/examples/jsm/tsl/display/GTAONode.js";
import { ssr } from "three/examples/jsm/tsl/display/SSRNode.js";
import { bloom } from "three/examples/jsm/tsl/display/BloomNode.js";
import { dof } from "three/examples/jsm/tsl/display/DepthOfFieldNode.js";
import { fxaa } from "three/examples/jsm/tsl/display/FXAANode.js";
import { smaa } from "three/examples/jsm/tsl/display/SMAANode.js";
import type { Settings } from "../settings";
import { U } from "./uniforms";

export class Pipeline {
  private rp: THREE.RenderPipeline;
  private disposables: any[] = [];
  private uProjInv = uniform(new THREE.Matrix4());
  private uCamWorld = uniform(new THREE.Matrix4());
  private uCamPos = uniform(new THREE.Vector3());
  private uSunUv = uniform(new THREE.Vector2());
  private uSunVis = uniform(0);
  uSaturation = uniform(1.1);
  uFocus = uniform(8);

  private renderer: THREE.WebGPURenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;

  constructor(renderer: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, s: Settings) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.rp = new THREE.RenderPipeline(renderer);
    this.build(s);
  }

  build(s: Settings) {
    this.disposables.forEach((d) => d.dispose?.());
    this.disposables = [];
    this.renderer.toneMapping =
      s.tonemap === "aces" ? THREE.ACESFilmicToneMapping : s.tonemap === "agx" ? THREE.AgXToneMapping : THREE.NeutralToneMapping;

    const scenePass: any = pass(this.scene, this.camera);
    const needNormal = s.ao || s.ssr;
    if (needNormal) scenePass.setMRT(mrt({ output, normal: normalView, mr: vec2(metalness, roughness) }));
    this.disposables.push(scenePass);
    const color: any = scenePass.getTextureNode("output");
    const depth: any = scenePass.getTextureNode("depth");

    let rgb: any = color.rgb;

    if (s.ao) {
      const a: any = ao(depth, scenePass.getTextureNode("normal"), this.camera);
      a.resolutionScale = 0.5;
      a.radius.value = 0.7;
      a.thickness.value = 1;
      a.samples.value = 12;
      this.disposables.push(a);
      rgb = rgb.mul(mix(float(1), a.getTextureNode().sample(screenUV).r, 0.8));
    }

    if (s.ssr) {
      const n: any = scenePass.getTextureNode("normal");
      const mr: any = scenePass.getTextureNode("mr");
      const r: any = ssr(color, depth, n, { metalnessNode: mr.r, roughnessNode: mr.g, reflectNonMetals: true, camera: this.camera });
      r.resolutionScale = 0.5;
      r.maxDistance.value = 24;
      r.thickness.value = 0.6;
      this.disposables.push(r);
      // nur glatte PBR-Flaechen (Pfuetzen, Wasser); Toon-Materialien schreiben Rauheit 0
      const smoothSurf = step(0.015, mr.g).mul(smoothstep(0.3, 0.05, mr.g));
      rgb = rgb.add(r.rgb.mul(smoothSurf).mul(0.35));
    }

    const viewPos: any = getViewPosition(screenUV, depth.sample(screenUV).r, this.uProjInv);
    const isSky = step(0.999999, depth.sample(screenUV).r);

    if (s.outline) {
      const zAt = (o: any) => (getViewPosition(screenUV.add(o), depth.sample(screenUV.add(o)).r, this.uProjInv) as any).z.negate();
      const px = vec2(1.0 / Math.max(window.innerWidth, 640), 0);
      const py = vec2(0, 1.0 / Math.max(window.innerHeight, 360));
      const z = viewPos.z.negate();
      const lap = abs(zAt(px).add(zAt(px.negate())).sub(z.mul(2))).add(abs(zAt(py).add(zAt(py.negate())).sub(z.mul(2))));
      const edge = smoothstep(0.035, 0.09, lap.div(z.add(1))).mul(smoothstep(90, 30, z)).mul(float(1).sub(isSky));
      rgb = rgb.mul(float(1).sub(edge.mul(0.45)));
    }

    if (s.fog) {
      const base = rgb;
      rgb = Fn(() => {
        const world: any = this.uCamWorld.mul(vec4(viewPos, 1)).xyz;
        const ray = world.sub(this.uCamPos);
        const dist = ray.length().min(900);
        const rd = ray.normalize();
        // exponentieller Hoehennebel, mit bewegtem Rauschen in Schwaden
        const b = U.fogHeight;
        const ry = rd.y.abs().max(0.001).mul(step(0, rd.y).mul(2).sub(1));
        const column = exp(this.uCamPos.y.max(0).mul(b).negate()).mul(float(1).sub(exp(dist.mul(ry).mul(b).negate().max(-20).min(20)))).div(ry.mul(b));
        const acc = float(0).toVar();
        Loop(6, ({ i }: any) => {
          const p = this.uCamPos.add(rd.mul(dist.mul(float(i).add(0.5).div(6))));
          acc.addAssign(mx_noise_float(p.mul(0.018).add(vec3(time.mul(0.05), 0, time.mul(0.03)))));
        });
        const patch = acc.div(6).mul(0.9).add(1);
        const amount = float(1).sub(exp(column.mul(U.fogDensity).mul(patch).negate())).clamp(0, 0.93).mul(float(1).sub(isSky));
        const sunAmt = pow(max(dot(rd, U.sunDir), 0), 6);
        const fogCol = (U.fogColor as any).add((U.sunColor as any).mul(sunAmt.mul(0.45).mul(float(1).sub(U.night.mul(0.8)))));
        return mix(base, fogCol, amount);
      })();
    }

    if (s.godrays) {
      const base = rgb;
      rgb = Fn(() => {
        const N = 28;
        const delta = this.uSunUv.sub(screenUV).div(N);
        const p = screenUV.toVar();
        const sum = float(0).toVar();
        const w = float(1).toVar();
        Loop(N, () => {
          p.addAssign(delta);
          const sky = step(0.999999, depth.sample(p).r);
          const lum = dot(color.sample(p).rgb, vec3(0.3, 0.6, 0.1)).clamp(0, 1.6);
          sum.addAssign(sky.mul(lum).mul(w));
          w.mulAssign(0.95);
        });
        const falloff = smoothstep(1.1, 0.0, screenUV.sub(this.uSunUv).length());
        return base.add(U.sunColor.mul(sum.div(15)).mul(falloff).mul(this.uSunVis).mul(0.34));
      })();
    }

    let hdr: any = convertToTexture(vec4(rgb, 1));
    this.disposables.push(hdr);

    if (s.dof) {
      const d: any = dof(hdr, scenePass.getViewZNode(), this.uFocus, float(60), float(1.4));
      this.disposables.push(d);
      hdr = convertToTexture(d);
      this.disposables.push(hdr);
    }

    let lit: any = hdr;
    if (s.bloom) {
      const bl: any = bloom(hdr, 0.28, 0.5, 1.05);
      this.disposables.push(bl);
      lit = hdr.add(bl);
    }

    let out: any = renderOutput(lit);
    const lum = dot(out.rgb, vec3(0.2126, 0.7152, 0.0722));
    const graded = mix(vec3(lum), out.rgb, this.uSaturation);
    const vig = smoothstep(1.05, 0.35, screenUV.sub(0.5).length()).mul(0.22).add(0.78);
    out = vec4(clamp(graded.mul(vig), 0, 1), 1);
    if (s.aa !== "aus") {
      out = s.aa === "fxaa" ? fxaa(out) : smaa(out);
      this.disposables.push(out);
    }

    this.rp.outputColorTransform = false;
    this.rp.outputNode = out;
    this.rp.needsUpdate = true;
  }

  render() {
    const cam = this.camera;
    cam.updateMatrixWorld();
    this.uProjInv.value.copy(cam.projectionMatrixInverse);
    this.uCamWorld.value.copy(cam.matrixWorld);
    this.uCamPos.value.setFromMatrixPosition(cam.matrixWorld);
    const sun = U.sunDir.value.clone().multiplyScalar(1000).add(this.uCamPos.value);
    const inView = sun.clone().applyMatrix4(cam.matrixWorldInverse).z < 0;
    sun.project(cam);
    this.uSunUv.value.set(sun.x * 0.5 + 0.5, -sun.y * 0.5 + 0.5);
    const edge = 1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(sun.x), Math.abs(sun.y)), 1, 1.7);
    this.uSunVis.value = inView ? edge * (1 - U.night.value * 0.9) * (1 - U.cloudCover.value * 0.75) : 0;
    this.rp.render();
  }
}
