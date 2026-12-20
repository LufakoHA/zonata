import type { HassEntity, HomeAssistant } from '../src/types';

/**
 * Nachgestelltes `hass` für Vorschau und Tests. Aufbau wie bei der echten Sonos-Integration:
 * Gruppenmitglieder melden die Medien des Koordinators, ein leerer Raum hat keine Medienangaben.
 * Alle Namen und Titel sind erfunden.
 */
const cover = (from: string, to: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><path fill="url(#g)" d="M0 0h300v300H0z"/><circle cx="150" cy="150" r="80" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/><circle cx="150" cy="150" r="14" fill="#fff" fill-opacity=".8"/></svg>`,
  )}`;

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
  { key: 'werkstatt', name: 'Werkstatt', model: 'Play:1', state: 'idle', volume: 0.2 },
  { key: 'terrasse', name: 'Terrasse', model: 'Move 2', state: 'unavailable', volume: 0 },
];

/** EQ-Entitäten je Gerät: eine Soundbar, normale Lautsprecher, die Werkstatt ganz ohne. */
const SPEAKER_EQ = { bass: 2, treble: 1, loudness: 'on' };
const EQ: Record<string, Record<string, number | string>> = {
  wohnzimmer: { ...SPEAKER_EQ, night_mode: 'off', dialog_level: 'on' },
  kueche: SPEAKER_EQ,
  bad: SPEAKER_EQ,
  buero: SPEAKER_EQ,
};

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
