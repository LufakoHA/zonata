import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { groupLevel, scaleLevels, type Level } from '../data/volume';

/** Mindestabstand zwischen zwei Aufrufen für denselben Raum. */
const INTERVAL_MS = 200;
/** So lange ohne Bewegung gilt ein Regler noch als gezogen. */
const IDLE_MS = 4000;
/** So lange zählt nach dem letzten Aufruf der gewählte Wert, damit Zwischenstände nicht flackern. */
const SETTLE_MS = 1500;
const RECHECK_MS = 500;
/** Danach gilt wieder, was Home Assistant meldet, auch wenn es nicht zum gewählten Wert passt. */
const GIVE_UP_MS = 5000;

interface Channel {
  value: number;
  sent: number;
  sentAt: number;
  busy: boolean;
  sendTimer?: ReturnType<typeof setTimeout> | undefined;
  settleTimer?: ReturnType<typeof setTimeout> | undefined;
}

interface Gesture {
  key: string;
  /** Stand zu Beginn. Alle Werte einer Bewegung rechnen damit, so geht kein Verhältnis verloren. */
  base: Level[];
  target: number;
}

/**
 * Sendet Lautstärken gedrosselt und zeigt den gewählten Wert, bis der Lautsprecher ihn meldet.
 * Je Raum läuft höchstens ein Aufruf. Der letzte Wert wird immer gesendet.
 */
export class VolumeController implements ReactiveController {
  private readonly channels = new Map<string, Channel>();
  private readonly remembered = new Map<string, number>();
  private gesture: Gesture | undefined;
  private dragging = false;
  private idleTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly host: ReactiveControllerHost,
    private readonly io: {
      send: (entityId: string, level: number) => Promise<boolean>;
      reported: (entityId: string) => number | undefined;
    },
  ) {
    host.addController(this);
  }

  hostDisconnected(): void {
    for (const [entityId, channel] of this.channels) {
      if (channel.value !== channel.sent) void this.io.send(entityId, channel.value);
      this.drop(entityId);
    }
    this.gesture = undefined;
    this.dragging = false;
    clearTimeout(this.idleTimer);
  }

  /** Dieselben Räume mit den Werten, die angezeigt werden sollen. */
  shown<T extends Level>(rooms: T[]): T[] {
    return rooms.map((room) => {
      const channel = this.channels.get(room.entityId);
      return channel ? { ...room, level: channel.value } : room;
    });
  }

  shownGroup(rooms: Level[]): number {
    return this.gesture?.key === keyOf(rooms) ? this.gesture.target : groupLevel(this.shown(rooms));
  }

  dragRoom(entityId: string, level: number): void {
    this.gesture = undefined;
    this.hold();
    this.push(entityId, level);
    this.host.requestUpdate();
  }

  dragGroup(rooms: Level[], target: number): void {
    const key = keyOf(rooms);
    if (this.gesture?.key !== key) this.gesture = { key, base: this.startLevels(rooms), target };
    const { base } = this.gesture;
    this.gesture.target = target;
    this.hold();
    if (target === 0) for (const room of base) this.remembered.set(room.entityId, room.level);
    for (const [entityId, level] of scaleLevels(base, target)) this.push(entityId, level);
    this.host.requestUpdate();
  }

  /**
   * Verschwindet ein Regler während des Ziehens (Gruppe aufgelöst), meldet der Browser kein Ende.
   * Ohne Bewegung gilt das Ziehen deshalb nach einer Weile als beendet, sonst bliebe der Wert stehen.
   */
  private hold(): void {
    this.dragging = true;
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => this.commit(), IDLE_MS);
  }

  /** Ende des Ziehens. Wird von mehreren Ereignissen ausgelöst und wirkt nur einmal. */
  commit(): void {
    if (!this.dragging) return;
    clearTimeout(this.idleTimer);
    this.dragging = false;
    for (const entityId of this.channels.keys()) this.settleLater(entityId, SETTLE_MS);
  }

  /** Stehen alle auf 0, gilt das Verhältnis von vorher. Sonst wäre die Abstimmung verloren. */
  private startLevels(rooms: Level[]): Level[] {
    const shown = this.shown(rooms);
    if (shown.some((room) => room.level > 0)) return shown;
    return shown.map((room) => ({ ...room, level: this.remembered.get(room.entityId) ?? 0 }));
  }

  private push(entityId: string, value: number): void {
    let channel = this.channels.get(entityId);
    if (!channel) {
      const sent = this.io.reported(entityId) ?? -1;
      channel = { value, sent, sentAt: 0, busy: false };
      this.channels.set(entityId, channel);
    }
    channel.value = value;
    this.pump(entityId, channel);
  }

  private pump(entityId: string, channel: Channel): void {
    if (channel.busy || channel.sendTimer) return;
    if (channel.value === channel.sent) return this.settleLater(entityId, SETTLE_MS);
    clearTimeout(channel.settleTimer);
    const wait = channel.sentAt + INTERVAL_MS - Date.now();
    if (wait > 0) {
      channel.sendTimer = setTimeout(() => {
        channel.sendTimer = undefined;
        this.pump(entityId, channel);
      }, wait);
      return;
    }
    channel.busy = true;
    channel.sent = channel.value;
    channel.sentAt = Date.now();
    void this.io.send(entityId, channel.value).then((ok) => {
      channel.busy = false;
      if (this.channels.get(entityId) !== channel) return;
      if (ok) return this.pump(entityId, channel);
      this.drop(entityId);
      this.gesture = undefined;
      this.host.requestUpdate();
    });
  }

  private settleLater(entityId: string, delay: number): void {
    const channel = this.channels.get(entityId);
    if (!channel || this.dragging) return;
    clearTimeout(channel.settleTimer);
    channel.settleTimer = setTimeout(() => {
      if (channel.busy || channel.value !== channel.sent) return;
      const arrived = this.io.reported(entityId) === channel.value;
      if (!arrived && Date.now() - channel.sentAt < GIVE_UP_MS) {
        return this.settleLater(entityId, RECHECK_MS);
      }
      this.drop(entityId);
      if (!this.channels.size) this.gesture = undefined;
      this.host.requestUpdate();
    }, delay);
  }

  private drop(entityId: string): void {
    const channel = this.channels.get(entityId);
    clearTimeout(channel?.sendTimer);
    clearTimeout(channel?.settleTimer);
    this.channels.delete(entityId);
  }
}

function keyOf(rooms: Level[]): string {
  return rooms.map((room) => `${room.entityId}:${room.muted}`).join();
}
