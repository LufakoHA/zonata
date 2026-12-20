import type { HomeAssistant } from '../types';

/**
 * Bildadresse, die der Browser laden darf: absolute http- oder https-Adresse oder ein Pfad auf
 * Home Assistant. Alles andere (javascript:, data:, blob:, //fremd …) ergibt `undefined`.
 */
export function safeImageUrl(hass: HomeAssistant, url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  const text = url.trim();
  if (!text) return undefined;
  if (text.startsWith('/')) {
    if (text.startsWith('//') || text.startsWith('/\\')) return undefined;
    return hass.hassUrl ? hass.hassUrl(text) : text;
  }
  try {
    const parsed = new URL(text);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}
