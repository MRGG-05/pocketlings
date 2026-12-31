interface Circle {
  x: number;
  z: number;
  r: number;
}

interface Box {
  x: number;
  z: number;
  hw: number;
  hd: number;
  cos: number;
  sin: number;
}

const CELL = 10;
const key = (x: number, z: number) => (Math.floor(x / CELL) + 512) * 4096 + (Math.floor(z / CELL) + 512);

/** Simple 2D collision world for trees, rocks and buildings. */
export class Colliders {
  private circles = new Map<number, Circle[]>();
  private boxes: Box[] = [];

  addCircle(x: number, z: number, r: number) {
    const k = key(x, z);
    let list = this.circles.get(k);
    if (!list) this.circles.set(k, (list = []));
    list.push({ x, z, r });
  }

  addBox(x: number, z: number, width: number, depth: number, rot = 0) {
    this.boxes.push({ x, z, hw: width / 2, hd: depth / 2, cos: Math.cos(rot), sin: Math.sin(rot) });
  }

  /** Pushes a circle of the given radius out of all colliders. */
  resolve(pos: { x: number; z: number }, radius: number) {
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const list = this.circles.get(key(pos.x + ox * CELL, pos.z + oz * CELL));
        if (!list) continue;
        for (const c of list) {
          const dx = pos.x - c.x;
          const dz = pos.z - c.z;
          const min = c.r + radius;
          const d2 = dx * dx + dz * dz;
          if (d2 < min * min && d2 > 1e-6) {
            const d = Math.sqrt(d2);
            pos.x = c.x + (dx / d) * min;
            pos.z = c.z + (dz / d) * min;
          }
        }
      }
    }
    for (const b of this.boxes) {
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      if (Math.abs(dx) > b.hw + b.hd + radius || Math.abs(dz) > b.hw + b.hd + radius) continue;
      // Local coordinates of a box rotated around the Y axis.
      const lx = dx * b.cos - dz * b.sin;
      const lz = dx * b.sin + dz * b.cos;
      const px = b.hw + radius - Math.abs(lx);
      const pz = b.hd + radius - Math.abs(lz);
      if (px <= 0 || pz <= 0) continue;
      const nlx = px < pz ? Math.sign(lx || 1) * (b.hw + radius) : lx;
      const nlz = px < pz ? lz : Math.sign(lz || 1) * (b.hd + radius);
      pos.x = b.x + nlx * b.cos + nlz * b.sin;
      pos.z = b.z - nlx * b.sin + nlz * b.cos;
    }
  }

  /** Whether a point lies within a building footprint (used by the camera). */
  insideBuilding(x: number, z: number, margin = 0.3) {
    for (const b of this.boxes) {
      if (b.hw < 2) continue;
      const dx = x - b.x;
      const dz = z - b.z;
      if (Math.abs(dx * b.cos - dz * b.sin) < b.hw + margin && Math.abs(dx * b.sin + dz * b.cos) < b.hd + margin) return true;
    }
    return false;
  }

  blocked(x: number, z: number, radius: number) {
    const p = { x, z };
    this.resolve(p, radius);
    return Math.hypot(p.x - x, p.z - z) > 0.01;
  }
}
