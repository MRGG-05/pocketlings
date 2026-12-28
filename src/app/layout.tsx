import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pocketlings – Die Kirschblüteninsel",
  description: "3D-Monsterfang-Abenteuer im Anime-Stil mit WebGPU-Grafik.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="de">
      <body className="overflow-hidden bg-[#10203a] text-slate-900 antialiased">{children}</body>
    </html>
  );
}
