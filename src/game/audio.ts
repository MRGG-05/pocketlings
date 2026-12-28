/** Synthetische Musik und Effekte per WebAudio (keine Audiodateien). */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let rainGain: GainNode | null = null;
let timer = 0;
let step = 0;

export const audioState = { sound: true, music: true, battle: false };

export function initAudio() {
  if (ctx) {
    void ctx.resume();
    return;
  }
  try {
    ctx = new AudioContext();
  } catch {
    return;
  }
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);

  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 1800;
  rainGain = ctx.createGain();
  rainGain.gain.value = 0;
  src.connect(f).connect(rainGain).connect(master);
  src.start();

  timer = window.setInterval(tick, 260);
}

export function disposeAudio() {
  clearInterval(timer);
  void ctx?.close();
  ctx = null;
}

function note(freq: number, dur: number, type: OscillatorType, vol: number, when = 0, slide = 0) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

// Pentatonische Skala
const SCALE = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];
const CALM = [0, -1, 2, -1, 4, 3, -1, 2, 1, -1, 3, -1, 5, 4, 2, -1, 0, 2, -1, 4, 5, -1, 7, -1, 6, 4, 3, -1, 2, -1, -1, -1];
const FIGHT = [0, 4, 3, 4, 5, 4, 3, 2, 0, 4, 5, 7, 6, 5, 4, 2];

function tick() {
  if (!audioState.music || !ctx || ctx.state !== "running") return;
  const seq = audioState.battle ? FIGHT : CALM;
  const n = seq[step % seq.length];
  if (n >= 0) note(SCALE[n], audioState.battle ? 0.24 : 0.7, "triangle", 0.07);
  if (step % (audioState.battle ? 2 : 8) === 0) note(SCALE[(step >> 3) % 3] / 2, audioState.battle ? 0.3 : 1.8, "sine", 0.09);
  step++;
}

export function setRain(v: number) {
  if (rainGain && ctx) rainGain.gain.setTargetAtTime(audioState.sound ? v * 0.07 : 0, ctx.currentTime, 0.5);
}

export type Sfx = "select" | "hit" | "super" | "throw" | "shake" | "catch" | "heal" | "level" | "encounter" | "step" | "jump";
export function sfx(kind: Sfx) {
  if (!audioState.sound) return;
  switch (kind) {
    case "select": note(660, 0.08, "square", 0.05); break;
    case "hit": note(180, 0.18, "sawtooth", 0.16, 0, -120); break;
    case "super": note(320, 0.3, "sawtooth", 0.2, 0, -260); note(880, 0.15, "square", 0.08, 0.05); break;
    case "throw": note(300, 0.35, "sine", 0.15, 0, 600); break;
    case "shake": note(220, 0.12, "triangle", 0.18, 0, 80); break;
    case "catch": [523, 659, 784, 1046].forEach((f, i) => note(f, 0.3, "triangle", 0.14, i * 0.12)); break;
    case "heal": [392, 523, 659, 784].forEach((f, i) => note(f, 0.4, "sine", 0.14, i * 0.15)); break;
    case "level": [523, 784, 1046].forEach((f, i) => note(f, 0.2, "square", 0.07, i * 0.09)); break;
    case "encounter": for (let i = 0; i < 6; i++) note(i % 2 ? 880 : 587, 0.09, "square", 0.07, i * 0.07); break;
    case "step": note(90 + Math.random() * 40, 0.05, "triangle", 0.04); break;
    case "jump": note(260, 0.2, "sine", 0.08, 0, 260); break;
  }
}
