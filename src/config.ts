import type { CardConfig, CardKind, ColorName, SoundControl } from './types';

const PLAYER_ID = /^media_player\.[a-z0-9_]+$/;
export const isPlayerId = (id: unknown): id is string =>
  typeof id === 'string' && PLAYER_ID.test(id);
/** Die Sonos-Integration nimmt höchstens 86399 Sekunden. */
export const MAX_SLEEP_MINUTES = 1439;
export const SLEEP_MINUTES = [15, 30, 45, 60, 90];
/** Grenzen für `height` und `max_height` in Pixeln. */
export const MIN_HEIGHT = 240;
export const MAX_HEIGHT = 2000;
/** Unter dieser Kartenbreite zeigt `layout: auto` die mittlere Ansicht. */
export const LAYOUT_BREAKPOINT = 600;
/** Darstellungen der Begleitkarten, die erste ist der Standard. */
export const STYLES: Record<CardKind, readonly string[]> = {
  main: [],
  rooms: ['chips', 'list'],
  favorites: ['grid', 'row'],
};
export const MAX_LINK = 50;
export const LAYOUTS = ['auto', 'full', 'medium', 'mini'] as const;
export const QUICK_ACCESS_STYLES = ['grid', 'row', 'off'] as const;

/** Grenze für `quick_access_count`. */
export const MAX_QUICK = 24;
export const SOUND_CONTROLS: readonly SoundControl[] = [
  'bass',
  'treble',
  'loudness',
  'night_mode',
  'dialog_level',
];
export const COLORS: readonly ColorName[] = [
  'accent',
  'surface',
  'raised',
  'border',
  'text',
  'text_muted',
];
/** Einstellungen, die an oder aus sind. */
const FLAGS = [
  'show_model',
  'show_favorite_images',
  'show_quick_access',
  'show_rooms',
  'show_room_select',
  'show_pause_all',
  'show_favorites',
  'show_group',
  'show_sound',
  'show_sleep_timer',
  'marquee',
  'collapsed',
  'show_names',
] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const oneOf = (key: string, value: unknown, allowed: readonly string[]) => {
  if (value !== undefined && !allowed.includes(value as string)) {
    throw new Error(`"${key}" must be one of: ${allowed.join(', ')}`);
  }
};

const isPixels = (value: unknown) =>
  Number.isInteger(value) && (value as number) >= MIN_HEIGHT && (value as number) <= MAX_HEIGHT;

/** Art der Karte laut `type`. */
export function cardKind(config: CardConfig): CardKind {
  const [, kind] = /-(rooms|favorites)-card$/.exec(config.type) ?? [];
  return (kind as CardKind | undefined) ?? 'main';
}

/** `show_room_select` ist ein zweiter Name für `show_rooms`. */
export function normalize(config: CardConfig): CardConfig {
  if (config?.show_room_select === undefined) return config;
  const { show_room_select: show, ...rest } = config;
  return { show_rooms: show, ...rest };
}

/** Prüft die Konfiguration. Eine Ausnahme zeigt Home Assistant als Fehlerkarte an. */
export function parseConfig(source: CardConfig): CardConfig {
  const config = normalize(source);
  if (!config || typeof config !== 'object') throw new Error('Invalid configuration');
  const { entities, title } = config;
  if (title !== undefined && typeof title !== 'string') throw new Error('"title" must be a text');
  for (const key of FLAGS) {
    if (config[key] !== undefined && typeof config[key] !== 'boolean') {
      throw new Error(`"${key}" must be true or false`);
    }
  }
  const { link, style } = config;
  if (link !== undefined && (typeof link !== 'string' || !link.trim() || link.length > MAX_LINK)) {
    throw new Error(`"link" must be a name with up to ${MAX_LINK} characters`);
  }
  const styles = STYLES[cardKind(config)];
  if (styles.length) oneOf('style', style, styles);
  const minutes = config.sleep_timer_minutes;
  if (
    minutes !== undefined &&
    (!Array.isArray(minutes) ||
      !minutes.length ||
      !minutes.every(
        (value) => Number.isInteger(value) && value >= 1 && value <= MAX_SLEEP_MINUTES,
      ))
  ) {
    throw new Error(
      `"sleep_timer_minutes" must be a list of whole minutes from 1 to ${MAX_SLEEP_MINUTES}`,
    );
  }
  if (config.height !== undefined && config.height !== 'auto' && !isPixels(config.height)) {
    throw new Error(`"height" must be auto or whole pixels from ${MIN_HEIGHT} to ${MAX_HEIGHT}`);
  }
  if (config.max_height !== undefined && !isPixels(config.max_height)) {
    throw new Error(`"max_height" must be whole pixels from ${MIN_HEIGHT} to ${MAX_HEIGHT}`);
  }
  if (typeof config.height === 'number' && config.max_height !== undefined) {
    throw new Error('"max_height" only works with height: auto');
  }
  oneOf('layout', config.layout, LAYOUTS);
  oneOf('quick_access_style', config.quick_access_style, QUICK_ACCESS_STYLES);
  const breakpoint = config.layout_breakpoint;
  if (
    breakpoint !== undefined &&
    (!Number.isInteger(breakpoint) || breakpoint < 200 || breakpoint > MAX_HEIGHT)
  ) {
    throw new Error(`"layout_breakpoint" must be whole pixels from 200 to ${MAX_HEIGHT}`);
  }
  const count = config.quick_access_count;
  if (count !== undefined && (!Number.isInteger(count) || count < 1 || count > MAX_QUICK)) {
    throw new Error(`"quick_access_count" must be a whole number from 1 to ${MAX_QUICK}`);
  }
  const favorites = config.quick_access_favorites;
  if (
    favorites !== undefined &&
    (!Array.isArray(favorites) || !favorites.every((id) => typeof id === 'string' && id))
  ) {
    throw new Error('"quick_access_favorites" must be a list of favorite ids');
  }
  const controls = config.sound_controls;
  if (
    controls !== undefined &&
    (!Array.isArray(controls) || !controls.every((key) => SOUND_CONTROLS.includes(key)))
  ) {
    throw new Error(`"sound_controls" must be a list of: ${SOUND_CONTROLS.join(', ')}`);
  }
  const { names, colors } = config;
  if (
    names !== undefined &&
    (!isRecord(names) || !Object.values(names).every((name) => typeof name === 'string'))
  ) {
    throw new Error('"names" must list one text per media player');
  }
  if (colors !== undefined) {
    if (!isRecord(colors)) throw new Error('"colors" must list one color per name');
    for (const [key, value] of Object.entries(colors)) {
      if (!COLORS.includes(key as ColorName)) {
        throw new Error(`"colors" only knows: ${COLORS.join(', ')}`);
      }
      // Nur feste Farbwerte: So kommt über die Einstellung kein anderes CSS in die Karte.
      if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) {
        throw new Error(`"colors": "${key}" must look like "#rrggbb"`);
      }
    }
  }
  if (entities === undefined) return { ...config };
  if (!Array.isArray(entities)) throw new Error('"entities" must be a list of media players');
  for (const id of entities) {
    if (!isPlayerId(id)) {
      throw new Error(`"entities": "${String(id)}" is not a media player`);
    }
  }
  return { ...config, entities: [...new Set(entities)] };
}
