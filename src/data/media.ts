import type { HomeAssistant } from '../types';
import { safeImageUrl } from './urls';

export interface MediaInfo {
  title?: string;
  artist?: string;
  album?: string;
  /** Eingang (TV, Line-in, AirPlay, Spotify Connect), Sender oder Playlist. */
  source?: string;
  picture?: string;
}

/** Liest, was gerade läuft. Fehlende Angaben bleiben weg, es wird nichts ergänzt. */
export function readMedia(hass: HomeAssistant, entityId: string): MediaInfo {
  const attributes = hass.states[entityId]?.attributes ?? {};
  const text = (key: string): string | undefined => {
    const value = attributes[key];
    return typeof value === 'string' && value.trim() ? value : undefined;
  };
  const source = text('source') ?? text('media_channel') ?? text('media_playlist');
  const title = text('media_title') ?? source;
  const entries: MediaInfo = {
    title,
    artist: text('media_artist'),
    album: text('media_album_name'),
    source: source === title ? undefined : source,
    picture: safeImageUrl(hass, text('entity_picture')),
  };
  return Object.fromEntries(Object.entries(entries).filter(([, value]) => value !== undefined));
}
