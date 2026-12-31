import {
  Fn,
  dot,
  exp,
  float,
  floor,
  fract,
  hash,
  length,
  max,
  mix,
  normalWorldGeometry,
  normalize,
  positionLocal,
  pow,
  saturate,
  smoothstep,
  texture,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { BackSide, Mesh, MeshBasicNodeMaterial, Scene, SphereGeometry, Texture } from "three/webgpu";
import { U } from "./uniforms";

 
type N = any;

/**
 * Sky radiance without clouds or sun disk (dome, water, image based lighting).
 * Approximates atmospheric scattering: a longer optical path near the horizon
 * (haze), a Rayleigh phase term and a Henyey-Greenstein Mie halo around the sun.
 * The art directed zenith/horizon colours still drive time of day and weather.
 */
export const skyGradient = /*@__PURE__*/ Fn(([dirIn]: [N]) => {
  const dir: N = normalize(dirIn);
  const y: N = dir.y;
  const cosS: N = dot(dir, U.sunDir);
  // optical air mass: about 1 overhead, about 8 at the horizon
  const airmass: N = float(1).div(max(y, 0).add(0.12));
  const haze: N = saturate(float(1).sub(exp(airmass.sub(0.89).mul(-0.42))));
  const rayleigh: N = cosS.mul(cosS).mul(0.16).add(0.92);
  let col: N = mix(U.zenith, U.horizon, haze).mul(mix(rayleigh, float(1), haze));
  col = mix(col, U.groundColor, smoothstep(-0.3, 0.0, y).oneMinus());
  const g = 0.76;
  const mie: N = float((1 - g * g) / (4 * Math.PI)).div(pow(float(1 + g * g).sub(cosS.mul(2 * g)).max(0.02), 1.5));
  const halo: N = mie.mul(haze.mul(0.11).add(0.09)).add(pow(max(cosS, 0), 420).mul(0.3));
  col = col.add(U.sunColor.mul(halo).mul(U.sunStrength));
  // Warm band along the horizon towards the sun.
  const band: N = pow(float(1).sub(saturate(y.abs().mul(3))), 3).mul(pow(max(cosS, 0), 2)).mul(0.24);
  return col.add(U.sunColor.mul(band).mul(U.sunStrength));
});

export function skyBackground(clouds: Texture): N {
  const dir: N = normalize(normalWorldGeometry);
  let col: N = skyGradient(dir);
  const day: N = float(1).sub(U.nightFactor.mul(0.9));

  // Stars.
  const st: N = dir.mul(190);
  const cell: N = floor(st).add(600);
  const rnd: N = hash(cell.x.add(cell.y.mul(1301)).add(cell.z.mul(97)));
  const star: N = smoothstep(0.996, 0.999, rnd)
    .mul(smoothstep(0.05, 0.42, length(fract(st).sub(0.5))).oneMinus())
    .mul(U.nightFactor)
    .mul(smoothstep(0.02, 0.2, dir.y));
  const twinkle: N = hash(cell.x.add(U.time.mul(2).floor())).mul(0.5).add(0.75);
  col = col.add(vec3(1.3, 1.4, 1.7).mul(star).mul(twinkle));

  // Moon.
  const moonDot: N = dot(dir, U.moonDir);
  const moon: N = smoothstep(0.99945, 0.9996, moonDot);
  const crater: N = texture(clouds, dir.xy.mul(9)).b.mul(0.4).add(0.75);
  col = mix(col, vec3(1.6, 1.7, 2.0).mul(crater), moon.mul(U.nightFactor));
  col = col.add(vec3(0.16, 0.2, 0.34).mul(pow(max(moonDot, 0), 220)).mul(U.nightFactor));

  // Sun disk (HDR, picks up bloom).
  const sunDisk: N = smoothstep(0.99915, 0.99955, dot(dir, U.sunDir));
  col = col.add(U.sunColor.mul(sunDisk).mul(14).mul(U.sunStrength));

  // Two layered anime style cumulus clouds with lit rims.
  const up: N = max(dir.y, 0);
  const proj: N = dir.xz.div(up.add(0.17));
  const wind: N = U.windDir.mul(U.time.mul(0.0035));
  const uv1: N = proj.mul(0.145).add(wind);
  const detail: N = texture(clouds, uv1.mul(3.3).sub(wind.mul(1.4))).g;
  const base: N = texture(clouds, uv1).r;
  const density: N = base.mul(0.76).add(detail.mul(0.24));
  const threshold: N = mix(float(0.86), float(0.24), U.cloudCover);
  const horizonFade: N = smoothstep(0.012, 0.17, dir.y);
  const alpha: N = smoothstep(threshold, threshold.add(0.055), density).mul(horizonFade);
  const towardSun: N = texture(clouds, uv1.add(U.sunDir.xz.mul(0.022))).r.mul(0.76).add(detail.mul(0.24));
  const rim: N = saturate(density.sub(towardSun).mul(7).add(0.55));
  const thick: N = smoothstep(threshold.add(0.02), threshold.add(0.34), density);
  const bright: N = mix(vec3(1.08, 1.06, 1.05), U.sunColor.mul(1.15), 0.34).mul(day).mul(float(1).sub(U.cloudDark.mul(0.52)));
  const shade: N = mix(U.horizon, U.zenith, 0.35).mul(0.78).add(vec3(0.2, 0.2, 0.24).mul(day)).mul(float(1).sub(U.cloudDark.mul(0.42)));
  const cloudCol: N = mix(shade, bright, rim.mul(float(1).sub(thick.mul(0.38))));

  // High wispy veil.
  const wisp: N = texture(clouds, proj.mul(vec2(0.05, 0.17)).add(wind.mul(0.4))).g;
  const veil: N = smoothstep(0.55, 0.95, wisp).mul(horizonFade).mul(0.32).mul(day);
  col = mix(col, vec3(1.0, 0.98, 0.98), veil.mul(float(1).sub(U.cloudDark)));
  col = mix(col, cloudCol, alpha.mul(0.96));

  // Overcast haze.
  col = mix(col, mix(U.horizon, shade, 0.4), U.cloudDark.mul(0.55).mul(float(1).sub(up.mul(0.5))));
  return vec4(col, 1);
}

/** Small scene rendered into an HDR cube for image based lighting. */
export function createEnvScene() {
  const scene = new Scene();
  const material = new MeshBasicNodeMaterial({ side: BackSide, fog: false });
  const dir: N = normalize(positionLocal);
  const sky: N = skyGradient(dir);
  const cloud: N = mix(sky, U.skyLight, U.cloudCover.mul(0.55).mul(smoothstep(0, 0.3, dir.y)));
  const day: N = float(1).sub(U.nightFactor.mul(0.75));
  const bounce: N = vec3(0.34, 0.36, 0.24).mul(U.sunColor).mul(day).mul(0.75);
  const radiance: N = mix(cloud, bounce, smoothstep(-0.25, 0.02, dir.y).oneMinus());
  material.colorNode = vec4(radiance, 1);
  scene.add(new Mesh(new SphereGeometry(20, 32, 16), material));
  return scene;
}
