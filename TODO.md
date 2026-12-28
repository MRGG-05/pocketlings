# TODO

## Zuerst prüfen
1. WebGPU auf echter Hardware ansehen (headless nicht abbildbar).
2. Bildrate auf echter GPU und auf einem Handy messen, Presets danach einstellen.
3. Balancing durchspielen (Level, Fangchance, Arena).

## Offen gegenüber dem Auftrag
| Wunsch | Stand | Nächster Schritt |
|---|---|---|
| UHD-Texturen | prozedural 1024², Ultra 2048² | CC0-4K-Texturen als KTX2 laden |
| Tessellation | LOD-Chunks bis ca. 1 m Raster (WebGPU kennt keine Tessellations-Stufe) | Compute-Displacement nahe der Kamera |
| Globale Beleuchtung / Raytracing | Himmels-Umgebungslicht + Hemisphärenlicht | `SSGINode` als Ultra-Option testen |
| HDRI | prozeduraler Himmel wird als Umgebungskarte gefiltert | optional echte HDRIs je Wetter |
| Contact Shadows | über GTAO und Schattenkarte | eigener Screen-Space-Pass |
| Schattenreichweite | 70 m um die Figur | Cascaded Shadow Maps |

## Feature-Vorschläge
- Musik und Geräusche (noch kein Ton)
- Betretbare Häuser, mehr Quests und Dialoge
- Animierte Wasserfälle, Vögel, Boote in Bewegung
- Gamepad-Unterstützung, Handy-Knopf zum Rennen
- Spielstand per Code auf andere Geräte übertragen
- Ladezeit senken: Texturen und Terrain in einem Web Worker erzeugen
- Speicher-API mit Rate-Limit absichern
