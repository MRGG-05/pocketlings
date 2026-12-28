// Game data: types, moves, species. All names are original Pocketlings.
import { Biome } from './world/map';

export type TypeId = 'normal' | 'flora' | 'flame' | 'aqua' | 'spark' | 'stone' | 'gale' | 'frost' | 'dust';
export const TYPE_INFO: Record<TypeId, { name: string; color: string }> = {
  normal: { name: 'Normal', color: '#a8a58f' }, flora: { name: 'Flora', color: '#5bc45a' }, flame: { name: 'Flamme', color: '#ff7a2f' },
  aqua: { name: 'Aqua', color: '#3a9bff' }, spark: { name: 'Funke', color: '#ffd02b' }, stone: { name: 'Stein', color: '#a08c6a' },
  gale: { name: 'Wind', color: '#8fb8ff' }, frost: { name: 'Frost', color: '#7fd8ee' }, dust: { name: 'Staub', color: '#d2a45a' },
};
const CHART: Partial<Record<TypeId, Partial<Record<TypeId, number>>>> = {
  flame: { flora: 2, frost: 2, aqua: 0.5, stone: 0.5, flame: 0.5 },
  aqua: { flame: 2, stone: 2, dust: 2, flora: 0.5, aqua: 0.5 },
  flora: { aqua: 2, stone: 2, dust: 2, flame: 0.5, flora: 0.5, gale: 0.5 },
  spark: { aqua: 2, gale: 2, flora: 0.5, spark: 0.5, dust: 0 },
  stone: { flame: 2, spark: 2, frost: 2, gale: 2, dust: 0.5, aqua: 0.5 },
  gale: { flora: 2, spark: 0.5, stone: 0.5 },
  frost: { flora: 2, gale: 2, dust: 2, flame: 0.5, aqua: 0.5, frost: 0.5 },
  dust: { flame: 2, spark: 2, stone: 2, flora: 0.5, gale: 0.5 },
};
export const effectiveness = (att: TypeId, def: TypeId[]) => def.reduce((m, d) => m * (CHART[att]?.[d] ?? 1), 1);

export interface Move { id: string; name: string; type: TypeId; power: number; acc: number; pp: number; kind: 'dmg' | 'buffAtk' | 'buffDef' | 'debuffAtk' | 'heal'; }
const mv = (id: string, name: string, type: TypeId, power: number, acc: number, pp: number, kind: Move['kind'] = 'dmg'): [string, Move] => [id, { id, name, type, power, acc, pp, kind }];
export const MOVES: Record<string, Move> = Object.fromEntries([
  mv('tackle', 'Rempler', 'normal', 40, 100, 35), mv('growl', 'Knurren', 'normal', 0, 100, 30, 'debuffAtk'), mv('harden', 'Panzerung', 'normal', 0, 100, 25, 'buffDef'),
  mv('dance', 'Wirbeltanz', 'normal', 0, 100, 20, 'buffAtk'), mv('heal', 'Heilglanz', 'normal', 0, 100, 8, 'heal'), mv('slam', 'Bodycheck', 'normal', 70, 95, 20),
  mv('vine', 'Rankenpeitsche', 'flora', 45, 100, 25), mv('leafstorm', 'Blattsturm', 'flora', 85, 90, 10),
  mv('ember', 'Glutfunke', 'flame', 40, 100, 25), mv('flamewheel', 'Feuerrad', 'flame', 62, 95, 20), mv('inferno', 'Flammenmeer', 'flame', 92, 85, 8),
  mv('bubble', 'Blubberstrahl', 'aqua', 40, 100, 25), mv('jet', 'Wasserdüse', 'aqua', 65, 100, 20), mv('tidal', 'Flutwelle', 'aqua', 92, 85, 8),
  mv('zap', 'Funken', 'spark', 40, 100, 25), mv('thunderfang', 'Donnerzahn', 'spark', 65, 95, 15), mv('bolt', 'Blitzschlag', 'spark', 92, 85, 8),
  mv('pebble', 'Steinwurf', 'stone', 50, 90, 20), mv('slide', 'Felslawine', 'stone', 78, 88, 10),
  mv('gust', 'Windstoß', 'gale', 40, 100, 25), mv('wing', 'Flügelschlag', 'gale', 62, 95, 20),
  mv('frostbreath', 'Eishauch', 'frost', 52, 100, 20), mv('icicle', 'Eiszapfen', 'frost', 78, 90, 10),
  mv('sandblast', 'Sandböe', 'dust', 45, 100, 25), mv('dustbite', 'Staubbiss', 'dust', 68, 95, 15),
].map(([k, v]) => [k as string, v as Move]));

export interface Look {
  arch: 'blob' | 'quad' | 'biped' | 'bird' | 'fish'; c1: number; c2: number; c3?: number; scale: number;
  ears?: 'round' | 'long' | 'point' | 'fin'; tail?: 'puff' | 'flame' | 'leaf' | 'zig' | 'fish'; crest?: 'leaf' | 'flower' | 'flame' | 'horn' | 'spikes';
  cheeks?: number; shell?: boolean; wings?: boolean; glow?: number;
}
export interface Species {
  id: string; name: string; types: TypeId[]; base: { hp: number; atk: number; def: number; spd: number }; moves: [number, string][];
  evolve?: { to: string; lv: number }; catchRate: number; xp: number; look: Look; desc: string;
}
const sp = (s: Species) => [s.id, s] as const;
export const SPECIES: Record<string, Species> = Object.fromEntries([
  sp({ id: 'sprouli', name: 'Sprouli', types: ['flora'], base: { hp: 45, atk: 49, def: 49, spd: 45 }, moves: [[1, 'tackle'], [1, 'vine'], [5, 'growl'], [9, 'dance'], [13, 'leafstorm']], evolve: { to: 'blossari', lv: 16 }, catchRate: 120, xp: 64, look: { arch: 'blob', c1: 0x7ed957, c2: 0xf5f0b0, scale: 0.9, crest: 'leaf', ears: 'round' }, desc: 'Ein Knospen-Wesen. Es sonnt sich gern auf Wiesen.' }),
  sp({ id: 'blossari', name: 'Blossari', types: ['flora'], base: { hp: 70, atk: 72, def: 70, spd: 62 }, moves: [[1, 'tackle'], [1, 'vine'], [9, 'dance'], [13, 'leafstorm'], [20, 'slam']], catchRate: 45, xp: 150, look: { arch: 'biped', c1: 0x4fbf6a, c2: 0xff9ac8, scale: 1.25, crest: 'flower', ears: 'round', tail: 'leaf' }, desc: 'Auf seinem Kopf blüht eine Kirschblüte, die mit den Jahreszeiten die Farbe wechselt.' }),
  sp({ id: 'embrix', name: 'Embrix', types: ['flame'], base: { hp: 42, atk: 52, def: 43, spd: 65 }, moves: [[1, 'tackle'], [1, 'ember'], [5, 'growl'], [10, 'flamewheel'], [14, 'dance']], evolve: { to: 'pyrofang', lv: 16 }, catchRate: 100, xp: 62, look: { arch: 'quad', c1: 0xff8a3d, c2: 0xffe3a3, scale: 0.9, ears: 'point', tail: 'flame' }, desc: 'Seine Schwanzflamme zeigt seine Laune an.' }),
  sp({ id: 'pyrofang', name: 'Pyrofang', types: ['flame'], base: { hp: 68, atk: 82, def: 62, spd: 80 }, moves: [[1, 'ember'], [1, 'flamewheel'], [14, 'dance'], [20, 'inferno'], [22, 'slam']], catchRate: 40, xp: 155, look: { arch: 'quad', c1: 0xe0422a, c2: 0xffc04d, c3: 0x2d2020, scale: 1.4, ears: 'point', tail: 'flame', crest: 'horn' }, desc: 'Ein stolzer Feuerläufer. Wo er rennt, blühen Funken auf.' }),
  sp({ id: 'plipp', name: 'Plipp', types: ['aqua'], base: { hp: 50, atk: 48, def: 50, spd: 42 }, moves: [[1, 'tackle'], [1, 'bubble'], [5, 'harden'], [10, 'jet'], [14, 'heal']], evolve: { to: 'tsunari', lv: 16 }, catchRate: 120, xp: 63, look: { arch: 'blob', c1: 0x4fb4ff, c2: 0xdff6ff, scale: 0.9, ears: 'fin' }, desc: 'Es hüpft fröhlich durch Pfützen und Bäche.' }),
  sp({ id: 'tsunari', name: 'Tsunari', types: ['aqua'], base: { hp: 75, atk: 70, def: 78, spd: 56 }, moves: [[1, 'bubble'], [1, 'jet'], [10, 'harden'], [18, 'tidal'], [22, 'slam']], catchRate: 45, xp: 152, look: { arch: 'quad', c1: 0x2c7fe0, c2: 0xbfe8ff, c3: 0x1f5aa8, scale: 1.4, ears: 'fin', shell: true, tail: 'fish' }, desc: 'Sein Panzer fängt Regenwasser und lässt es als Strahl frei.' }),
  sp({ id: 'zappi', name: 'Zappi', types: ['spark'], base: { hp: 38, atk: 50, def: 36, spd: 78 }, moves: [[1, 'tackle'], [1, 'zap'], [6, 'growl'], [12, 'thunderfang'], [18, 'bolt']], catchRate: 140, xp: 58, look: { arch: 'quad', c1: 0xffd93b, c2: 0xffffff, scale: 0.75, ears: 'long', tail: 'zig', cheeks: 0xff4a3a }, desc: 'Bei Gewitter knistert sein Fell.' }),
  sp({ id: 'fluffoo', name: 'Fluffoo', types: ['gale'], base: { hp: 44, atk: 42, def: 40, spd: 70 }, moves: [[1, 'gust'], [1, 'tackle'], [7, 'dance'], [12, 'wing']], catchRate: 150, xp: 55, look: { arch: 'bird', c1: 0xf2f7ff, c2: 0x9ed0ff, c3: 0xffc04d, scale: 0.8, wings: true }, desc: 'Ein Wolken-Vogel. Er schläft in warmen Aufwinden.' }),
  sp({ id: 'pebblo', name: 'Pebblo', types: ['stone'], base: { hp: 55, atk: 62, def: 80, spd: 28 }, moves: [[1, 'tackle'], [1, 'pebble'], [6, 'harden'], [13, 'slide'], [18, 'slam']], catchRate: 100, xp: 66, look: { arch: 'blob', c1: 0x9a8f86, c2: 0x6d655f, scale: 1.0, crest: 'spikes' }, desc: 'Ein Felsbrocken mit Gesicht. Sehr geduldig.' }),
  sp({ id: 'frostel', name: 'Frostel', types: ['frost'], base: { hp: 52, atk: 56, def: 50, spd: 60 }, moves: [[1, 'tackle'], [1, 'frostbreath'], [8, 'growl'], [15, 'icicle']], catchRate: 80, xp: 80, look: { arch: 'quad', c1: 0xe6f6ff, c2: 0x6fc0ff, scale: 1.0, ears: 'point', tail: 'puff', crest: 'spikes' }, desc: 'Sein Atem lässt Wasserdampf zu Kristallen gefrieren.' }),
  sp({ id: 'dustle', name: 'Dustle', types: ['dust'], base: { hp: 48, atk: 54, def: 44, spd: 66 }, moves: [[1, 'tackle'], [1, 'sandblast'], [7, 'growl'], [14, 'dustbite']], catchRate: 110, xp: 64, look: { arch: 'quad', c1: 0xe8c27a, c2: 0xfff0cf, scale: 0.85, ears: 'long', tail: 'puff' }, desc: 'Ein Wüstenfuchs mit riesigen Ohren.' }),
  sp({ id: 'koiko', name: 'Koiko', types: ['aqua'], base: { hp: 40, atk: 46, def: 40, spd: 60 }, moves: [[1, 'tackle'], [1, 'bubble'], [8, 'jet'], [16, 'tidal']], catchRate: 160, xp: 56, look: { arch: 'fish', c1: 0xff7a4d, c2: 0xffffff, c3: 0x2b2b2b, scale: 0.8, tail: 'fish' }, desc: 'Ein Koi, der gern in klaren Seen schwimmt.' }),
  sp({ id: 'magmo', name: 'Magmo', types: ['flame', 'stone'], base: { hp: 60, atk: 70, def: 72, spd: 34 }, moves: [[1, 'ember'], [1, 'pebble'], [8, 'harden'], [15, 'flamewheel'], [20, 'inferno']], catchRate: 60, xp: 110, look: { arch: 'blob', c1: 0x4a3a3a, c2: 0xff5a1a, scale: 1.15, crest: 'horn', glow: 0xff5a1a }, desc: 'Lava glüht durch Risse in seiner Haut.' }),
  sp({ id: 'kamimi', name: 'Kamimi', types: ['aqua', 'stone'], base: { hp: 58, atk: 50, def: 84, spd: 30 }, moves: [[1, 'tackle'], [1, 'bubble'], [5, 'harden'], [12, 'pebble'], [17, 'jet']], catchRate: 90, xp: 70, look: { arch: 'quad', c1: 0x5fc8a0, c2: 0x2f8f78, c3: 0xe9d9a8, scale: 0.9, shell: true, ears: 'round' }, desc: 'Eine Küstenschildkröte mit Muschelpanzer.' }),
  sp({ id: 'tanuko', name: 'Tanuko', types: ['flora', 'normal'], base: { hp: 58, atk: 52, def: 55, spd: 44 }, moves: [[1, 'tackle'], [1, 'vine'], [6, 'dance'], [12, 'slam'], [17, 'heal']], catchRate: 110, xp: 66, look: { arch: 'quad', c1: 0xa98a6a, c2: 0xf1e3c8, c3: 0x4a3a2a, scale: 0.95, ears: 'round', tail: 'puff', crest: 'leaf' }, desc: 'Er trägt ein Blatt auf dem Kopf und liebt Streiche.' }),
  sp({ id: 'bunnimo', name: 'Bunnimo', types: ['normal'], base: { hp: 42, atk: 40, def: 38, spd: 72 }, moves: [[1, 'tackle'], [1, 'gust'], [5, 'growl'], [10, 'dance'], [15, 'wing']], catchRate: 160, xp: 52, look: { arch: 'quad', c1: 0xfff0f5, c2: 0xff9ac8, scale: 0.7, ears: 'long', tail: 'puff' }, desc: 'Ein flauschiger Hase. Er hoppelt vor Freude.' }),
].map(([k, v]) => [k, v] as [string, Species]));

export const SPAWNS: Record<number, [string, number][]> = {
  [Biome.Meadow]: [['bunnimo', 4], ['fluffoo', 3], ['zappi', 2], ['sprouli', 2], ['tanuko', 1]],
  [Biome.Forest]: [['tanuko', 4], ['sprouli', 3], ['bunnimo', 2], ['zappi', 1]],
  [Biome.Mountain]: [['pebblo', 3], ['frostel', 3], ['fluffoo', 2]],
  [Biome.Canyon]: [['pebblo', 4], ['dustle', 3], ['embrix', 1]],
  [Biome.Desert]: [['dustle', 5], ['embrix', 1], ['pebblo', 1]],
  [Biome.Volcano]: [['magmo', 4], ['embrix', 2], ['pebblo', 2]],
  [Biome.Beach]: [['kamimi', 3], ['fluffoo', 2], ['plipp', 1]],
};
export const WATER_SPAWNS: [string, number][] = [['koiko', 4], ['plipp', 3], ['kamimi', 1]];
export const LEVEL_BY_BIOME: Record<number, [number, number]> = {
  [Biome.Meadow]: [2, 6], [Biome.Forest]: [4, 9], [Biome.Mountain]: [9, 15], [Biome.Canyon]: [10, 15],
  [Biome.Desert]: [10, 15], [Biome.Volcano]: [14, 20], [Biome.Beach]: [4, 9], [Biome.Lake]: [3, 8], [Biome.Sea]: [5, 10],
};

// ------------------------------------------------------------------ creatures
export interface Creature {
  uid: string; sp: string; nick?: string; lv: number; xp: number; hp: number;
  moves: { id: string; pp: number }[];
}
let UID = Date.now();
export const maxHp = (c: Creature) => Math.floor((SPECIES[c.sp].base.hp * 2 * c.lv) / 100) + c.lv + 10;
export const stat = (c: Creature, k: 'atk' | 'def' | 'spd') => Math.floor((SPECIES[c.sp].base[k] * 2 * c.lv) / 100) + 5;
export const xpFor = (lv: number) => Math.floor(lv ** 3 * 0.8);
export const nameOf = (c: Creature) => c.nick || SPECIES[c.sp].name;
export function learnset(spId: string, lv: number) {
  const list = SPECIES[spId].moves.filter(([l]) => l <= lv).map(([, m]) => m);
  const uniq = [...new Set(list)];
  return uniq.slice(-4);
}
export function createCreature(spId: string, lv: number): Creature {
  const c: Creature = { uid: 'c' + (UID++).toString(36), sp: spId, lv, xp: xpFor(lv), hp: 1, moves: learnset(spId, lv).map(id => ({ id, pp: MOVES[id].pp })) };
  c.hp = maxHp(c);
  return c;
}
export function pickWeighted<T>(list: [T, number][], r: number): T {
  const sum = list.reduce((a, [, w]) => a + w, 0);
  let x = r * sum;
  for (const [v, w] of list) { x -= w; if (x <= 0) return v; }
  return list[list.length - 1][0];
}
