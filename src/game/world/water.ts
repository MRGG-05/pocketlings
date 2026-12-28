/* eslint-disable @typescript-eslint/no-explicit-any */
/** Meer, Flüsse und See als eine Fläche auf Höhe 0 mit Wellen, Tiefenfarbe und Schaum. */
import * as THREE from "three/webgpu";
import {
  attribute, cos, float, mix, mx_noise_float, normalize, positionLocal, positionWorld, sin, smoothstep,
  transformNormalToView, vec2, vec3,
} from "three/tsl";
import { heightAt, WORLD_HALF } from "./terrain";
import { U } from "./uniforms";

export function createWater(segments: number): THREE.Mesh {
  const size = WORLD_HALF * 4;
  const g = new THREE.PlaneGeometry(size, size, segments, segments);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const depth = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const inside = Math.abs(x) < WORLD_HALF && Math.abs(z) < WORLD_HALF;
    depth[i] = inside ? -heightAt(x, z) : 14;
  }
  g.setAttribute("depth", new THREE.BufferAttribute(depth, 1));

  const mat = new THREE.MeshStandardNodeMaterial();
  const d = attribute("depth", "float") as any;
  const pw = positionWorld as any;
  const t = U.time;

  const swell = smoothstep(0.5, 8, d);
  mat.positionNode = (positionLocal as any).add(
    vec3(0, sin((positionLocal as any).x.mul(0.09).add(t)).add(cos((positionLocal as any).z.mul(0.13).add(t.mul(1.3)))).mul(0.18).mul(swell), 0),
  );

  const wave = (dir: [number, number], freq: number, speed: number, amp: number) => {
    const k = vec2(dir[0], dir[1]);
    const phase = pw.x.mul(dir[0]).add(pw.z.mul(dir[1])).mul(freq).add(t.mul(speed))
      .add(mx_noise_float(pw.xz.mul(freq * 0.3)).mul(2.5));
    return k.mul(cos(phase)).mul(amp);
  };
  const slope = wave([0.9, 0.43], 0.45, 1.3, 0.05)
    .add(wave([-0.35, 0.94], 0.9, 1.9, 0.045))
    .add(wave([0.6, -0.8], 2.1, 2.7, 0.03))
    .add(vec2(
      mx_noise_float(vec3(pw.xz.mul(1.7), t.mul(0.9))),
      mx_noise_float(vec3(pw.xz.mul(1.7).add(7), t.mul(0.9))),
    ).mul(float(0.04).add(U.rain.mul(0.14))));
  mat.normalNode = transformNormalToView(normalize(vec3(slope.x, 1, slope.y)));

  const shallow = vec3(0.05, 0.55, 0.55);
  const deep = vec3(0.004, 0.07, 0.22);
  const base = mix(shallow, deep, smoothstep(0.3, 7, d));
  const foamNoise = mx_noise_float(vec3(pw.xz.mul(0.8), t.mul(0.6)));
  const foamLine = smoothstep(0.75, 0.05, d.add(foamNoise.mul(0.45)).add(sin(t.mul(1.4).add(d.mul(6))).mul(0.12)));
  mat.colorNode = mix(base, vec3(0.9, 0.96, 1), foamLine);
  mat.roughnessNode = mix(float(0.06), float(0.55), foamLine);
  mat.metalnessNode = float(0);
  mat.envMapIntensity = 1.25;

  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  return mesh;
}
