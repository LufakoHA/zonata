import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { isPlayerId } from '../config';
import type { CardConfig, CardKind } from '../types';

/** Eine Karte, die sich über `link` mit anderen auf derselben Seite verbindet. */
export interface LinkMember extends ReactiveControllerHost {
  readonly kind: CardKind;
  readonly config: CardConfig | undefined;
  /** Räume, die die Karte von sich aus zeigt. */
  ownPlayers(): string[];
  /** Die Karte bietet „Gruppieren“ an. */
  offersGrouping?(): boolean;
}

interface Link {
  members: Set<LinkMember>;
  /** Vom Nutzer gewählt, jetzt oder beim letzten Besuch. */
  chosen?: string | undefined;
  /** Von einer Karte vorbelegt, solange nichts Gültiges gewählt ist. */
  preset?: string | undefined;
}

/** So lange wartet eine Begleitkarte auf ihre Partner, bevor sie auf die Verbindung hinweist. */
export const LINK_GRACE_MS = 1500;
const links = new Map<string, Link>();
const storageKey = (name: string) => `zonata-link-${name}`;

/** Der Speicher des Browsers kann gesperrt sein. Dann gilt die Auswahl bis zum Neuladen. */
function recall(name: string): string | undefined {
  try {
    const id = localStorage.getItem(storageKey(name));
    return isPlayerId(id) ? id : undefined;
  } catch {
    return undefined;
  }
}

function remember(name: string, id: string): void {
  try {
    localStorage.setItem(storageKey(name), id);
  } catch {
    // Siehe `recall`.
  }
}

/** Vergisst alle Verbindungen, wie nach dem Neuladen der Seite. Nur für Tests. */
export const resetLinks = (): void => links.clear();

/** Konfiguration der Hauptkarte mit diesem `link`, solange sie auf der Seite ist. */
export function mainConfig(name: string | undefined): CardConfig | undefined {
  const members = name === undefined ? [] : [...(links.get(name)?.members ?? [])];
  return members.find((member) => member.kind === 'main')?.config;
}

/** `link` einer Hauptkarte auf der Seite, als Vorschlag für eine neue Begleitkarte. */
export function suggestLink(): string | undefined {
  return [...links.keys()].find((name) => mainConfig(name));
}

/**
 * Verbindet Karten mit demselben `link`. Sie teilen nur den gewählten Raum. Er gilt je Browser und
 * steht dort im lokalen Speicher; Home Assistant erfährt davon nichts.
 */
export class LinkController implements ReactiveController {
  /** Partner hatten genug Zeit, sich zu melden. */
  settled = false;
  private _name?: string | undefined;
  private _connected = false;
  private _timer?: ReturnType<typeof setTimeout>;

  constructor(private readonly _host: LinkMember) {
    _host.addController(this);
  }

  get active(): boolean {
    return this._name !== undefined;
  }

  setName(name: string | undefined): void {
    if (name !== this._name) {
      this._leave();
      this._name = name;
      if (this._connected) this._join();
    } else this._notify();
  }

  hostConnected(): void {
    this._connected = true;
    this._join();
    this.settled = false;
    this._timer = setTimeout(() => {
      this.settled = true;
      this._host.requestUpdate();
    }, LINK_GRACE_MS);
  }

  hostDisconnected(): void {
    this._connected = false;
    clearTimeout(this._timer);
    this._leave();
  }

  /** Eine andere Karte dieser Art ist verbunden. */
  has(kind: CardKind): boolean {
    return this._others.some((member) => member.kind === kind);
  }

  /** Eine verbundene Raum-Karte bietet „Gruppieren“ an. */
  get groupingOffered(): boolean {
    return this._others.some((member) => member.kind === 'rooms' && member.offersGrouping?.());
  }

  /** Einstellungen der verbundenen Hauptkarte. */
  get main(): CardConfig | undefined {
    return this._others.find((member) => member.kind === 'main')?.config;
  }

  /** Der gemeinsame Raum. `undefined`, solange ihn keine verbundene Karte zeigt. */
  get selected(): string | undefined {
    const { chosen, preset } = this._link ?? {};
    return [chosen, preset].find((id) => id !== undefined && this._offered(id));
  }

  /** `preset`: nur vorbelegt, das überschreibt keine gemerkte Wahl. */
  select(id: string, preset = false): void {
    const link = this._link;
    if (!link || this._name === undefined) return;
    if (preset) link.preset = id;
    else {
      link.chosen = id;
      remember(this._name, id);
    }
    this._notify();
  }

  private get _link(): Link | undefined {
    return this._name === undefined ? undefined : links.get(this._name);
  }

  private get _others(): LinkMember[] {
    return [...(this._link?.members ?? [])].filter((member) => member !== this._host);
  }

  private _offered(id: string): boolean {
    return [this._host, ...this._others].some((member) => member.ownPlayers().includes(id));
  }

  private _join(): void {
    if (this._name === undefined) return;
    if (!links.has(this._name)) {
      links.set(this._name, { members: new Set(), chosen: recall(this._name) });
    }
    this._link?.members.add(this._host);
    this._notify();
  }

  private _leave(): void {
    this._link?.members.delete(this._host);
    this._notify();
  }

  private _notify(): void {
    for (const member of this._others) member.requestUpdate();
  }
}
