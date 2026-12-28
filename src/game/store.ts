/** Minimaler externer Store zwischen Engine und React. */
export interface Dialog {
  name: string;
  lines: string[];
  index: number;
}
export interface Fighter {
  name: string;
  sp: number;
  lvl: number;
  hp: number;
  max: number;
}
export interface BattleView {
  kind: "wild" | "trainer";
  trainer?: string;
  me: Fighter;
  foe: Fighter;
  message: string;
  ready: boolean;
  forceSwitch: boolean;
}
export type Menu = null | "pause" | "team" | "bag" | "dex" | "map" | "settings" | "shop" | "starter";

export interface UIState {
  screen: "loading" | "title" | "play" | "error";
  progress: number;
  loadingText: string;
  backend: string;
  hasSave: boolean;
  prompt: string | null;
  dialog: Dialog | null;
  menu: Menu;
  battle: BattleView | null;
  toast: { text: string; id: number } | null;
  hud: { biome: string; hour: number; season: number; weather: string; fps: number; x: number; z: number; yaw: number };
  version: number;
}

export class Store {
  state: UIState = {
    screen: "loading", progress: 0, loadingText: "Starte …", backend: "", hasSave: false, prompt: null, dialog: null,
    menu: null, battle: null, toast: null,
    hud: { biome: "", hour: 9.5, season: 0, weather: "sonnig", fps: 0, x: 0, z: 0, yaw: 0 }, version: 0,
  };
  private listeners = new Set<() => void>();
  set = (patch: Partial<UIState>) => {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  };
  bump = () => this.set({ version: this.state.version + 1 });
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };
  get = () => this.state;
}
