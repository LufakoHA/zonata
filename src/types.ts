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

export interface CardConfig {
  type: string;
  /** Überschrift der Raumliste. */
  title?: string;
  /** Sonos-Player in der gewünschten Reihenfolge. Ohne Angabe alle gefundenen. */
  entities?: string[];
  /** Eigene Namen je Player, etwa `media_player.wohnzimmer: Stube`. */
  names?: Record<string, string>;
  /** `false` blendet Raumliste und Räume-Knopf aus. */
  show_rooms?: boolean;
  /** `false` blendet den Reiter „Sonos Favoriten“ aus. */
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
  /** Höchstens so viele Kacheln. Ohne Angabe 4 in der mittleren und 6 in der vollen Ansicht. */
  quick_access_count?: number;
  /** `false`: Zu lange Namen und Titel enden mit „…“, statt durchzulaufen. Standard: an. */
  marquee?: boolean;
  /** Eigene Farben als `#rrggbb`. Sie gehen vor Theme und Theme-Variablen. */
  colors?: Partial<Record<ColorName, string>>;
}
