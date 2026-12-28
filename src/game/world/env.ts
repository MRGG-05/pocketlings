/** Globale Uniforms, die alle Materialien teilen (Wetter, Jahreszeit, Licht). */
import * as THREE from "three/webgpu";
import { uniform } from "three/tsl";

export const env = {
  time: uniform(0),
  wet: uniform(0),
  rain: uniform(0),
  snow: uniform(0),
  night: uniform(0),
  cloud: uniform(0.35),
  wind: uniform(1),
  grassColor: uniform(new THREE.Color("#66b83e")),
  grassColor2: uniform(new THREE.Color("#a6d24a")),
  leafColor: uniform(new THREE.Color("#3f9a3a")),
  sakuraColor: uniform(new THREE.Color("#ffaecb")),
  zenith: uniform(new THREE.Color("#2f7fe0")),
  horizon: uniform(new THREE.Color("#bfe4ff")),
  sunColor: uniform(new THREE.Color("#fff1d0")),
  sunDir: uniform(new THREE.Vector3(0.4, 0.8, 0.3).normalize()),
  player: uniform(new THREE.Vector3()),
  parallax: uniform(1),
};
