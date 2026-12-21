import type { CardConfig } from './types';

const PLAYER_ID = /^media_player\.[a-z0-9_]+$/;
/** Die Sonos-Integration nimmt höchstens 86399 Sekunden. */
export const MAX_SLEEP_MINUTES = 1439;
export const SLEEP_MINUTES = [15, 30, 45, 60, 90];
/** Grenzen für `height` und `max_height` in Pixeln. */
export const MIN_HEIGHT = 240;
export const MAX_HEIGHT = 2000;
/** Unter dieser Kartenbreite zeigt `layout: auto` die mittlere Ansicht. */
export const LAYOUT_BREAKPOINT = 600;
export const LAYOUTS = ['auto', 'full', 'medium', 'mini'] as const;
export const QUICK_ACCESS_STYLES = ['grid', 'row', 'off'] as const;

const oneOf = (key: string, value: unknown, allowed: readonly string[]) => {
  if (value !== undefined && !allowed.includes(value as string)) {
    throw new Error(`"${key}" must be one of: ${allowed.join(', ')}`);
  }
};

const isPixels = (value: unknown) =>
  Number.isInteger(value) && (value as number) >= MIN_HEIGHT && (value as number) <= MAX_HEIGHT;

/** Prüft die Konfiguration. Eine Ausnahme zeigt Home Assistant als Fehlerkarte an. */
export function parseConfig(config: CardConfig): CardConfig {
  if (!config || typeof config !== 'object') throw new Error('Invalid configuration');
  const { entities, title } = config;
  if (title !== undefined && typeof title !== 'string') throw new Error('"title" must be a text');
  for (const key of ['show_model', 'show_favorite_images', 'show_quick_access'] as const) {
    if (config[key] !== undefined && typeof config[key] !== 'boolean') {
      throw new Error(`"${key}" must be true or false`);
    }
  }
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
  if (entities === undefined) return { ...config };
  if (!Array.isArray(entities)) throw new Error('"entities" must be a list of media players');
  for (const id of entities) {
    if (typeof id !== 'string' || !PLAYER_ID.test(id)) {
      throw new Error(`"entities": "${String(id)}" is not a media player`);
    }
  }
  return { ...config, entities: [...new Set(entities)] };
}
