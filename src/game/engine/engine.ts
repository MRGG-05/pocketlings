// @ts-nocheck
// Renderer bootstrap (WebGPU first, automatic WebGL2 fallback) and TSL post-processing pipeline.
import * as THREE from 'three/webgpu';
import {
  pass, mrt, output, normalView, metalness, roughness, uniform, vec2, vec3, vec4, float, mix, smoothstep, screenUV, Fn, Loop,
  renderOutput, getViewPosition, cameraWorldMatrix, cameraProjectionMatrixInverse, cameraPosition, mx_noise_float,
  interleavedGradientNoise, screenCoordinate, time, dot, normalize, length, exp, pow, max, min, step, saturate, luminance,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { godrays } from 'three/addons/tsl/display/GodraysNode.js';
import { bilateralBlur } from 'three/addons/tsl/display/BilateralBlurNode.js';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import type { GfxSettings } from '../settings';
import type { Environment } from '../world/environment';

const TONE: Record<string, number> = {
  aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping, neutral: THREE.NeutralToneMapping, cineon: THREE.CineonToneMapping,
};

export class Engine {
  renderer!: THREE.WebGPURenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(55, 1, 0.3, 4200);
  backend = 'WebGL2';
  pipeline: THREE.RenderPipeline | null = null;
  effects: string[] = [];
  errors: string[] = [];
  container!: HTMLElement;
  exposure = 1;
  u = {
    dofFocus: uniform(8), dofRange: uniform(6), dofBokeh: uniform(0), grade: uniform(new THREE.Color(1, 1, 1)),
    sat: uniform(1.1), bloomBoost: uniform(1),
  };
  private bloomNode: any = null;

  static async create(container: HTMLElement, s: GfxSettings) {
    const e = new Engine();
    e.container = container;
    const make = async (forceWebGL: boolean) => {
      const r = new THREE.WebGPURenderer({ antialias: false, forceWebGL, powerPreference: 'high-performance' });
      await r.init();
      return r;
    };
    try { e.renderer = await make(s.forceWebGL); }
    catch (err) { console.warn('[engine] renderer init failed, retrying with WebGL2', err); e.renderer = await make(true); }
    e.backend = e.renderer.backend?.isWebGPUBackend ? 'WebGPU' : 'WebGL2';
    const el = e.renderer.domElement;
    el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;';
    container.appendChild(el);
    e.renderer.shadowMap.enabled = true;
    e.renderer.shadowMap.type = THREE.PCFShadowMap;
    e.renderer.setClearColor(0x87b7e8, 1);
    e.applySettings(s);
    e.resize();
    return e;
  }

  applySettings(s: GfxSettings) {
    const r = this.renderer;
    r.toneMapping = TONE[s.toneMapping] ?? THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = s.shadows;
    this.u.sat.value = s.saturation;
    this.resize();
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth, h = this.container.clientHeight || window.innerHeight;
    const s = (this as any)._s as GfxSettings | undefined;
    const pr = Math.min(window.devicePixelRatio || 1, s?.maxPixelRatio ?? 1.5) * (s?.renderScale ?? 1);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setSettings(s: GfxSettings) { (this as any)._s = s; }

  /** (re)build the post-processing graph for the current settings */
  buildPipeline(s: GfxSettings, env: Environment) {
    this.setSettings(s);
    this.applySettings(s);
    this.effects = [];
    this.errors = [];
    if (this.pipeline) { try { this.pipeline.dispose?.(); } catch { /* ignore */ } this.pipeline = null; }
    env.setFogMode(true);
    const light = env.sun;
    light.shadow.mapSize.set(s.shadowRes, s.shadowRes);
    if (light.shadow.map) { light.shadow.map.dispose(); light.shadow.map = null; }
    if (!s.post) return;
    const { scene, camera, renderer } = this;
    const guard = <T>(name: string, fn: () => T, fallback: T): T => {
      try { const v = fn(); this.effects.push(name); return v; } catch (e: any) { this.errors.push(`${name}: ${e?.message ?? e}`); console.warn('[post] effect failed:', name, e); return fallback; }
    };
    try {
      const scenePass = pass(scene, camera);
      const needNormals = s.ao || s.ssr;
      const mrtCfg: any = { output };
      if (needNormals) mrtCfg.normal = normalView;
      if (s.ssr) mrtCfg.metalrough = vec2(metalness, roughness);
      scenePass.setMRT(mrt(mrtCfg));
      // particles must not write normals / material data into the G-buffer (would create AO / SSR artefacts)
      for (const k in env.fields) {
        const m = env.fields[k].mat as any;
        const cfg: any = {};
        if (needNormals) cfg.normal = vec4(0, 0, 0, 0);
        if (s.ssr) cfg.metalrough = vec4(0, 0, 0, 0);
        m.mrtNode = needNormals ? mrt(cfg) : null;
        m.needsUpdate = true;
      }
      const colorTex = scenePass.getTextureNode('output');
      const depthTex = scenePass.getTextureNode('depth');
      const normalTex = needNormals ? scenePass.getTextureNode('normal') : null;
      let color = colorTex.rgb;
      this.effects.push('scene-pass');

      if (s.ao && normalTex) {
        const aoPass = guard('gtao', () => { const a = ao(depthTex, normalTex, camera); a.resolutionScale = 0.5; a.radius.value = 1.6; a.thickness.value = 1.2; a.distanceExponent.value = 1.4; a.samples.value = 12; return a; }, null);
        if (aoPass) color = color.mul(mix(float(1), aoPass.getTextureNode().r, 0.85));
      }
      if (s.ssr && normalTex) {
        const ssrPass = guard('ssr', () => {
          const mr = scenePass.getTextureNode('metalrough');
          const p = ssr(colorTex, depthTex, normalTex, { roughnessNode: mr.g, metalnessNode: mr.r, reflectNonMetals: true });
          p.resolutionScale = 0.5; p.maxDistance.value = 90; p.thickness.value = 0.6; p.quality.value = 0.55;
          return { p, mr };
        }, null);
        if (ssrPass) {
          const { p, mr } = ssrPass;
          const refl = p.getTextureNode();
          const vp = getViewPosition(screenUV, depthTex.r, cameraProjectionMatrixInverse);
          const V = normalize(vp.negate());
          const n = normalize(normalTex.xyz);
          const ndv = saturate(dot(n, V));
          const F = mix(float(0.03), float(1), pow(float(1).sub(ndv), 5)).mul(mix(float(1), float(0.9), mr.r));
          const sharp = smoothstep(0.62, 0.12, mr.g);
          color = color.add(min(refl.rgb, vec3(3, 3, 3)).mul(F).mul(sharp));
        }
      }
      if (s.volumetricFog) {
        const vol = guard('volumetric-fog', () => {
          env.setFogMode(false);
          const steps = s.preset === 'ultra' ? 22 : 14;
          return Fn(() => {
            const d = depthTex.r;
            const vp = getViewPosition(screenUV, d, cameraProjectionMatrixInverse);
            const wpos = cameraWorldMatrix.mul(vec4(vp, 1)).xyz;
            const ray = wpos.sub(cameraPosition);
            const rl = length(ray);
            const dir = ray.div(rl.max(0.0001));
            const isSky = step(0.99999, d);
            const len = min(rl, float(2600));
            const jitter = interleavedGradientNoise(screenCoordinate);
            const T = float(1).toVar();
            const S = vec3(0).toVar();
            const sl = len.div(steps);
            const cosT = dot(dir, env.U.sunDirU);
            const g = float(0.55);
            const phase = float(1).sub(g.mul(g)).div(pow(float(1).add(g.mul(g)).sub(g.mul(2).mul(cosT)), 1.5)).mul(0.08);
            Loop(steps, ({ i }) => {
              const t = float(i).add(jitter).mul(sl);
              const p = cameraPosition.add(dir.mul(t));
              const hf = exp(p.y.sub(env.U.fogBase).max(0).mul(env.U.fogFalloff).negate());
              const nz = mx_noise_float(p.mul(0.011).add(vec3(time.mul(0.03), 0, time.mul(0.012)))).mul(0.5).add(0.5);
              const sigma = env.U.fogDensity.mul(1.0).mul(hf.mul(0.7).add(0.3)).mul(nz.mul(0.9).add(0.55));
              const ext = sigma.mul(sl);
              const amb = env.U.fogColor.mul(0.9).add(env.U.sunColorU.mul(phase).mul(1.4));
              S.addAssign(T.mul(ext).mul(amb));
              T.mulAssign(exp(ext.negate()));
            });
            // sky pixels: analytic horizon haze instead of marching
            const haze = exp(max(dir.y, 0).mul(-5.5)).mul(saturate(env.U.fogDensity.mul(1100))).mul(0.55);
            const T2 = mix(T, float(1).sub(haze), isSky);
            const S2 = mix(S, env.U.fogColor.mul(haze), isSky);
            return vec4(S2, T2);
          })();
        }, null);
        if (vol) color = color.mul(vol.a).add(vol.rgb);
      }
      if (s.godrays && s.shadows) {
        const gr = guard('godrays', () => {
          const g = godrays(depthTex, camera, light);
          g.raymarchSteps.value = s.preset === 'ultra' ? 70 : 40; g.density.value = 0.14; g.maxDensity.value = 0.28; g.distanceAttenuation.value = 1.2; g.resolutionScale = 0.5;
          const bb = bilateralBlur(g.getTextureNode());
          const tex = bb.getTextureNode ? bb.getTextureNode() : bb;
          return mix(color, env.U.sunColorU.mul(0.6).add(0.04), saturate(tex.r.mul(0.7)));
        }, null);
        if (gr) color = gr;
      }
      if (s.dof) {
        const d = guard('dof', () => dof(vec4(color, 1), scenePass.getViewZNode(), this.u.dofFocus, this.u.dofRange, this.u.dofBokeh), null);
        if (d) color = d.rgb;
      }
      if (s.bloom) {
        // Higher threshold + lower strength: only true highlights (sun disc, lamps, lava, magic) glow;
        // bright plaster, sand and sky no longer veil the frame.
        const b = guard('bloom', () => bloom(vec4(color, 1), 0.62, 0.42, 0.92), null);
        if (b) { this.bloomNode = b; color = color.add(b.rgb.mul(this.u.bloomBoost)); }
      }
      // grading (HDR, before tone mapping)
      color = guard('grading', () => {
        const l = luminance(color);
        let c = mix(vec3(l), color, this.u.sat);
        c = c.mul(this.u.grade);
        return c;
      }, color);
      let out = renderOutput(vec4(color, 1), renderer.toneMapping, renderer.outputColorSpace);
      let rgb = out.rgb;
      // Display-referred finish: a gentle S-curve deepens mid-tones so the palette keeps its
      // punch under ACES. No glow, no added brightness in the highlights.
      rgb = guard('finish-curve', () => {
        const sc = saturate(rgb);
        return saturate(mix(sc, sc.mul(sc).mul(float(3).sub(sc.mul(2))), float(0.2)));
      }, rgb);
      if (s.vignette) {
        rgb = guard('vignette', () => {
          const v = smoothstep(0.95, 0.3, length(screenUV.sub(0.5)).mul(1.15));
          return rgb.mul(mix(float(0.7), float(1), v));
        }, rgb);
      }
      if (s.grain) {
        rgb = guard('film-grain', () => rgb.add(interleavedGradientNoise(screenCoordinate.add(time.mul(97.0))).sub(0.5).mul(0.028)), rgb);
      }
      let final = vec4(rgb, 1);
      if (s.fxaa) final = guard('fxaa', () => fxaa(final), final);
      const pipe = new THREE.RenderPipeline(renderer, final);
      pipe.outputColorTransform = false;
      this.pipeline = pipe;
    } catch (e: any) {
      this.errors.push('pipeline: ' + (e?.message ?? e));
      console.error('[post] pipeline build failed, using direct rendering', e);
      this.pipeline = null;
      env.setFogMode(true);
    }
  }

  render() {
    if (this.pipeline) this.pipeline.render();
    else this.renderer.render(this.scene, this.camera);
  }

  dispose() { this.renderer.dispose(); this.renderer.domElement.remove(); }
}
