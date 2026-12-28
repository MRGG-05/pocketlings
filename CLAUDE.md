# Claude Agent Manual

## Zuerst
1. `STATE.md` lesen, dann `HANDOFF.md`.
2. Skill `skills/arena-wa-state/SKILL.md` befolgen (Schritt → STATE → Commit → Push → Verify → Check → Beleg).
3. Antworten im Stil des Skills „i-have-adhd“: nächste Aktion zuerst, nummeriert, kurz, Deutsch.

## Git
- Branch: `arena_dev_claude-7f3k`. Basis: `arena_dev` @ `2525957`. Nie direkt auf die Basis pushen.
- Zugangstoken kommt vom Nutzer. **Niemals** in Dateien, Remote-URL oder Commits schreiben.
  Verwendet wurde `git config credential.helper 'store --file=/tmp/.gitcred'`.

## Befehle
```bash
npx tsc --noEmit
npm run build
node scripts/smoke.mjs webgl niedrig   # auch: webgpu hoch ; QUICK=1 überspringt die Rundreise
node scripts/flows.mjs                 # Ablauftests (Wege, Fangen, Arena, Menüs, Laden)
npx playwright install chromium        # einmalig
```

## Regeln
- `package.json` / `vite.config.ts` nicht von Hand ändern.
- Single-File-Build: keine Dateien aus `public/` verwenden; Assets prozedural erzeugen.
- Shader nur in TSL (`three/tsl`), damit WebGPU und WebGL2 gleich laufen. Kein GLSL/WGSL.
- Höhe und Biome nur über `world/map.ts`; `map.ts` bleibt frei von three.js.
- Nach Welt-Änderungen `flows.mjs` laufen lassen (findet blockierte Wege).
- Fragment-Texturen im Terrain knapp halten (Limit 16 je Shader).
- `window.__pocketlings` ist die Engine (für Tests und Debugging).

## Architektur
| Pfad | Inhalt |
|---|---|
| `src/game/engine.ts` | Schleife, Eingabe, Kamera, NPCs, Spawns |
| `src/game/battle.ts` | Kampf-Ablauf und Inszenierung |
| `src/game/logic.ts`, `data.ts` | Regeln, Arten, Trainer, Spielstand |
| `src/game/models.ts` | prozedurale Figuren |
| `src/game/world/` | map, terrain, water, vegetation, structures, environment, particles, textures, collision |
| `src/game/render/` | Post-Processing, globale Uniforms |
| `src/ui/` | React-Oberfläche (liest `Store` per `useSyncExternalStore`) |
