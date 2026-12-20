import type { ReactiveController, ReactiveControllerHost } from 'lit';
import type { HomeAssistant } from '../types';

type Check = (hass: HomeAssistant) => boolean;

export interface Confirmation {
  /** `true` bestätigt, `false` ohne Rückmeldung, `undefined` von einer neueren Aktion abgelöst. */
  result: Promise<boolean | undefined>;
  /** Startet die Wartezeit. Erst nach dem Dienstaufruf, denn der kann selbst lange dauern. */
  startTimeout: () => void;
}

interface Waiting {
  check: Check;
  finish: (result: boolean | undefined) => void;
}

const TIMEOUT_MS = 5000;

/**
 * Wartet, bis Home Assistant den erwarteten Zustand meldet. Nötig, weil die Sonos-Integration
 * manche Ablehnungen des Lautsprechers verschluckt und der Dienstaufruf trotzdem als gelungen gilt.
 */
export class ConfirmController implements ReactiveController {
  private readonly waiting = new Map<string, Waiting>();

  constructor(
    private readonly host: ReactiveControllerHost,
    private readonly hass: () => HomeAssistant | undefined,
  ) {
    host.addController(this);
  }

  hostUpdate(): void {
    const hass = this.hass();
    if (!hass) return;
    for (const { check, finish } of [...this.waiting.values()]) if (check(hass)) finish(true);
  }

  hostDisconnected(): void {
    for (const { finish } of [...this.waiting.values()]) finish(undefined);
  }

  wait(key: string, check: Check): Confirmation {
    this.cancel(key);
    const { promise: result, resolve } = deferred<boolean | undefined>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (value: boolean | undefined) => {
      clearTimeout(timer);
      if (this.waiting.get(key)?.finish === finish) this.waiting.delete(key);
      resolve(value);
    };
    this.waiting.set(key, { check, finish });
    this.host.requestUpdate();
    return {
      result,
      startTimeout: () => {
        if (this.waiting.get(key)?.finish !== finish) return;
        timer = setTimeout(() => finish(false), TIMEOUT_MS);
      },
    };
  }

  cancel(key: string): void {
    this.waiting.get(key)?.finish(undefined);
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => (resolve = done));
  return { promise, resolve };
}
