"use client";

import { useCallback, useEffect, useState } from "react";
import { useUI } from "@/game/core/store";
import { useEngine } from "./common";

export function DialogBox() {
  const engine = useEngine();
  const dialog = useUI((s) => s.dialog);
  const [chars, setChars] = useState(0);
  const [choice, setChoice] = useState(0);
  const text = dialog?.text ?? "";
  const done = chars >= text.length;

  const [shownText, setShownText] = useState(text);
  if (shownText !== text) {
    setShownText(text);
    setChars(0);
    setChoice(0);
  }

  useEffect(() => {
    if (!text) return;
    const id = setInterval(() => {
      setChars((c) => {
        if (c >= text.length) clearInterval(id);
        return c + 2;
      });
    }, 22);
    return () => clearInterval(id);
  }, [text, dialog]);

  const next = useCallback(
    (picked = choice) => {
      if (!done) setChars(text.length);
      else engine?.advanceDialog(picked);
    },
    [done, engine, text.length, choice],
  );

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (["KeyE", "Enter", "Space"].includes(e.code)) {
        e.preventDefault();
        next();
      }
      if (dialog.choices && ["ArrowUp", "ArrowDown", "KeyW", "KeyS"].includes(e.code)) {
        const dir = e.code === "ArrowUp" || e.code === "KeyW" ? -1 : 1;
        setChoice((c) => (c + dir + dialog.choices!.length) % dialog.choices!.length);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog, next]);

  if (!dialog) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center p-3">
      <div className="pointer-events-auto relative w-[min(760px,100%)]">
        {dialog.choices && done && (
          <div className="absolute -top-2 right-2 flex -translate-y-full flex-col items-stretch gap-2">
            {dialog.choices.map((c, i) => (
              <button key={c} type="button" className={`btn pop-in ${i === choice ? "btn-primary" : ""}`} onMouseEnter={() => setChoice(i)} onClick={() => next(i)}>
                {c}
              </button>
            ))}
          </div>
        )}
        <button type="button" className="panel block w-full px-5 pb-4 pt-5 text-left" onClick={() => !(dialog.choices && done) && next()}>
          <span className="name-tag">{dialog.speaker}</span>
          <p className="min-h-[3.6em] whitespace-pre-line text-[clamp(0.95rem,2.2vw,1.15rem)] font-bold leading-relaxed text-indigo-950">
            {text.slice(0, chars)}
          </p>
          {done && !dialog.choices && <span className="absolute bottom-2 right-4 animate-bounce text-rose-500">▼</span>}
        </button>
      </div>
    </div>
  );
}
