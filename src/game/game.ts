// @ts-nocheck
import * as THREE from 'three/webgpu';
import { Engine } from './engine/engine';
import { settings } from './settings';
import { WorldMap, POIS, BIOME_NAMES, Biome, HALF, WORLD, NS, CELL } from './world/map';
import { makeTextureBank, type TextureBank } from './world/textures';
import { Terrain } from './world/terrain';
import { Water } from './world/water';
import { Environment, SEASON_NAMES, WEATHER_NAMES } from './world/environment';
import { Props, type Interactable } from './world/props';
import { makeCreature, makeHuman, makeBall, type Model, type Human } from './creatures3d';
import { ui, ref } from './store';
import { SPECIES, MOVES, TYPE_INFO, createCreature, maxHp, nameOf, SPAWNS, WATER_SPAWNS, LEVEL_BY_BIOME, pickWeighted, type Creature } from './data';
import { Battle, type BEvent, type Action, type Items } from './battle';
import { clamp, mulberry32 } from './world/noise';

export type Progress = (p: number, label: string) => void;
const SAVE_KEY = 'pocketlings.save.v1';
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const PRICES = { ball: 20, great: 60, potion: 30 } as const;

interface Wild { c: Creature; model: Model; pos: THREE.Vector3; yaw: number; target: THREE.Vector3 | null; t: number; speed: number; water: boolean; moving: boolean; }
interface Particle { m: THREE.Mesh; v: THREE.Vector3; life: number; max: number; g: number; }

export class Game {
  engine!: Engine; map!: WorldMap; bank!: TextureBank; terrain!: Terrain; water!: Water; env!: Environment; props!: Props;
  mode: 'title' | 'explore' | 'battle' | 'dialog' | 'menu' = 'title';
  player = new THREE.Vector3(0, 8, 40);
  pYaw = Math.PI; human!: Human; humanG = new THREE.Group();
  camYaw = 0; camPitch = 0.34; camDist = 7.5; camPos = new THREE.Vector3(); camLook = new THREE.Vector3();
  touchMove = { x: 0, y: 0 }; touchRun = false;
  keys = new Set<string>(); drag = false; lastPtr = [0, 0];
  running = false; last = 0; fps = 60; frame = 0; hudT = 0; saveT = 0;
  unsub: (() => void) | null = null;
  // save state
  party: Creature[] = []; box: Creature[] = []; items: Items = { ball: 5, great: 0, potion: 3 }; coins = 200; dex: Record<string, number> = {}; badges: string[] = []; beaten = new Set<string>(); starterChosen = false;
  // world entities
  npcs: { it: Interactable; h: Human; g: THREE.Group; marker?: THREE.Mesh; baseYaw: number }[] = [];
  wilds: Wild[] = []; spawnT = 1; encounterCd = 6; rng = mulberry32(Date.now() & 0xffff);
  nearest: Interactable | null = null; curInter: Interactable | null = null;
  // battle
  battle: Battle | null = null; bt: any = null; battleGroup = new THREE.Group(); busy = false; bview: any = null; battleWild: Wild | null = null; battleNpc: Interactable | null = null;
  tweens: { t: number; dur: number; fn: (k: number) => void; res: () => void }[] = [];
  particles: Particle[] = []; pmats = new Map<number, THREE.Material>(); pgeo = new THREE.SphereGeometry(0.08, 6, 4);
  mapUrl = '';

  static async create(container: HTMLElement, onProgress: Progress) {
    const g = new Game();
    const s = settings.get();
    onProgress(0.01, 'Renderer wird gestartet …');
    g.engine = await Engine.create(container, s);
    onProgress(0.05, `Renderer: ${g.engine.backend}`);
    g.map = new WorldMap(1337);
    await g.map.build(p => onProgress(0.05 + p * 0.15, 'Welt wird geformt: Berge, Flüsse, Seen …'));
    g.bank = await makeTextureBank(s.textureRes, Math.min(s.anisotropy, g.engine.renderer.getMaxAnisotropy?.() ?? 16), p => onProgress(0.2 + p * 0.25, 'Texturen werden gemalt (PBR) …'));
    g.terrain = new Terrain(g.map, g.bank);
    g.engine.scene.add(g.terrain.group);
    g.water = new Water(g.map, g.bank);
    g.engine.scene.add(g.water.group);
    g.env = new Environment(g.engine.scene, g.engine.renderer);
    g.env.bind(g.terrain.uniforms, g.water.uniforms);
    onProgress(0.5, 'Bäume, Dörfer und Leuchtturm werden gebaut …');
    await sleep(10);
    g.props = new Props(g.map, g.bank, g.env, s.textureRes >= 2048 ? 3 : 2);
    g.engine.scene.add(g.props.group);
    g.engine.scene.add(g.battleGroup);
    g.setupNpcs();
    g.human = makeHuman({ shirt: 0xe85a4f, hair: 0x2b1d14, skin: 0xf2cfae, hat: 0xffffff });
    g.humanG.add(g.human.group);
    g.engine.scene.add(g.humanG);
    g.makeMapImage();
    g.player.set(0, g.map.height(0, 40), 40);
    g.terrain.viewDistance = s.viewDistance;
    await g.terrain.prime(g.player.x, g.player.z, p => onProgress(0.6 + p * 0.3, 'Gelände wird aufgebaut …'));
    // debug / test params
    const q = new URLSearchParams(location.search);
    if (q.get('hour')) g.env.setHour(+q.get('hour'));
    if (q.get('season')) g.env.setSeason(+q.get('season'));
    if (q.get('weather')) g.env.setWeather(q.get('weather') as any);
    g.applyGfx();
    g.unsub = settings.subscribe((_s, changed) => g.onSettings(changed));
    g.initInput(container);
    ref.game = g;
    ui.set({ hasSave: !!localStorage.getItem(SAVE_KEY) });
    onProgress(1, 'Fertig');
    ui.set({ screen: 'title' });
    g.camLook.set(0, 8, 10);
    if (q.get('autostart')) { g.newGame(q.get('starter') || 'embrix'); }
    return g;
  }

  // ------------------------------------------------------------ graphics
  applyGfx() {
    const s = settings.get();
    this.terrain.viewDistance = s.viewDistance;
    this.terrain.uniforms.parallax.value = s.parallax ? 0.14 : 0;
    this.engine.buildPipeline(s, this.env);
    this.engine.scene.fog = null;
  }
  onSettings(changed: string[]) {
    const rebuild = ['preset', 'post', 'ao', 'ssr', 'bloom', 'godrays', 'volumetricFog', 'dof', 'fxaa', 'vignette', 'grain', 'toneMapping', 'shadows', 'shadowRes', 'renderScale', 'maxPixelRatio'];
    if (changed.some(k => rebuild.includes(k))) this.applyGfx();
    else { this.engine.setSettings(settings.get()); this.engine.applySettings(settings.get()); }
  }

  // ------------------------------------------------------------ input
  initInput(container: HTMLElement) {
    window.addEventListener('keydown', e => {
      if (e.target && (e.target as HTMLElement).tagName === 'INPUT') return;
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
      if (this.mode === 'title' || ui.get().screen !== 'play') return;
      if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') this.interact();
      if (e.code === 'Escape' || e.code === 'KeyM' || e.code === 'Tab') this.toggleMenu();
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    container.addEventListener('pointerdown', e => { this.drag = true; this.lastPtr = [e.clientX, e.clientY]; });
    window.addEventListener('pointerup', () => { this.drag = false; });
    window.addEventListener('pointermove', e => {
      if (!this.drag) return;
      this.camYaw -= (e.clientX - this.lastPtr[0]) * 0.005; this.camPitch = clamp(this.camPitch + (e.clientY - this.lastPtr[1]) * 0.004, 0.05, 1.3);
      this.lastPtr = [e.clientX, e.clientY];
    });
    container.addEventListener('wheel', e => { this.camDist = clamp(this.camDist + e.deltaY * 0.01, 3, 16); }, { passive: true });
  }
  // ------------------------------------------------------------ touch input (virtual joystick + buttons)
  setTouchMove(x: number, y: number) { this.touchMove.x = x; this.touchMove.y = y; }
  setTouchRun(on: boolean) { this.touchRun = on; }
  touchInteract() { if (this.mode === 'title' || ui.get().screen !== 'play') return; this.interact(); }
  toggleMenu() {
    if (this.mode === 'explore') { this.mode = 'menu'; ui.set({ menu: 'party' }); }
    else if (this.mode === 'menu') { this.mode = 'explore'; ui.set({ menu: null }); this.save(); }
  }
  closeMenu() { if (this.mode === 'menu') { this.mode = 'explore'; ui.set({ menu: null }); this.save(); } }

  // ------------------------------------------------------------ NPCs
  setupNpcs() {
    const markerGeo = new THREE.OctahedronGeometry(0.18, 0);
    for (const it of this.props.interactables) {
      const h = makeHuman(it.look ?? { shirt: 0x4488ff, hair: 0x222222, skin: 0xf2cfae });
      const g = new THREE.Group();
      g.add(h.group); g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw;
      let marker;
      if (it.kind !== 'npc') {
        const col = it.kind === 'trainer' ? 0xff4a4a : it.kind === 'heal' ? 0xff9ac8 : it.kind === 'shop' ? 0x4ab4ff : 0xffd84a;
        marker = new THREE.Mesh(markerGeo, new THREE.MeshBasicNodeMaterial({ color: col }));
        marker.position.y = 2.4; g.add(marker);
      }
      this.engine.scene.add(g);
      this.npcs.push({ it, h, g, marker, baseYaw: it.yaw });
    }
  }

  // ------------------------------------------------------------ save / new game
  newGame(starter?: string) {
    this.party = []; this.box = []; this.items = { ball: 5, great: 0, potion: 3 }; this.coins = 200; this.dex = {}; this.badges = []; this.beaten = new Set(); this.starterChosen = false;
    this.player.set(0, 0, 40); this.player.y = this.map.height(0, 40); this.pYaw = Math.PI; this.camYaw = 0;
    this.startPlay();
    if (starter) this.chooseStarter(starter, true);
    else this.say('Erzähler', ['Willkommen in der Welt der Pocketlings!', 'Sprich mit Professorin Sakura im Westen des Dorfes (Taste E), um deinen ersten Begleiter zu wählen.', 'Steuerung: WASD laufen · Shift rennen · Maus ziehen = Kamera · E = sprechen · Esc = Menü']);
  }
  continueGame() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY) || '');
      this.party = s.party; this.box = s.box; this.items = s.items; this.coins = s.coins; this.dex = s.dex; this.badges = s.badges; this.beaten = new Set(s.beaten); this.starterChosen = s.starter;
      this.player.set(s.pos[0], this.map.height(s.pos[0], s.pos[2]), s.pos[2]); this.pYaw = s.pos[3] ?? 0;
      this.env.restore(s.env);
      this.startPlay();
    } catch { this.newGame(); }
  }
  startPlay() {
    this.mode = 'explore';
    this.camYaw = this.pYaw + Math.PI;
    for (const w of this.wilds) this.engine.scene.remove(w.model.group);
    this.wilds = [];
    this.syncUI();
    ui.set({ screen: 'play', menu: null, dialog: null, battle: null, shop: false, starter: false });
  }
  save() {
    if (!this.starterChosen && !this.party.length) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ party: this.party, box: this.box, items: this.items, coins: this.coins, dex: this.dex, badges: this.badges, beaten: [...this.beaten], starter: this.starterChosen, pos: [this.player.x, this.player.y, this.player.z, this.pYaw], env: this.env.serialize() }));
      ui.set({ hasSave: true });
    } catch { /* storage full */ }
  }
  syncUI() { ui.set({ party: [...this.party], box: [...this.box], items: { ...this.items }, dex: { ...this.dex }, badges: [...this.badges] }); }
  toast(msg: string) { ui.set({ toast: msg }); setTimeout(() => { if (ui.get().toast === msg) ui.set({ toast: null }); }, 2600); }

  chooseStarter(id: string, quiet = false) {
    this.party = [createCreature(id, 5)]; this.starterChosen = true; this.dex[id] = 2; this.syncUI();
    ui.set({ starter: false });
    if (!quiet) this.say('Professorin Sakura', [`${SPECIES[id].name} – eine großartige Wahl!`, 'Hier sind ein paar Taschenkugeln. Fang wilde Pocketlings, indem du sie im Kampf schwächst!', 'Besiege die Arena-Meisterin in Minato im Süden und erforsche die Welt!']);
    else this.mode = 'explore';
    this.save();
  }

  // ------------------------------------------------------------ dialogs
  say(name: string, lines: string[], after?: () => void) {
    this.mode = 'dialog'; this._after = after ?? null;
    ui.set({ dialog: { name, lines, i: 0 } });
  }
  _after: (() => void) | null = null;
  advance() {
    const d = ui.get().dialog; if (!d) return;
    if (d.i + 1 < d.lines.length) { ui.set({ dialog: { ...d, i: d.i + 1 } }); return; }
    ui.set({ dialog: null });
    const a = this._after; this._after = null;
    if (this.mode === 'dialog') this.mode = 'explore';
    a?.();
  }
  interact() {
    if (this.mode === 'dialog') { this.advance(); return; }
    if (this.mode !== 'explore' || !this.nearest) return;
    const it = this.nearest; this.curInter = it;
    switch (it.kind) {
      case 'prof': this.say(it.name, this.starterChosen ? ['Wie läuft die Reise? Fülle den Pocketdex mit allen Arten!', 'Tipp: Wetter, Tageszeit und Gebiet bestimmen, wer dir begegnet.'] : it.lines, () => { if (!this.starterChosen) ui.set({ starter: true }); }); break;
      case 'heal': this.say(it.name, it.lines, () => { for (const c of this.party) { c.hp = maxHp(c); c.moves.forEach(m => { m.pp = MOVES[m.id].pp; }); } this.syncUI(); this.toast('Alle Pocketlings sind wieder topfit!'); this.save(); }); break;
      case 'shop': this.say(it.name, it.lines, () => ui.set({ shop: true })); break;
      case 'trainer':
        if (this.beaten.has(it.id)) this.say(it.name, ['Du hast mich schon besiegt. Weiter so!']);
        else if (!this.party.some(c => c.hp > 0)) this.say(it.name, ['Deine Pocketlings sind erschöpft. Heile sie zuerst im Pocket-Center!']);
        else this.say(it.name, it.lines, () => this.startBattle(it.party!.map(p => createCreature(p.sp, p.lv)), { name: it.name, reward: it.reward ?? 300, badge: it.badge }, null, it));
        break;
      default: this.say(it.name, it.lines);
    }
  }
  buy(item: 'ball' | 'great' | 'potion') {
    if (this.coins < PRICES[item]) { this.toast('Nicht genug Münzen!'); return; }
    this.coins -= PRICES[item]; this.items[item]++; this.syncUI();
  }
  closeShop() { ui.set({ shop: false }); this.mode = 'explore'; this.save(); }
  healWith(idx: number) {
    const c = this.party[idx]; if (!c || this.items.potion <= 0 || c.hp <= 0 || c.hp >= maxHp(c)) return;
    this.items.potion--; c.hp = Math.min(maxHp(c), c.hp + 30); this.syncUI();
  }
  makeLead(idx: number) { if (idx > 0 && this.party[idx]) { const [c] = this.party.splice(idx, 1); this.party.unshift(c); this.syncUI(); } }

  // ------------------------------------------------------------ wild creatures
  spawnTick(dt: number) {
    this.spawnT -= dt;
    if (this.spawnT > 0 || this.wilds.length >= 10) return;
    this.spawnT = 1.2;
    const a = this.rng() * Math.PI * 2, d = 22 + this.rng() * 50;
    const x = this.player.x + Math.cos(a) * d, z = this.player.z + Math.sin(a) * d;
    if (Math.abs(x) > HALF - 10 || Math.abs(z) > HALF - 10) return;
    const b = this.map.biome(x, z), h = this.map.height(x, z);
    const rain = this.env.localRain > 0.2;
    let table: [string, number][] | undefined, water = false, y = h;
    if (b === Biome.Lake || (b === Biome.Sea && h > -3.5)) { table = WATER_SPAWNS; water = true; y = (this.map.waterY(x, z) ?? 0) - 0.3; }
    else if (b !== Biome.Sea) { table = SPAWNS[b]; const n = { x: 0, y: 1, z: 0 }; this.map.normal(x, z, n); if (n.y < 0.75 || h < 0.3) return; if (this.map.poiDist(x, z).d < 6) return; }
    if (!table) return;
    const weighted = table.map(([id, w]) => [id, w * (rain && SPECIES[id].types.some(t => t === 'aqua' || t === 'spark') ? 2.2 : 1) * (this.env.nightF > 0.5 && SPECIES[id].types.includes('gale') ? 0.3 : 1)] as [string, number]);
    const id = pickWeighted(weighted, this.rng());
    const [lo, hi] = LEVEL_BY_BIOME[b] ?? [3, 7];
    const c = createCreature(id, lo + Math.floor(this.rng() * (hi - lo + 1)));
    const model = makeCreature(id);
    model.group.position.set(x, y, z);
    this.engine.scene.add(model.group);
    this.wilds.push({ c, model, pos: new THREE.Vector3(x, y, z), yaw: this.rng() * 6.28, target: null, t: this.rng() * 3, speed: 1.1 + this.rng() * 0.8, water, moving: false });
  }
  removeWild(w: Wild | null) { if (!w) return; this.engine.scene.remove(w.model.group); this.wilds = this.wilds.filter(x => x !== w); }
  updateWilds(dt: number) {
    for (const w of this.wilds) {
      const dx = w.pos.x - this.player.x, dz = w.pos.z - this.player.z, d = Math.hypot(dx, dz);
      if (d > 130) { w.dead = true; continue; }
      w.t -= dt;
      if (w.t <= 0) {
        w.t = 2 + this.rng() * 4;
        if (this.rng() < 0.65) {
          const a = this.rng() * 6.28, r = 3 + this.rng() * 8, tx = w.pos.x + Math.cos(a) * r, tz = w.pos.z + Math.sin(a) * r;
          const wd = this.map.waterDepth(tx, tz);
          if (w.water ? wd > 0.8 : (wd < 0.3 && this.map.height(tx, tz) > 0.2)) w.target = new THREE.Vector3(tx, 0, tz);
        } else w.target = null;
      }
      w.moving = false;
      if (w.target) {
        const tx = w.target.x - w.pos.x, tz = w.target.z - w.pos.z, td = Math.hypot(tx, tz);
        if (td < 0.4) w.target = null;
        else { w.pos.x += (tx / td) * w.speed * dt; w.pos.z += (tz / td) * w.speed * dt; w.yaw = Math.atan2(tx, tz); w.moving = true; }
      }
      const gy = w.water ? (this.map.waterY(w.pos.x, w.pos.z) ?? 0) - 0.25 : this.map.height(w.pos.x, w.pos.z);
      w.pos.y += (gy - w.pos.y) * Math.min(1, dt * 10);
      w.model.group.position.copy(w.pos);
      let dy = w.yaw - w.model.group.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); w.model.group.rotation.y += dy * Math.min(1, dt * 6);
      w.model.update(dt, w.moving ? 1 : 0);
      if (this.mode === 'explore' && this.encounterCd <= 0 && d < 3.2 && Math.abs(w.pos.y - this.player.y) < 4 && this.party.some(c => c.hp > 0)) {
        this.startBattle([w.c], null, w);
        return;
      }
    }
    const dead = this.wilds.filter(w => w.dead);
    for (const w of dead) this.removeWild(w);
  }

  // ------------------------------------------------------------ battle
  battleView(menu: string, text: string) {
    const b = this.battle!;
    const mini = (c: Creature) => ({ name: nameOf(c), lv: c.lv, hp: c.hp, max: maxHp(c), sp: c.sp, types: SPECIES[c.sp].types });
    const me = b.player;
    return {
      foe: { ...mini(b.foe), ...(this.bview ? { hp: this.bview.foe.hp } : {}) }, me: { ...mini(me), ...(this.bview ? { hp: this.bview.me.hp } : {}), xp: this.bview?.me.xp ?? 0, moves: me.moves.map(m => ({ name: MOVES[m.id].name, type: MOVES[m.id].type, pp: m.pp, maxpp: MOVES[m.id].pp, power: MOVES[m.id].power })) },
      text, menu, trainer: b.trainer?.name, wild: !b.trainer, forced: b.player.hp <= 0, items: { ...this.items },
      party: this.party.map((c, i) => ({ ...mini(c), idx: i, active: i === b.active })),
    };
  }
  setB(patch: any) { this.bview = { ...(this.bview ?? this.battleView('busy', '')), ...patch }; ui.set({ battle: this.bview }); }
  tween(dur: number, fn: (k: number) => void) { return new Promise<void>(res => { this.tweens.push({ t: 0, dur, fn, res }); }); }
  burst(pos: THREE.Vector3, color: number, n = 20, spd = 3.5, up = 1.5, g = 6) {
    let m = this.pmats.get(color);
    if (!m) { m = new THREE.MeshBasicNodeMaterial({ color }); this.pmats.set(color, m); }
    for (let i = 0; i < n && this.particles.length < 260; i++) {
      const mesh = new THREE.Mesh(this.pgeo, m); mesh.position.copy(pos); this.battleGroup.add(mesh);
      const a = this.rng() * 6.28, e = this.rng() * 1.2;
      this.particles.push({ m: mesh, v: new THREE.Vector3(Math.cos(a) * spd * (0.3 + this.rng()), up + this.rng() * spd * Math.sin(e), Math.sin(a) * spd * (0.3 + this.rng())), life: 0, max: 0.7 + this.rng() * 0.5, g });
    }
  }
  groundAt(p: THREE.Vector3, water = false) { return this.map.height(p.x, p.z) + (water ? 0 : 0); }

  startBattle(foes: Creature[], trainer: any, wild: Wild | null, npc: Interactable | null = null) {
    if (this.mode === 'battle') return;
    const party = this.party;
    this.battle = new Battle(party, foes, this.items, trainer);
    this.battleWild = wild; this.battleNpc = npc; this.mode = 'battle'; this.bview = null;
    for (const f of foes) this.dex[f.sp] = Math.max(this.dex[f.sp] ?? 0, 1);
    // layout
    const target = wild ? wild.pos : npc ? new THREE.Vector3(npc.x, 0, npc.z) : new THREE.Vector3(this.player.x - Math.sin(this.camYaw) * 5, 0, this.player.z - Math.cos(this.camYaw) * 5);
    const dir = new THREE.Vector3(target.x - this.player.x, 0, target.z - this.player.z); if (dir.length() < 0.1) dir.set(0, 0, -1); dir.normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const center = new THREE.Vector3(this.player.x, 0, this.player.z).addScaledVector(dir, 5.5);
    const myPos = center.clone().addScaledVector(dir, -3.1).addScaledVector(side, 1.3);
    const foePos = center.clone().addScaledVector(dir, 3.1).addScaledVector(side, -0.9);
    const waterFoe = wild?.water;
    for (const p of [myPos, foePos, center]) p.y = this.map.height(p.x, p.z);
    if (waterFoe) foePos.y = (this.map.waterY(foePos.x, foePos.z) ?? foePos.y) - 0.25;
    this.bt = { dir, side, center, myPos, foePos, ang: 0, my: null as Model | null, foe: null as Model | null, t: 0 };
    if (wild) wild.model.group.visible = false;
    this.mountBattleModels();
    // move trainer humanoid aside
    this.player.set(myPos.x - dir.x * 2.3 - side.x * 0.6, this.map.height(myPos.x - dir.x * 2.3, myPos.z - dir.z * 2.3), myPos.z - dir.z * 2.3 - side.z * 0.6);
    this.pYaw = Math.atan2(dir.x, dir.z);
    ui.set({ flash: 1 }); setTimeout(() => ui.set({ flash: 0 }), 600);
    this.bview = null;
    ui.set({ battle: this.battleView('busy', ''), dialog: null });
    this.bview = this.battleView('busy', '');
    this.busy = true;
    this.syncUI();
    sleep(700).then(() => this.playEvents(this.battle!.start()).then(() => this.afterEvents([])));
  }
  mountBattleModels() {
    const b = this.battle!, bt = this.bt;
    for (const k of ['my', 'foe']) if (bt[k]) { this.battleGroup.remove(bt[k].group); bt[k] = null; }
    bt.my = makeCreature(b.player.sp); bt.my.group.position.copy(bt.myPos); bt.my.group.rotation.y = Math.atan2(bt.dir.x, bt.dir.z);
    bt.foe = makeCreature(b.foe.sp); bt.foe.group.position.copy(bt.foePos); bt.foe.group.rotation.y = Math.atan2(-bt.dir.x, -bt.dir.z);
    this.battleGroup.add(bt.my.group, bt.foe.group);
  }
  async playEvents(evs: BEvent[]) {
    const bt = this.bt;
    for (const e of evs) {
      switch (e.t) {
        case 'msg': this.setB({ text: e.text, menu: 'busy' }); await sleep(650 + e.text.length * 22); break;
        case 'hp': { const who = e.who === 'player' ? 'me' : 'foe'; this.setB({ [who]: { ...this.bview[who], hp: e.hp, max: e.max } }); await sleep(550); break; }
        case 'xp': this.setB({ me: { ...this.bview.me, xp: e.frac, lv: e.lv } }); await sleep(300); break;
        case 'swap': {
          const b = this.battle!;
          this.mountBattleModels();
          const mod = e.who === 'player' ? bt.my : bt.foe; const base = mod.group.scale.x;
          await this.tween(0.45, k => mod.group.scale.setScalar(Math.max(0.01, k) * base));
          this.bview = null; this.bview = this.battleView('busy', this.bview?.text ?? ''); ui.set({ battle: this.bview });
          void b; break;
        }
        case 'anim': await this.playAnim(e); break;
        case 'catch': await this.playCatch(e.shakes, e.success); break;
        case 'evolve': {
          const mod = bt.my; mod.flash(0xffffff, 1.5);
          await this.tween(1.1, k => { mod.group.scale.setScalar(1 + Math.sin(k * Math.PI * 6) * 0.15 * k); });
          this.burst(bt.myPos.clone().add(new THREE.Vector3(0, 1, 0)), 0xffffff, 40, 4, 3);
          this.battleGroup.remove(mod.group);
          bt.my = makeCreature(e.to); bt.my.group.position.copy(bt.myPos); bt.my.group.rotation.y = Math.atan2(bt.dir.x, bt.dir.z); this.battleGroup.add(bt.my.group);
          this.dex[e.to] = Math.max(this.dex[e.to] ?? 0, 2);
          await sleep(300); break;
        }
        case 'needSwitch': break;
        case 'end': this._endResult = e; break;
      }
    }
  }
  _endResult: any = null; _needSwitch = false;
  async playAnim(e: any) {
    const bt = this.bt; const mod: Model = e.who === 'player' ? bt.my : bt.foe; const other: Model = e.who === 'player' ? bt.foe : bt.my;
    const tcolor = e.type ? parseInt(TYPE_INFO[e.type as keyof typeof TYPE_INFO].color.slice(1), 16) : 0xffffff;
    const g = mod.group, start = g.position.clone();
    switch (e.kind) {
      case 'attack': {
        const to = other.group.position.clone().sub(start).setY(0).multiplyScalar(0.75);
        await this.tween(0.22, k => g.position.copy(start).addScaledVector(to, k));
        this.burst(other.group.position.clone().add(new THREE.Vector3(0, 0.7, 0)), tcolor, 26, 4, 2);
        await this.tween(0.28, k => g.position.copy(start).addScaledVector(to, 1 - k));
        g.position.copy(start); break;
      }
      case 'hit': {
        mod.flash(e.eff > 1 ? 0xff5050 : 0xffffff, 1.4);
        const base = g.position.clone();
        await this.tween(0.4, k => { g.position.x = base.x + Math.sin(k * 40) * 0.12 * (1 - k); });
        g.position.copy(base); mod.flash(0, 0);
        if (e.eff > 1) this.burst(base.clone().add(new THREE.Vector3(0, 1, 0)), 0xffffaa, 22, 4, 3);
        break;
      }
      case 'faint': { const sc = g.scale.x; await this.tween(0.7, k => { g.scale.setScalar(sc * (1 - k)); g.position.y = start.y - k * 0.4; }); g.visible = false; g.scale.setScalar(sc); g.position.copy(start); break; }
      case 'heal': this.burst(start.clone().add(new THREE.Vector3(0, 0.4, 0)), 0x7dff9a, 24, 1.2, 3, -1); await sleep(500); break;
      case 'buff': this.burst(start.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xffe36a, 20, 1.6, 3, -1); await sleep(450); break;
      case 'debuff': this.burst(start.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xa070ff, 20, 1.6, -0.5, 2); await sleep(450); break;
      case 'sendout': { const base = g.scale.x; this.burst(start.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xffffff, 20, 3, 2); await this.tween(0.5, k => g.scale.setScalar(Math.max(0.01, k) * base)); break; }
    }
  }
  async playCatch(shakes: number, success: boolean) {
    const bt = this.bt; const ball = makeBall(); ball.position.copy(bt.myPos).add(new THREE.Vector3(0, 1.3, 0)); this.battleGroup.add(ball);
    const a = ball.position.clone(), b = bt.foePos.clone().add(new THREE.Vector3(0, 0.7, 0));
    await this.tween(0.75, k => { ball.position.lerpVectors(a, b, k); ball.position.y += Math.sin(k * Math.PI) * 2.2; ball.rotation.x = k * 12; });
    const fm: Model = bt.foe, base = fm.group.scale.x;
    fm.flash(0xff3030, 1.2);
    await this.tween(0.3, k => fm.group.scale.setScalar(base * (1 - k) + 0.001));
    const ground = new THREE.Vector3(b.x, this.map.height(b.x, b.z) + 0.2, b.z);
    const from = ball.position.clone();
    await this.tween(0.4, k => { ball.position.lerpVectors(from, ground, k); ball.position.y += Math.abs(Math.sin(k * 8)) * (1 - k) * 0.4; });
    for (let i = 0; i < shakes; i++) { await sleep(350); await this.tween(0.5, k => { ball.rotation.z = Math.sin(k * Math.PI * 2) * 0.5; }); ball.rotation.z = 0; }
    await sleep(450);
    if (success) { this.burst(ground.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xffe36a, 36, 3.5, 3, 4); await sleep(500); }
    else { this.battleGroup.remove(ball); fm.flash(0, 0); this.burst(ground, 0xffffff, 24, 3, 2); await this.tween(0.3, k => fm.group.scale.setScalar(base * k + 0.001)); fm.group.scale.setScalar(base); return; }
    this.battleGroup.remove(ball);
  }
  afterEvents(_evs: BEvent[]) {
    const b = this.battle!;
    if (this._endResult) { this.finishBattle(this._endResult); return; }
    if (b.player.hp <= 0) { this.busy = false; this.bview = this.battleView('party', 'Wähle dein nächstes Pocketling!'); this.bview.forced = true; ui.set({ battle: this.bview }); return; }
    this.busy = false;
    this.bview = this.battleView('main', `Was soll ${nameOf(b.player)} tun?`);
    ui.set({ battle: this.bview });
  }
  async battleAct(a: Action) {
    if (this.busy || !this.battle) return;
    this.busy = true; this._endResult = null;
    this.bview = { ...(this.bview ?? {}), menu: 'busy' }; ui.set({ battle: this.bview });
    const evs = this.battle.act(a);
    if (a.type === 'ball') { this.syncUI(); }
    await this.playEvents(evs);
    this.syncUI();
    this.afterEvents(evs);
  }
  setMenu(menu: string) { if (this.bview) { this.bview = { ...this.bview, menu }; ui.set({ battle: this.bview }); } }
  async finishBattle(end: any) {
    const b = this.battle!, wild = this.battleWild, npc = this.battleNpc;
    this.busy = true;
    await sleep(500);
    if (end.result === 'caught') {
      const c = b.caught!;
      this.dex[c.sp] = 2;
      if (this.party.length < 6) this.party.push(c); else { this.box.push(c); this.toast(`${nameOf(c)} wurde in die Box geschickt.`); }
      this.removeWild(wild);
    } else if (end.result === 'win') {
      this.coins += end.reward || 12 + b.foe.lv * 3;
      this.removeWild(wild);
      if (b.trainer) { this.beaten.add(npc!.id); if (b.trainer.badge && !this.badges.includes(b.trainer.badge)) this.badges.push(b.trainer.badge); }
    } else if (end.result === 'flee') { if (wild) { wild.model.group.visible = true; wild.dead = true; } }
    else if (end.result === 'lose') {
      this.coins = Math.floor(this.coins / 2);
      for (const c of this.party) { c.hp = maxHp(c); c.moves.forEach(m => { m.pp = MOVES[m.id].pp; }); }
      this.player.set(-6, this.map.height(-6, -10), -10); this.removeWild(wild);
      this.toast('Du bist ohnmächtig geworden … Schwester Mimi hat deine Pocketlings geheilt.');
    }
    // cleanup models
    for (const k of ['my', 'foe']) if (this.bt[k]) { this.battleGroup.remove(this.bt[k].group); this.bt[k] = null; }
    this.battle = null; this.battleWild = null; this.battleNpc = null; this.bview = null; this._endResult = null;
    this.encounterCd = 7; this.mode = 'explore'; this.busy = false;
    this.syncUI(); ui.set({ battle: null, flash: 1 }); setTimeout(() => ui.set({ flash: 0 }), 500);
    this.camYaw = this.pYaw + Math.PI;
    this.save();
  }

  // ------------------------------------------------------------ map image
  makeMapImage() {
    const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N;
    const c = cv.getContext('2d')!; const img = c.createImageData(N, N);
    const pal: Record<number, number[]> = { 0: [43, 108, 176], 1: [232, 217, 160], 2: [143, 211, 106], 3: [63, 138, 74], 4: [154, 160, 168], 5: [201, 102, 58], 6: [226, 194, 122], 7: [74, 58, 58], 8: [74, 163, 216] };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i / N) * WORLD - HALF, z = (j / N) * WORLD - HALF;
      const b = this.map.biome(x, z), h = this.map.height(x, z), p = pal[b] ?? [0, 0, 0];
      const shade = b === 0 ? clamp(1 + h / 60, 0.55, 1) : clamp(0.78 + (h / 160) * 0.35, 0.7, 1.15);
      const k = (j * N + i) * 4; img.data[k] = p[0] * shade; img.data[k + 1] = p[1] * shade; img.data[k + 2] = p[2] * shade; img.data[k + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    c.fillStyle = '#fff'; c.strokeStyle = '#222'; c.lineWidth = 1;
    for (const p of POIS) { const x = ((p.x + HALF) / WORLD) * N, y = ((p.z + HALF) / WORLD) * N; c.beginPath(); c.arc(x, y, p.kind === 'city' ? 4 : 2.6, 0, 6.3); c.fill(); c.stroke(); }
    this.mapUrl = cv.toDataURL();
  }

  // ------------------------------------------------------------ main loop
  start() {
    this.running = true; this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
      this.fps += (1 / Math.max(dt, 1e-4) - this.fps) * 0.05;
      this.update(dt);
      this.engine.render();
      this.frame++;
    };
    requestAnimationFrame(loop);
    window.addEventListener('resize', this.onResize);
  }
  onResize = () => this.engine.resize();

  movePlayer(dt: number) {
    const k = this.keys;
    let f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    let r = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    let analog = 1;
    const tm = this.touchMove, tmMag = Math.hypot(tm.x, tm.y);
    if (tmMag > 0.05) { f = tm.y; r = tm.x; analog = Math.min(1, tmMag); }
    let speed = 0;
    if ((Math.abs(f) > 0.01 || Math.abs(r) > 0.01) && this.mode === 'explore') {
      const fx = -Math.sin(this.camYaw), fz = -Math.cos(this.camYaw), rx = -fz, rz = fx;
      let dx = fx * f + rx * r, dz = fz * f + rz * r; const l = Math.hypot(dx, dz); dx /= l; dz /= l;
      const run = k.has('ShiftLeft') || k.has('ShiftRight') || this.touchRun;
      const inWater = this.map.waterDepth(this.player.x, this.player.z) > 0.15;
      speed = (run ? 8 : 4.6) * analog * (inWater ? 0.6 : 1);
      const tryMove = (mx: number, mz: number) => {
        const nx = this.player.x + mx * speed * dt, nz = this.player.z + mz * speed * dt;
        if (Math.abs(nx) > HALF - 20 || Math.abs(nz) > HALF - 20) return false;
        if (this.map.waterDepth(nx, nz) > 1.05) return false;
        const dh = this.map.height(nx, nz) - this.map.height(this.player.x, this.player.z);
        if (dh / (speed * dt + 1e-4) > 1.25) return false;
        this.player.x = nx; this.player.z = nz; return true;
      };
      if (!tryMove(dx, dz) && !tryMove(dx, 0) && !tryMove(0, dz)) speed = 0;
      else { let dy = Math.atan2(dx, dz) - this.pYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.pYaw += dy * Math.min(1, dt * 12); }
    }
    const gy = this.map.height(this.player.x, this.player.z);
    this.player.y += (gy - this.player.y) * Math.min(1, dt * 16);
    this.human.update(dt, speed);
    return speed;
  }

  update(dt: number) {
    const s = settings.get(), e = this.engine;
    // tweens + particles
    for (const t of this.tweens) { t.t += dt; const k = Math.min(1, t.t / t.dur); t.fn(k); if (k >= 1) t.res(); }
    this.tweens = this.tweens.filter(t => t.t < t.dur);
    for (const p of this.particles) { p.life += dt; p.v.y -= p.g * dt; p.m.position.addScaledVector(p.v, dt); p.m.scale.setScalar(Math.max(0, 1 - p.life / p.max)); }
    for (const p of this.particles) if (p.life >= p.max) this.battleGroup.remove(p.m);
    this.particles = this.particles.filter(p => p.life < p.max);

    if (this.mode === 'title') {
      const t = performance.now() * 0.00006;
      this.camLook.set(0, this.map.height(0, 10) + 6, 10);
      this.camPos.set(Math.cos(t) * 90, this.map.height(0, 10) + 38, 10 + Math.sin(t) * 90);
      this.player.set(0, this.map.height(0, 40), 40);
    } else {
      this.encounterCd -= dt;
      const sp = this.mode === 'battle' ? 0 : this.movePlayer(dt);
      if (this.mode === 'battle') this.human.update(dt, 0);
      this.humanG.position.copy(this.player); this.humanG.rotation.y = this.pYaw;
      if (this.mode === 'explore') { this.spawnTick(dt); this.updateWilds(dt); }
      else if (this.mode !== 'battle') for (const w of this.wilds) { w.model.update(dt, 0); }
      // npc idle + nearest interactable
      let best: Interactable | null = null, bd = 3.4;
      for (const n of this.npcs) {
        n.h.update(dt, 0);
        const d = Math.hypot(n.it.x - this.player.x, n.it.z - this.player.z);
        if (d < 7) { let dy = Math.atan2(this.player.x - n.it.x, this.player.z - n.it.z) - n.g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); n.g.rotation.y += dy * Math.min(1, dt * 4); }
        if (n.marker) { n.marker.position.y = 2.4 + Math.sin(performance.now() * 0.004) * 0.12; n.marker.rotation.y += dt * 2; }
        if (d < bd) { bd = d; best = n.it; }
      }
      this.nearest = this.mode === 'explore' ? best : null;
      // camera
      if (this.mode === 'battle' && this.bt) {
        const bt = this.bt; bt.t += dt;
        const ang = Math.atan2(bt.side.z, bt.side.x) + Math.sin(bt.t * 0.35) * 0.55;
        this.camLook.copy(bt.center).add(new THREE.Vector3(0, 1.1, 0));
        this.camPos.set(bt.center.x + Math.cos(ang) * 8.5 - bt.dir.x * 2.5, bt.center.y + 3.0 + Math.sin(bt.t * 0.5) * 0.5, bt.center.z + Math.sin(ang) * 8.5 - bt.dir.z * 2.5);
        bt.my?.update(dt, 0); bt.foe?.update(dt, 0);
        e.u.dofBokeh.value = s.dof ? 1.6 : 0; e.u.dofFocus.value = this.camPos.distanceTo(this.camLook); e.u.dofRange.value = 7;
      } else {
        const cp = Math.cos(this.camPitch);
        const tx = this.player.x, ty = this.player.y + 1.6, tz = this.player.z;
        const want = new THREE.Vector3(tx + Math.sin(this.camYaw) * cp * this.camDist, ty + Math.sin(this.camPitch) * this.camDist, tz + Math.cos(this.camYaw) * cp * this.camDist);
        const gh = this.map.height(want.x, want.z) + 1.0; if (want.y < gh) want.y = gh;
        this.camPos.lerp(want, Math.min(1, dt * 12)); this.camLook.lerp(new THREE.Vector3(tx, ty, tz), Math.min(1, dt * 16));
        e.u.dofBokeh.value = s.dof ? 0.25 : 0; e.u.dofFocus.value = this.camDist; e.u.dofRange.value = 14;
        void sp;
      }
    }
    e.camera.position.copy(this.camPos); e.camera.lookAt(this.camLook);
    const gh = this.map.height(e.camera.position.x, e.camera.position.z) + 0.6; if (e.camera.position.y < gh) { e.camera.position.y = gh; e.camera.lookAt(this.camLook); }
    // world systems
    const biome = this.map.biome(this.player.x, this.player.z);
    this.env.update(dt, e.camera.position, this.player, biome, s);
    this.terrain.update(e.camera.position.x, e.camera.position.z, 2);
    this.water.update(e.camera.position.x, e.camera.position.z);
    this.props.update(this.player.x, this.player.z, s.viewDistance, this.env.seasonW, s, dt);
    // exposure
    const target = s.autoExposure ? this.env.exposureTarget * s.exposure : s.exposure;
    e.exposure += (target - e.exposure) * Math.min(1, dt * 1.2);
    e.renderer.toneMappingExposure = e.exposure;
    e.u.grade.value.setRGB(1 + this.env.twilight * 0.08, 1, 1 - this.env.twilight * 0.06 + this.env.nightF * 0.1);
    e.u.bloomBoost.value = 0.7 + this.env.U.nightGlow.value * 1.1;
    // HUD
    this.hudT -= dt; this.saveT += dt;
    if (this.hudT <= 0) { this.hudT = 0.25; this.updateHud(biome); }
    if (this.saveT > 45 && this.mode === 'explore') { this.saveT = 0; this.save(); }
  }

  updateHud(biome: number) {
    const near = this.map.poiDist(this.player.x, this.player.z);
    const location = near.poi && near.d < 12 ? near.poi.name : BIOME_NAMES[biome] ?? '';
    const mini = (c: Creature) => ({ name: nameOf(c), lv: c.lv, hp: c.hp, max: maxHp(c), sp: c.sp, types: SPECIES[c.sp].types });
    const prompt = this.nearest ? `E – ${this.nearest.name}` : null;
    ui.set({
      hud: {
        location, hour: this.env.hourLabel, dayPart: this.env.dayPart, season: SEASON_NAMES[this.env.dominantSeason], weather: this.env.snowing > 0.5 && this.env.localRain > 0.1 ? 'Schnee' : WEATHER_NAMES[this.env.kind],
        fps: Math.round(this.fps), backend: this.engine.backend, prompt, coins: this.coins, party: this.party.map(mini), effects: this.engine.effects, errors: this.engine.errors,
        pos: [this.player.x, this.player.z, this.pYaw],
      },
    });
  }

  debugBattle(sp = 'bunnimo', lv = 4) { this.startBattle([createCreature(sp, lv)], null, null); }

  dispose() { this.running = false; this.unsub?.(); window.removeEventListener('resize', this.onResize); this.engine.dispose(); }
}
