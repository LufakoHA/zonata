import type { HomeAssistant } from '../types';
import { hasFeature } from './playback';
import { buildGroups, type Room, type RoomGroup, type RoomOptions } from './rooms';
import { readVolumes, type RoomVolume } from './volume';

const GROUPING = 524288;

/** Ein Raum im Fenster „Gruppieren“. */
export interface GroupCandidate {
  room: Room;
  member: boolean;
  /** Koordinator der gewählten Gruppe. Seine Musik läuft überall, er bleibt immer dabei. */
  main: boolean;
  available: boolean;
  /** Namen der übrigen Räume, wenn der Raum zu einer anderen Gruppe gehört. */
  groupedWith: string[];
  volume: RoomVolume | undefined;
}

/** Alle Räume der Karte und alle Mitglieder der Gruppe. Die Reihenfolge bleibt beim Umgruppieren. */
export function groupCandidates(
  hass: HomeAssistant,
  playerIds: string[],
  group: RoomGroup,
  options: RoomOptions = {},
): GroupCandidate[] {
  const groups = buildGroups(hass, playerIds, options);
  const rooms = new Map(
    [...groups.flatMap((entry) => entry.members), ...group.members].map((room) => [
      room.entityId,
      room,
    ]),
  );
  const ids = new Set([...playerIds, ...rooms.keys()]);
  return [...ids].flatMap((id) => {
    const room = rooms.get(id);
    if (!room) return [];
    const member = group.members.some((entry) => entry.entityId === id);
    const own = groups.find((entry) => entry.members.some((other) => other.entityId === id));
    return {
      room,
      member,
      main: id === group.coordinator.entityId,
      available: room.state !== 'unavailable' && hasFeature(hass, id, GROUPING),
      groupedWith: member
        ? []
        : (own?.members ?? []).filter((other) => other.entityId !== id).map((other) => other.name),
      volume: readVolumes(hass, { members: [room] })[0],
    };
  });
}

/** Gruppieren lohnt sich nur, wenn der Hauptraum und mindestens ein weiterer bereit sind. */
export function canGroup(candidates: GroupCandidate[]): boolean {
  return (
    candidates.some((entry) => entry.main && entry.available) &&
    candidates.some((entry) => !entry.main && entry.available)
  );
}
