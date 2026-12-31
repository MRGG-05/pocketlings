# DESIGN.md – Design-Schema Pocketlings

## 1. Vision

Gemütliches, freundliches 3D-Monstersammel-Abenteuer im Anime-Stil. Kräftige Farben,
klare Linien, mildes ostasiatisches Klima (Hanami), lebendiges Wetter und Jahreszeiten.

## 2. Stil-Regeln

| Regel | Umsetzung |
|---|---|
| Klare Linien | Umriss-Hülle („inverted hull“) an Figuren und Kreaturen; feine Tuschelinien in der Welt (nur starke Tiefen-/Normalkanten, sonst wirkt Laub wie Fels) |
| Anime-Schattierung | Figuren/Kreaturen mit `MeshToonNodeMaterial` und Stufen-Gradient (`creatures/rig.ts`) |
| Welt | PBR (Farbe, Normale, Rauheit, AO, Höhe) – realistischer als die Figuren, damit sie hervorstechen |
| Sättigung | Standard 1,14 (Regler 0,8–1,45), Tone Mapping ACES (wahlweise AgX/Neutral) |
| Licht | Nie ausbrennen: God Rays gedämpft, Nebel-Vorwärtsstreuung begrenzt, Belichtung sinkt beim Blick in die Sonne |
| Maßstab | 1 Einheit ≈ 1 m. Gras 0,16–0,5 m, Häuser mehrere Meter, Figuren menschlich groß |

## 3. Farben und UI

| Zweck | Wert |
|---|---|
| Tinte (Rahmen, Text) | `#1e1b4b` |
| Panel | `#fffaf0` mit 4-px-Tintenrand, Radius 24 px |
| Primärknopf | Rot-Verlauf; Sekundär: hell mit Tintenrand |
| Schrift | Überschriften **Fredoka**, Text **Nunito** |

Element-Farben: Normal `#a8a29e`, Feuer `#f4652a`, Wasser `#2f86f6`, Pflanze `#2fb457`,
Elektro `#f2b705`, Gestein `#a0703a`, Luft `#46b9ee`, Eis `#4fd1d9`, Mystik `#a45ee5`.

Titel-/Ladebild: `src/assets/keyart.jpg` (KI-generiert, eigene Figuren, keine fremden Marken).

## 4. Welt (1280 × 1280 m)

| Ort | Mitte (x, z) | Landschaft |
|---|---|---|
| Sakurahain | 0, 62 | Dorf, Kirschblüten, Brunnen |
| Azurhafen | −60, 385 | Hafenstadt |
| Leuchtturm Möwenkap | 222, 462 | Kap am Meer |
| Spiegelsee / Fluss | −150, −130 | See, Fluss zum Meer |
| Flüsterwald | −300, 15 | Wald |
| Nebelgipfel | −60, −400 | Gebirge, Schnee |
| Glutberg / Glutschrein | 330, −330 | Vulkan, Lava |
| Goldsand | 430, 40 | Wüste mit Ruinen |
| Rotfels | 330, 285 | Canyon mit Gesteinsschichten |
| dazwischen | – | Blumenwiesen |

## 5. Atmosphäre

- **Tag:** 22 reale Minuten; Morgennebel, goldene Stunde, Sterne, Mond, Laternen.
- **Wetter:** sonnig, heiter, bewölkt, Regen, Gewitter, Nebel; Wechsel alle 90–210 s.
- **Regen nur in Regenregionen:** Wüste 8 %, Canyon/Vulkan 30 %.
- **Nässe:** dunklere, glänzende Flächen, Pfützen mit Regenringen und Spiegelungen.
- **Jahreszeiten:** jeder Spieltag eine neue (Blüte, Sommergrün, Herbstlaub, sanfter Schnee).
- **Himmel:** atmosphärische Streuung (Dunst zum Horizont, Rayleigh-Phase, Mie-Halo).

## 6. Kreaturen

26 eigene Arten (keine Pokémon-Figuren): Flammi → Lohfuchs, Blubbi → Wellaxo,
Sprossi → Florahirsch, Mümmel, Piepo, Schwingo, Voltigel, Blitzigel, Wölkli, Pilzo,
Krabbix, Quallina, Ottilo, Koikoi, Sandino, Kaktini, Kiesel, Bergolem, Flocki, Magmolch,
Irrlumi sowie die Wächter Ignaron und Nimbara. 9 Elemente.

## 7. Grafik-Pipeline

WebGPU (WebGL-2-Fallback) → Szene (PBR, Kaskadenschatten) → GTAO oder SSGI → SSR →
volumetrischer Nebel → God Rays → Tiefenschärfe → Bloom → Tuschelinien → Farbkorrektur →
Tone Mapping → FXAA/SMAA.

| Stufe | Kurz |
|---|---|
| Niedrig | 75 % Auflösung, keine SSR/AO/Volumetrik, 512-px-Texturen |
| Mittel | AO, God Rays, 1024 px |
| Hoch (Standard) | SSR, Nebel, Parallax, Feindetails, planare Wasserspiegelung |
| Ultra | SSGI, Kaskadenschatten, Tiefenschärfe, 2048 px |

## 8. Spiel-Schleife

Erkunden → wilde Pocketlings bekämpfen und fangen → Team stärken (Level, Entwicklung) →
vier Siegel-Trainer → Wächter am Glutschrein → Pocketdex vervollständigen.
