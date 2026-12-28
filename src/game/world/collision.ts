/** Einfache 2D-Kollision (Kreise, gedrehte Rechtecke) und begehbare Plattformen. */
import { heightAt } from "./map";

interface Circle { x: number; z: number; r: number }
interface Box { x: number; z: number; hw: number; hd: number; rot: number }
export interface Platform extends Box { y: (localZ: number) => number }

const CS = 12;
const circles = new Map<string, Circle[]>();
const boxes = new Map<string, Box[]>();
const platforms: Platform[] = [];
const key = (x: number, z: number) => `${Math.floor(x / CS)},${Math.floor(z / CS)}`;

function put<T>(map: Map<string, T[]>, item: T, x: number, z: number, rad: number) {
  for (let i = Math.floor((x - rad) / CS); i <= Math.floor((x + rad) / CS); i++)
    for (let j = Math.floor((z - rad) / CS); j <= Math.floor((z + rad) / CS); j++) {
      const k = `${i},${j}`;
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(item);
    }
}

export function resetColliders() {
  circles.clear();
  boxes.clear();
  platforms.length = 0;
}
export const addCircle = (x: number, z: number, r: number) => put(circles, { x, z, r }, x, z, r + 1);
export const addBox = (x: number, z: number, hw: number, hd: number, rot = 0) =>
  put(boxes, { x, z, hw, hd, rot }, x, z, Math.hypot(hw, hd) + 1);
export const addPlatform = (p: Platform) => platforms.push(p);

function local(b: Box, x: number, z: number): [number, number] {
  const dx = x - b.x;
  const dz = z - b.z;
  const c = Math.cos(b.rot);
  const s = Math.sin(b.rot);
  return [dx * c - dz * s, dx * s + dz * c];
}

export function groundAt(x: number, z: number) {
  let h = heightAt(x, z);
  for (const p of platforms) {
    const [lx, lz] = local(p, x, z);
    if (Math.abs(lx) <= p.hw && Math.abs(lz) <= p.hd) h = Math.max(h, p.y(lz));
  }
  return h;
}

/** Schiebt eine Position aus Hindernissen heraus. */
export function resolve(pos: { x: number; z: number }, radius: number) {
  for (const c of circles.get(key(pos.x, pos.z)) ?? []) {
    const dx = pos.x - c.x;
    const dz = pos.z - c.z;
    const d = Math.hypot(dx, dz);
    const min = c.r + radius;
    if (d < min && d > 1e-4) {
      pos.x = c.x + (dx / d) * min;
      pos.z = c.z + (dz / d) * min;
    }
  }
  for (const b of boxes.get(key(pos.x, pos.z)) ?? []) {
    const [lx, lz] = local(b, pos.x, pos.z);
    const ox = b.hw + radius - Math.abs(lx);
    const oz = b.hd + radius - Math.abs(lz);
    if (ox > 0 && oz > 0) {
      let nx = lx;
      let nz = lz;
      if (ox < oz) nx = Math.sign(lx || 1) * (b.hw + radius);
      else nz = Math.sign(lz || 1) * (b.hd + radius);
      const c = Math.cos(b.rot);
      const s = Math.sin(b.rot);
      pos.x = b.x + nx * c + nz * s;
      pos.z = b.z - nx * s + nz * c;
    }
  }
}

/** True, wenn der Punkt ueber der Grundflaeche eines Gebaeudes liegt (fuer die Kamera). */
export function insideBuilding(x: number, z: number, pad = 1.2) {
  for (const b of boxes.get(key(x, z)) ?? []) {
    if (b.hw < 1) continue; // Gelaender ignorieren
    const [lx, lz] = local(b, x, z);
    if (Math.abs(lx) < b.hw + pad && Math.abs(lz) < b.hd + pad) return true;
  }
  return false;
}

/** Anzahl Hindernisse (Baeume, Figuren, Gebaeude) an einem Punkt. */
export function clutter(x: number, z: number, pad = 1.2) {
  let n = insideBuilding(x, z, pad) ? 4 : 0;
  for (const c of circles.get(key(x, z)) ?? []) if (Math.hypot(x - c.x, z - c.z) < c.r + pad) n++;
  return n;
}
