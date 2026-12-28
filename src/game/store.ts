import { useSyncExternalStore } from 'react';
import type { TypeId, Creature } from './data';
import type { Items } from './battle';

export interface MiniMon { name: string; lv: number; hp: number; max: number; sp: string; types: TypeId[]; }
export interface BattleView {
  foe: MiniMon & { trainer?: string };
  me: MiniMon & { xp: number; moves: { name: string; type: TypeId; pp: number; maxpp: number; power: number }[] };
  text: string; menu: 'main' | 'moves' | 'bag' | 'party' | 'busy' | 'end'; trainer?: string; wild: boolean; forced: boolean;
  items: Items; party: (MiniMon & { idx: number; active: boolean })[];
}
export interface UIState {
  screen: 'loading' | 'title' | 'play';
  loading: { p: number; label: string };
  hasSave: boolean;
  hud: { location: string; hour: string; dayPart: string; season: string; weather: string; fps: number; backend: string; prompt: string | null; coins: number; party: MiniMon[]; effects: string[]; errors: string[]; pos?: number[] };
  dialog: { name: string; lines: string[]; i: number } | null;
  battle: BattleView | null;
  menu: null | 'party' | 'bag' | 'dex' | 'map' | 'calendar' | 'gfx' | 'system';
  shop: boolean; starter: boolean; toast: string | null; flash: number;
  party: Creature[]; box: Creature[]; items: Items; dex: Record<string, number>; badges: string[];
  tick: number;
}

let state: UIState = {
  screen: 'loading', loading: { p: 0, label: 'Start …' }, hasSave: false,
  hud: { location: '', hour: '', dayPart: '', season: '', weather: '', fps: 0, backend: '', prompt: null, coins: 0, party: [], effects: [], errors: [] },
  dialog: null, battle: null, menu: null, shop: false, starter: false, toast: null, flash: 0,
  party: [], box: [], items: { ball: 5, great: 0, potion: 3 }, dex: {}, badges: [], tick: 0,
};
const listeners = new Set<() => void>();
export const ui = {
  get: () => state,
  set(p: Partial<UIState>) { state = { ...state, ...p }; listeners.forEach(l => l()); },
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
};
export const useUI = () => useSyncExternalStore(ui.subscribe, ui.get);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const ref: { game: any } = { game: null };
