/** Horizontal view cone used to skip instances the camera cannot see. */
export interface View {
  x: number;
  z: number;
  fx: number;
  fz: number;
  cos2: number;
}

/**
 * The apex is pulled back behind the camera so that objects beside it (and their
 * shadows) stay visible. Returns null when looking almost straight down.
 */
export function makeView(camX: number, camZ: number, dirX: number, dirZ: number, fovDeg: number, aspect: number): View | null {
  const len = Math.hypot(dirX, dirZ);
  if (len < 0.35) return null;
  const fx = dirX / len;
  const fz = dirZ / len;
  const half = Math.min(1.45, Math.atan(Math.tan((fovDeg * Math.PI) / 360) * aspect) + 0.3);
  return { x: camX - fx * 12, z: camZ - fz * 12, fx, fz, cos2: Math.cos(half) ** 2 };
}

export function inView(v: View, x: number, z: number): boolean {
  const dx = x - v.x;
  const dz = z - v.z;
  const dot = dx * v.fx + dz * v.fz;
  return dot > 0 && dot * dot >= v.cos2 * (dx * dx + dz * dz);
}

/** True when the cone moved or turned enough (7°) to re-select instances. */
export function viewChanged(a: View | null, b: View | null): boolean {
  if (!a || !b) return a !== b;
  return Math.hypot(a.x - b.x, a.z - b.z) > 4 || a.fx * b.fx + a.fz * b.fz < 0.9925 || Math.abs(a.cos2 - b.cos2) > 0.02;
}
