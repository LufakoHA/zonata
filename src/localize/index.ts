import type { HomeAssistant } from '../types';
import { de } from './de';
import { en, type TextKey } from './en';

export type { TextKey };
export type Translate = (key: TextKey, values?: Record<string, string | number>) => string;

/** Deutsch bei deutscher HA-Sprache, sonst Englisch. */
export function translator(hass: HomeAssistant | undefined): Translate {
  const language = hass?.locale?.language ?? hass?.language ?? 'en';
  const texts = /^de\b/i.test(language) ? de : en;
  return (key, values = {}) =>
    texts[key].replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));
}
