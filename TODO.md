# TODO.md – Offene Schritte & Ideen

## Hohe Priorität
- [ ] **Touch auf echten Geräten prüfen** (nur synthetische Pointer im Sandbox-Test; echte Handys/Tablets, Hochformat, Notch).
- [ ] **WebGPU-Pfad auf echter GPU prüfen** (im Sandbox-Headless nur WebGL2 testbar): GTAO/SSR/Godrays/Volumetric-Fog-Qualität und Parameter (`maxDistance`, `thickness`, Dichten) feinjustieren.
- [x] **Touch-Steuerung** (virtueller Joystick, Aktion, Rennen-Toggle, Menü, Kamera-Wischen) – Session 2, `src/ui/TouchControls.tsx`, Test `tools/touch.mjs`.
- [ ] **Gamepad-Steuerung** und Optional: Pinch-Zoom / Zwei-Finger-Kamera auf Touchgeräten.
- [ ] **Kampfkamera**: Kollision mit Bäumen/Felsen vermeiden (Kamera sitzt teils in Baumstämmen).
- [ ] **Performance**: Mesh-Merging/Impostors für ferne Bäume, GPU-Culling, Worker für Weltgenerierung (Ladezeit 5–20 s).

## Spielinhalt
- [ ] Mehr Arten (aktuell 16), weitere Entwicklungen, Nacht-/Wetter-exklusive Arten, Box-Verwaltung im Menü.
- [ ] Status-Effekte (Brand, Schlaf, Gift), Attacken-Lernen mit Auswahl, Items (Beleber, Heiltränke Stufe 2).
- [ ] Weitere Arenen/Orden (Canyon, Wüste, Gebirge), Hauptstory, Quests, Nebenfiguren mit Tageszeit-Rhythmus.
- [ ] Brücken über Flüsse, Boot/Schwimmen, Angeln, Höhlen.
- [ ] Audio (Musik pro Biom/Wetter, Kampfmusik, Pocketling-Rufe, Regen).

## Grafik
- [x] **Bild-Feinschliff (Session 2)**: Bloom-Schwelle 0,28 → 0,62 / Stärke 0,42, Grundnebel 0,0003, Display-S-Kurve, satteres Gras – siehe `STATE.md` 5B.
- [ ] Echte Tessellation/Displacement für Fels und Dächer (Parallax-Occlusion statt Offset).
- [ ] CSM (Cascaded Shadow Maps) für weite Schatten; Contact-Shadows für Figuren.
- [ ] Wolken-Schatten, volumetrische Wolken, Regen-Splashes, Nässe auch auf Gebäuden/Bäumen.
- [ ] SSGI/echtes GI (r188 bringt `SSGINode`), TAA statt FXAA, Bewegungsunschärfe.
- [ ] LUT-Colorgrading je Biom, Lens-Flare an der Sonne.
- [ ] Texturen: höhere Variation (Decals, Wegekanten), Auflösung 4K-Option mit Streaming.

## Technik
- [ ] Automatisierte Tests (Vitest für `battle.ts`/`data.ts`, Playwright-Pipeline in CI).
- [ ] Speicherstand-Versionierung/Migration; mehrere Slots.
- [ ] Barrierefreiheit: Tastatur-Navigation im Menü, Farbenblind-Modus, Textgröße.
- [ ] TypeScript-Typen für die TSL-Dateien (aktuell `@ts-nocheck`).
- [ ] Lokalisierung (EN) – alle Texte liegen verstreut in `props.ts`, `game.ts`, `data.ts`, `Screens.tsx`.
