/** Fully synthesized soundtrack, ambience and effects (no audio files needed). */
export type MusicTheme = "title" | "day" | "night" | "battle" | "none";

export type Sfx =
  | "grass"
  | "click"
  | "confirm"
  | "back"
  | "encounter"
  | "hit"
  | "superhit"
  | "faint"
  | "throw"
  | "shake"
  | "caught"
  | "break"
  | "levelup"
  | "heal"
  | "coin"
  | "step"
  | "stepHard"
  | "splash"
  | "jump"
  | "thunder"
  | "evolve"
  | "badge"
  | "fire"
  | "water"
  | "leaf"
  | "spark"
  | "rock"
  | "wind"
  | "ice"
  | "star";

const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

interface Theme {
  bpm: number;
  melody: (number | null)[];
  bass: (number | null)[];
  chords: number[][];
  lead: OscillatorType;
  drums: boolean;
}

// Pentatonic, gentle tunes with an East Asian flavour.
const THEMES: Record<Exclude<MusicTheme, "none">, Theme> = {
  title: {
    bpm: 84,
    lead: "triangle",
    drums: false,
    melody: [74, null, 76, 78, 81, null, 78, null, 76, null, 74, 71, 74, null, null, null, 78, null, 81, 83, 86, null, 83, null, 81, 78, 76, null, 78, null, null, null],
    bass: [50, null, null, null, 57, null, null, null, 47, null, null, null, 54, null, null, null, 43, null, null, null, 50, null, null, null, 45, null, null, null, 52, null, null, null],
    chords: [[62, 66, 69], [59, 62, 66], [55, 59, 62], [57, 61, 64]],
  },
  day: {
    bpm: 98,
    lead: "triangle",
    drums: false,
    melody: [78, null, 81, null, 83, 81, 78, null, 76, null, 74, 76, 78, null, null, null, 74, null, 76, 78, 81, null, 86, null, 83, null, 81, 78, 76, null, null, null, 71, 74, 76, null, 78, null, 76, 74, 71, null, 69, null, 74, null, null, null],
    bass: [50, null, 57, null, 62, null, 57, null, 43, null, 50, null, 55, null, 50, null, 47, null, 54, null, 59, null, 54, null],
    chords: [[62, 66, 69], [55, 59, 62], [59, 62, 66], [57, 61, 64], [62, 66, 69], [55, 59, 64]],
  },
  night: {
    bpm: 66,
    lead: "sine",
    drums: false,
    melody: [81, null, null, 78, null, null, 76, null, 74, null, null, null, null, null, null, null, 83, null, null, 81, null, 78, null, null, 76, null, null, null, null, null, null, null],
    bass: [50, null, null, null, null, null, null, null, 47, null, null, null, null, null, null, null, 43, null, null, null, null, null, null, null, 45, null, null, null, null, null, null, null],
    chords: [[62, 66, 73], [59, 62, 69], [55, 59, 66], [57, 62, 64]],
  },
  battle: {
    bpm: 152,
    lead: "square",
    drums: true,
    melody: [76, 76, null, 79, 76, null, 74, 71, 76, null, 79, 81, 83, null, 81, 79, 76, 76, null, 79, 83, null, 86, 83, 81, null, 79, 76, 74, null, 71, null],
    bass: [40, 40, 52, 40, 40, 52, 40, 52, 36, 36, 48, 36, 36, 48, 36, 48, 38, 38, 50, 38, 38, 50, 38, 50, 35, 35, 47, 35, 38, 50, 39, 51],
    chords: [[64, 67, 71], [60, 64, 67], [62, 66, 69], [59, 63, 66]],
  },
};

export class Audio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private noise!: AudioBuffer;
  private ambient: Record<"wind" | "rain" | "ocean", GainNode> | null = null;
  private theme: MusicTheme = "none";
  private step = 0;
  private nextTime = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private birdTimer = 2;
  musicVolume = 0.55;
  sfxVolume = 0.7;

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    this.setVolumes(this.musicVolume, this.sfxVolume);

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const loop = (type: BiquadFilterType, f: number) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = f;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(this.sfxBus);
      src.start();
      return gain;
    };
    this.ambient = { wind: loop("lowpass", 420), rain: loop("highpass", 1400), ocean: loop("lowpass", 560) };
    this.timer = setInterval(() => this.schedule(), 90);
  }

  setVolumes(music: number, sfx: number) {
    this.musicVolume = music;
    this.sfxVolume = sfx;
    if (!this.ctx) return;
    this.musicBus.gain.value = music * 0.5;
    this.sfxBus.gain.value = sfx;
  }

  music(theme: MusicTheme) {
    if (theme === this.theme) return;
    this.theme = theme;
    this.step = 0;
    if (this.ctx) this.nextTime = this.ctx.currentTime + 0.12;
  }

  private tone(f: number, at: number, dur: number, type: OscillatorType, vol: number, bus: GainNode, attack = 0.01, slideTo?: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(vol, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gain).connect(bus);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  private burst(at: number, dur: number, vol: number, type: BiquadFilterType, f: number, bus: GainNode, sweepTo?: number, q = 1) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(f, at);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, at + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(filter).connect(gain).connect(bus);
    src.start(at, Math.random() * Math.max(0, 2.9 - dur));
    src.stop(at + dur + 0.05);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || this.theme === "none" || ctx.state !== "running") return;
    const t = THEMES[this.theme];
    const stepDur = 60 / t.bpm / 2;
    if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + 0.35) {
      const i = this.step;
      const at = this.nextTime;
      const note = t.melody[i % t.melody.length];
      if (note !== null) {
        // Plucked, koto like voice with a soft octave shimmer.
        this.tone(freq(note), at, stepDur * 2.4, t.lead, t.lead === "square" ? 0.07 : 0.2, this.musicBus, 0.006);
        this.tone(freq(note + 12), at, stepDur * 1.1, "sine", 0.04, this.musicBus, 0.004);
      }
      const bass = t.bass[i % t.bass.length];
      if (bass !== null) this.tone(freq(bass), at, stepDur * (t.drums ? 0.9 : 3.4), t.drums ? "sawtooth" : "sine", t.drums ? 0.09 : 0.2, this.musicBus, 0.02);
      if (i % 8 === 0) {
        const chord = t.chords[Math.floor(i / 8) % t.chords.length];
        for (const n of chord) this.tone(freq(n), at, stepDur * 8.2, "triangle", 0.045, this.musicBus, 0.35);
      }
      if (t.drums) {
        if (i % 4 === 0) this.tone(130, at, 0.16, "sine", 0.4, this.musicBus, 0.004, 40);
        if (i % 4 === 2) this.burst(at, 0.13, 0.16, "highpass", 1800, this.musicBus);
        this.burst(at, 0.035, 0.05, "highpass", 6500, this.musicBus);
      }
      this.step += 1;
      this.nextTime += stepDur;
    }
  }

  ambience(dt: number, levels: { wind: number; rain: number; ocean: number; birds: number; crickets: number }) {
    const ctx = this.ctx;
    if (!ctx || !this.ambient) return;
    const now = ctx.currentTime;
    this.ambient.wind.gain.setTargetAtTime(levels.wind * 0.085 * (0.8 + Math.sin(now * 0.4) * 0.3), now, 0.5);
    this.ambient.rain.gain.setTargetAtTime(levels.rain * 0.13, now, 0.6);
    this.ambient.ocean.gain.setTargetAtTime(levels.ocean * 0.2 * (0.55 + Math.sin(now * 0.75) * 0.45), now, 0.3);
    this.birdTimer -= dt;
    if (this.birdTimer <= 0 && ctx.state === "running") {
      this.birdTimer = 1.5 + Math.random() * 4;
      if (Math.random() < levels.birds) {
        const base = 2200 + Math.random() * 1600;
        const n = 2 + Math.floor(Math.random() * 4);
        for (let i = 0; i < n; i++) this.tone(base * (1 + Math.random() * 0.2), now + i * 0.11, 0.09, "sine", 0.045, this.sfxBus, 0.01, base * 1.35);
      } else if (Math.random() < levels.crickets) {
        for (let i = 0; i < 9; i++) this.tone(4300, now + i * 0.07, 0.035, "sine", 0.022, this.sfxBus);
        this.birdTimer *= 0.4;
      }
    }
  }

  play(name: Sfx) {
    const ctx = this.ctx;
    if (!ctx) return;
    if (ctx.state !== "running") {
      // Right after the first click the context may still be waking up.
      if (ctx.state === "suspended") void ctx.resume().then(() => ctx.state === "running" && this.play(name));
      return;
    }
    const t = ctx.currentTime;
    const bus = this.sfxBus;
    const notes = (list: number[], gap: number, dur: number, type: OscillatorType = "triangle", vol = 0.22) =>
      list.forEach((n, i) => this.tone(freq(n), t + i * gap, dur, type, vol, bus, 0.008));
    switch (name) {
      case "click": return notes([84], 0, 0.06, "square", 0.05);
      case "confirm": return notes([79, 86], 0.06, 0.12);
      case "back": return notes([79, 72], 0.06, 0.1);
      case "encounter": return notes([76, 82, 76, 82, 88], 0.08, 0.14, "square", 0.12);
      case "hit":
        this.burst(t, 0.18, 0.55, "lowpass", 1800, bus, 200);
        return this.tone(180, t, 0.16, "square", 0.12, bus, 0.004, 60);
      case "superhit":
        this.burst(t, 0.34, 0.75, "lowpass", 3800, bus, 150);
        return this.tone(260, t, 0.3, "sawtooth", 0.2, bus, 0.004, 40);
      case "faint": return this.tone(520, t, 0.6, "triangle", 0.25, bus, 0.02, 70);
      case "throw": return this.burst(t, 0.35, 0.3, "bandpass", 500, bus, 2600, 3);
      case "shake": return this.tone(300, t, 0.12, "square", 0.12, bus, 0.005, 220);
      case "caught": return notes([72, 76, 79, 84, 79, 84], 0.11, 0.24);
      case "break":
        this.burst(t, 0.3, 0.45, "highpass", 900, bus);
        return notes([67, 60], 0.08, 0.14, "square", 0.1);
      case "levelup": return notes([72, 74, 76, 79, 84], 0.08, 0.2);
      case "heal": return notes([76, 80, 83, 88, 83, 88, 92], 0.09, 0.3, "sine", 0.2);
      case "coin": return notes([88, 95], 0.07, 0.18, "square", 0.08);
      case "step": return this.burst(t, 0.07, 0.085, "lowpass", 900 + Math.random() * 400, bus);
      case "stepHard":
        this.burst(t, 0.05, 0.1, "bandpass", 1400, bus, undefined, 2);
        return this.tone(150, t, 0.05, "sine", 0.08, bus, 0.003, 90);
      case "grass": return this.burst(t, 0.16, 0.11, "bandpass", 2400 + Math.random() * 1200, bus, 1200, 0.9);
      case "splash": return this.burst(t, 0.18, 0.16, "bandpass", 900, bus, 2400);
      case "jump": return this.tone(300, t, 0.14, "triangle", 0.1, bus, 0.01, 520);
      case "thunder":
        this.burst(t + 0.25, 2.6, 0.7, "lowpass", 420, bus, 60);
        return this.burst(t + 0.2, 0.4, 0.35, "lowpass", 2400, bus, 200);
      case "evolve": return notes([60, 64, 67, 72, 76, 79, 84, 88, 91], 0.16, 0.5, "triangle", 0.18);
      case "badge": return notes([72, 72, 72, 79, 76, 79, 84], 0.14, 0.32, "square", 0.1);
      case "fire": return this.burst(t, 0.6, 0.4, "bandpass", 500, bus, 1500, 0.8);
      case "water": return this.burst(t, 0.55, 0.4, "lowpass", 2400, bus, 300, 6);
      case "leaf": return this.burst(t, 0.45, 0.25, "highpass", 3000, bus, 6000);
      case "spark":
        for (let i = 0; i < 6; i++) this.tone(900 + Math.random() * 1800, t + i * 0.045, 0.05, "sawtooth", 0.09, bus);
        return;
      case "rock": return this.burst(t, 0.6, 0.65, "lowpass", 600, bus, 90);
      case "wind": return this.burst(t, 0.7, 0.35, "bandpass", 300, bus, 1900, 2);
      case "ice": return notes([96, 91, 98, 93], 0.06, 0.2, "sine", 0.14);
      case "star": return notes([84, 88, 91, 96], 0.07, 0.35, "sine", 0.16);
    }
  }

  dispose() {
    if (this.timer) clearInterval(this.timer);
    void this.ctx?.close();
    this.ctx = null;
  }
}
