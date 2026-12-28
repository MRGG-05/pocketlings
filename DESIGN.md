# DESIGN.md – Designsystem von Pocketlings

## Leitbild

Freundlich, gemütlich, klar. Kräftige Farben, dicke Linien, runde Formen. Die Welt wirkt wie eine kleine Miniatur mit weichem Licht und warmen Farben.

## Farben

### Welt

| Element | Farbe (Hex) |
|---|---|
| Wiese | `#7fd44a` |
| Wald (Boden) | `#2f8f3e` |
| Gebirge (Fels) | `#8e9199` |
| Schnee | `#f7fbff` |
| Rote Schlucht | `#dd6f3a` |
| Wüste | `#f3c96e` |
| Vulkan (Basalt) | `#4b3f47` |
| Strand | `#f7e4a6` |
| Ufer / Schlamm | `#8a7452` |
| Wasser | `#2a9bd4` |
| Meeresgrund | `#1d6f93` |
| Himmel Zenit (Tag) | `#2f78d6` |
| Himmel Horizont (Tag) | `#bfe3fb` |
| Abenddämmerung | `#3d3f86` / `#ffb27a` |
| Nacht | `#050b22` / `#1b2a55` |

### Jahreszeiten

| Jahreszeit | Boden (Tönung) | Kronen |
|---|---|---|
| Frühling | warmes Grün, leicht heller | Hellgrün mit Blütenton `#9be36b` |
| Sommer | neutral | Ausgangsgrün |
| Herbst | warmer, leicht gelb-oranger Ton | Orange `#ec7a2c` und Rot `#d9472b` |
| Winter | heller, kühler Ton | Frost `#e9f3fb` |

### Kreaturen

Jede Kreatur hat eine Körperfarbe und eine Akzentfarbe (Bauch). Typfarben:

| Typ | Farbe |
|---|---|
| Feuer | `#ff7a2f` |
| Wasser | `#2fa8ff` |
| Pflanze | `#52c25a` |
| Stein | `#b08a5a` |
| Elektro | `#ffd23f` |
| Eis | `#7fe3ff` |
| Geist | `#9b6bff` |

### Oberfläche (UI)

| Rolle | Klasse / Farbe |
|---|---|
| Karten, Panels | `bg-white/90` bis `bg-white/95`, `ring-2 ring-slate-900/10` |
| Akzent | `emerald-500` / `emerald-600` |
| Gefahr / Niederlage | `rose-500` / `rose-600` |
| Info-Badge (Renderer) | `bg-slate-900/85`, Text weiß |
| Kampfhintergrund | `from-sky-300/90 via-emerald-200/90 to-emerald-400/90` |
| Aktionsfläche Kampf | `bg-slate-900/90` mit weißem Text |

## Typografie

- Systemschrift (Tailwind-Standard, sans-serif).
- Überschriften in `font-black` oder `font-extrabold`. Kleine Labels in Großbuchstaben mit `tracking-widest`.
- Textgrößen: Titel `text-lg`, Fließtext `text-sm`, Hinweise `text-xs`.

## Form und Linie

- Panels: `rounded-2xl`, Schatten `shadow-lg` bis `shadow-2xl`, Ring `ring-2`.
- Buttons: `rounded-xl`, klare Hover-Zustände, deaktiviert mit `opacity-40`.
- Kreaturen-Sprites: runde Körper (`rounded-[46%]`), dunkle Konturen (`ring-[3px] ring-slate-900`), zwei Augen mit Glanzpunkt, heller Bauch.

## 3D-Stil

- Stilisierte Geometrie mit flacher Schattierung bei Bäumen (`flatShading`).
- ACES-Filmic-Tonemapping, HDR-artige Reflexionen über eine generierte Studioumgebung.
- Nebel (`FogExp2`) passt sich dem Horizont an.
- Trainer: blaue Mütze, rotes Shirt, dunkle Hose. Gesicht zeigt in Blickrichtung.

## Layout

- Kopfzeile links: Ortsname, Uhrzeit, Jahreszeit, Wetter. Rechts: Renderer-Badge und Buttons.
- Fußzeile links: Steuerung und Inventar.
- Umwelt- und Grafikpanel rechts unter der Kopfzeile.
- Team-Panel links unter der Kopfzeile.
- Kampfbildschirm: Vollflächig, Gegner oben rechts, eigenes Pocketling unten links, Log und Aktionen unten.

## Bewegung und Feedback

- Sanfte Kamera-Interpolation der Höhe, Trainer dreht sich zur Laufrichtung.
- HP-Balken wechseln Farbe: grün (über 50 %), gelb (über 20 %), rot (darunter).
- Wetter, Tageszeit und Jahreszeit werden sofort sichtbar: Regenstreifen, Schneeflocken, Wolkenschatten, Fensterlicht bei Nacht.
