import type { HassEntity, HomeAssistant } from '../src/types';
import { artPath, BROKEN_ART } from './mock-art';

/**
 * Nachgestelltes `hass` für Vorschau und Tests. Aufbau wie bei der echten Sonos-Integration:
 * Gruppenmitglieder melden die Medien des Koordinators, ein leerer Raum hat keine Medienangaben.
 * Alle Namen und Titel sind erfunden.
 */
const cover = artPath;

/** Titel, zwischen denen „Zurück“ und „Weiter“ in der Vorschau wechseln. */
export const PLAYLIST = [
  {
    media_title: 'Lichter der Stadt',
    media_artist: 'Die Beispielband',
    media_album_name: 'Nachtfahrt',
    media_duration: 214,
    entity_picture: cover('#4338ca', '#ec4899'),
  },
  {
    media_title: 'Regen auf dem Dach',
    media_artist: 'Trio Muster',
    media_album_name: 'Sonntagmorgen',
    media_duration: 187,
    entity_picture: cover('#0f766e', '#a3e635'),
  },
  {
    media_title: 'Kurzes Zwischenspiel',
    media_artist: 'Die Beispielband',
    media_album_name: 'Nachtfahrt',
    media_duration: 20,
    entity_picture: cover('#9a3412', '#fde047'),
  },
];

const SONG = { ...PLAYLIST[0], media_playlist: 'Ruhiger Abend', media_position: 84 };

/** Alles, was die Sonos-Integration meldet: jedes Bit außer Ein, Aus, Schritt, Quelle, Klangmodus. */
const FEATURES = 8319551;

interface MockRoom {
  key: string;
  name: string;
  model: string;
  state: string;
  volume: number;
  group?: string[];
  media?: Record<string, unknown>;
}

const ROOMS: MockRoom[] = [
  {
    key: 'wohnzimmer',
    name: 'Wohnzimmer',
    model: 'Ray',
    state: 'playing',
    volume: 0.45,
    group: ['wohnzimmer', 'kueche'],
    media: SONG,
  },
  {
    key: 'kueche',
    name: 'Küche',
    model: 'One',
    state: 'playing',
    volume: 0.3,
    group: ['wohnzimmer', 'kueche'],
    media: SONG,
  },
  {
    key: 'bad',
    name: 'Bad',
    model: 'Era 100',
    state: 'playing',
    volume: 0.5,
    media: {
      media_title: 'Nachrichten am Abend',
      media_channel: 'Beispielradio',
      entity_picture: cover('#0e7490', '#1e1b4b'),
    },
  },
  {
    key: 'buero',
    name: 'Büro',
    model: 'Era 300',
    state: 'paused',
    volume: 0.25,
    media: {
      media_title: 'Ein ausgesprochen langer Titel, der in keiner schmalen Liste Platz findet',
      media_artist: 'Trio Muster',
      media_album_name: 'Sonntagmorgen',
      media_duration: 295,
      media_position: 42,
      entity_picture: cover('#065f46', '#fbbf24'),
    },
  },
  { key: 'roam', name: 'Roam', model: 'Roam', state: 'idle', volume: 0.2 },
  { key: 'terrasse', name: 'Terrasse', model: 'Move 2', state: 'unavailable', volume: 0 },
];

/** EQ-Entitäten je Gerät: eine Soundbar, normale Lautsprecher, der Roam ganz ohne. */
const SPEAKER_EQ = { bass: 2, treble: 1, loudness: 'on' };
const EQ: Record<string, Record<string, number | string>> = {
  wohnzimmer: { ...SPEAKER_EQ, night_mode: 'off', dialog_level: 'on' },
  kueche: SPEAKER_EQ,
  bad: SPEAKER_EQ,
  buero: SPEAKER_EQ,
};

/**
 * Sonos-Favoriten so, wie der Medienbrowser sie liefert: Ordner je Art, darin die Einträge.
 * Ein Eintrag ohne Bild und einer mit defektem Bild zeigen den Platzhalter.
 */
const folder = (title: string, id: string, items: [string, string | undefined][]) => ({
  title,
  id,
  items: items.map(([name, thumbnail], index) => ({
    title: name,
    media_content_type: 'favorite_item_id',
    media_content_id: `FV:2/${id.length}${index}`,
    can_play: true,
    can_expand: false,
    thumbnail: thumbnail ?? null,
  })),
});

export const FAVORITE_FOLDERS = [
  folder('Playlists', 'object.container.playlistContainer', [
    ['Ruhiger Abend', cover('#1e3a8a', '#a78bfa')],
    ['Sonntagmorgen', cover('#0f766e', '#a3e635')],
    ['Laufrunde', cover('#b91c1c', '#f97316')],
    ['Konzentration', cover('#334155', '#94a3b8')],
  ]),
  folder('Radio', 'object.item.audioItem.audioBroadcast', [
    ['Beispielradio', cover('#0e7490', '#1e1b4b')],
    ['Stadtfunk Jazz', undefined],
    ['Nachtwelle', BROKEN_ART],
  ]),
  folder('Alben', 'object.container.album.musicAlbum', [
    ['Nachtfahrt', cover('#4338ca', '#ec4899')],
  ]),
];

/** Zusätzlicher Ordner für die Vorschau „Viele Favoriten“: zusammen 30 Einträge. */
const HUES = ['#0f766e', '#7c3aed', '#b45309', '#be123c', '#1d4ed8', '#15803d'];
export const MANY_FOLDER = folder(
  'Sammlung',
  'object.container.playlistContainer.collection',
  Array.from({ length: 22 }, (_, index): [string, string] => [
    `Beispielliste ${index + 1}`,
    cover(HUES[index % HUES.length]!, HUES[(index + 2) % HUES.length]!),
  ]),
);

/**
 * Ordner für die Vorschau „Bildformate“: Bilder, die nicht quadratisch sind, und ein sehr großes.
 * Kacheln schneiden sie quadratisch zu, mit und ohne Namen darunter.
 */
export const FORMATS_FOLDER = folder('Bildformate', 'object.container.playlistContainer.formats', [
  ['Weihnachten Top 100 – die größten Hits', cover('#b91c1c', '#15803d', [1200, 400])],
  ['Hochformat', cover('#1d4ed8', '#a78bfa', [300, 900])],
  ['Sehr großes Bild', cover('#b45309', '#fde047', [4000, 4000])],
]);

/** Antwort auf `media_player/browse_media` für die Favoriten (`many`: 30 Einträge, `formats`: Bildformate zuerst). */
export function browseFavorites(
  message: Record<string, unknown>,
  mode: 'normal' | 'many' | 'formats' | boolean = 'normal',
): unknown {
  const type = message['media_content_type'];
  const id = message['media_content_id'];
  const folders =
    mode === 'many' || mode === true
      ? [...FAVORITE_FOLDERS, MANY_FOLDER]
      : mode === 'formats'
        ? [FORMATS_FOLDER, ...FAVORITE_FOLDERS]
        : FAVORITE_FOLDERS;
  if (type === 'favorites') {
    return {
      title: 'Favorites',
      media_content_type: 'favorites',
      media_content_id: '',
      children: folders.map((entry) => ({
        title: entry.title,
        media_content_type: 'favorites_folder',
        media_content_id: entry.id,
        can_play: false,
        can_expand: true,
      })),
    };
  }
  const match = folders.find((entry) => entry.id === id);
  if (type === 'favorites_folder' && match) {
    return {
      title: match.title,
      media_content_type: type,
      media_content_id: id,
      children: match.items,
    };
  }
  throw { code: 'browse_media_failed', message: `Unknown media ${String(type)}/${String(id)}` };
}

const playerId = (key: string) => `media_player.${key}`;

export function createMockHass(language = 'de'): HomeAssistant {
  const states: HomeAssistant['states'] = {};
  const entities: NonNullable<HomeAssistant['entities']> = {};
  const devices: NonNullable<HomeAssistant['devices']> = {};

  for (const room of ROOMS) {
    const id = playerId(room.key);
    states[id] = {
      entity_id: id,
      state: room.state,
      attributes: {
        friendly_name: room.name,
        ...(room.state !== 'unavailable' && {
          volume_level: room.volume,
          is_volume_muted: false,
          shuffle: false,
          repeat: 'off',
          supported_features: FEATURES,
          media_position_updated_at: new Date().toISOString(),
          group_members: (room.group ?? [room.key]).map(playerId),
          ...room.media,
        }),
      },
    };
    entities[id] = { entity_id: id, device_id: room.key, platform: 'sonos' };
    devices[room.key] = { id: room.key, name: room.name, model: room.model };

    for (const [key, value] of Object.entries(EQ[room.key] ?? {})) {
      const isNumber = typeof value === 'number';
      const eqId = `${isNumber ? 'number' : 'switch'}.${room.key}_${key}`;
      states[eqId] = {
        entity_id: eqId,
        state: String(value),
        attributes: isNumber ? { min: -10, max: 10, step: 1 } : {},
      };
      entities[eqId] = {
        entity_id: eqId,
        device_id: room.key,
        platform: 'sonos',
        translation_key: key,
      };
    }
  }
  // Ein fremder Player, der nicht in der Karte erscheinen darf.
  const foreign = 'media_player.fernseher';
  states[foreign] = {
    entity_id: foreign,
    state: 'playing',
    attributes: { friendly_name: 'Fernseher' },
  };
  entities[foreign] = { entity_id: foreign, platform: 'cast' };

  return {
    states,
    entities,
    devices,
    language,
    locale: { language },
    callService: () => Promise.resolve(),
    callWS: <T>(message: { type: string } & Record<string, unknown>) =>
      message.type === 'media_player/browse_media'
        ? Promise.resolve().then(() => browseFavorites(message) as T)
        : Promise.reject({ code: 'unknown_command', message: message.type }),
    hassUrl: (path = '') => new URL(path, 'http://ha.example:8123').toString(),
  };
}

/** Neues `hass` mit einem geänderten Zustand, so wie Home Assistant es übergibt. */
export function withState(
  hass: HomeAssistant,
  entityId: string,
  change: { state?: string; attributes?: Record<string, unknown> },
): HomeAssistant {
  const before = hass.states[entityId] as HassEntity;
  const attributes = { ...before.attributes, ...change.attributes };
  return {
    ...hass,
    states: { ...hass.states, [entityId]: { ...before, ...change, attributes } },
  };
}
