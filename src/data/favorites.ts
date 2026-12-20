import type { HomeAssistant } from '../types';
import { safeImageUrl } from './urls';

/** Ein Sonos-Favorit. `kind` ist der Ordner, in dem Sonos ihn führt (Playlists, Radio …). */
export interface Favorite {
  id: string;
  title: string;
  kind: string;
  /** Bildadresse, wie Home Assistant sie meldet. Geprüft wird erst beim Anzeigen. */
  thumbnail?: string;
}

/** Ausschnitt der Antwort von `media_player/browse_media`. */
interface BrowseItem {
  title?: string;
  media_content_type?: string;
  media_content_id?: string;
  thumbnail?: string | null;
  can_play?: boolean;
  children?: BrowseItem[] | null;
}

export const FAVORITE_TYPE = 'favorite_item_id';
const FOLDER_TYPE = 'favorites_folder';

function browse(
  hass: HomeAssistant,
  entityId: string,
  type: string,
  id: string,
): Promise<BrowseItem> {
  return hass.callWS<BrowseItem>({
    type: 'media_player/browse_media',
    entity_id: entityId,
    media_content_type: type,
    media_content_id: id,
  });
}

function toFavorite(item: BrowseItem, kind: string): Favorite[] {
  const { title, media_content_type: type, media_content_id: id, thumbnail } = item;
  if (type !== FAVORITE_TYPE || !id || !title?.trim() || item.can_play === false) return [];
  return [{ id, title, kind, ...(thumbnail ? { thumbnail } : {}) }];
}

/**
 * Lädt alle Favoriten über den Medienbrowser der Sonos-Integration: erst die Ordner, dann deren
 * Inhalt. Ein einzelner Ordner, der nicht lädt, fehlt; scheitern alle, gilt das als Fehler.
 */
export async function loadFavorites(hass: HomeAssistant, entityId: string): Promise<Favorite[]> {
  const root = await browse(hass, entityId, 'favorites', '');
  const entries = root.children ?? [];
  const folders = entries.filter((item) => item.media_content_type === FOLDER_TYPE);
  const results = await Promise.allSettled(
    folders.map((folder) =>
      browse(hass, entityId, FOLDER_TYPE, folder.media_content_id ?? '').then((content) =>
        (content.children ?? []).flatMap((item) => toFavorite(item, folder.title ?? '')),
      ),
    ),
  );
  const loaded = results.flatMap((result) => (result.status === 'fulfilled' ? [result] : []));
  if (folders.length && !loaded.length) throw (results[0] as PromiseRejectedResult).reason;
  // Manche Versionen liefern die Favoriten direkt ohne Ordner.
  const direct = entries.flatMap((item) => toFavorite(item, ''));
  return [...direct, ...loaded.flatMap((result) => result.value)];
}

/** Bild eines Favoriten, nur wenn erlaubt und die Adresse sicher ist. */
export function favoritePicture(
  hass: HomeAssistant,
  favorite: Favorite,
  showImages: boolean,
): string | undefined {
  return showImages ? safeImageUrl(hass, favorite.thumbnail) : undefined;
}

/**
 * Läuft dieser Favorit gerade? Es gibt keine Kennung, verglichen wird mit Sender und Playlist.
 * Lieber keine Markierung als eine falsche: Titel und Album zählen nicht.
 */
export function isFavoritePlaying(
  hass: HomeAssistant,
  entityId: string,
  favorite: Favorite,
): boolean {
  const entity = hass.states[entityId];
  if (entity?.state !== 'playing') return false;
  const name = favorite.title.trim().toLocaleLowerCase();
  return ['media_channel', 'media_playlist'].some((key) => {
    const value = entity.attributes[key];
    return typeof value === 'string' && value.trim().toLocaleLowerCase() === name;
  });
}
