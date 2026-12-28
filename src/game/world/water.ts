// @ts-nocheck
// Water: sea, lake and river surfaces share one PBR node material. Depth is read from a half-float height texture,
// giving per-pixel shore transparency, colour absorption and foam; two scrolling normal maps give waves.
import * as THREE from 'three/webgpu';
import { texture, uniform, vec2, vec3, vec4, float, mix, smoothstep, positionWorld, normalMap, time, uv, exp, clamp as tclamp } from 'three/tsl';
import { WorldMap, WORLD, HALF, NS, LAKE_Y, SEA_Y } from './map';
import type { TextureBank } from './textures';

export interface WaterUniforms { wind: ReturnType<typeof uniform>; rain: ReturnType<typeof uniform>; tint: ReturnType<typeof uniform>; }

export function makeHeightTexture(map: WorldMap) {
  const data = new Uint16Array(NS * NS);
  for (let k = 0; k < NS * NS; k++) data[k] = THREE.DataUtils.toHalfFloat(map.heights[k]);
  const t = new THREE.DataTexture(data, NS, NS, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

export function createWaterMaterial(bank: TextureBank, heightTex: THREE.DataTexture, U: WaterUniforms, opts: { shallow: number; deep: number; flow?: boolean; clarity?: number }) {
  const m = new THREE.MeshStandardNodeMaterial();
  const wp = positionWorld.xz;
  const hUV = wp.add(HALF).div(WORLD).add(vec2(0.5 / NS, 0.5 / NS));
  const ground = texture(heightTex, hUV).r;
  const raw = positionWorld.y.sub(ground);
  const depth = raw.max(0);
  const onWater = smoothstep(0.0, 0.04, raw);
  const wind = U.wind;
  const t = time;
  const flowDir = opts.flow ? vec2(0.55, 0.35) : vec2(0.12, 0.06);
  const n1 = texture(bank.water.normal, wp.mul(0.045).add(flowDir.mul(t.mul(0.35)))).rgb;
  const n2 = texture(bank.water.normal, wp.mul(0.13).sub(flowDir.mul(t.mul(0.5))).add(vec2(0.3, 0.7))).rgb;
  const n3 = texture(bank.water.normal, wp.mul(0.5).add(vec2(t.mul(0.07), t.mul(-0.05)))).rgb;
  const amp = float(0.45).add(wind.mul(0.7));
  const nrm = n1.add(n2).add(n3.mul(U.rain.mul(0.8).add(0.35))).div(float(2.35)).sub(0.5).mul(2);
  const nn = vec3(nrm.x.mul(amp), nrm.y.mul(amp), float(1)).normalize().mul(0.5).add(0.5);
  m.normalNode = normalMap(nn, vec2(1, 1));
  const clarity = opts.clarity ?? 0.35;
  const absorb = exp(depth.mul(-clarity));
  const col = mix(vec3(new THREE.Color(opts.deep)), vec3(new THREE.Color(opts.shallow)), absorb);
  // foam at the shoreline + rain/wind whitecaps
  const ripple = texture(bank.water.albedo, wp.mul(0.25).add(vec2(t.mul(0.03), 0))).a;
  const shore = smoothstep(0.55, 0.0, depth.add(ripple.mul(0.35)).sub(float(0.05).mul(float(1).add(wind))));
  const foam = shore.mul(smoothstep(0.35, 0.6, ripple.add(t.mul(0.4).sin().mul(0.12)))).mul(0.85);
  const tintN = U.tint;
  const base = mix(col, vec3(tintN), 0.0);
  m.colorNode = vec4(mix(base, vec3(0.95, 0.98, 1.0), foam), 1);
  m.opacityNode = tclamp(depth.mul(2.4).add(foam.mul(0.5)), 0, 0.96).mul(onWater);
  m.roughnessNode = mix(float(0.035), float(0.22), foam.add(U.rain.mul(0.25)).min(1));
  m.metalnessNode = float(0);
  m.transparent = true;
  m.depthWrite = false;
  m.side = THREE.FrontSide;
  m.name = 'water';
  return m;
}

export class Water {
  group = new THREE.Group();
  uniforms: WaterUniforms = { wind: uniform(0.2), rain: uniform(0), tint: uniform(new THREE.Color(1, 1, 1)) };
  sea: THREE.Mesh;
  constructor(map: WorldMap, bank: TextureBank) {
    const heightTex = makeHeightTexture(map);
    const seaMat = createWaterMaterial(bank, heightTex, this.uniforms, { shallow: 0x3fd0c9, deep: 0x0b4f86, clarity: 0.22 });
    const g = new THREE.PlaneGeometry(WORLD * 3, WORLD * 3, 1, 1);
    g.rotateX(-Math.PI / 2);
    this.sea = new THREE.Mesh(g, seaMat);
    this.sea.position.y = SEA_Y;
    this.sea.renderOrder = 2;
    this.group.add(this.sea);

    // lake
    if (map.lakeMesh.indices.length) {
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(map.lakeMesh.positions, 3));
      lg.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((map.lakeMesh.positions.length / 3) * 2).fill(0), 2));
      lg.setIndex(map.lakeMesh.indices);
      const lakeMat = createWaterMaterial(bank, heightTex, this.uniforms, { shallow: 0x5fd8b8, deep: 0x13607a, clarity: 0.5 });
      const lake = new THREE.Mesh(lg, lakeMat);
      lake.renderOrder = 2;
      lake.frustumCulled = false;
      this.group.add(lake);
    }
    // rivers
    const riverMat = createWaterMaterial(bank, heightTex, this.uniforms, { shallow: 0x7fe3d0, deep: 0x1d7a8c, clarity: 0.9, flow: true });
    for (const r of map.rivers) {
      const pos: number[] = [], idx: number[] = [];
      for (let i = 0; i < r.length; i++) {
        const p = r[i], q = r[Math.min(i + 1, r.length - 1)], o = r[Math.max(i - 1, 0)];
        let dx = q.x - o.x, dz = q.z - o.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const w = p.w + 1.4;
        pos.push(p.x - dz * w, p.y, p.z + dx * w, p.x + dz * w, p.y, p.z - dx * w);
        if (i < r.length - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const g2 = new THREE.BufferGeometry();
      g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g2.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
      g2.setIndex(idx);
      g2.computeBoundingSphere();
      const rm = new THREE.Mesh(g2, riverMat);
      rm.renderOrder = 2; rm.frustumCulled = false;
      this.group.add(rm);
    }
  }
  update(px: number, pz: number) {
    this.sea.position.x = Math.round(px / 100) * 100;
    this.sea.position.z = Math.round(pz / 100) * 100;
  }
}

export { LAKE_Y };
