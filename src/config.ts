import type { CardConfig } from './types';

const PLAYER_ID = /^media_player\.[a-z0-9_]+$/;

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
  if (entities === undefined) return { ...config };
  if (!Array.isArray(entities)) throw new Error('"entities" must be a list of media players');
  for (const id of entities) {
    if (typeof id !== 'string' || !PLAYER_ID.test(id)) {
      throw new Error(`"entities": "${String(id)}" is not a media player`);
    }
  }
  return { ...config, entities: [...new Set(entities)] };
}
