# TODO.md – Offene Schritte und Auftragsabgleich

## A. Sofort (vor neuer Funktion)

1. **Manueller Browser-Test der Speicher-Logik** (BLOCKED in dieser Sandbox).
   Prüfen: neues Spiel → speichern → neu laden → „Weiterspielen“; Platz löschen →
   „Weiterspielen“ darf den Stand nicht mehr zeigen; kaputte Sicherung im `localStorage`
   (z. B. `pocketlings.backup.v1.1` mit `{}`) → Spiel startet ohne weißen Bildschirm.
2. **Echte Datenbank testen:** PostgreSQL starten, `DATABASE_URL` setzen, `/api/health` → 200.

## B. Audit-Funde der Basis (Reihenfolge = Empfehlung)

Quelle: `docs/state-archive/STATE-audit-arena_dev.md` und Original-`HANDOFF.md` der Basis.

- **5. Save-Validierung verschärfen** (`src/lib/save-validation.ts`): Attacken-IDs gegen `MOVES`,
  Level ≤ `MAX_LEVEL` (60), Duplikate in `caught`/`seen`, Koordinaten begrenzen.
- **6. Große Spielstände:** `keepalive` in `saves.ts` nur bei kleinen Daten nutzen (64-KB-Grenze).
- **7. Slot-Race im Neues-Spiel-Dialog** (`screens.tsx`): Absenden sperren, bis die Liste geladen ist.
- **8. Lint** – erledigt (Schritte 2A/2B).
- **9. Kampf:** Gegner-PP, Fluchtchance, doppelter Siegel-Ton (`logic/battle.ts`, `battle.tsx`).
- **10. Touch-Joystick** beim Abbauen zurücksetzen (`touch.tsx`).
- **11. `refreshSaves`** behält die Liste bei Fehler (`engine.ts`, setzt sie aktuell auf `[]`).

## C. Nice to have (Basis-Funde 12–19)

- Quest-Texte, NPC-Marker, Modal mit Escape-Taste, Audio-Feinschliff.
- Grafik-Regler: `applySettings` nur bei Welt-Werten neu aufbauen (`settings.tsx`, `engine.ts`).
- API: DELETE meldet ok, auch wenn nichts gelöscht wurde (`api/saves/[id]/route.ts`).
- Evolutionen nach dem Laden prüfen (`continueGame` → `checkEvolutions`).
- Titelbild `/images/keyart.jpg` ergänzen oder den `<img>`-Aufruf entfernen (`screens.tsx`).

## D. Auftragsabgleich „Pocketings im Pokémon-Stil“

Stand: Viele Punkte sind im Code bereits vorhanden. Diese Liste ist ehrlich: „vorhanden“ heißt
im Code gefunden, nicht im Spiel geprüft.

| Auftragspunkt | Stand | Fundort |
|---|---|---|
| Wiesen, Wälder, Berge, Canyon, Wüste, Vulkan, Seen, Meer | vorhanden (12 Biome) | `world/layout.ts`, `terrain.ts` |
| Dörfer und Städte, Leuchtturm | vorhanden | `world/structures.ts`, `layout.ts` (Möwenkap) |
| Dynamisches Wetter, Jahreszeiten | vorhanden | `world/environment.ts` |
| Regen, Gewitter, Nebel, Schnee | vorhanden | `environment.ts`, `particles.ts` |
| Wasser, Spiegelung | vorhanden | `world/water.ts` |
| Ambient Occlusion, SSR, God Rays, volumetrischer Nebel | vorhanden, schaltbar | `core/postfx.ts`, `settings.ts` |
| Parallax-Mapping, Anisotropie, Bump | vorhanden, schaltbar | `settings.ts`, `world/textures.ts` |
| Pfützen, Nässe bei Regen | vorhanden | `terrain.ts` (`U.wetness`) |
| Kontaktschatten, dynamische Schatten | vorhanden | `settings.ts`, `environment.ts` |
| Tone Mapping, Belichtung | vorhanden (ACES/AgX/Neutral) | `settings.ts` |
| Grafik-Stufen | vorhanden (low–ultra, custom) | `settings.ts` |
| **Ray-Tracing / echte GI** | Schalter `gi` vorhanden, Standard aus; Wirkung nicht geprüft | `settings.ts` |
| **HDRI-Umgebung** | nicht geprüft; Umgebung wird prozedural erzeugt | `world/sky.ts` (`createEnvScene`) |
| **Hardware-Tessellation / High-Poly** | nicht umgesetzt (nicht geprüft) | – |
| **Kantenglättung/Bloom-Feinschliff** | Schalter vorhanden; Feinabstimmung offen | `settings.ts` |
| **Benutzerdefinierte Vertex-/Material-Mischung** | nicht geprüft | `world/terrain.ts` |
| Erweiterte Grafik-Einstellungen | vorhanden (siehe DESIGN.md) | `components/ui/settings.tsx` |

**Nächste Schritte für den Auftrag (klein, prüfbar):**
1. HDRI-Quelle prüfen und ggf. über `PMREMGenerator` laden (Fallback: prozedural).
2. Tessellation: nur prüfen, ob Three.js in WebGPU dafür einen sicheren Weg bietet; bei
   Unsicherheit als Denkaufgabe offen lassen.
3. Grafik-Vorgaben in `DESIGN.md` gegen die Presets abgleichen.

## E. Verbesserungsvorschläge

- Automatisierte Tests für `saves.ts` (lokale Sicherung) und `save-validation.ts` (Unit-Tests mit Vitest).
- Ein kleiner Test-Modus, der Wetter und Jahreszeit fix setzt (für Screenshots).
- Spielstand-Export als Datei (Download/Upload) als Ersatz ohne Datenbank.
