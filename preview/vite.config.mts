// Builds the game client into one file (dist/index.html) for static previews.
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const here = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(here, "..");

export default defineConfig({
  root: here,
  publicDir: false,
  plugins: [react(), viteSingleFile()],
  resolve: { alias: { "@": path.resolve(project, "src") } },
  css: { postcss: project },
  build: {
    outDir: path.resolve(project, "dist"),
    emptyOutDir: true,
    chunkSizeWarningLimit: 4000,
  },
});
