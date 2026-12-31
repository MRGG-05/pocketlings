// Extra sky and light effects: drifting cloud shadows, milky way, shooting
// stars, northern lights and rainbows. Everything is procedural and cheap.
import {
  abs,
  cos,
  dot,
  exp,
  float,
  floor,
  fract,
  hash,
  length,
  max,
  mix,
  normalize,
  positionWorld,
  saturate,
  sin,
  smoothstep,
  step,
  texture,
  vec2,
  vec3,
} from "three/tsl";
import type { Texture } from "three/webgpu";
import { U } from "./uniforms";

type N = any;

/** 1 = full sun, lower = under a passing cloud. */
export function cloudShadow(p: N, clouds: Texture): N {
  const sun: N = U.sunDir;
  const height: N = max(float(190).sub(p.y), 0);
  const projected: N = p.xz.add(sun.xz.div(max(sun.y, 0.25)).mul(height));
  const uv: N = projected.div(520).add(U.windDir.mul(U.time.mul(0.0045)));
  const density: N = (texture(clouds, uv) as N).r.mul(0.76).add((texture(clouds, uv.mul(3.3)) as N).g.mul(0.24));
  const threshold: N = mix(float(0.86), float(0.24), U.cloudCover);
  const cover: N = smoothstep(threshold.sub(0.04), threshold.add(0.12), density);
  const strength: N = smoothstep(0.08, 0.35, sun.y).mul(float(1).sub(U.cloudDark)).mul(0.6);
  return float(1).sub(cover.mul(strength));
}

/** Sun radiance for the directional light, with cloud shadows baked in. */
export const shadowedSunColor = (clouds: Texture): N => (U.sunLight as N).mul(cloudShadow(positionWorld, clouds));

/** Additive night and weather phenomena for the sky dome. */
export function skyPhenomena(dir: N, clouds: Texture): N {
  const clear: N = float(1).sub(U.cloudCover.mul(0.85));
  const night: N = U.nightFactor.mul(smoothstep(0.02, 0.2, dir.y));

  // Milky way: a soft, grainy band across the night sky.
  const offBand: N = dot(dir, normalize(vec3(0.55, 0.35, 0.76)));
  const grain: N = (texture(clouds, dir.xz.mul(1.9).add(dir.y)) as N).b;
  const milky: N = exp(offBand.mul(offBand).mul(-22)).mul(grain.mul(1.3).add(0.15));
  let col: N = vec3(0.07, 0.085, 0.15).mul(milky).mul(night).mul(clear);

  // Shooting star: one short streak every few seconds.
  const cycle: N = U.time.div(6.5);
  const id: N = floor(cycle);
  const phase: N = fract(cycle).mul(7.2);
  const angle: N = hash(id.add(11)).mul(Math.PI * 2);
  const start: N = normalize(vec3(cos(angle), hash(id.add(23)).mul(0.35).add(0.3), sin(angle)));
  const drift: N = normalize(vec3(hash(id.add(31)).sub(0.5), -0.35, hash(id.add(47)).sub(0.5)));
  const head: N = start.add(drift.mul(phase.mul(0.3)));
  const tail: N = start.add(drift.mul(phase.mul(0.3).sub(0.14)));
  const seg: N = head.sub(tail);
  const rel: N = dir.sub(tail);
  const along: N = saturate(dot(rel, seg).div(dot(seg, seg)));
  const dist: N = length(rel.sub(seg.mul(along)));
  const streak: N = smoothstep(0.0, 0.004, dist).oneMinus().mul(along).mul(step(phase, 1));
  col = col.add(vec3(1.5, 1.65, 2.0).mul(streak).mul(night).mul(clear));

  // Northern lights: waving curtains towards the north (-z).
  const az: N = dir.x.div(max(dir.z.negate(), 0.35));
  const sway: N = sin(az.mul(2.3).add(U.time.mul(0.12)).add(sin(az.mul(5.1).sub(U.time.mul(0.08))).mul(1.3)));
  const base: N = sway.mul(0.05).add(0.14);
  const curtain: N = smoothstep(base, base.add(0.03), dir.y).mul(smoothstep(base.add(0.04), base.add(0.3), dir.y).oneMinus());
  const rays: N = (texture(clouds, vec2(az.mul(0.55).add(U.time.mul(0.007)), 0.37)) as N).g.mul(1.6).add(0.2);
  const north: N = smoothstep(0.0, 0.55, dir.z.negate());
  const hue: N = mix(vec3(0.1, 0.95, 0.45), vec3(0.55, 0.25, 0.95), saturate(dir.y.sub(base).mul(5)));
  col = col.add(hue.mul(curtain).mul(rays).mul(north).mul(U.aurora).mul(0.5));

  // Rainbow opposite the sun after rain (primary at 42°, faint secondary at 51°).
  const cosA: N = dot(dir, U.sunDir.negate());
  const spectrum = (t: N): N => {
    const red: N = smoothstep(0.4, 0.75, t).add(smoothstep(0.0, 0.25, t).oneMinus().mul(0.5));
    const green: N = smoothstep(0.15, 0.45, t).mul(smoothstep(0.6, 0.92, t).oneMinus());
    const blue: N = smoothstep(0.25, 0.55, t).oneMinus();
    const fade: N = smoothstep(0.0, 0.16, t).mul(smoothstep(0.84, 1.0, t).oneMinus());
    return vec3(red, green, blue).mul(fade);
  };
  const primary: N = spectrum(saturate(float(0.764).sub(cosA).div(0.032)));
  const secondary: N = spectrum(saturate(cosA.sub(0.605).div(0.04)));
  const low: N = smoothstep(-0.01, 0.06, dir.y);
  col = col.add(primary.add(secondary.mul(0.35)).mul(U.rainbow).mul(low).mul(0.32));
  return col;
}

/** Bright caustic lines from two sliding normal maps (xy in [-1, 1]). */
export const causticLines = (a: N, b: N): N => {
  const diff: N = abs(a.x.add(a.y).sub(b.x.add(b.y)));
  const line: N = saturate(float(1).sub(diff.mul(2.2)));
  return line.mul(line).mul(line).mul(line).mul(line);
};
