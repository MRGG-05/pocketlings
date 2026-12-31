import {
  AdditiveBlending,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Material,
  Mesh,
  MeshBasicNodeMaterial,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  BoxGeometry,
} from "three/webgpu";
import { float, vec3, vec4 } from "three/tsl";
import type { VfxKind } from "../data/moves";

interface Particle {
  mesh: Mesh;
  life: number;
  age: number;
  delay: number;
  update: (mesh: Mesh, t: number, age: number) => void;
}

const materials = new Map<string, MeshBasicNodeMaterial>();
function material(color: number, intensity = 1.6, additive = false, opacity = 1) {
  const key = `${color}:${intensity}:${additive}:${opacity}`;
  let m = materials.get(key);
  if (!m) {
    m = new MeshBasicNodeMaterial({ transparent: additive || opacity < 1, side: DoubleSide, depthWrite: !additive && opacity >= 1 });
    const c = new Color(color);
    m.colorNode = vec4(vec3(c.r, c.g, c.b).mul(intensity), 1);
    if (opacity < 1) m.opacityNode = float(opacity);
    if (additive) m.blending = AdditiveBlending;
    materials.set(key, m);
  }
  return m;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export class Vfx {
  readonly group = new Group();
  private particles: Particle[] = [];
  private geo: Record<string, BufferGeometry> = {
    sphere: new SphereGeometry(1, 12, 8),
    ico: new IcosahedronGeometry(1, 0),
    octa: new OctahedronGeometry(1, 0),
    cone: new ConeGeometry(0.4, 1.6, 7),
    ring: new TorusGeometry(1, 0.09, 8, 32),
    leaf: new CircleGeometry(1, 8).scale(0.45, 1, 1),
    box: new BoxGeometry(1, 1, 1),
  };

  private spawn(
    geometry: string,
    mat: Material,
    life: number,
    delay: number,
    update: (mesh: Mesh, t: number, age: number) => void,
  ) {
    const mesh = new Mesh(this.geo[geometry], mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.particles.push({ mesh, life, age: 0, delay, update });
  }

  private burst(at: Vector3, color: number, count: number, speed: number, size: number, geometry = "octa", life = 0.45, delay = 0) {
    for (let i = 0; i < count; i++) {
      const v = new Vector3(rand(-1, 1), rand(-0.5, 1), rand(-1, 1)).normalize().multiplyScalar(speed * rand(0.5, 1.2));
      this.spawn(geometry, material(color, 2.4), life * rand(0.7, 1.2), delay, (m, t, age) => {
        m.position.copy(at).addScaledVector(v, age);
        m.position.y -= age * age * 2.4;
        m.scale.setScalar(size * (1 - t));
        m.rotation.set(age * 9, age * 7, 0);
      });
    }
  }

  /** Returns the time in seconds until the effect hits its target. */
  play(kind: VfxKind, from: Vector3, to: Vector3, scale = 1): number {
    const s = Math.max(0.7, Math.min(2.2, scale));
    const dir = to.clone().sub(from);
    const side = new Vector3(-dir.z, 0, dir.x).normalize();
    const along = (t: number, out: Vector3, arc: number) => {
      out.copy(from).addScaledVector(dir, t);
      out.y += Math.sin(t * Math.PI) * arc;
      return out;
    };
    const stream = (geometry: string, colors: number[], count: number, size: number, arc: number, jitter: number, spin = 0, glow = 2.2) => {
      for (let i = 0; i < count; i++) {
        const off = new Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(jitter);
        const phase = Math.random() * 6;
        this.spawn(geometry, material(colors[i % colors.length], glow), 0.42, (i / count) * 0.42, (m, t, age) => {
          along(t, m.position, arc).addScaledVector(off, Math.sin(t * Math.PI) + 0.25);
          if (spin) {
            m.position.addScaledVector(side, Math.cos(t * spin + phase) * 0.25 * s);
            m.position.y += Math.sin(t * spin + phase) * 0.25 * s;
          }
          m.scale.setScalar(size * s * (0.55 + Math.sin(t * Math.PI) * 0.6));
          m.rotation.set(age * 11 + phase, age * 8, phase);
        });
      }
    };

    switch (kind) {
      case "impact":
        this.burst(to, 0xffffff, 10, 3.6 * s, 0.11 * s, "octa", 0.35, 0.16);
        this.burst(to, 0xffd84a, 10, 2.6 * s, 0.09 * s, "octa", 0.4, 0.18);
        return 0.18;
      case "fire":
        stream("sphere", [0xff5a0a, 0xff9a12, 0xffd23a], 48, 0.13, 0.35, 0.22 * s);
        this.burst(to, 0xff7a10, 26, 3 * s, 0.13 * s, "sphere", 0.55, 0.62);
        return 0.62;
      case "water":
        stream("sphere", [0x2f9dff, 0x7fd8ff, 0xd8f6ff], 50, 0.09, 0.55, 0.16 * s, 0, 1.5);
        this.burst(to, 0x8fdcff, 28, 3.2 * s, 0.09 * s, "sphere", 0.55, 0.64);
        return 0.64;
      case "leaf":
        stream("leaf", [0x4fd04a, 0x9be94a, 0xff9ac8], 36, 0.16, 0.4, 0.25 * s, 11, 1.3);
        this.burst(to, 0x8fe05a, 14, 2.4 * s, 0.11 * s, "leaf", 0.5, 0.6);
        return 0.6;
      case "spark": {
        for (let k = 0; k < 3; k++) {
          let p = to.clone().add(new Vector3(rand(-0.4, 0.4), 3.2 * s, rand(-0.4, 0.4)));
          const segments = 7;
          for (let i = 0; i < segments; i++) {
            const next = to.clone().lerp(p, 1 - 1 / (segments - i));
            next.x += rand(-0.25, 0.25) * (i < segments - 1 ? 1 : 0);
            next.z += rand(-0.25, 0.25) * (i < segments - 1 ? 1 : 0);
            const a = p.clone();
            const b = next.clone();
            this.spawn("box", material(0xfff27a, 4), 0.14, k * 0.17, (m) => {
              m.position.copy(a).lerp(b, 0.5);
              m.lookAt(b);
              m.scale.set(0.045 * s, 0.045 * s, a.distanceTo(b));
            });
            p = next;
          }
        }
        this.burst(to, 0xffe94a, 24, 4 * s, 0.07 * s, "octa", 0.4, 0.2);
        return 0.35;
      }
      case "rock":
        for (let i = 0; i < 9; i++) {
          const off = new Vector3(rand(-0.8, 0.8), rand(2.6, 4), rand(-0.8, 0.8)).multiplyScalar(s);
          const size = rand(0.14, 0.3) * s;
          this.spawn("ico", material(i % 2 ? 0x8a7a6a : 0xa8927a, 0.8), 0.48, i * 0.05, (m, t) => {
            m.position.copy(to).add(off);
            m.position.y -= off.y * t * t + 0.2 * t;
            m.scale.setScalar(size);
            m.rotation.set(t * 6 + off.x, t * 4, off.z);
          });
        }
        this.burst(to, 0xc8b49a, 22, 2.6 * s, 0.1 * s, "ico", 0.55, 0.5);
        return 0.55;
      case "wind":
        for (let i = 0; i < 7; i++) {
          this.spawn("ring", material(0xbff2ff, 1.8, true), 0.55, i * 0.07, (m, t) => {
            along(t, m.position, 0.15);
            m.lookAt(to);
            m.rotation.z += t * 14;
            m.scale.setScalar((0.18 + t * 0.55) * s);
          });
        }
        this.burst(to, 0xd8f8ff, 16, 3 * s, 0.07 * s, "octa", 0.4, 0.55);
        return 0.58;
      case "ice":
        for (let i = 0; i < 18; i++) {
          const off = new Vector3(rand(-0.5, 0.5), rand(-0.3, 0.5), rand(-0.5, 0.5)).multiplyScalar(s);
          this.spawn("cone", material(i % 2 ? 0xaef0ff : 0xffffff, 1.7), 0.36, i * 0.025, (m, t) => {
            along(t, m.position, 0.2).addScaledVector(off, 1 - t * 0.5);
            m.lookAt(to);
            m.rotateX(Math.PI / 2);
            m.scale.setScalar(0.16 * s);
          });
        }
        this.burst(to, 0xd8fbff, 26, 2.8 * s, 0.1 * s, "octa", 0.55, 0.56);
        return 0.55;
      case "star":
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 4;
          const color = [0xd28bff, 0xffe27a, 0x8fd8ff, 0xff9ad5][i % 4];
          this.spawn("octa", material(color, 2.8), 0.6, i * 0.022, (m, t) => {
            m.position.set(to.x + Math.cos(a + t * 5) * (1 - t) * 1.5 * s, to.y + (1 - t) * 2.2 * s, to.z + Math.sin(a + t * 5) * (1 - t) * 1.5 * s);
            m.scale.setScalar(0.11 * s * (1 - t * 0.4));
            m.rotation.y = t * 12;
          });
        }
        this.burst(to, 0xffffff, 16, 3 * s, 0.08 * s, "octa", 0.4, 0.75);
        return 0.75;
      case "heal":
      case "buff":
      case "debuff":
      case "sleep": {
        const at = kind === "heal" || kind === "buff" ? from : to;
        const color = kind === "heal" ? 0x7dffa0 : kind === "buff" ? 0xffa23a : kind === "debuff" ? 0x9a5aff : 0x9fb4ff;
        for (let i = 0; i < 24; i++) {
          const a = rand(0, Math.PI * 2);
          const r = rand(0.25, 0.8) * s;
          const rise = kind === "debuff" ? -1 : 1;
          this.spawn(kind === "buff" || kind === "debuff" ? "cone" : "sphere", material(color, 2, true), 0.75, rand(0, 0.35), (m, t) => {
            m.position.set(at.x + Math.cos(a + t * 3) * r, at.y - 0.4 * s + (rise > 0 ? t : 1 - t) * 1.5 * s, at.z + Math.sin(a + t * 3) * r);
            m.scale.setScalar((kind === "sleep" ? 0.1 : 0.065) * s * Math.sin(Math.PI * Math.min(0.99, t + 0.05)));
            m.rotation.x = rise > 0 ? 0 : Math.PI;
          });
        }
        return 0.55;
      }
    }
  }

  sparkle(at: Vector3, color = 0xffe06a, size = 1) {
    this.burst(at, color, 16, 2.4 * size, 0.09 * size, "octa", 0.6);
    this.burst(at, 0xffffff, 10, 1.6 * size, 0.07 * size, "octa", 0.5);
  }

  update(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (p.delay > 0) {
        p.delay -= dt;
        continue;
      }
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) {
        this.group.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.mesh.visible = true;
      p.update(p.mesh, t, p.age);
    }
  }

  clear() {
    for (const p of this.particles) this.group.remove(p.mesh);
    this.particles = [];
  }
}
