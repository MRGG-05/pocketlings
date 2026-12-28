/** Globale Shader-Uniforms, die Wetter/Zeit/Jahreszeit steuern. */
import * as THREE from "three/webgpu";
import { uniform } from "three/tsl";

export const U = {
  sunDir: uniform(new THREE.Vector3(0.4, 0.8, 0.3).normalize()),
  sunColor: uniform(new THREE.Color(1, 0.95, 0.85)),
  zenith: uniform(new THREE.Color(0.1, 0.35, 0.85)),
  horizon: uniform(new THREE.Color(0.6, 0.8, 0.95)),
  cloudLight: uniform(new THREE.Color(1, 1, 1)),
  cloudDark: uniform(new THREE.Color(0.55, 0.63, 0.78)),
  cloudCover: uniform(0.35),
  night: uniform(0),
  wet: uniform(0),
  rain: uniform(0),
  snow: uniform(0),
  wind: uniform(1),
  grassTint: uniform(new THREE.Color(1, 1, 1)),
  leafTint: uniform(new THREE.Color(1, 1, 1)),
  blossom: uniform(new THREE.Color(1.0, 0.55, 0.72)),
  focus: uniform(new THREE.Vector3()),
  /** Ziel, zu dem die Kamera freie Sicht braucht; Laub dazwischen wird ausgeblendet. */
  seeTarget: uniform(new THREE.Vector3()),
  seeRadius: uniform(0),
  seeEnd: uniform(0.9),
  fogColor: uniform(new THREE.Color(0.65, 0.8, 0.95)),
  fogDensity: uniform(0.0016),
  fogHeight: uniform(0.04),
};
