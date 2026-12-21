import type { ReactiveController, ReactiveControllerHost } from 'lit';

type Host = ReactiveControllerHost & HTMLElement;

/** Abstand zum Regler und zum Rand des Bildschirms. */
const GAP = 8;
const MIN_WIDTH = 260;

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Lage am Regler: darüber, sonst darunter, sonst auf der Seite mit mehr Platz und niedriger.
 * Darüber liegt das Popover meist noch über der Karte, denn der Regler steht unten.
 */
export function placePopover(
  anchor: Box,
  contentHeight: number,
  /** `top`/`bottom`: verdeckte Streifen, etwa die Kopfzeile von Home Assistant und sichere Ränder. */
  view: { width: number; height: number; top?: number; bottom?: number },
  /** Ein Menü öffnet sich nach unten, wenn dort Platz ist. */
  preferBelow = false,
): { left: number; top: number; width: number; maxHeight: number } {
  const width = Math.min(Math.max(anchor.width, MIN_WIDTH), view.width - 2 * GAP);
  const left = Math.max(GAP, Math.min(anchor.left, view.width - GAP - width));
  const above = anchor.top - (view.top ?? 0) - 2 * GAP;
  const below = view.height - (view.bottom ?? 0) - anchor.top - anchor.height - 2 * GAP;
  const fitsBelow = contentHeight <= below;
  const up =
    !(preferBelow && fitsBelow) && (contentHeight <= above || (!fitsBelow && above >= below));
  const maxHeight = Math.max(0, Math.min(contentHeight, up ? above : below));
  const top = up ? anchor.top - GAP - maxHeight : anchor.top + anchor.height + GAP;
  return { left, top, width, maxHeight };
}

/**
 * Ein Popover am Element daneben, in der obersten Ebene des Browsers, damit es weder die Karte
 * noch ein Fenster abschneidet. Schließt per Klick daneben, Escape oder den Knopf.
 */
export class PopoverController implements ReactiveController {
  open = false;
  private _shown?: HTMLElement | undefined;

  constructor(
    private readonly _host: Host,
    private readonly _selector: string,
    private readonly _button: string,
    private readonly _preferBelow = false,
  ) {
    _host.addController(this);
  }

  toggle(): void {
    if (this.open) this.close();
    else {
      this.open = true;
      this._host.requestUpdate();
    }
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this._release();
    this._host.requestUpdate();
  }

  hostUpdated(): void {
    const element = this._host.shadowRoot?.querySelector<HTMLElement>(this._selector) ?? undefined;
    if (!element) {
      // Der Regler ist verschwunden, etwa weil die Gruppe aufgelöst wurde.
      const vanished = this._shown !== undefined;
      this.open = false;
      this._release();
      if (vanished) this._keepFocus();
      return;
    }
    if (element !== this._shown) {
      this._release();
      this._shown = element;
      if (typeof element.showPopover === 'function') element.showPopover();
      document.addEventListener('pointerdown', this._onPointer, true);
      document.addEventListener('keydown', this._onKey, true);
      window.addEventListener('scroll', this._place, true);
      window.addEventListener('resize', this._place);
      element.addEventListener('focusout', this._onFocusOut);
      this._place();
      element.focus({ preventScroll: true });
    } else this._place();
  }

  /** Mit dem Popover verschwand der Fokus. Er geht auf den Regler, der an seine Stelle tritt. */
  private _keepFocus(): void {
    if (document.activeElement && document.activeElement !== document.body) return;
    const root = this._host.shadowRoot;
    (root?.querySelector('dialog[open]') ?? root)
      ?.querySelector<HTMLElement>('.volume input')
      ?.focus({ preventScroll: true });
  }

  hostDisconnected(): void {
    this.open = false;
    this._release();
  }

  private _release(): void {
    if (!this._shown) return;
    this._shown.removeEventListener('focusout', this._onFocusOut);
    this._shown = undefined;
    document.removeEventListener('pointerdown', this._onPointer, true);
    document.removeEventListener('keydown', this._onKey, true);
    window.removeEventListener('scroll', this._place, true);
    window.removeEventListener('resize', this._place);
  }

  private readonly _place = (): void => {
    const element = this._shown;
    const anchor = element?.parentElement?.getBoundingClientRect();
    if (!element || !anchor) return;
    const { clientWidth, clientHeight } = document.documentElement;
    const view = {
      width: clientWidth,
      height: window.innerHeight || clientHeight,
      ...this._insets(element),
    };
    element.style.width = `${placePopover(anchor, 0, view).width}px`;
    const border = element.offsetHeight - element.clientHeight;
    const box = placePopover(anchor, element.scrollHeight + border, view, this._preferBelow);
    element.style.left = `${box.left}px`;
    element.style.top = `${box.top}px`;
    element.style.maxHeight = `${box.maxHeight}px`;
  };

  /**
   * Was oben und unten verdeckt ist: die Kopfzeile von Home Assistant (`--header-height`) und die
   * sicheren Ränder des Geräts. styles.ts legt beides als scroll-margin ab (links nur der sichere
   * Rand oben), so rechnet der Browser env() und var() aus. In einem Fenster über der ganzen Seite
   * ist die Kopfzeile verdeckt und zählt nicht.
   */
  private _insets(element: HTMLElement): { top: number; bottom: number } {
    const style = getComputedStyle(element);
    const inDialog = element.parentElement?.closest('dialog[open]');
    const top = parseFloat(inDialog ? style.scrollMarginLeft : style.scrollMarginTop) || 0;
    return { top, bottom: parseFloat(style.scrollMarginBottom) || 0 };
  }

  private readonly _onPointer = (event: Event): void => {
    const path = event.composedPath();
    const button = this._shown?.parentElement?.querySelector(this._button);
    if (!this._shown || path.includes(this._shown) || (button && path.includes(button))) return;
    // Ein Tipp neben das Fenster der vollen Ansicht schließt zuerst nur das Popover.
    if (path[0] instanceof HTMLDialogElement) event.stopPropagation();
    this.close();
  };

  private readonly _onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    const button = this._shown?.parentElement?.querySelector<HTMLElement>(this._button);
    this.close();
    button?.focus();
  };

  /** Mit Tab weiter hinaus: schließen, sonst läge das Popover über dem Element mit dem Fokus. */
  private readonly _onFocusOut = (event: FocusEvent): void => {
    const next = event.relatedTarget;
    if (!(next instanceof Node) || this._shown?.contains(next)) return;
    if (next instanceof Element && next.matches(this._button)) return;
    // Safari gibt einem angeklickten Knopf keinen Fokus, sondern dem Fenster darum. Ohne diese
    // Zeile schlösse der Knopf das Popover schon beim Drücken und öffnete es beim Loslassen neu.
    if (next.contains(this._shown ?? null)) return;
    this.close();
  };
}
