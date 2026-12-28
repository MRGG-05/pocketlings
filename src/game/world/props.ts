// @ts-nocheck
// Procedural props: instanced flora/rocks, GPU grass, Japanese-style buildings, city, lighthouse, lava.
import * as THREE from 'three/webgpu';
import { texture, uv, vec2, vec3, vec4, float, mix, attribute, positionLocal, positionGeometry, sin, time, normalMap, instanceIndex, uniform, smoothstep } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WorldMap, POIS, VOLC, Biome, HALF, WORLD, SEA_Y, type POI } from './map';
import { mulberry32, vnoise, clamp } from './noise';
import type { TextureBank, PBRSet } from './textures';
import type { Environment } from './environment';

export interface Interactable {
  id: string; kind: 'npc' | 'heal' | 'shop' | 'prof' | 'trainer' | 'sign' | 'lighthouse'; name: string;
  x: number; z: number; y: number; yaw: number; look?: { shirt: number; hair: number; skin: number; hat?: number };
  lines: string[]; party?: { sp: string; lv: number }[]; reward?: number; badge?: string; poi: string;
}

const col = (hex: number) => new THREE.Color(hex);
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V3 = new THREE.Vector3(), S3 = new THREE.Vector3();
const mat = (x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => {
  E.set(rx, ry, rz); Q.setFromEuler(E);
  return new THREE.Matrix4().compose(V3.set(x, y, z), Q, S3.set(sx, sy, sz));
};

function prep(geo: THREE.BufferGeometry, color: THREE.Color | number = 0xffffff, m?: THREE.Matrix4, uvScale = 1) {
  const g = geo.clone();
  if (m) g.applyMatrix4(m);
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  const c = color instanceof THREE.Color ? color : col(color);
  const n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (uvScale !== 1) { const uvs = g.attributes.uv; for (let i = 0; i < uvs.count; i++) uvs.setXY(i, uvs.getX(i) * uvScale, uvs.getY(i) * uvScale); }
  return g;
}

function pbr(set: PBRSet, rep: number, opts: { ns?: number; rough?: number; emissive?: any } = {}) {
  const m = new THREE.MeshStandardNodeMaterial();
  const c = attribute('color', 'vec3');
  const u = uv().mul(rep);
  m.colorNode = vec4(texture(set.albedo, u).rgb.mul(c), 1);
  m.normalNode = normalMap(texture(set.normal, u).rgb, vec2(opts.ns ?? 1));
  m.roughnessNode = texture(set.normal, u).a.mul(opts.rough ?? 1);
  m.metalnessNode = float(0);
  if (opts.emissive) m.emissiveNode = opts.emissive;
  return m;
}

/** merge a list of geometries, displace noise-based for organic shapes */
function blob(r: number, detail: number, seed: number, amp = 0.25) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.attributes.position, n = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    n.fromBufferAttribute(p, i);
    const d = (vnoise(n.x * 1.3 + seed, n.z * 1.3 + n.y * 0.9) - 0.5) * 2 * amp * r;
    n.normalize().multiplyScalar(r + d);
    p.setXYZ(i, n.x, n.y * 0.85, n.z);
  }
  g.computeVertexNormals();
  return g;
}

function leafShade(geo: THREE.BufferGeometry, lo = 0.7, hi = 1.1) {
  const p = geo.attributes.position, c = geo.attributes.color;
  let minY = 1e9, maxY = -1e9;
  for (let i = 0; i < p.count; i++) { minY = Math.min(minY, p.getY(i)); maxY = Math.max(maxY, p.getY(i)); }
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - minY) / (maxY - minY + 1e-4);
    const v = lo + (hi - lo) * t + (vnoise(p.getX(i) * 2, p.getZ(i) * 2) - 0.5) * 0.25;
    c.setXYZ(i, v, v, v);
  }
}

export interface TreeKinds { geos: Record<string, THREE.BufferGeometry>; }

function buildGeometries(detail: number) {
  const g: Record<string, THREE.BufferGeometry> = {};
  const cyl = (rt: number, rb: number, h: number, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg);
  // sakura / deciduous
  g.sakuraTrunk = mergeGeometries([
    prep(cyl(0.16, 0.3, 3.4), 0xffffff, mat(0, 1.7, 0), 1, 1),
    prep(cyl(0.07, 0.14, 2.0), 0xffffff, mat(0.7, 3.6, 0.2, 0, 1, 1, 1, 0.1, -0.9)),
    prep(cyl(0.07, 0.13, 1.8), 0xffffff, mat(-0.6, 3.5, -0.3, 0, 1, 1, 1, -0.2, 0.8)),
  ]);
  const crown = [prep(blob(1.9, detail, 1), 0xffffff, mat(0, 4.4, 0)), prep(blob(1.35, detail, 2), 0xffffff, mat(1.35, 3.8, 0.5)),
    prep(blob(1.45, detail, 3), 0xffffff, mat(-1.2, 4.0, -0.6)), prep(blob(1.2, detail, 4), 0xffffff, mat(0.2, 5.4, 0.2)), prep(blob(1.1, detail, 5), 0xffffff, mat(-0.3, 3.7, 1.3))];
  g.sakuraCrown = mergeGeometries(crown); leafShade(g.sakuraCrown);
  // cedar
  g.cedarTrunk = prep(cyl(0.2, 0.34, 2.4, 7), 0xffffff, mat(0, 1.2, 0));
  const cones: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) cones.push(prep(new THREE.ConeGeometry(2.5 - i * 0.44, 3.2, 10), 0xffffff, mat(0, 2.6 + i * 1.7, 0)));
  g.cedarCrown = mergeGeometries(cones); leafShade(g.cedarCrown, 0.6, 1.05);
  // bamboo cluster
  const bam: THREE.BufferGeometry[] = [];
  const r = mulberry32(21);
  for (let i = 0; i < 7; i++) {
    const h = 6 + r() * 3.5, a = r() * 6.28, d = r() * 0.9;
    const m = mat(Math.cos(a) * d, h / 2, Math.sin(a) * d, 0, 1, 1, 1, (r() - 0.5) * 0.12, (r() - 0.5) * 0.12);
    bam.push(prep(cyl(0.05, 0.08, h, 6), col(0x6aa83a).multiplyScalar(0.8 + r() * 0.3), m));
    for (let k = 0; k < 3; k++) bam.push(prep(new THREE.ConeGeometry(0.28, 1.6, 4), col(0x7cc040), mat(Math.cos(a) * d + (r() - 0.5) * 0.8, h - 0.4 - k * 0.7, Math.sin(a) * d + (r() - 0.5) * 0.8, r() * 6, 1, 1, 1, 1.2, 0)));
  }
  g.bamboo = mergeGeometries(bam);
  // palm
  const palm: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) palm.push(prep(cyl(0.16 - i * 0.012, 0.2 - i * 0.012, 1.3, 7), 0xb59560, mat(i * 0.09, 0.65 + i * 1.2, 0, 0, 1, 1, 1, 0, -i * 0.04)));
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; palm.push(prep(new THREE.ConeGeometry(0.4, 3.6, 4), col(0x3f9a3a).multiplyScalar(0.8 + (i % 3) * 0.12), mat(0.45 + Math.cos(a) * 1.5, 7.2, Math.sin(a) * 1.5, -a + Math.PI / 2, 1, 1, 0.35, 0, 0).multiply(new THREE.Matrix4().makeRotationX(0)))); }
  g.palm = mergeGeometries(palm);
  // cactus
  g.cactus = mergeGeometries([
    prep(new THREE.CapsuleGeometry(0.34, 2.6, 4, 10), 0x4e9a4a, mat(0, 1.6, 0)),
    prep(new THREE.CapsuleGeometry(0.2, 0.9, 4, 8), 0x4e9a4a, mat(0.65, 1.9, 0, 0, 1, 1, 1, 0, 0)),
    prep(new THREE.CapsuleGeometry(0.2, 0.7, 4, 8), 0x4e9a4a, mat(-0.6, 1.4, 0)),
    prep(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 8), 0x4e9a4a, mat(0.35, 1.6, 0, 0, 1, 1, 1, 0, Math.PI / 2)),
  ]);
  // rock
  const rk = new THREE.IcosahedronGeometry(1, Math.min(4, detail + 1));
  const p = rk.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const d = 1 + (vnoise(v.x * 1.7 + 3, v.z * 1.7 + v.y * 1.4) - 0.5) * 0.7 + (vnoise(v.x * 5, v.z * 5 + v.y * 4) - 0.5) * 0.12;
    v.normalize().multiplyScalar(d);
    p.setXYZ(i, v.x, Math.max(v.y * 0.7, -0.35), v.z);
  }
  rk.computeVertexNormals();
  g.rock = prep(rk);
  return g;
}

interface Region { meshes: THREE.InstancedMesh[]; cx: number; cz: number; }

export class Props {
  group = new THREE.Group();
  interactables: Interactable[] = [];
  regions: Region[] = [];
  grass!: THREE.InstancedMesh;
  flowers!: THREE.InstancedMesh;
  leafMeshes: THREE.InstancedMesh[] = [];
  beam: THREE.Group | null = null;
  lavaLight: THREE.PointLight | null = null;
  fireLights: THREE.PointLight[] = [];
  private lastGrass = new THREE.Vector2(1e9, 1e9);
  private grassCount = 0;
  private density = 1;
  buildingMeshes: THREE.Mesh[] = [];

  constructor(public map: WorldMap, public bank: TextureBank, public env: Environment, detail = 2) {
    const U = env.U;
    const geos = buildGeometries(detail);
    const barkM = pbr(bank.terrain[3], 2.0); // dirt-like bark -> use bark set instead
    const bark = pbr(bank.bark, 1.5);
    const sway = (amp: number, tall: number) => {
      const ph = float(instanceIndex).mul(1.7);
      const s = sin(time.mul(1.4).add(ph)).mul(U.wind.mul(amp).add(amp * 0.15)).mul(positionGeometry.y.div(tall));
      return positionLocal.add(vec3(s, 0, s.mul(0.6)));
    };
    const leafMat = new THREE.MeshStandardNodeMaterial();
    leafMat.colorNode = vec4(U.leaf.mul(attribute('color', 'vec3')), 1);
    leafMat.emissiveNode = U.leaf.mul(0.07);
    leafMat.roughnessNode = float(0.75); leafMat.positionNode = sway(0.18, 6);
    const cedarMat = new THREE.MeshStandardNodeMaterial();
    cedarMat.colorNode = vec4(U.conifer.mul(attribute('color', 'vec3')), 1); cedarMat.roughnessNode = float(0.8); cedarMat.positionNode = sway(0.1, 12);
    const bambooMat = new THREE.MeshStandardNodeMaterial();
    bambooMat.colorNode = vec4(attribute('color', 'vec3').mul(mix(vec3(1), U.grassTint, 0.5)), 1); bambooMat.roughnessNode = float(0.6); bambooMat.positionNode = sway(0.3, 9);
    const palmMat = new THREE.MeshStandardNodeMaterial(); palmMat.colorNode = vec4(attribute('color', 'vec3'), 1); palmMat.roughnessNode = float(0.7); palmMat.positionNode = sway(0.22, 8);
    const cactusMat = new THREE.MeshStandardNodeMaterial(); cactusMat.colorNode = vec4(attribute('color', 'vec3'), 1); cactusMat.roughnessNode = float(0.7);
    const rockMat = pbr(bank.terrain[1], 0.9, { ns: 1.4 });

    // ---- scatter instances
    const rng = mulberry32(2024);
    type Inst = { x: number; y: number; z: number; ry: number; s: number; tint?: THREE.Color };
    const buckets = new Map<string, Inst[]>();
    const RS = 144, NR = Math.ceil(WORLD / RS);
    const n = { x: 0, y: 1, z: 0 };
    const CELLSZ = 9;
    const push = (kind: string, x: number, z: number, s: number, tint?: THREE.Color) => {
      const rx = Math.floor((x + HALF) / RS), rz = Math.floor((z + HALF) / RS);
      const key = `${kind}|${rx}|${rz}`;
      let a = buckets.get(key); if (!a) { a = []; buckets.set(key, a); }
      a.push({ x, y: map.height(x, z), z, ry: rng() * 6.283, s, tint });
    };
    for (let gz = -HALF; gz < HALF; gz += CELLSZ) for (let gx = -HALF; gx < HALF; gx += CELLSZ) {
      const x = gx + rng() * CELLSZ, z = gz + rng() * CELLSZ;
      const b = map.biome(x, z);
      if (b === Biome.Sea || b === Biome.Lake) continue;
      const h = map.height(x, z);
      if (h < 0.35) continue;
      map.normal(x, z, n);
      if (map.pathDist(x, z) < 4.5 || map.isBed(x, z)) continue;
      const pd = map.poiDist(x, z);
      const inPoi = pd.d < 0;
      const r = rng(), r2 = rng();
      const flat = n.y > 0.86;
      if (inPoi) {
        if (pd.poi && pd.poi.kind !== 'city' && pd.poi.kind !== 'lighthouse' && flat && -pd.d > 26 && r < 0.12) push('sakura', x, z, 0.9 + r2 * 0.4);
        continue;
      }
      switch (b) {
        case Biome.Meadow:
          if (flat && r < 0.12) push('sakura', x, z, 0.8 + r2 * 0.6);
          else if (flat && r < 0.16) push('cedar', x, z, 0.8 + r2 * 0.5);
          else if (r < 0.2) push('rock', x, z, 0.4 + r2 * 0.9, new THREE.Color(0.75, 0.75, 0.72));
          break;
        case Biome.Forest:
          if (flat && r < 0.5) push('cedar', x, z, 0.9 + r2 * 0.8);
          else if (flat && r < 0.78) push('sakura', x, z, 0.8 + r2 * 0.7);
          else if (flat && r < 0.9) push('bamboo', x, z, 0.8 + r2 * 0.5);
          else if (r < 0.94) push('rock', x, z, 0.5 + r2 * 1.2, new THREE.Color(0.6, 0.65, 0.58));
          break;
        case Biome.Mountain:
          if (flat && h < 85 && r < 0.3) push('cedar', x, z, 0.8 + r2 * 0.7);
          else if (r < 0.2) push('rock', x, z, 0.6 + r2 * 2.2, new THREE.Color(0.7, 0.72, 0.78));
          break;
        case Biome.Canyon:
          if (r < 0.2) push('rock', x, z, 0.7 + r2 * 2.6, new THREE.Color(1.0, 0.55, 0.38));
          else if (flat && r < 0.25) push('cactus', x, z, 0.8 + r2 * 0.6);
          break;
        case Biome.Desert:
          if (flat && r < 0.12) push('cactus', x, z, 0.7 + r2 * 0.8);
          else if (r < 0.16) push('rock', x, z, 0.5 + r2 * 1.4, new THREE.Color(1.0, 0.86, 0.6));
          break;
        case Biome.Volcano:
          if (r < 0.3) push('rock', x, z, 0.6 + r2 * 2.4, new THREE.Color(0.32, 0.28, 0.28));
          break;
        case Biome.Beach:
          if (flat && r < 0.06) push('palm', x, z, 0.8 + r2 * 0.4);
          else if (r < 0.1) push('rock', x, z, 0.4 + r2 * 0.8, new THREE.Color(0.85, 0.82, 0.75));
          break;
      }
    }
    // oasis palms
    const oa = POIS.find(p => p.id === 'oasis')!;
    for (let i = 0; i < 14; i++) { const a = rng() * 6.28, d = 14 + rng() * 26; push('palm', oa.x + Math.cos(a) * d, oa.z + Math.sin(a) * d, 0.9 + rng() * 0.3); }

    const meshFor = (kind: string): [THREE.BufferGeometry, THREE.Material][] => {
      switch (kind) {
        case 'sakura': return [[geos.sakuraTrunk, bark], [geos.sakuraCrown, leafMat]];
        case 'cedar': return [[geos.cedarTrunk, bark], [geos.cedarCrown, cedarMat]];
        case 'bamboo': return [[geos.bamboo, bambooMat]];
        case 'palm': return [[geos.palm, palmMat]];
        case 'cactus': return [[geos.cactus, cactusMat]];
        default: return [[geos.rock, rockMat]];
      }
    };
    const regionMap = new Map<string, Region>();
    for (const [key, list] of buckets) {
      const [kind, rx, rz] = key.split('|');
      // shuffle so that reducing `count` thins uniformly
      for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
      const rk = `${rx}|${rz}`;
      let reg = regionMap.get(rk);
      if (!reg) { reg = { meshes: [], cx: (+rx + 0.5) * RS - HALF, cz: (+rz + 0.5) * RS - HALF }; regionMap.set(rk, reg); this.regions.push(reg); }
      for (const [geo, material] of meshFor(kind)) {
        const im = new THREE.InstancedMesh(geo, material, list.length);
        list.forEach((it, i) => {
          const sy = kind === 'rock' ? it.s * (0.7 + (i % 3) * 0.2) : it.s;
          im.setMatrixAt(i, mat(it.x, it.y - (kind === 'rock' ? 0.15 * it.s : 0.05), it.z, it.ry, it.s, sy, it.s));
          if (it.tint) { im.setColorAt?.(i, it.tint); }
        });
        im.instanceMatrix.needsUpdate = true;
        im.castShadow = true; im.receiveShadow = true;
        im.computeBoundingSphere();
        im.userData.total = list.length; im.userData.kind = kind;
        if (geo === geos.sakuraCrown) this.leafMeshes.push(im);
        reg.meshes.push(im);
        this.group.add(im);
      }
    }

    // ---- grass (GPU swayed tufts, scattered around the player)
    const blades: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI + 0.3;
      const bg = new THREE.PlaneGeometry(0.16, 0.85, 1, 3);
      const pp = bg.attributes.position;
      for (let k = 0; k < pp.count; k++) { const y = pp.getY(k) + 0.425; const t = y / 0.85; pp.setXYZ(k, pp.getX(k) * (1 - t * 0.9), y, pp.getZ(k) + t * t * 0.1); }
      bg.computeVertexNormals();
      blades.push(prep(bg, 0xffffff, mat(0, 0, 0, a)));
    }
    const grassGeo = mergeGeometries(blades);
    const gm = new THREE.MeshStandardNodeMaterial();
    const gy = positionGeometry.y.div(0.85).clamp(0, 1);
    gm.colorNode = vec4(mix(vec3(0.07, 0.2, 0.04), vec3(0.5, 0.78, 0.22), gy).mul(U.grassTint), 1);
    gm.roughnessNode = float(0.85);
    gm.side = THREE.DoubleSide;
    const ph = float(instanceIndex).mul(0.73);
    const sw = sin(time.mul(2.3).add(ph)).mul(U.wind.mul(0.3).add(0.05)).mul(gy.mul(gy));
    gm.positionNode = positionLocal.add(vec3(sw, 0, sw.mul(0.5)));
    this.grassCount = 16000;
    this.grass = new THREE.InstancedMesh(grassGeo, gm, this.grassCount);
    this.grass.frustumCulled = false; this.grass.receiveShadow = true;
    this.group.add(this.grass);
    const fg = new THREE.IcosahedronGeometry(0.1, 1);
    const fm = new THREE.MeshStandardNodeMaterial(); fm.roughnessNode = float(0.5);
    fm.emissiveNode = vec3(0.08, 0.08, 0.08);
    this.flowers = new THREE.InstancedMesh(fg, fm, 1800); this.flowers.frustumCulled = false;
    this.flowers.setColorAt(0, new THREE.Color());
    this.group.add(this.flowers);

    this.buildPOIs(bank, env);
    this.buildLava(env);
    this.setDensity(1);
  }

  setDensity(d: number) {
    this.density = d;
    for (const r of this.regions) for (const m of r.meshes) m.count = Math.floor(m.userData.total * Math.min(1, d / 1.35));
  }

  update(px: number, pz: number, viewDist: number, season: number[], s: { grass: boolean; propDensity: number }, dt: number) {
    if (Math.abs(s.propDensity - this.density) > 0.01) this.setDensity(s.propDensity);
    const far = Math.min(viewDist * 0.75, 700);
    for (const r of this.regions) {
      const vis = Math.hypot(r.cx - px, r.cz - pz) < far + 110;
      for (const m of r.meshes) m.visible = vis;
    }
    const leafOn = this.env.U.leafScale.value > 0.25;
    for (const m of this.leafMeshes) if (m.visible) m.visible = leafOn;
    // grass scatter
    const showGrass = s.grass && season[3] < 0.85;
    this.grass.visible = showGrass; this.flowers.visible = showGrass && season[3] < 0.5;
    if (showGrass && Math.hypot(px - this.lastGrass.x, pz - this.lastGrass.y) > 5) {
      this.lastGrass.set(px, pz);
      const rng = mulberry32(((px / 5) | 0) * 73856093 ^ ((pz / 5) | 0) * 19349663);
      let gi = 0, fi = 0;
      const R = 38, step = 0.9;
      const n = { x: 0, y: 1, z: 0 };
      const fc = new THREE.Color();
      const pal = [0xff6fa5, 0xffd84a, 0xffffff, 0xa58cff, 0xff8a4a];
      for (let ix = -R; ix <= R && gi < this.grassCount; ix += step) for (let iz = -R; iz <= R && gi < this.grassCount; iz += step) {
        const wx = Math.round((px + ix) / step) * step + (vnoise((px + ix) * 0.7, (pz + iz) * 0.7) - 0.5) * step * 1.6;
        const wz = Math.round((pz + iz) / step) * step + (vnoise((px + ix) * 0.7 + 50, (pz + iz) * 0.7) - 0.5) * step * 1.6;
        const d = Math.hypot(wx - px, wz - pz);
        if (d > R) continue;
        const b = this.map.biome(wx, wz);
        if (b !== Biome.Meadow && b !== Biome.Forest && b !== Biome.Mountain) continue;
        const h = this.map.height(wx, wz);
        if (b === Biome.Mountain && h > 70) continue;
        this.map.normal(wx, wz, n);
        if (n.y < 0.8 || this.map.pathDist(wx, wz) < 2.4 || this.map.isBed(wx, wz)) continue;
        const rr = rng();
        const fade = clamp((R - d) / 14);
        const sc = (0.7 + rr * 0.8) * fade * (b === Biome.Forest ? 0.9 : 1);
        if (sc < 0.05) continue;
        this.grass.setMatrixAt(gi++, mat(wx, h - 0.02, wz, rng() * 6.28, sc, sc * (0.8 + rng() * 0.6), sc));
        if (rr > 0.9 && fi < 1800 && b === Biome.Meadow) {
          fc.set(pal[(rng() * pal.length) | 0]);
          this.flowers.setMatrixAt(fi, mat(wx + 0.1, h + 0.45 * sc, wz, 0, fade, fade, fade));
          this.flowers.setColorAt(fi, fc); fi++;
        }
      }
      this.grass.count = gi; this.flowers.count = fi;
      this.grass.instanceMatrix.needsUpdate = true; this.flowers.instanceMatrix.needsUpdate = true;
      if (this.flowers.instanceColor) this.flowers.instanceColor.needsUpdate = true;
    }
    if (this.beam) this.beam.rotation.y += dt * 0.8;
    if (this.lavaLight) this.lavaLight.intensity = 260 + Math.sin(performance.now() * 0.003) * 60;
    for (const l of this.fireLights) l.intensity = 14 + Math.sin(performance.now() * 0.02 + l.position.x) * 3 + Math.random() * 2;
  }

  // ------------------------------------------------------------------ buildings
  private buildPOIs(bank: TextureBank, env: Environment) {
    const U = env.U;
    const map = this.map;
    const bucket = new Map<string, THREE.BufferGeometry[]>();
    const add = (key: string, geo: THREE.BufferGeometry, color: number | THREE.Color, m: THREE.Matrix4, uvs = 1) => {
      let a = bucket.get(key); if (!a) { a = []; bucket.set(key, a); }
      a.push(prep(geo, color, m, uvs));
    };
    const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
    const rng = mulberry32(77);
    const pyramid = (w: number, d: number, h: number) => { const g = new THREE.ConeGeometry(0.7071, h, 4, 1); g.rotateY(Math.PI / 4); g.scale(w, 1, d); return g; };

    const house = (x: number, z: number, yaw: number, w: number, d: number, h: number, st: { wall: number; roof: number; wood?: number; glow?: boolean; sand?: boolean }) => {
      const y0 = map.height(x, z) - 0.15;
      const M = (lx: number, ly: number, lz: number, ry = 0) => new THREE.Matrix4().multiplyMatrices(mat(x, y0, z, yaw), mat(lx, ly, lz, ry));
      const wood = st.wood ?? 0x4a2f1f;
      add('stone', box(w + 0.5, 0.7, d + 0.5), 0xbdb8aa, M(0, 0.35, 0), 0.6);
      add('wall', box(w, h, d), st.wall, M(0, 0.7 + h / 2, 0), (w + d) / 8);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add('wood', box(0.28, h, 0.28), wood, M(sx * w / 2, 0.7 + h / 2, sz * d / 2), 0.5);
      add('wood', box(w + 0.4, 0.28, d + 0.4), wood, M(0, 0.7 + h, 0), 0.6);
      const rh = Math.max(1.8, Math.min(w, d) * 0.5);
      add('roof', pyramid(w + 2.6, d + 2.6, rh), st.roof, M(0, 0.7 + h + 0.14 + rh / 2, 0), 1.6);
      add('roof', pyramid(w + 3.7, d + 3.7, 0.7), st.roof, M(0, 0.7 + h + 0.35, 0), 1.6);
      add('wood', box(0.3, 0.5, 0.3), wood, M(0, 0.7 + h + rh + 0.2, 0));
      add('wood', box(1.1, 2.0, 0.14), wood, M(0, 0.7 + 1.0, d / 2 + 0.04), 0.4);
      add('glass', box(0.9, 0.9, 0.12), 0xffd9a0, M(w / 2 - 1.1, 0.7 + h * 0.6, d / 2 + 0.04));
      add('glass', box(0.9, 0.9, 0.12), 0xffd9a0, M(-w / 2 + 1.1, 0.7 + h * 0.6, d / 2 + 0.04));
      add('glass', box(0.12, 0.9, 0.9), 0xffd9a0, M(w / 2 + 0.04, 0.7 + h * 0.6, 0));
      add('red', box(0.35, 0.6, 0.35), 0xc8322a, M(1.2, 2.6, d / 2 + 0.5));
      return { x, z, y: y0 };
    };
    const pagoda = (x: number, z: number, floors = 4) => {
      const y0 = map.height(x, z) - 0.1;
      let y = y0;
      add('stone', box(9, 0.8, 9), 0xaaa597, mat(x, y + 0.4, z), 0.6); y += 0.8;
      for (let i = 0; i < floors; i++) {
        const s = 6.2 - i * 0.9;
        add('wall', box(s, 2.6, s), 0xf4ead8, mat(x, y + 1.3, z), 0.5);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) add('red', box(0.3, 2.6, 0.3), 0xb02a22, mat(x + sx * s / 2, y + 1.3, z + sz * s / 2));
        add('glass', box(0.9, 1.1, s + 0.05), 0xffd9a0, mat(x, y + 1.4, z));
        add('roof', pyramid(s + 3.2, s + 3.2, 1.5), 0x2c3340, mat(x, y + 2.6 + 0.75, z), 1.5);
        add('roof', pyramid(s + 4.2, s + 4.2, 0.5), 0x2c3340, mat(x, y + 2.6 + 0.25, z), 1.5);
        y += 3.2;
      }
      add('red', new THREE.CylinderGeometry(0.08, 0.14, 4, 8), 0xd4a63a, mat(x, y + 1.6, z));
    };
    const torii = (x: number, z: number, yaw: number, s = 1) => {
      const y0 = map.height(x, z) - 0.2;
      const M = (lx: number, ly: number, lz = 0) => new THREE.Matrix4().multiplyMatrices(mat(x, y0, z, yaw, s, s, s), mat(lx, ly, lz));
      for (const sx of [-2.3, 2.3]) add('red', new THREE.CylinderGeometry(0.26, 0.32, 5.4, 12), 0xd23a2a, M(sx, 2.7));
      add('red', box(5.6, 0.3, 0.3), 0xd23a2a, M(0, 4.3));
      add('dark', box(7.4, 0.42, 0.7), 0x1f1a1a, M(0, 5.5));
      add('dark', box(8.0, 0.22, 0.9), 0x1f1a1a, M(0, 5.78));
    };
    const lantern = (x: number, z: number) => {
      const y0 = map.height(x, z) - 0.1;
      add('stone', box(0.7, 0.4, 0.7), 0x9d998f, mat(x, y0 + 0.2, z), 0.5);
      add('stone', new THREE.CylinderGeometry(0.14, 0.18, 1.1, 8), 0x9d998f, mat(x, y0 + 0.95, z));
      add('glass', box(0.5, 0.5, 0.5), 0xffc977, mat(x, y0 + 1.75, z));
      add('stone', pyramid(1.0, 1.0, 0.5), 0x8d897f, mat(x, y0 + 2.2, z), 0.5);
    };
    const tent = (x: number, z: number, c: number) => {
      const y0 = map.height(x, z) - 0.05;
      add('tent', new THREE.ConeGeometry(2.0, 2.6, 6), c, mat(x, y0 + 1.3, z, rng() * 6), 1);
    };
    const tower = (x: number, z: number, w: number, h: number, wall: number) => {
      const y0 = map.height(x, z) - 0.2;
      add('stone', box(w + 0.6, 1.2, w + 0.6), 0xb8b3a6, mat(x, y0 + 0.6, z), 0.6);
      add('wall', box(w, h, w), wall, mat(x, y0 + 1.2 + h / 2, z), (w + h) / 8);
      for (let fy = 3; fy < h - 1; fy += 3.2) for (const [dx, dz, rx, rz] of [[0, 1, 1, 0], [0, -1, 1, 0], [1, 0, 0, 1], [-1, 0, 0, 1]]) for (let k = -1; k <= 1; k++) {
        add('glass', box(rx ? 1.0 : 0.12, 1.2, rz ? 1.0 : 0.12), 0xffe0a8, mat(x + dx * (w / 2 + 0.04) + rx * k * (w / 3.4), y0 + 1.2 + fy, z + dz * (w / 2 + 0.04) + rz * k * (w / 3.4)));
      }
      add('roof', pyramid(w + 3, w + 3, 3.2), 0x2f4a6a, mat(x, y0 + 1.2 + h + 1.6, z), 1.5);
      add('wood', box(w + 0.5, 0.35, w + 0.5), 0x4a2f1f, mat(x, y0 + 1.2 + h, z));
    };
    const npc = (poi: POI, id: string, name: string, x: number, z: number, lines: string[], kind: Interactable['kind'] = 'npc', extra: Partial<Interactable> = {}) => {
      const r = rng;
      this.interactables.push({ id, kind, name, x, z, y: map.height(x, z), yaw: Math.atan2(poi.x - x, poi.z - z), lines, poi: poi.id, look: { shirt: [0xe85a4f, 0x4f8be8, 0x59c26a, 0xf2c14e, 0xa878e0][(r() * 5) | 0], hair: [0x2b1d14, 0x6b3b1d, 0xd8c070, 0x222233][(r() * 4) | 0], skin: [0xf2cfae, 0xd9a77f, 0xb9825a][(r() * 3) | 0], hat: r() > 0.6 ? 0xe85a4f : undefined }, ...extra });
    };

    for (const poi of POIS) {
      const cx = poi.x, cz = poi.z;
      const ring = (n: number, r0: number, r1: number, fn: (x: number, z: number, yaw: number, i: number) => void, phase = 0) => {
        for (let i = 0; i < n; i++) { const a = phase + (i / n) * Math.PI * 2, r = r0 + (r1 - r0) * rng(); const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; fn(x, z, Math.atan2(cx - x, cz - z) + (rng() - 0.5) * 0.3, i); }
      };
      const roofs = [0x2c3340, 0x3a4658, 0x5a3328, 0x2f4a4a];
      const walls = [0xf4ead8, 0xf0e2c4, 0xf6dede, 0xe4eedd];
      if (poi.kind === 'village') {
        // Pocket-Center (healing), shop, lab
        house(cx - 6, cz - 24, 0, 15, 9, 4.2, { wall: 0xfdf6ee, roof: 0xd8322c, wood: 0xb02a22 });
        add('red', box(2.2, 2.2, 0.2), 0xe03a32, mat(cx - 6, map.height(cx - 6, cz - 24) + 7.6, cz - 19.4));
        add('white', new THREE.CircleGeometry(0.7, 20), 0xffffff, mat(cx - 6, map.height(cx - 6, cz - 24) + 7.6, cz - 19.28));
        house(cx + 22, cz - 6, -0.6, 10, 8, 3.8, { wall: 0xe7f0fb, roof: 0x2f66c8, wood: 0x30486d });
        house(cx - 26, cz + 6, 0.8, 9, 8, 3.6, { wall: 0xe9f5e6, roof: 0x3f7f4f, wood: 0x3b2a1e });
        ring(7, 30, 46, (x, z, yaw, i) => { house(x, z, yaw, 6 + rng() * 3, 6 + rng() * 2, 3.2 + rng(), { wall: walls[i % 4], roof: roofs[i % 4] }); }, 0.4);
        pagoda(cx + 36, cz + 26, 4);
        torii(cx, cz + 56, 0, 1.3);
        for (let i = 0; i < 6; i++) lantern(cx + (i % 2 ? 3 : -3), cz + 14 + i * 6.5);
        npc(poi, 'prof', 'Professorin Sakura', cx - 24, cz + 14, ['Willkommen in Sakuraha! Ich forsche an Pocketlings.', 'Wähle einen Begleiter für deine Reise.'], 'prof');
        npc(poi, 'heal', 'Schwester Mimi', cx - 6, cz - 16, ['Willkommen im Pocket-Center! Ich heile deine Begleiter.'], 'heal');
        npc(poi, 'shop', 'Händler Taro', cx + 17, cz - 2, ['Taschenkugeln und Tränke – günstig und frisch!'], 'shop');
        npc(poi, 'v1', 'Dorfkind Hana', cx + 8, cz + 22, ['Im Frühling regnen die Blüten! Im Herbst glühen die Ahornbäume.', 'Im Norden liegt das Gebirge, im Osten der Canyon!']);
        npc(poi, 'v2', 'Opa Genji', cx - 14, cz + 34, ['Wenn es regnet, bilden sich Pfützen. Manche Pocketlings lieben das Wetter!']);
      } else if (poi.kind === 'city') {
        // grid city
        const gridS = 22;
        for (let gx = -4; gx <= 4; gx++) for (let gz = -4; gz <= 4; gz++) {
          const x = cx + gx * gridS + (rng() - 0.5) * 4, z = cz + gz * gridS + (rng() - 0.5) * 4;
          const d = Math.hypot(x - cx, z - cz);
          if (d > poi.r - 8 || d < 16 || gx === 0 || gz === 0) continue;
          if (map.height(x, z) < 1.5) continue;
          const yaw = Math.round(Math.atan2(cx - x, cz - z) / (Math.PI / 2)) * (Math.PI / 2);
          if (d < 55 && rng() > 0.35) tower(x, z, 7 + rng() * 3, 12 + rng() * 14, [0xf0e6d2, 0xe6edf4, 0xf4e0d8][(rng() * 3) | 0]);
          else { house(x, z, yaw, 8 + rng() * 3, 8 + rng() * 2, 4 + rng() * 3, { wall: walls[(rng() * 4) | 0], roof: roofs[(rng() * 4) | 0] }); if (rng() > 0.5) house(x + 9, z + 2, yaw, 6, 6, 3.2, { wall: walls[(rng() * 4) | 0], roof: roofs[(rng() * 4) | 0] }); }
        }
        house(cx + 2, cz - 16, 0, 16, 10, 4.2, { wall: 0xfdf6ee, roof: 0xd8322c, wood: 0xb02a22 });
        const gx0 = cx + 30, gz0 = cz - 12;
        house(gx0, gz0, -0.4, 14, 12, 6, { wall: 0xe4f0ff, roof: 0x2d6ec9, wood: 0x203a66 });
        pagoda(cx - 28, cz - 20, 5);
        torii(cx, cz - 70, Math.PI, 1.2);
        for (let i = -3; i <= 3; i++) { lantern(cx - 6, cz + i * 11); lantern(cx + 6, cz + i * 11); }
        // pier + boats towards the sea
        let pz = cz; while (map.height(cx - 60, pz) > -0.5 && pz < cz + 400) pz += 2;
        const px = cx - 60;
        for (let k = 0; k < 24; k++) {
          add('wood', box(4.4, 0.25, 2.2), 0x8a5a36, mat(px, 0.7, pz - 36 + k * 2.2), 0.8);
          if (k % 4 === 0) for (const sx of [-2, 2]) add('wood', new THREE.CylinderGeometry(0.17, 0.2, 3, 8), 0x4a2f1f, mat(px + sx, -0.4, pz - 36 + k * 2.2));
        }
        for (const [bx, bz, br] of [[px + 5, pz - 10, 0.2], [px - 6, pz - 4, -0.3]]) {
          add('wood', box(2.2, 0.9, 6.5), 0x9a4a2a, mat(bx, 0.3, bz, br)); add('wood', new THREE.CylinderGeometry(0.07, 0.09, 6, 6), 0x4a2f1f, mat(bx, 3.3, bz, br));
          add('tent', box(0.06, 3.8, 2.6), 0xfaf4e4, mat(bx + 0.1, 3.3, bz + 0.4, br));
        }
        npc(poi, 'heal2', 'Schwester Rina', cx + 2, cz - 9, ['Willkommen im Pocket-Center von Minato!'], 'heal');
        npc(poi, 'shop2', 'Händlerin Yuki', cx - 12, cz + 6, ['Bester Fang des Tages! Kugeln, Tränke, Köder.'], 'shop');
        npc(poi, 'gym', 'Arena-Meisterin Umi', gx0 - 2, gz0 + 10, ['Ich bin Umi, Meisterin der Wasser-Arena von Minato!', 'Zeig mir, was deine Pocketlings können!'], 'trainer', {
          party: [{ sp: 'koiko', lv: 11 }, { sp: 'plipp', lv: 12 }, { sp: 'kamimi', lv: 14 }], reward: 600, badge: 'Wellen-Orden' });
        npc(poi, 'c1', 'Fischer Daigo', px + 6, pz - 40, ['Am Leuchtturm im Südosten fängt man seltene Pocketlings.']);
        npc(poi, 'c2', 'Touristin Mei', cx + 14, cz + 24, ['Minato ist die schönste Hafenstadt! Nachts leuchten alle Fenster.']);
      } else if (poi.kind === 'lighthouse') {
        const y0 = map.height(cx, cz) - 0.3, H = 24;
        const tg = new THREE.CylinderGeometry(2.1, 3.4, H, 24, 8);
        const tp = tg.attributes.position;
        const tgp = prep(tg, 0xffffff, mat(cx, y0 + H / 2, cz));
        const cc = tgp.attributes.color;
        for (let i = 0; i < tp.count; i++) { const stripe = Math.floor((tp.getY(i) + H / 2) / 4.0) % 2 === 0; const c = stripe ? col(0xf8f4ee) : col(0xd8332b); cc.setXYZ(i, c.r, c.g, c.b); }
        (bucket.get('white') ?? bucket.set('white', []).get('white')).push(tgp);
        add('dark', new THREE.CylinderGeometry(3.6, 3.6, 0.45, 24), 0x222222, mat(cx, y0 + H + 0.2, cz));
        add('glass', new THREE.CylinderGeometry(1.7, 1.7, 2.8, 20), 0xfff2b0, mat(cx, y0 + H + 1.8, cz));
        add('red', new THREE.ConeGeometry(2.3, 2.4, 20), 0xd8332b, mat(cx, y0 + H + 4.4, cz));
        house(cx + 8, cz + 4, 0.5, 7, 6, 3.4, { wall: 0xfaf6ee, roof: 0xc8322a });
        npc(poi, 'keeper', 'Leuchtturmwärter Ken', cx + 5, cz + 11, ['Dieses Licht leitet die Schiffe sicher in den Hafen.', 'Nachts siehst du den Strahl bis zum Horizont!'], 'npc');
        // rotating beam
        const beam = new THREE.Group(); beam.position.set(cx, y0 + H + 1.8, cz);
        const bm = new THREE.MeshBasicNodeMaterial({ color: 0xfff0b0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
        bm.opacityNode = float(0.5).mul(U.nightGlow.mul(0.9).add(0.05)); bm.side = THREE.DoubleSide;
        for (const s of [1, -1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(5, 170, 16, 1, true), bm); c.rotation.z = Math.PI / 2 * s; c.position.x = s * 85; beam.add(c); }
        const spot = new THREE.SpotLight(0xfff0b0, 2000, 400, 0.12, 0.6, 1.2); spot.position.set(0, 0, 0); spot.target.position.set(100, -4, 0); beam.add(spot, spot.target);
        this.group.add(beam); this.beam = beam;
      } else if (poi.kind === 'shrine') {
        torii(cx, cz + 22, 0, 1.4); torii(cx, cz + 34, 0, 1.2);
        house(cx, cz - 6, 0, 8, 6, 3.6, { wall: 0xf4ead8, roof: 0x2c3340, wood: 0xb02a22 });
        for (let i = 0; i < 4; i++) { lantern(cx - 3.5, cz + 6 + i * 5); lantern(cx + 3.5, cz + 6 + i * 5); }
        const trainer = poi.id === 'honoh';
        npc(poi, poi.id + 'p', trainer ? 'Vulkan-Wächter Gō' : 'Schreinpriesterin Aoi', cx + 5, cz + 6,
          trainer ? ['Hier brennt das ewige Feuer von Mt. Honō!', 'Bestehst du meine Prüfung?'] : ['Willkommen am Kumo-Schrein, hoch über den Wolken.', 'Im Winter liegt hier Schnee. Im Frühling blühen die Berghänge.'],
          trainer ? 'trainer' : 'npc', trainer ? { party: [{ sp: 'embrix', lv: 17 }, { sp: 'magmo', lv: 18 }, { sp: 'pebblo', lv: 18 }], reward: 900, badge: 'Glut-Orden' } : {});
      } else if (poi.kind === 'camp') {
        for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28; tent(cx + Math.cos(a) * 11, cz + Math.sin(a) * 11, [0xd8553a, 0xe8b04a, 0xc0452f][i % 3]); }
        add('dark', new THREE.CylinderGeometry(0.9, 1.1, 0.4, 10), 0x3a2f28, mat(cx, map.height(cx, cz) + 0.1, cz));
        add('glass', new THREE.ConeGeometry(0.5, 1.2, 6), 0xff9a33, mat(cx, map.height(cx, cz) + 0.8, cz));
        const fl = new THREE.PointLight(0xff9a44, 14, 26, 1.6); fl.position.set(cx, map.height(cx, cz) + 1.4, cz); this.group.add(fl); this.fireLights.push(fl);
        house(cx + 18, cz - 8, 0.4, 7, 6, 3.4, { wall: 0xd9a37a, roof: 0x7a3b2a, wood: 0x4a2f1f });
        npc(poi, 'ranger', 'Ranger Tetsu', cx + 4, cz + 6, ['Der Akai-Canyon ist gefährlich, aber voller Steinwesen.', 'Pass auf Pebblo auf – das ist ein harter Brocken!']);
      } else if (poi.kind === 'oasis') {
        ring(5, 14, 24, (x, z, yaw) => house(x, z, yaw, 6.5, 6, 3.2, { wall: 0xe3c28f, roof: 0x9a5a34, wood: 0x5a3a24 }), 0.2);
        npc(poi, 'nomad', 'Nomadin Layla', cx + 3, cz + 5, ['In der Wüste regnet es fast nie. Nachts wird es kalt.', 'Dustle gräbt sich im Sand ein – sehr schüchtern!']);
      } else if (poi.kind === 'forestvillage') {
        ring(5, 14, 28, (x, z, yaw, i) => house(x, z, yaw, 5.5, 5.5, 3, { wall: 0xcfa878, roof: 0x3c5a3a, wood: 0x3b2a1e }), 0.5);
        for (let i = 0; i < 4; i++) lantern(cx + (i - 1.5) * 4, cz + 10);
        npc(poi, 'woodcutter', 'Holzfäller Ryu', cx + 2, cz + 8, ['Im Mori-Wald verstecken sich Bambus-Pocketlings.', 'Nachts tanzen hier Glühwürmchen im Sommer!']);
      }
    }
    // materials for buildings
    const mats: Record<string, THREE.Material> = {
      wall: pbr(bank.plaster, 1), roof: pbr(bank.tiles, 1), wood: pbr(bank.planks, 1), stone: pbr(bank.stone, 1), red: pbr(bank.planks, 1),
      dark: pbr(bank.planks, 1), tent: pbr(bank.plaster, 1),
    };
    const glass = new THREE.MeshStandardNodeMaterial();
    glass.colorNode = vec4(attribute('color', 'vec3').mul(0.4), 1);
    glass.emissiveNode = attribute('color', 'vec3').mul(U.nightGlow.mul(2.2).add(0.05));
    glass.roughnessNode = float(0.2);
    mats.glass = glass;
    const white = new THREE.MeshStandardNodeMaterial(); white.colorNode = vec4(attribute('color', 'vec3'), 1); white.roughnessNode = float(0.55); mats.white = white;
    for (const [key, list] of bucket) {
      const merged = mergeGeometries(list);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mats[key] ?? white);
      mesh.castShadow = key !== 'glass'; mesh.receiveShadow = true; mesh.frustumCulled = true;
      mesh.name = 'bld-' + key;
      this.group.add(mesh); this.buildingMeshes.push(mesh);
    }
  }

  private buildLava(env: Environment) {
    const y = this.map.height(VOLC.x, VOLC.z) + 0.8;
    const m = new THREE.MeshStandardNodeMaterial();
    const n = texture(this.bank.water.albedo, uv().mul(3).add(vec2(time.mul(0.02), 0))).a;
    m.colorNode = vec4(vec3(0.15, 0.02, 0.0), 1);
    m.emissiveNode = mix(vec3(0.9, 0.12, 0.0), vec3(3.2, 1.5, 0.2), smoothstep(0.35, 0.7, n)).mul(1.6);
    m.roughnessNode = float(0.4);
    const lava = new THREE.Mesh(new THREE.CircleGeometry(22, 32), m);
    lava.rotation.x = -Math.PI / 2; lava.position.set(VOLC.x, y, VOLC.z);
    this.group.add(lava);
    const pl = new THREE.PointLight(0xff5a1a, 260, 160, 1.4); pl.position.set(VOLC.x, y + 6, VOLC.z); this.group.add(pl); this.lavaLight = pl;
    void env;
  }
}

export { SEA_Y };
