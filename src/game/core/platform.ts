/**
 * `__STANDALONE__` wird nur vom Vite-Build gesetzt (siehe vite.config.ts).
 * Next.js kennt die Konstante nicht, dann gibt es die Speicher-API des Servers.
 */
declare const __STANDALONE__: boolean | undefined;

export const STANDALONE: boolean = typeof __STANDALONE__ !== "undefined" && __STANDALONE__ === true;
