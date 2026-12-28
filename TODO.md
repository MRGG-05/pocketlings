# TODO

## Zuerst (ungeprüft)
1. FPS auf echter GPU messen (getestet wurde nur SwiftShader, also Software-Rendering).
2. Ton anhören und Lautstärken abgleichen (im Headless-Test nicht prüfbar).
3. Touch-Steuerung auf echtem Gerät testen (inkl. Sprung-Knopf, fehlt noch).

## Leistung
- Terrain/Bauten: ferne LODs und Distanz-Culling für Häuser.
- Figuren: Meshes je Art cachen und instanzieren (Dorf hat die meisten Draw-Calls).
- Texturen und Höhenfeld in einem Web Worker backen (kürzerer Ladebildschirm, v. a. bei 2048).
- Code-Splitting ist wegen Single-File-Build nicht möglich (Bundle ≈ 1,3 MB, gzip ≈ 400 kB).

## Grafik
- TRAA statt SMAA (braucht Velocity-Buffer für die Shader-Animationen).
- Kaskaden-Schatten (CSMShadowNode) für weite Sicht.
- SSGI als Ultra-Option (`SSGINode` ist in three vorhanden).
- Weichere Baumkronen aus der Nähe (Blätter mit Alpha-Textur).
- Wasserfälle, Meeresbrandung.

Nicht möglich im Browser: Hardware-Tessellation, hardwarebeschleunigtes Raytracing.

## Spielideen
- Statuseffekte (Verbrennung, Schlaf, Paralyse).
- Mehr Arten und dritte Entwicklungsstufen.
- Surfen und Fliegen als Reiseart.
- Innenräume, Nebenquests, Tagesroutinen der Bewohner.
- Fotomodus, mehrere Speicherplätze, Spielstand-Export.

## Offen für den Auftraggeber
- Die Auftragsüberschrift „Podracer Rennspiel“ passt nicht zum Detailtext (Pocketlings). Soll zusätzlich ein Rennmodus kommen?
- Soll ein Pull Request gegen `arena_dev` geöffnet werden?
