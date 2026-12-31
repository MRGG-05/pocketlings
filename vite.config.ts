/**
 * Zweiter Build-Weg: erzeugt eine einzige eigenständige `dist/index.html`
 * (läuft ohne Server, Spielstände im Browser). Next.js bleibt unverändert
 * nutzbar über `npm run dev` / `npm run build:next`.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), viteSingleFile()],
  resolve: { alias: { "@": path.resolve(root, "src") } },
  define: {
    // Merkt dem Spiel an, dass es keinen Server für Spielstände gibt.
    "import.meta.env.STANDALONE": JSON.stringify(true),
  },
});
