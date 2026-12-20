import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { elapsedAt, type Playback } from '../data/playback';

/** So lange gilt die gewählte Position, falls Home Assistant keine neue meldet. */
const HOLD_MS = 15_000;
/** Pfeiltasten lösen viele Änderungen aus. Gesendet wird erst, wenn kurz Ruhe ist. */
const SEND_DELAY_MS = 200;

interface Target {
  entityId: string;
  track: string;
  position: number;
  at: number;
  /** Zuletzt gemeldeter Stand beim Loslassen. */
  reported?: number | undefined;
  dragging: boolean;
}

/** Zeigt beim Springen sofort die gewählte Stelle, bis Home Assistant eine neue Position meldet. */
export class SeekController implements ReactiveController {
  private target: Target | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly host: ReactiveControllerHost,
    private readonly send: (entityId: string, position: number) => Promise<boolean>,
  ) {
    host.addController(this);
  }

  hostDisconnected(): void {
    clearTimeout(this.timer);
    this.target = undefined;
  }

  elapsed(playback: Playback, now: number): number {
    const target = this.current(playback, now);
    if (!target) return elapsedAt(playback, now);
    if (target.dragging) return target.position;
    return elapsedAt({ ...playback, position: target.position, positionAt: target.at }, now);
  }

  drag(playback: Playback, position: number): void {
    clearTimeout(this.timer);
    const { entityId, track } = playback;
    this.target = { entityId, track, position, at: Date.now(), dragging: true };
    this.host.requestUpdate();
  }

  /** Ende des Ziehens. Wird von mehreren Ereignissen ausgelöst und wirkt nur einmal. */
  commit(playback: Playback): void {
    const target = this.current(playback, Date.now());
    if (!target?.dragging) return;
    const committed = {
      ...target,
      at: Date.now(),
      reported: playback.positionAt,
      dragging: false,
    };
    this.target = committed;
    this.timer = setTimeout(() => {
      void this.send(committed.entityId, committed.position).then((ok) => {
        if (ok || this.target !== committed) return;
        this.target = undefined;
        this.host.requestUpdate();
      });
    }, SEND_DELAY_MS);
    this.host.requestUpdate();
  }

  private current(playback: Playback, now: number): Target | undefined {
    const target = this.target;
    if (target?.entityId !== playback.entityId || target.track !== playback.track) return undefined;
    if (target.dragging) return target;
    const outdated = target.reported !== playback.positionAt || now - target.at > HOLD_MS;
    return outdated ? undefined : target;
  }
}
