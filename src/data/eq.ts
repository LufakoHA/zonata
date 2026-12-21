import type { HomeAssistant, SoundControl } from '../types';
import type { Room } from './rooms';

/** Regler der Sonos-Integration, erkannt am `translation_key`. Reihenfolge = Anzeige. */
export const EQ_NUMBERS = ['bass', 'treble'] as const;
/** Schalter; Nachtmodus und Sprachverbesserung gibt es nur bei Soundbars. */
export const EQ_SWITCHES = ['loudness', 'night_mode', 'dialog_level'] as const;

export type EqNumberKey = (typeof EQ_NUMBERS)[number];
export type EqSwitchKey = (typeof EQ_SWITCHES)[number];

export interface EqNumber {
  key: EqNumberKey;
  entityId: string;
  value: number;
  min: number;
  max: number;
  step: number;
  available: boolean;
}

export interface EqSwitch {
  key: EqSwitchKey;
  entityId: string;
  on: boolean;
  available: boolean;
}

export interface RoomEq {
  room: Room;
  numbers: EqNumber[];
  switches: EqSwitch[];
}

const finite = (value: unknown, fallback: number) => {
  const number = Number(value);
  return value !== undefined && value !== null && value !== '' && Number.isFinite(number)
    ? number
    : fallback;
};

const KEYS: ReadonlySet<string> = new Set([...EQ_NUMBERS, ...EQ_SWITCHES]);

/** Alle Klang-Entitäten dieser Player, damit die Karte bei deren Änderung neu zeichnet. */
export function eqEntityIds(hass: HomeAssistant, playerIds: string[]): string[] {
  const devices = new Set(playerIds.map((id) => hass.entities?.[id]?.device_id).filter(Boolean));
  return Object.values(hass.entities ?? {})
    .filter(
      (entry) =>
        entry?.platform === 'sonos' &&
        devices.has(entry.device_id) &&
        KEYS.has(entry.translation_key ?? ''),
    )
    .map((entry) => entry!.entity_id);
}

/**
 * Klangeinstellungen eines Raums: Entitäten am selben Gerät wie der Player, von der Sonos-
 * Integration, mit bekanntem `translation_key`. Was Home Assistant nicht kennt, fehlt hier.
 */
export function readRoomEq(
  hass: HomeAssistant,
  room: Room,
  shown?: readonly SoundControl[],
): RoomEq {
  const deviceId = hass.entities?.[room.entityId]?.device_id;
  const entries = deviceId
    ? Object.values(hass.entities ?? {}).filter(
        (entry) => entry?.device_id === deviceId && entry.platform === 'sonos',
      )
    : [];
  const find = (domain: string, key: SoundControl) =>
    (shown?.includes(key) === false ? [] : entries).find(
      (entry) =>
        entry?.translation_key === key &&
        entry.entity_id.startsWith(`${domain}.`) &&
        hass.states[entry.entity_id],
    )?.entity_id;

  const numbers = EQ_NUMBERS.flatMap((key): EqNumber[] => {
    const entityId = find('number', key);
    const entity = entityId && hass.states[entityId];
    if (!entityId || !entity) return [];
    const min = finite(entity.attributes['min'], -10);
    const max = finite(entity.attributes['max'], 10);
    const available = entity.state !== 'unavailable' && entity.state !== 'unknown';
    const value = Math.min(max, Math.max(min, finite(entity.state, 0)));
    return [
      { key, entityId, value, min, max, step: finite(entity.attributes['step'], 1), available },
    ];
  });
  const switches = EQ_SWITCHES.flatMap((key): EqSwitch[] => {
    const entityId = find('switch', key);
    const entity = entityId && hass.states[entityId];
    if (!entityId || !entity) return [];
    const available = entity.state === 'on' || entity.state === 'off';
    return [{ key, entityId, on: entity.state === 'on', available }];
  });
  return { room, numbers, switches };
}

/** Mindestens eine Einstellung lässt sich gerade ändern. Ohne Strom meldet der Lautsprecher keine. */
export function canAdjust(eq: RoomEq): boolean {
  return [...eq.numbers, ...eq.switches].some((entry) => entry.available);
}

/** Zahl mit Vorzeichen, wie am Gerät: „+2“, „0“, „−3“. */
export function signed(value: number): string {
  const rounded = Math.round(value);
  if (rounded > 0) return `+${rounded}`;
  return rounded < 0 ? `−${Math.abs(rounded)}` : '0';
}
