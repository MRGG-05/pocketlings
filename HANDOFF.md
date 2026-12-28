# Handoff

## Stand (Session 1)
Spielbare Version auf Branch `arena_dev_claude-7f3k`. Recovery-Log: `STATE.md`. Nächste Schritte: `TODO.md`.

## Vorhanden
- Offene Insel 1600 × 1600 m: Wiesen, Wald, Gebirge, Canyon, Wüste, Vulkan, Fluss, See, Meer, 7 Siedlungen/Lager, Leuchtturm.
- Tag/Nacht, 4 Jahreszeiten, Sonne/Wolken/Regen/Nebel, Nässe und Pfützen.
- 17 Pocketlings, 4 Arenen, 3 Trainer, Fangen, Entwicklung, Laden, Heilen, Pocketdex, Karte mit Schnellreise, Speichern.
- WebGPU mit WebGL2-Fallback; GTAO, SSR (Ultra), Planar-Wasserspiegelung, Höhennebel, God Rays, Bloom, Tiefenschärfe, Konturen, SMAA/FXAA.

## Technik
- Stack: React 19, Vite (Single-File), Tailwind 4, three 0.188 (`three/webgpu` + TSL).
- Höhenfeld: einmal auf 801² gebacken; Physik, Terrain, Gras-Shader und Minimap nutzen dieselben Daten.
- Terrain: 256 Chunks, 3 LOD-Stufen, Splat-Material mit Parallax, Höhen-Blending, triplanarem Fels.
- Gras: vollständig im Vertex-Shader, folgt der Figur.
- Texturen: prozedural (512/1024/2048), keine externen Assets.
- Licht: Himmels-Shader → PMREM (bildbasiert, HDR), eine Sonnen-/Mond-Schattenkarte.

## Prüfungen dieser Session
- `tsc`, Build, `smoke.mjs` (WebGL2) und `flows.mjs`: bestanden.
- WebGPU mit Presets Mittel/Hoch/Ultra: ohne Konsolenfehler, Screenshots gesichtet.
- **Nicht geprüft:** echte GPU/FPS, Ton, echtes Touch-Gerät, Firefox/Safari.

## Ehrliche Abweichungen vom Auftrag
| Wunsch | Umsetzung |
|---|---|
| Tessellation | LOD-Chunks mit hoher Netzdichte + Mikro-Verschiebung an Felsen |
| Raytracing-GI | Himmels-Umgebungslicht + GTAO |
| Contact Shadows | über GTAO und Schattenkarte, kein eigener Pass |
| HDRIs | prozeduraler HDR-Himmel statt Fotodateien |
| Physikalische Belichtung | Tonemapping + sanfte Anpassung an die Tageszeit |

## Fallstricke
- Toon-Materialien schreiben Rauheit 0 in den G-Buffer; SSR blendet Werte < 0,015 aus.
- `maskNode` im Vegetationsmaterial blendet Laub zwischen Kamera und Figur aus (`U.seeTarget`).
- Brücken entstehen automatisch an Weg-Fluss-Kreuzungen (Halblänge 26 m). Wegknicke müssen weiter als 26 m entfernt liegen.
- Headless-WebGPU ist mit SwiftShader sehr langsam (≈ 45 s pro Screenshot).
