# TODO.md – Offene Schritte und Vorschläge

Sortiert nach Priorität. Punkte mit (V) sind Verbesserungsvorschläge.

## Offen: Prüfung und Stabilität

1. Im Browser testen (WebGPU und WebGL 2): Start, Bewegung, Kampf, Speichern, Neustart. Der aktuelle Stand ist nur per Typecheck und Build geprüft.
2. Unit-Tests für `src/game/battle.ts` (Schaden, Fangen, XP, Wechsel, Niederlage) mit `node:test` oder Vitest hinzufügen.
3. Tests für `src/game/saveValidation.ts` (gültige und ungültige Payloads).
4. Lasttest des Speicher-Endpunkts und Prüfung der Autosave-Frequenz.

## Offen: Grafik (aus dem Auftrag, noch nicht umgesetzt)

5. Echte PBR-Texturen (Albedo, Normal, Roughness) für Gras, Fels, Sand und Schnee statt prozeduralem Pixelrauschen.
6. Parallax- und Bump-Mapping mit echten Höhendaten.
7. Pfützen mit lokaler Spiegelung und Screen-Space-Reflexionen (SSR) auf nassem Boden.
8. God Rays (Lichtstrahlen) bei tiefer Sonne durch Wolkenlücken.
9. Volumetrischer Nebel oder Dunst mit Tiefenabhängigkeit.
10. Ambient Occlusion (SSAO oder GTAO) und Kontaktschatten.
11. Post-Processing: Bloom, Filmkorn, Farbkorrektur (über `three/examples/jsm` oder TSL-Nodes).
12. Kaskadierte Schattenkarten (CSM) für größere Sichtweite.
13. Vegetation mit Wind-Animation (Vertex-Shader oder CPU-Rotation).
14. Wellen auf dem Meer mit Normal-Scroll.
15. Raytracing oder GI, wo verfügbar (aktuell nicht umgesetzt).
16. Vertex- und Materialmischung auf dem Terrain über Übergänge hinaus (z. B. Splatmaps).

## Offen: Spielinhalt

17. Entwicklung der Kreaturen: Level-basierte Entwicklung zu einer zweiten Form.
18. Mehr Kreaturen (aktuell 11) und Fähigkeiten.
19. Händler in Harbor Bay (Tränke und Bälle kaufen) mit Münzen.
20. NPC-Dialoge und eine erste Hauptquest (z. B. Leuchtturm reparieren).
21. Sichtbare 3D-Modelle der wilden Kreaturen im Gras, statt nur Kampfbildschirm.
22. Pocketlings in der Box verwalten (Austausch mit dem Team).
23. Musik und Umgebungsgeräusche (Vogel, Regen, Meer, Wind) je nach Biom und Wetter.

## Offen: Technik

24. Mobile Steuerung (Touch-Joystick, Pinch-Zoom).
25. Benutzerkonten (Login) statt Browser-Profil-ID. Mehrere Spielstände pro Konto.
26. Speicherung der Umgebungszeit und des Wetters im Spielstand.
27. Lazy-Loading der Welt nach Chunks, wenn die Karte größer wird.
28. Ladebalken für die Erzeugung der Welt (Terrain, Gras, Props).

## Verbesserungsvorschläge (V)

- (V) Minimap mit Biomen und Landmarken.
- (V) Schnellreise zwischen Dörfern (nach dem ersten Besuch).
- (V) Kampfanimationen (Stoß, Partikel, Kamera-Shake).
- (V) Einstellung für Tastenbelegung und Schriftgröße.
- (V) Eine einfache Anleitung beim ersten Start.
