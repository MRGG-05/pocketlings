# DESIGN.md – Design-Schema Pocketlings

## Leitbild
Freundlich, gemütlich, kräftige Farben, klare Linien: ein *Pokémon-Anime*-Look in einer 3D-Welt mit mildem, ostasiatischem Klima (Kirschblüte, Regenzeit, rote Ahornblätter, selten Schnee). Weiche, hochwertige PBR-Welt (Realismus) trifft Cel-Shading bei Figuren (Anime).

## Visuelle Sprache
| Element | Umsetzung |
|---|---|
| Figuren (Pocketlings, Trainer, NPCs) | `MeshToonNodeMaterial`, 4-stufige Gradient-Map, **Outline** per invertierter Hülle (`positionNode + normalLocal`), große Augen mit Glanzpunkt, gerundete Primitive |
| Welt | PBR (`MeshStandardNodeMaterial`), prozedurale Albedo/Normal/Rauheit-Texturen, Höhen- und Vertex-Blending |
| UI | Weiße Karten mit dicken dunkelblauen Rändern und hartem Schlagschatten, Pill-Buttons mit „3D"-Unterkante, Typ-Chips in Typfarbe |
| Touch-UI | Halbtransparenter Joystick (links unten, blauer Ring, weißer Knopf) und runde Buttons mit dunkelblauer Kontur und 3D-Unterkante: Aktion (rot), Rennen (blau/amber als Toggle), Menü (grün); Inline-SVG-Icons statt Emoji |
| Schrift | Trebuchet MS / Segoe UI (rund, freundlich), Titel mit Outline-Stroke |

### Typfarben
Normal `#a8a58f` · Flora `#5bc45a` · Flamme `#ff7a2f` · Aqua `#3a9bff` · Funke `#ffd02b` · Stein `#a08c6a` · Wind `#8fb8ff` · Frost `#7fd8ee` · Staub `#d2a45a`

### Palette (Jahreszeiten)
| | Gras-Tönung | Laub | Besonderheit |
|---|---|---|---|
| Frühling | frisch (1.0,1.1,0.86) | Kirschrosa (1,.6,.78) | Blütenblätter-Partikel |
| Sommer | satt (0.78,1.06,0.55) | Grün (.16,.5,.12) | Glühwürmchen nachts, mehr Regen (Baiu) |
| Herbst | gold (1.4,1.02,.55) | Rot (.86,.26,.07) | fallendes Laub |
| Winter | blass | kahl | Frost, Schnee ab Schneegrenze (45 m), Regen statt Schnee im Flachland |

## Welt
Insel 1536 × 1536 m, Meer ringsum. Regionen werden per verzerrter Gauß-/Smoothstep-Gewichtung gemischt (`map.ts`).

| Biom | Höhe/Form | Boden | Flora |
|---|---|---|---|
| Wiese | sanfte Hügel 4–15 m | Gras | Sakura, Zeder, Felsen, Gras+Blumen |
| Wald | Hügel bis 25 m | Gras/Erde | Zeder, Sakura, Bambus |
| Gebirge | Grat-Noise bis ~300 m | Fels, Schnee | Zeder (tief), Felsen |
| Canyon | Terrassen/Mesas + Schluchten | roter Fels, bandiert | Kakteen, rote Felsen |
| Wüste | Dünen | Sand | Kakteen, Palmen (Oase) |
| Vulkan | Kegel (r 230 m) mit Krater | Asche/Fels | dunkle Felsen, Lava-Pool, Glut |
| Strand/See/Meer | Küste, Becken | Sand | Palmen |

Flüsse: Polylinien mit Mäander, monotone Wasserhöhe, parabolisches Bett. See: Flood-Fill-Mesh. Pfade: Distanzraster (`path`) → Erde-Layer.

### Orte (POIs, `map.ts`)
Sakuraha (0,10) Dorf · Minato (−40,430) Stadt+Arena+Pier · Leuchtturm (150,645) · Kumo-Schrein (30,−300) · Akai-Posten (370,40) · Sunasa-Oase (420,400) · Mori-no-Sato (−390,−70) · Honō-Schrein (330,−300). Gelände wird um jeden POI eingeebnet.

### Architektur
Japanisch inspiriert: Walmdächer mit doppelter Traufe (Schiefer-Kawara), weiße Putzwände, dunkles Holzgerüst, Steinsockel, Torii, Steinlaternen, Pagoden, gelb-leuchtende Fenster (Emission nachts via `nightGlow`), Leuchtturm mit rot/weißen Bändern und rotierendem Strahl.

## Render-Pipeline
```
WebGPURenderer (WebGPU, sonst WebGL2) ─ Schatten (Sonne folgt Spieler, 70 m)
  Szenen-Pass (MRT: color, normal, metal/rough, depth); Grundnebel 0,0003 + Wetteranteil
   → GTAO (Contact-/Ambient-Occlusion)
   → SSR (halbe Auflösung, Fresnel × Glätte)
   → Volumetrischer Nebel (Raymarch 14/22 Schritte, 3D-Noise, Höhenabfall, HG-Phase)
   → Godrays (Shadow-Map-Raymarch + Bilateral-Blur)
   → Tiefenunschärfe (Kampf)  → Bloom (HDR, Schwelle 0,62 – nur echte Highlights, nachts stärker)
   → Grading (Sättigung, Dämmerungstönung) → Filmic Tone-Mapping (ACES/AgX/Neutral/Cineon)
   → Display-S-Kurve (`finish-curve`, 20 %) → Vignette → Filmkorn → FXAA
```
Ohne Post-Processing (LOW): Szene direkt + `scene.fogNode` (Höhennebel).

### Beleuchtung
SkyMesh (atmosphärische Streuung, Wolken) → PMREM-IBL (alle ~6 s aktualisiert) + Sonnen-/Mond-Directional + Hemisphärenlicht. Automatische Belichtung (nachts ×2,4, bewölkt ×1,28). Nebelfarbe aus Himmelsmodell (Tag/Dämmerung/Nacht/Grau/Dunst).

### Materialien
- **Terrain**: 4 Layer (Gras, Fels, Sand, Erde) à Albedo+Höhe und Normal+Rauheit; Höhen-gewichtetes Blending, Parallax-Offset, Makro-Variation, Fels-„Triplanar-lite" an Steilhängen, Schnee-/Frost-Overlay, **Nässe** (Albedo dunkler, Rauheit ↓), **Pfützen** (Noise-Maske, flach, Rauheit 0,025, Regenringe).
- **Wasser**: 3 skrollende Normalmaps, Tiefenabsorption, Küstenschaum, Opazität aus Tiefe.
- **Props**: Rinde, Putz, Dachziegel, Holzplanken, Stein; Laub/Nadeln mit Jahreszeitenfarbe + Wind-Sway.

## Gameplay-Daten
- 9 Typen (+ Normal), 16 Arten (3 Starter-Linien + 10 wilde), ~25 Attacken. Schaden: `((2L/5+2)·P·A/D/50+2)·STAB·Typ·Crit·Zufall`. Fangchance: `((3M−2HP)·Rate·Ball)/(3M)/255`.
- Kampfinszenierung: Kamera kreist um die Mitte zwischen den Kontrahenten; Angriffs-Lunge, Treffer-Wackeln/Blitz, Typ-Partikel, Ball-Wurf mit Schüttelanimation, Entwicklungs-Blitz.

## UI-Flows
Titel → (Neues Spiel | Weiterspielen | Grafik) → Spiel (HUD) ⇄ Dialog / Kampf / Menü (Team, Beutel, Pocketdex, Karte, Kalender, Grafik, System) / Shop / Starterwahl.
