# TODO

## Als Nächstes (nach Nutzen sortiert)

1. [ ] Auf echter GPU spielen und FPS je Qualitätsstufe messen (bisher nur SwiftShader).
2. [ ] Sound: Umgebung, Regen, Kampfgeräusche, Musik (WebAudio).
3. [ ] Entwicklungen der Starter auf Level 16.
4. [ ] Kampfeffekte je Typ (Flammen, Wasser, Blitz) und Statuszustände.
5. [ ] Quests mit NPCs, Innenräume der Häuser.

## Grafik

- [ ] Geometrie-LOD je Chunk statt fester Auflösung.
- [ ] Fotografische PBR-Texturen (KTX2) und HDRI-Dateien als Option.
- [ ] TRAA für ruhigeres Gras; SSGI dann mit zeitlicher Filterung.
- [ ] Wasserkaustiken, Wasserfälle am Gebirge.
- [ ] Gras aus der Wasserspiegelung ausschließen (spart Dreiecke).
- [ ] Weichere Schatten in der Ferne (kaskadierte Schatten).

## Technik

- [ ] Weltaufbau in einen Web Worker verlegen (blockiert beim Laden kurz).
- [ ] Unit-Tests für `logic/battle.ts` und `save.ts`.
- [ ] Spielstand-Code zum Übertragen auf andere Geräte.
- [ ] Kamera: Ausweichen vor Gebäuden und Baumkronen.
- [ ] `npm audit` prüfen (14 Meldungen nach Installation von three: 13 mittel, 1 kritisch; Herkunft ungeprüft).

## Bekannte Grenzen

- Kein Hardware-Tessellation (WebGPU/WebGL 2 bieten sie nicht). Stattdessen dichtes Mesh.
- Kein Raytracing. Indirektes Licht über SSGI (Ultra).
- Screen Space Reflections nur auf Pfützen und Fenstern; Wasser nutzt planare Spiegelung.
- Debug-Parameter (`?autostart=1…`) sind auch im Produktions-Build aktiv.
