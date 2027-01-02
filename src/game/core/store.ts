"use client";

import { useSyncExternalStore } from "react";
import type { Appearance, BiomeId, ElementType, SaveSummary, Season, StatusId, WeatherId } from "../types";
import type { GameSettings } from "./settings";

export type Phase = "loading" | "title" | "play";
export type Overlay = null | "newgame" | "starter" | "menu" | "shop" | "settings" | "load";
export type MenuTab = "team" | "dex" | "bag" | "map" | "quests" | "graphics" | "game";

export interface MoveView {
  id: string;
  name: string;
  type: ElementType;
  pp: number;
  maxPp: number;
  power: number;
  accuracy: number;
  description: string;
}

export interface CreatureView {
  uid: string;
  species: string;
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  status: StatusId | null;
  xpPct: number;
  types: ElementType[];
  moves: MoveView[];
  shiny: boolean;
  stats: { atk: number; def: number; spd: number };
}

export interface FoeView {
  species: string;
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  status: StatusId | null;
  shiny: boolean;
  types: ElementType[];
}

export interface BattleView {
  trainer: string | null;
  player: CreatureView;
  foe: FoeView;
  message: string;
  mode: "wait" | "action" | "switch";
  foeParty: boolean[] | null;
  caughtBefore: boolean;
}

export interface HudState {
  location: string;
  biome: BiomeId;
  clock: string;
  day: number;
  season: Season;
  weather: WeatherId;
  prompt: string | null;
  quest: string;
  fps: number;
  drawCalls: number;
  triangles: number;
}

export interface UIState {
  phase: Phase;
  overlay: Overlay;
  menuTab: MenuTab;
  loading: { progress: number; text: string };
  error: string | null;
  backend: string;
  gpu: string;
  hud: HudState;
  dialog: { speaker: string; text: string; choices?: string[] } | null;
  battle: BattleView | null;
  team: CreatureView[];
  box: CreatureView[];
  inventory: Record<string, number>;
  money: number;
  seen: string[];
  caught: string[];
  badges: string[];
  visited: string[];
  defeated: string[];
  flags: Record<string, boolean>;
  playerName: string;
  appearance: Appearance | null;
  toasts: { id: number; text: string; tone: "info" | "good" | "warn" }[];
  settings: GameSettings | null;
  saves: SaveSummary[];
  savesReady: boolean;
  saveStatus: string;
  fade: boolean;
  evolution: { from: string; to: string } | null;
  weatherMode: WeatherId | "auto";
  seasonMode: Season | "auto";
}

let state: UIState = {
  phase: "loading",
  overlay: null,
  menuTab: "team",
  loading: { progress: 0, text: "Starte …" },
  error: null,
  backend: "",
  gpu: "",
  hud: {
    location: "",
    biome: "village",
    clock: "09:00",
    day: 1,
    season: "spring",
    weather: "partly",
    prompt: null,
    quest: "",
    fps: 0,
    drawCalls: 0,
    triangles: 0,
  },
  dialog: null,
  battle: null,
  team: [],
  box: [],
  inventory: {},
  money: 0,
  seen: [],
  caught: [],
  badges: [],
  visited: [],
  defeated: [],
  flags: {},
  playerName: "",
  appearance: null,
  toasts: [],
  settings: null,
  saves: [],
  savesReady: false,
  saveStatus: "",
  fade: false,
  evolution: null,
  weatherMode: "auto",
  seasonMode: "auto",
};

const listeners = new Set<() => void>();

export const store = {
  get: () => state,
  set(patch: Partial<UIState>) {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function useUI<T>(selector: (s: UIState) => T): T {
  return useSyncExternalStore(
    store.subscribe,
    () => selector(state),
    () => selector(state),
  );
}

let toastId = 0;
export function toast(text: string, tone: "info" | "good" | "warn" = "info", ms = 3600) {
  const id = ++toastId;
  store.set({ toasts: [...state.toasts.slice(-3), { id, text, tone }] });
  setTimeout(() => store.set({ toasts: state.toasts.filter((t) => t.id !== id) }), ms);
}
