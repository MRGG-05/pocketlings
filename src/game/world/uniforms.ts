/** Globale Shader-Uniforms, vom Himmels-/Wettersystem gesteuert. */
import * as THREE from "three/webgpu";
import { uniform } from "three/tsl";

export const U = {
  time: uniform(0),
  wetness: uniform(0),
  rain: uniform(0),
  snow: uniform(0),
  night: uniform(0),
  sunDir: uniform(new THREE.Vector3(0.4, 0.7, 0.3)),
  sunColor: uniform(new THREE.Color(1, 0.95, 0.85)),
  zenith: uniform(new THREE.Color(0.08, 0.3, 0.8)),
  horizon: uniform(new THREE.Color(0.55, 0.75, 0.95)),
  cloudCover: uniform(0.35),
  cloudColor: uniform(new THREE.Color(1, 1, 1)),
  fogColor: uniform(new THREE.Color(0.55, 0.7, 0.9)),
  fogDensity: uniform(0.0016),
  leaf: uniform(new THREE.Color(0.16, 0.48, 0.07)),
  blossom: uniform(new THREE.Color(0.2, 0.55, 0.1)),
  center: uniform(new THREE.Vector3()),
  wind: uniform(1),
};
