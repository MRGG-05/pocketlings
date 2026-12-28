# CLAUDE.md – Agenten-Handbuch

## Zuerst

1. `STATE.md` lesen, dann `HANDOFF.md`.
2. `skills/arena-wa-state/SKILL.md` anwenden (Schritt → STATE → Commit → Push → prüfen).
3. Antworten nach dem Skill `i-have-adhd` formen:
   https://raw.githubusercontent.com/ayghri/i-have-adhd/refs/heads/main/skills/i-have-adhd/SKILL.md
4. Arbeitsbranch: `arena_dev_claude-A7` (Basis `arena_dev`). Nie auf die Basis pushen.

## Befehle

```bash
npx next typegen
npm exec tsc -- --noEmit --pretty false
npx eslint src
npm run build
```

## Regeln

- UI-Texte auf Deutsch. Eigene Figuren, keine Pokémon-Namen oder -Assets.
- Tokens nie in Dateien, Remote-URLs oder Commits schreiben. Der Nutzer liefert sie im Auftrag.
- `package.json` nicht von Hand ändern.
- Spielzustand gehört in `Game.ts`. React ruft nur Methoden auf (ESLint `react-hooks/immutability`).
- Geometrien und Materialien teilen, besonders bei allem, was spawnt.
- Alle Shader in TSL (`three/tsl`), damit WebGPU und WebGL 2 denselben Code nutzen. Kein rohes GLSL/WGSL.

## Fallen

| Falle | Lösung |
|---|---|
| `material.mrtNode` bricht Spiegel- und Schattenpass | SSR-Maske läuft über `metalness` |
| Bei Instancing enthält `positionLocal` schon die Instanzmatrix | Gras und Partikel nutzen Einheitsmatrizen |
| TSL-Typen sind streng | `THREE.Node<"float">`, notfalls `as never` |
| `pkill -f "next start"` beendet die eigene Shell | `pkill -f "[n]ext-server"` |

## Sichtprüfung ohne GPU

Playwright-Chromium mit SwiftShader, außerhalb des Repos installieren (z. B. `/tmp/shot`).

- WebGL 2: `--use-angle=swiftshader --enable-unsafe-swiftshader`
- WebGPU: zusätzlich `--enable-unsafe-webgpu --enable-features=Vulkan --use-vulkan=swiftshader --use-webgpu-adapter=swiftshader`
- Ein Bild braucht 35–100 s.

Debug-Parameter: `?autostart=1&x=&z=&yaw=&pitch=&dist=&time=&season=winter&weather=rain&quality=ultra&battle=tropfi&show=glimmli,tropfi&webgl=1`

`autostart` setzt ein Debug-Team, falls keines existiert.
