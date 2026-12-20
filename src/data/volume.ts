import type { HomeAssistant } from '../types';
import { hasFeature } from './playback';
import type { RoomGroup } from './rooms';

const VOLUME_SET = 4;
const VOLUME_MUTE = 8;

/** Lautstärke eines Raums in ganzen Prozent. */
export interface RoomVolume {
  entityId: string;
  name: string;
  level: number;
  muted: boolean;
  canMute: boolean;
}

export type Level = Pick<RoomVolume, 'entityId' | 'level' | 'muted'>;

export function readLevel(hass: HomeAssistant, entityId: string): number | undefined {
  const level = hass.states[entityId]?.attributes['volume_level'];
  return typeof level === 'number' ? Math.round(level * 100) : undefined;
}

/** Alle Räume der Gruppe, deren Lautstärke sich stellen lässt. */
export function readVolumes(hass: HomeAssistant, group: Pick<RoomGroup, 'members'>): RoomVolume[] {
  return group.members.flatMap(({ entityId, name, state }) => {
    const level = readLevel(hass, entityId);
    if (state === 'unavailable' || level === undefined || !hasFeature(hass, entityId, VOLUME_SET)) {
      return [];
    }
    return {
      entityId,
      name,
      level,
      muted: hass.states[entityId]?.attributes['is_volume_muted'] === true,
      canMute: hasFeature(hass, entityId, VOLUME_MUTE),
    };
  });
}

/** Stumme Räume zählen nicht mit, außer wenn alle stumm sind. */
function activeRooms<T extends Level>(rooms: T[]): T[] {
  const unmuted = rooms.filter((room) => !room.muted);
  return unmuted.length ? unmuted : rooms;
}

/** Durchschnitt der hörbaren Räume. Räume auf 0 zählen nicht, sonst wäre 100 nie erreichbar. */
export function groupLevel(rooms: Level[]): number {
  const audible = activeRooms(rooms).filter((room) => room.level > 0);
  if (!audible.length) return 0;
  return Math.round(audible.reduce((sum, room) => sum + room.level, 0) / audible.length);
}

/**
 * Neue Lautstärken, wenn die Gruppe auf `target` gestellt wird. Das Verhältnis bleibt erhalten:
 * - Wer 100 erreicht, bleibt dort. Die übrigen gleichen aus, damit der Durchschnitt stimmt.
 * - Wer auf 0 steht, bleibt auf 0. Stehen alle auf 0, bekommen alle den neuen Wert.
 * - Stumme Räume ziehen im selben Verhältnis mit und bleiben stumm.
 */
export function scaleLevels(rooms: Level[], target: number): Map<string, number> {
  if (target <= 0) return new Map(rooms.map((room) => [room.entityId, 0]));
  const active = activeRooms(rooms);
  const audible = active.filter((room) => room.level > 0).sort((a, b) => b.level - a.level);
  if (!audible.length) return new Map(active.map((room) => [room.entityId, target]));

  const total = target * audible.length;
  let rest = total;
  let levels = audible.reduce((sum, room) => sum + room.level, 0);
  let factor = rest / levels;
  const exact = audible.map((room) => {
    // Von laut nach leise: Nur solange jemand anstößt, ändert sich der Faktor für die übrigen.
    factor = levels > 0 ? rest / levels : factor;
    const level = Math.min(100, room.level * factor);
    rest -= level;
    levels -= room.level;
    return { entityId: room.entityId, level };
  });

  // Runden, ohne die Summe zu verändern. Niemand fällt durch das Runden auf 0.
  const result = new Map(
    exact.map(({ entityId, level }) => [entityId, Math.max(1, Math.floor(level + 1e-9))]),
  );
  let missing = total - [...result.values()].reduce((sum, level) => sum + level, 0);
  for (const { entityId, level } of exact.sort((a, b) => (b.level % 1) - (a.level % 1))) {
    const rounded = result.get(entityId)!;
    if (missing <= 0) break;
    if (rounded >= 100 || rounded > level) continue;
    result.set(entityId, rounded + 1);
    missing -= 1;
  }

  for (const room of rooms) {
    if (active.includes(room) || room.level === 0) continue;
    result.set(room.entityId, Math.min(100, Math.max(1, Math.round(room.level * factor))));
  }
  return result;
}
