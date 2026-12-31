/** Keyboard, mouse and touch input. */
export class Input {
  private keys = new Set<string>();
  private pressed = new Set<string>();
  lookX = 0;
  lookY = 0;
  zoom = 0;
  readonly touch = { x: 0, y: 0, run: false };
  /** Screen position of the last click that did not move the camera. */
  click: { x: number; y: number } | null = null;
  private drag: { id: number; x: number; y: number; moved: number } | null = null;
  private cleanup: (() => void)[] = [];
  onFirstGesture: (() => void) | null = null;

  attach(element: HTMLElement) {
    const on = <K extends keyof WindowEventMap>(
      target: Window | HTMLElement,
      type: K,
      fn: (e: WindowEventMap[K]) => void,
      options?: AddEventListenerOptions,
    ) => {
      target.addEventListener(type, fn as EventListener, options);
      this.cleanup.push(() => target.removeEventListener(type, fn as EventListener, options));
    };
    const gesture = () => this.onFirstGesture?.();
    on(window, "keydown", (e) => {
      gesture();
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) return;
      if (["Space", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    on(window, "keyup", (e) => this.keys.delete(e.code));
    on(window, "blur", () => this.keys.clear());
    on(window, "pointerdown", gesture);
    on(element, "pointerdown", (e) => {
      if (this.drag) return;
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
      element.setPointerCapture(e.pointerId);
    });
    on(element, "pointermove", (e) => {
      if (!this.drag || e.pointerId !== this.drag.id) return;
      const dx = e.clientX - this.drag.x;
      const dy = e.clientY - this.drag.y;
      this.lookX += dx;
      this.lookY += dy;
      this.drag.moved += Math.abs(dx) + Math.abs(dy);
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
    });
    const end = (e: PointerEvent) => {
      if (!this.drag || e.pointerId !== this.drag.id) return;
      // Barely moved: a click on the world rather than a camera drag.
      if (this.drag.moved <= 8) this.click = { x: e.clientX, y: e.clientY };
      this.drag = null;
    };
    on(element, "pointerup", end);
    on(element, "pointercancel", end);
    on(element, "contextmenu", (e) => e.preventDefault());
    on(
      element,
      "wheel",
      (e) => {
        this.zoom += Math.sign((e as WheelEvent).deltaY);
        e.preventDefault();
      },
      { passive: false },
    );
  }

  down(...codes: string[]) {
    return codes.some((c) => this.keys.has(c));
  }

  /** True once per key press. */
  hit(...codes: string[]) {
    let result = false;
    for (const c of codes) if (this.pressed.delete(c)) result = true;
    return result;
  }

  press(code: string) {
    this.pressed.add(code);
  }

  /** Returns the pending click and clears it, so it is used exactly once. */
  takeClick() {
    const c = this.click;
    this.click = null;
    return c;
  }

  move() {
    let x = (this.down("KeyD", "ArrowRight") ? 1 : 0) - (this.down("KeyA", "ArrowLeft") ? 1 : 0);
    let y = (this.down("KeyW", "ArrowUp") ? 1 : 0) - (this.down("KeyS", "ArrowDown") ? 1 : 0);
    x += this.touch.x;
    y += this.touch.y;
    return { x, y, run: this.down("ShiftLeft", "ShiftRight") || this.touch.run };
  }

  endFrame() {
    this.pressed.clear();
    this.click = null;
    this.lookX = 0;
    this.lookY = 0;
    this.zoom = 0;
  }

  dispose() {
    this.cleanup.forEach((f) => f());
    this.cleanup = [];
  }
}
