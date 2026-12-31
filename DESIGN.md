# DESIGN.md – Design-Schema

Dieses Dokument beschreibt Stil, Farben und Grafikstufen so, wie sie im Code umgesetzt sind.
Quellen: `src/app/globals.css`, `src/components/ui/`, `src/game/core/settings.ts`,
`src/game/world/`.

## 1. Stil

- **Look:** Anime-Stil, freundlich und gemütlich. Kräftige Farben, klare Linien.
- **Welt:** Region Hanami mit Wiesen, Wäldern, Seen, Meer, Wüste, Canyon, Vulkan, Bergen,
  Dörfern und dem Leuchtturm am Möwenkap.
- **Klima:** mild, wechselnd bewölkt bis sonnig, teils Regen oder Nebel.
- **Jahreszeiten:** Frühling, Sommer, Herbst, Winter. Sie ändern Gras-Farbton, Blumen und Wetterwahrscheinlichkeiten
  (`src/game/world/environment.ts`).

## 2. Wetter

| Wetter | Wirkung |
|---|---|
| Sonnig / Heiter | wenig Wolken, warmes Licht |
| Bewölkt | mehr Wolken, gedämpftes Licht |
| Regen / Gewitter | Regenstreifen (`particles.ts`), Nässe auf Oberflächen, Blitz |
| Neblig | starker Nebel |
| Schnee (Winter) | Schneefall |

Nässe und Pfützen erscheinen nur bei Regen (`terrain.ts`, `U.wetness`).

## 3. Farben und UI-Kit (aus `src/app/globals.css`)

Die Oberfläche ist ein **Anime-UI-Kit**: cremige Panels mit dickem dunklem Rahmen und harten
Schatten. Kein Glasmorphismus in diesem Projekt.

| Rolle | Wert | Verwendung |
|---|---|---|
| Tinte (Rahmen, Text) | `#1e1b4b` (`--ink`) | Rahmen 3–4 px, Schrift, harte Schatten |
| Panel-Hintergrund | `#fffaf0` (`--panel-bg`) | Dialoge, Menüs |
| Innenlicht | `#ffffff` (inset) | heller Innenrand der Panels |
| Schrift | Fredoka, Nunito (`--font-display`, `--font-sans`) | Titel und Fließtext |
| Akzente in der Welt/UI | `#be123c`, `#e11d48` (Rot), `#38bdf8` (Himmelblau), `#facc15` (Gelb), `#818cf8` (Indigo) | Hinweise, Typen, Effekte |

Schatten sind bewusst hart: `0 4px 0 rgba(30, 27, 75, 0.18)` bzw. `0 8px 0 rgba(30, 27, 75, 0.35)`.

## 4. Grafikstufen

Stufen: `low`, `medium`, `high`, `ultra`, `custom` (`settings.ts`). Jede Stufe setzt
Renderauflösung, Schattenqualität, Nachbearbeitung und Texturqualität. Eigene Einstellungen
ändern die Stufe auf `custom`.

| Option | Beschreibung |
|---|---|
| Renderer | WebGPU, mit WebGL2-Rückfall (`forceWebGL` für Test) |
| Schatten | aus / niedrig / hoch / ultra, Kontaktschatten |
| Ambient Occlusion (GTAO) | an/aus |
| Screen-Space-Reflexionen | an/aus |
| God Rays, volumetrischer Nebel | an/aus |
| Bloom | an/aus (Standard: an; `low` aus, `medium` an) |
| Kantenglättung | aus / FXAA / SMAA |
| Texturen | 512 / 1024 / 2048 px, anisotrop 1–16× |
| Parallax-Mapping | an/aus |
| Gras-Dichte, Detail-Distanz, Partikel | Schieberegler |
| Tone Mapping | ACES / AgX / Neutral, Belichtung, Sättigung |

## 5. Figuren & Welt

- Figuren und Pocketlings sind prozedural aufgebaut (`creatures/rig.ts`, `models.ts`).
- Alle Texturen entstehen im Code (`world/textures.ts`), außer dem Icon `src/app/icon.svg`.
- Fehlt ein Bild (z. B. `/images/keyart.jpg`), bleibt der Hintergrund einfarbig (siehe `TODO.md`).
