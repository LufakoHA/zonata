import type { HomeAssistant } from '../src/types';
import { withState } from './mock-hass';

/** Besondere Lagen für die Vorschau und die Prüfung der Leer- und Fehlerzustände. */
export type Scenario =
  'normal' | 'offline' | 'idle' | 'untitled' | 'foreign' | 'no_eq' | 'dissolve';

const players = (hass: HomeAssistant) =>
  Object.keys(hass.entities ?? {}).filter(
    (id) => hass.entities?.[id]?.platform === 'sonos' && id.startsWith('media_player.'),
  );

export function applyScenario(hass: HomeAssistant, scenario: string): HomeAssistant {
  switch (scenario) {
    // So meldet Home Assistant einen Lautsprecher ohne Strom: nur noch der Name bleibt.
    case 'offline':
      return Object.keys(hass.entities ?? {})
        .filter((id) => hass.entities?.[id]?.platform === 'sonos' && hass.states[id])
        .reduce((now, id) => bare(now, id, 'unavailable'), hass);
    case 'idle':
      return players(hass).reduce(
        (now, id) =>
          now.states[id]?.state === 'unavailable'
            ? now
            : bare(now, id, 'idle', [
                'volume_level',
                'is_volume_muted',
                'supported_features',
                'shuffle',
                'repeat',
              ]),
        hass,
      );
    // Spielt, meldet aber keinen Titel, wie manche Player bei fremden Quellen.
    case 'untitled':
      return ['media_player.wohnzimmer', 'media_player.kueche'].reduce(
        (now, id) =>
          bare(now, id, 'playing', ['volume_level', 'supported_features', 'group_members']),
        hass,
      );
    // „Bad“ gehört zu einer anderen Integration.
    case 'foreign': {
      const id = 'media_player.bad';
      return { ...hass, entities: { ...hass.entities, [id]: { entity_id: id, platform: 'cast' } } };
    }
    case 'no_eq':
      return {
        ...hass,
        entities: Object.fromEntries(
          Object.entries(hass.entities ?? {}).filter(([id]) => id.startsWith('media_player.')),
        ),
      };
    default:
      return hass;
  }
}

function bare(hass: HomeAssistant, id: string, state: string, keep: string[] = []): HomeAssistant {
  const before = hass.states[id]!.attributes;
  const attributes = Object.fromEntries(
    ['friendly_name', ...keep].filter((key) => key in before).map((key) => [key, before[key]]),
  );
  const next = withState(hass, id, { state });
  return { ...next, states: { ...next.states, [id]: { ...next.states[id]!, attributes } } };
}
