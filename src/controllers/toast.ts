import type { ReactiveController, ReactiveControllerHost } from 'lit';

export interface Toast {
  text: string;
  error: boolean;
}

const SHOW_MS = 3500;
const SHOW_ERROR_MS = 7000;

/** Kurze Meldung am oberen Kartenrand. Eine neue ersetzt die vorige. */
export class ToastController implements ReactiveController {
  toast: Toast | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly host: ReactiveControllerHost) {
    host.addController(this);
  }

  hostDisconnected(): void {
    clearTimeout(this.timer);
    this.toast = undefined;
  }

  show(text: string, error = false): void {
    clearTimeout(this.timer);
    this.toast = { text, error };
    this.timer = setTimeout(
      () => {
        this.toast = undefined;
        this.host.requestUpdate();
      },
      error ? SHOW_ERROR_MS : SHOW_MS,
    );
    this.host.requestUpdate();
  }
}
