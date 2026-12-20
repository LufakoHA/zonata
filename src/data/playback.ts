import type { HomeAssistant } from '../types';
import { playState } from './rooms';

/** Bits aus `MediaPlayerEntityFeature` von Home Assistant. */
export const FEATURE = {
  pause: 1,
  seek: 2,
  previous: 16,
  next: 32,
  play: 16384,
  shuffle: 32768,
  repeat: 262144,
} as const;

export type RepeatMode = 'off' | 'all' | 'one';

export interface Playback {
  entityId: string;
  /** Kennzeichnet den Titel, damit Angaben nicht zum nächsten Titel mitwandern. */
  track: string;
  playing: boolean;
  /** Läuft ohne Dauer, also Radio, TV oder Line-in. */
  live: boolean;
  duration?: number;
  position: number;
  /** Zeitpunkt, zu dem `position` galt, in Millisekunden. */
  positionAt?: number;
  shuffle: boolean;
  repeat: RepeatMode;
  can: Record<'playPause' | 'previous' | 'next' | 'shuffle' | 'repeat' | 'seek', boolean>;
}

export function hasFeature(hass: HomeAssistant, entityId: string, feature: number): boolean {
  return (Number(hass.states[entityId]?.attributes['supported_features'] ?? 0) & feature) !== 0;
}

export function readPlayback(hass: HomeAssistant, entityId: string): Playback {
  const entity = hass.states[entityId];
  const attributes = entity?.attributes ?? {};
  const state = playState(entity?.state);
  const number = (key: string) => {
    const value = attributes[key];
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
  };
  const duration = number('media_duration') || undefined;
  const stamp = Date.parse(String(attributes['media_position_updated_at']));
  const repeat = attributes['repeat'];
  const supports = (feature: number) => hasFeature(hass, entityId, feature);
  // Die Integration meldet immer alle Funktionen und verschluckt die Ablehnung des Lautsprechers.
  // Ohne geladenen Inhalt, bei TV und bei Live-Programm blieben die Knöpfe sonst ohne Wirkung.
  const loaded = state === 'playing' || state === 'paused';
  const inTrack = loaded && duration !== undefined;
  return {
    entityId,
    track: [attributes['media_content_id'], attributes['media_title'], duration].join('|'),
    playing: state === 'playing',
    live: state === 'playing' && !duration,
    ...(duration ? { duration } : {}),
    position: number('media_position'),
    ...(Number.isNaN(stamp) ? {} : { positionAt: stamp }),
    shuffle: attributes['shuffle'] === true,
    repeat: repeat === 'all' || repeat === 'one' ? repeat : 'off',
    can: {
      playPause:
        loaded &&
        attributes['source'] !== 'TV' &&
        supports(state === 'playing' ? FEATURE.pause : FEATURE.play),
      previous: inTrack && supports(FEATURE.previous),
      next: inTrack && supports(FEATURE.next),
      shuffle: inTrack && supports(FEATURE.shuffle),
      repeat: inTrack && supports(FEATURE.repeat),
      seek: inTrack && supports(FEATURE.seek),
    },
  };
}

/** Position in Sekunden. Home Assistant meldet sie nur ab und zu, dazwischen wird gerechnet. */
export function elapsedAt(
  playback: Pick<Playback, 'playing' | 'position' | 'positionAt' | 'duration'>,
  now: number,
): number {
  const { playing, position, positionAt, duration } = playback;
  // Geht die Uhr des Geräts nach, darf die Position nicht zurücklaufen.
  const since = playing && positionAt !== undefined ? Math.max(0, now - positionAt) / 1000 : 0;
  return Math.min(Math.max(0, position + since), duration ?? Infinity);
}

export function nextRepeat(mode: RepeatMode): RepeatMode {
  return mode === 'off' ? 'all' : mode === 'all' ? 'one' : 'off';
}

export function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = String(total % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}
