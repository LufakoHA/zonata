import type { CardConfig } from './types';

const PLAYER_ID = /^media_player\.[a-z0-9_]+$/;
/** Die Sonos-Integration nimmt höchstens 86399 Sekunden. */
export const MAX_SLEEP_MINUTES = 1439;
export const SLEEP_MINUTES = [15, 30, 45, 60, 90];

/** Prüft die Konfiguration. Eine Ausnahme zeigt Home Assistant als Fehlerkarte an. */
export function parseConfig(config: CardConfig): CardConfig {
  if (!config || typeof config !== 'object') throw new Error('Invalid configuration');
  const { entities, title } = config;
  if (title !== undefined && typeof title !== 'string') throw new Error('"title" must be a text');
  for (const key of ['show_model', 'show_favorite_images'] as const) {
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
  if (entities === undefined) return { ...config };
  if (!Array.isArray(entities)) throw new Error('"entities" must be a list of media players');
  for (const id of entities) {
    if (typeof id !== 'string' || !PLAYER_ID.test(id)) {
      throw new Error(`"entities": "${String(id)}" is not a media player`);
    }
  }
  return { ...config, entities: [...new Set(entities)] };
}
