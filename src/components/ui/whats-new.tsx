"use client";

import { useState } from "react";
import { GAME_VERSION, NEWS } from "@/game/data/news";
import { Modal } from "./common";

const KEY = "pocketlings.news.seen";

function unseen() {
  try {
    return localStorage.getItem(KEY) !== GAME_VERSION;
  } catch {
    return false; // Without storage it would come back on every start.
  }
}

/** Shown once after each update, on the title screen. */
export function WhatsNew() {
  const [open, setOpen] = useState(unseen);
  if (!open) return null;
  const close = () => {
    try {
      localStorage.setItem(KEY, GAME_VERSION);
    } catch {
      // Private mode: nothing to remember.
    }
    setOpen(false);
  };
  return (
    <Modal title={`✨ Neu im Spiel (Version ${GAME_VERSION})`} onClose={close} wide>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {NEWS.map((n) => (
          <li key={n.title} className="card flex flex-col gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={n.image} alt="" className="aspect-video w-full rounded-xl object-cover" />
            <p className="font-display text-lg font-bold text-indigo-950">{n.title}</p>
            <p className="text-sm font-bold text-slate-600">{n.text}</p>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-primary btn-big sticky bottom-0 mt-4 w-full" onClick={close}>
        Los geht’s!
      </button>
    </Modal>
  );
}
