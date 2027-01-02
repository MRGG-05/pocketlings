// Regression tests for the local/server save logic (HANDOFF findings 2–4).
// Run with: npm test
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { applyImport, buildSaveFile, markSynced, mergeSaves, parseSaveFile, planImport, readBackup, readBackups, removeBackup, writeBackup } from "@/game/core/saves";
import { MOVES } from "@/game/data/moves";
import { SPECIES } from "@/game/data/species";
import type { SaveData, SaveSummary } from "@/game/types";
import { parseSaveData } from "@/lib/save-validation";

const store = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
  },
});
beforeEach(() => store.clear());

const speciesId = Object.keys(SPECIES)[0];
const moveId = Object.keys(MOVES)[0];

const save = (playerName: string, extra: Partial<SaveData> = {}): SaveData => ({
  version: 1,
  playerName,
  appearance: { hair: "#000000", jacket: "#000000", cap: "#000000", skin: "#000000" },
  position: { x: 0, z: 0, yaw: 0 },
  team: [{ uid: "a", species: speciesId, level: 5, xp: 0, hp: 10, moves: [{ id: moveId, pp: 5 }], status: null, shiny: false }],
  box: [],
  inventory: {},
  money: 100,
  seen: [],
  caught: [],
  badges: [],
  defeated: [],
  flags: {},
  visited: [],
  collected: [],
  world: { time: 9, day: 1, season: "spring" },
  respawn: { x: 0, z: 0 },
  playSeconds: 60,
  ...extra,
});

const serverEntry = (slot: number, updatedAt: string): SaveSummary => ({
  id: `server-${slot}`,
  slot,
  playerName: "Server",
  badges: 0,
  dexCaught: 0,
  playSeconds: 1,
  updatedAt,
});

test("every slot keeps its own backup", () => {
  writeBackup(1, save("Eins"));
  writeBackup(2, save("Zwei"));
  assert.equal(readBackup(1)?.data.playerName, "Eins");
  assert.equal(readBackup(2)?.data.playerName, "Zwei");
});

test("removing a slot removes only that backup", () => {
  writeBackup(1, save("Eins"));
  writeBackup(2, save("Zwei"));
  removeBackup(1);
  assert.equal(readBackup(1), null);
  assert.equal(readBackup(2)?.data.playerName, "Zwei");
  assert.deepEqual(mergeSaves([], readBackups().backups).map((s) => s.slot), [2]);
});

test("the old shared backup moves to its slot", () => {
  store.set("pocketlings.backup.v1", JSON.stringify({ slot: 3, savedAt: "2026-01-01T00:00:00.000Z", data: save("Alt") }));
  assert.equal(readBackup(3)?.data.playerName, "Alt");
  assert.equal(store.has("pocketlings.backup.v1"), false);
});

test("broken backups are set aside, not loaded", () => {
  const unknownMove = save("Kaputt", { team: [{ uid: "a", species: speciesId, level: 5, xp: 0, hp: 1, moves: [{ id: "nope", pp: 1 }], status: null, shiny: false }] });
  store.set("pocketlings.backup.v1.1", "{not json");
  store.set("pocketlings.backup.v1.2", JSON.stringify({ slot: 2, savedAt: "x", data: unknownMove }));
  const result = readBackups();
  assert.equal(result.backups.length, 0);
  assert.deepEqual(result.broken, ["Platz 1", "Platz 2"]);
  assert.equal(store.get("pocketlings.backup.broken.1"), "{not json");
  assert.deepEqual(readBackups().broken, []);
});

test("unsynced progress beats the server, confirmed saves do not", () => {
  const savedAt = writeBackup(1, save("Offline"))!;
  const later = new Date(Date.now() + 60_000).toISOString();
  assert.equal(mergeSaves([serverEntry(1, later)], readBackups().backups)[0].playerName, "Offline");
  markSynced(1, savedAt);
  assert.equal(mergeSaves([serverEntry(1, later)], readBackups().backups)[0].playerName, "Server");
});

test("server entries keep their id, newest entry comes first", () => {
  writeBackup(2, save("Neu"));
  const list = mergeSaves([serverEntry(1, "2020-01-01T00:00:00.000Z"), serverEntry(2, "2019-01-01T00:00:00.000Z")], readBackups().backups);
  assert.deepEqual(list.map((s) => s.id), ["server-2", "server-1"]);
});

test("stricter validation accepts every move a species can learn", () => {
  for (const species of Object.values(SPECIES)) {
    for (const [, id] of species.learnset) assert.ok(Object.hasOwn(MOVES, id), `${species.id}: ${id}`);
  }
  assert.ok(parseSaveData(save("Start", { team: [] })));
});

test("save file: export and import round trip; newer progress is never overwritten", () => {
  const at = (d: string) => `2027-01-0${d}T10:00:00.000Z`;
  const file = buildSaveFile([{ slot: 1, savedAt: at("2"), data: save("Neu") }, { slot: 3, savedAt: at("2"), data: save("Drei") }]);
  const incoming = parseSaveFile(file)!;
  assert.deepEqual(incoming.map((s) => [s.slot, s.data.playerName]), [[1, "Neu"], [3, "Drei"]]);

  const plan = planImport(incoming, [{ slot: 1, savedAt: at("3"), data: save("Aktuell") }, { slot: 3, savedAt: at("1"), data: save("Alt") }]);
  assert.deepEqual(plan.map((p) => p.action), ["skip", "replace"]);
  assert.equal(applyImport(plan), 1);
  assert.equal(readBackup(1), null);
  assert.equal(readBackup(3)?.data.playerName, "Drei");
  assert.match(store.get("pocketlings.backup.v1.replaced.3")!, /"Alt"/);
});

test("save file: foreign or broken files are rejected", () => {
  assert.equal(parseSaveFile("kein json"), null);
  assert.equal(parseSaveFile(JSON.stringify({ app: "anderes", format: 1, slots: [] })), null);
  assert.equal(parseSaveFile(JSON.stringify({ app: "pocketlings", format: 1, slots: [{ slot: 1, savedAt: "x", data: { version: 1 } }] })), null);
  assert.equal(parseSaveFile("null"), null);
});

test("a save from before the update (single shared key) still loads", () => {
  store.set("pocketlings.backup.v1", JSON.stringify({ slot: 2, savedAt: "2026-12-31T08:00:00.000Z", data: save("Früher") }));
  assert.equal(readBackups().backups[0]?.data.playerName, "Früher");
  assert.equal(readBackup(2)?.slot, 2);
});
