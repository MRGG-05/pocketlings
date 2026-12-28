# DESIGN.md – Design-Schema

## Leitidee

Gemütliche asiatisch inspirierte Insel. Weiche, realistische Landschaft, darauf Figuren mit klarem Anime-Look.

| Ebene | Rendering |
|---|---|
| Landschaft, Bauten | PBR (Standard-Material), Normalmaps, IBL |
| Figuren, Pocketlings | Cel-Shading (4 Stufen), Kontur `#1d1422`, gemalte Augen |
| UI | Creme-Panels, 3 px dunkle Kontur, harter Schlagschatten |

## Farben

| Zweck | Wert |
|---|---|
| Kontur / Text dunkel | `#1d1422` |
| Panel | `#fffaf0` |
| Titelgelb / Akzent | `#ffd23f` |
| Frühling: Gras / Sakura | `#62bf3c` / `#ffaac9` |
| Sommer: Laub | `#2f8a38` |
| Herbst: Laub | `#e8742a` |
| Wasser flach / tief | `#3fe0d0` / `#0d5fae` |
| Fels / roter Fels | `#8c8a92` / `#b4472a`–`#eda45c` |

Typfarben stehen in `src/game/data/species.ts`.

## Maßstab

1 Einheit ≈ 1 m. Trainer ≈ 2 m (Chibi, großer Kopf), Pocketlings 1–1,7 m, Haus 6–8 m breit, Leuchtturm 24 m, Vulkan 92 m, Insel 840 × 840 m.

## Welt

- Norden Gebirge, Nordosten Vulkan, Osten Canyon und Wüste, Westen Wald, Süden Meer.
- Ein Wasserspiegel auf y = 0 für Meer, Seen und Fluss.
- Wege verbinden alle Orte. Brücken entstehen automatisch an Flussquerungen.

## Atmosphäre

| Größe | Werte |
|---|---|
| Wetter | Sonnig, bewölkt, Regen (Winter: Schnee) |
| Wechsel | alle 60–140 s, Regen folgt auf Bewölkung |
| Jahreszeit | je 7 min |
| Tag | 12 min für 24 h |
| Partikel | Blüten, Glühpollen, Laub, Schnee, Regen, Vulkanrauch |

## Architektur-Stil

Verputzte Wände, Holzfachwerk, geschwungene Dächer mit hochgezogenen Traufen, rote Laternen, Steinlaternen, Torii, rote Bogenbrücken.

## Pocketlings

14 eigene Arten. Große Augen, runde Grundformen, ein klares Erkennungsmerkmal (Glimmschweif, Knospe, Kapselkappe), Atem- und Laufwippen.
