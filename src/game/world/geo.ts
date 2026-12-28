/** Baukasten: farbige Primitive sammeln und zu einer Geometrie verschmelzen. */
import * as THREE from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export interface PartOptions {
  p?: [number, number, number];
  r?: [number, number, number];
  s?: [number, number, number] | number;
  /** 1 = Laub (Jahreszeitenfarbe), 2 = Blüte */
  leaf?: number;
  /** Windanteil */
  sway?: number;
}

export class Builder {
  private parts: THREE.BufferGeometry[] = [];

  add(geometry: THREE.BufferGeometry, color: number | THREE.Color, o: PartOptions = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    g.deleteAttribute("uv");
    const s = typeof o.s === "number" ? [o.s, o.s, o.s] : (o.s ?? [1, 1, 1]);
    g.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...(o.p ?? [0, 0, 0])),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r ?? [0, 0, 0]))),
        new THREE.Vector3(s[0], s[1], s[2]),
      ),
    );
    const n = g.attributes.position.count;
    const c = new THREE.Color(color);
    const colors = new Float32Array(n * 3);
    const leaf = new Float32Array(n).fill(o.leaf ?? 0);
    const sway = new Float32Array(n).fill(o.sway ?? 0);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.setAttribute("leaf", new THREE.BufferAttribute(leaf, 1));
    g.setAttribute("sway", new THREE.BufferAttribute(sway, 1));
    this.parts.push(g);
    return this;
  }

  get empty() {
    return this.parts.length === 0;
  }

  build(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts, false);
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
    merged.computeBoundingSphere();
    return merged;
  }
}

export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt: number, rb: number, h: number, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
export const cone = (r: number, h: number, seg = 12) => new THREE.ConeGeometry(r, h, seg);
export const ball = (r: number, detail = 2) => new THREE.IcosahedronGeometry(r, detail);
export const smoothBall = (r: number, seg = 20) => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7));
