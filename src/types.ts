/** Version und Git-Hash des Bundles, gesetzt in vite.config.ts. */
declare global {
  const __ZONATA_VERSION__: string;
}

/** Nur die Teile der HA-Typen, die diese Karte benutzt. */

export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
}

export interface EntityRegistryEntry {
  entity_id: string;
  device_id?: string | null;
  platform?: string;
  translation_key?: string;
  hidden?: boolean;
}

export interface DeviceRegistryEntry {
  id: string;
  name?: string | null;
  model?: string | null;
}

export interface HomeAssistant {
  states: Record<string, HassEntity | undefined>;
  entities?: Record<string, EntityRegistryEntry | undefined> | undefined;
  devices?: Record<string, DeviceRegistryEntry | undefined>;
  language?: string;
  locale?: { language: string };
  hassUrl?: (path?: string) => string;
  themes?: { darkMode?: boolean };
  callService: (
    domain: string,
    service: string,
    data?: Record<string, unknown>,
    target?: { entity_id: string | string[] },
    notifyOnError?: boolean,
  ) => Promise<unknown>;
  /** WebSocket-Befehl, hier nur `media_player/browse_media`. */
  callWS: <T>(message: { type: string } & Record<string, unknown>) => Promise<T>;
}

export type SoundControl = 'bass' | 'treble' | 'loudness' | 'night_mode' | 'dialog_level';
export type ColorName = 'accent' | 'surface' | 'raised' | 'border' | 'text' | 'text_muted';

/** Hauptkarte oder eine der Begleitkarten. */
export type CardKind = 'main' | 'rooms' | 'favorites';

export interface CardConfig {
  type: string;
  /** Verbindet Haupt- und Begleitkarten mit demselben Namen, siehe ADR 0008. */
  link?: string;
  /** Darstellung einer Begleitkarte: Räume `chips` oder `list`, Favoriten `grid` oder `row`. */
  style?: string;
  /** Raum-Karte als Liste: Knopf „Alle Räume pausieren“. Standard: aus. */
  show_pause_all?: boolean;
  /** Raum-Liste zugeklappt auf eine Zeile. Standard: `true`; `false` zeigt sie immer offen. */
  collapsed?: boolean;
  /** Namen unter kleinen Favoritenkacheln. Standard: `false`; Kacheln ohne Bild tragen ihn immer. */
  show_names?: boolean;
  /** Größe im Abschnitte-Layout. Das trägt Home Assistant ein. */
  grid_options?: { rows?: number | 'auto'; columns?: number | 'full' };
  /** Überschrift der Raumliste. */
  title?: string;
  /** Sonos-Player in der gewünschten Reihenfolge. Ohne Angabe alle gefundenen. */
  entities?: string[];
  /** Eigene Namen je Player, etwa `media_player.wohnzimmer: Stube`. */
  names?: Record<string, string>;
  /** `false` blendet Raumliste und Räume-Knopf aus. Ohne Angabe auch, wenn eine Raum-Karte verbunden ist. */
  show_rooms?: boolean;
  /** Zweiter Name für `show_rooms`. */
  show_room_select?: boolean;
  /** `false` blendet Reiter und Schnellzugriff der Favoriten aus. Ohne Angabe auch, wenn eine Favoriten-Karte verbunden ist. */
  show_favorites?: boolean;
  /** `false` blendet den Knopf „Gruppieren“ aus. */
  show_group?: boolean;
  /** `false` blendet den Knopf „Klang & EQ“ aus. */
  show_sound?: boolean;
  /** `false` blendet den Knopf „Einschlaftimer“ aus. */
  show_sleep_timer?: boolean;
  /** Welche Klangeinstellungen das Fenster zeigt. Standard: alle, die Home Assistant meldet. */
  sound_controls?: SoundControl[];
  /** `false` blendet das Lautsprechermodell aus. Standard: anzeigen. */
  show_model?: boolean;
  /** `false` lädt keine Favoritenbilder, siehe ADR 0002. Standard: laden. */
  show_favorite_images?: boolean;
  /** Wählbare Zeiten des Einschlaftimers in Minuten. Standard: 15, 30, 45, 60, 90. */
  sleep_timer_minutes?: number[];
  /** `auto` (Standard): so hoch wie die Wiedergabe. Eine Zahl: feste Höhe in Pixeln. */
  height?: 'auto' | number;
  /** Höchstens so viele Pixel hoch; nur zusammen mit `height: auto`. */
  max_height?: number;
  /** `auto` (Standard): `full` auf breiten Karten, `medium` auf schmalen. Siehe ADR 0004. */
  layout?: 'auto' | 'full' | 'medium' | 'mini';
  /** Kartenbreite in Pixeln, unter der `layout: auto` die mittlere Ansicht zeigt. Standard: 600. */
  layout_breakpoint?: number;
  /**
   * Schnellzugriff auf Favoriten zeigen. Ohne Angabe nur in der mittleren Ansicht; `true` zeigt
   * ihn auch in der vollen, `false` nirgends.
   */
  show_quick_access?: boolean;
  /** Darstellung des Schnellzugriffs: `grid` (Standard), `row` (wischbare Reihe) oder `off`. */
  quick_access_style?: 'grid' | 'row' | 'off';
  /** Kennungen der Favoriten im Schnellzugriff, in dieser Reihenfolge. Ohne Angabe die ersten. */
  quick_access_favorites?: string[];
  /** Höchstens so viele Kacheln. Ohne Angabe eine Reihe, so viele, wie in die Breite passen. */
  quick_access_count?: number;
  /** `false`: Zu lange Namen und Titel enden mit „…“, statt durchzulaufen. Standard: an. */
  marquee?: boolean;
  /** Eigene Farben als `#rrggbb`. Sie gehen vor Theme und Theme-Variablen. */
  colors?: Partial<Record<ColorName, string>>;
}
