// Static preview of the game client: same component as the Next.js page,
// without the API server (saves stay in the browser).
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../src/app/globals.css";
import GameRoot from "../src/components/GameRoot";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <GameRoot />
  </StrictMode>,
);
