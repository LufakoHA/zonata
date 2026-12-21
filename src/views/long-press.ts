/** So lange muss ein Finger oder die Maustaste liegen bleiben. */
export const LONG_PRESS_MS = 500;
/** Weiter darf sich der Finger nicht bewegen, sonst wischt er die Leiste. */
const SLOP = 10;

/**
 * Langes Drücken auf einen Knopf, dazu Rechtsklick, die Kontextmenü-Taste und Umschalt+F10 als
 * Alternativen. Ein Klick, der noch zum langen Drücken gehört, entfällt.
 */
export class LongPress<T> {
  private _timer?: ReturnType<typeof setTimeout> | undefined;
  private _start?: { x: number; y: number } | undefined;
  private _fired = false;

  constructor(private readonly _onLong: (target: T) => void) {}

  down(event: PointerEvent, target: T): void {
    this.cancel();
    this._fired = false;
    // Die rechte Maustaste meldet sich gleich danach als Kontextmenü.
    if (event.button !== 0) return;
    this._start = { x: event.clientX, y: event.clientY };
    this._timer = setTimeout(() => {
      this._timer = undefined;
      this._fire(target);
    }, LONG_PRESS_MS);
  }

  move(event: PointerEvent): void {
    const start = this._start;
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > SLOP) this.cancel();
  }

  cancel(): void {
    clearTimeout(this._timer);
    this._timer = undefined;
    this._start = undefined;
  }

  /** Rechtsklick, langes Tippen unter Android oder die Kontextmenü-Taste. */
  context(event: Event, target: T): void {
    event.preventDefault();
    const pressed = this._start !== undefined;
    this.cancel();
    if (this._fired) return;
    this._fired = pressed;
    this._onLong(target);
  }

  /** Kontextmenü-Taste und Umschalt+F10, auch in Safari, das dafür kein Kontextmenü meldet. */
  key(event: KeyboardEvent, target: T): void {
    if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
    event.preventDefault();
    this._onLong(target);
  }

  /** `true`: Der Klick gehört zum langen Drücken. Ein Klick per Tastatur zählt immer. */
  swallow(event: MouseEvent): boolean {
    const fired = this._fired && event.detail !== 0;
    this._fired = false;
    return fired;
  }

  private _fire(target: T): void {
    this._start = undefined;
    this._fired = true;
    this._onLong(target);
  }
}
