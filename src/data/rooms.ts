import type { HomeAssistant } from '../types';

export type PlayState = 'playing' | 'paused' | 'idle' | 'unavailable';

export interface Room {
  entityId: string;
  name: string;
  model?: string;
  state: PlayState;
}

/** Eine Gruppe oder ein einzelner Raum. Der erste Eintrag in `members` ist der Koordinator. */
export interface RoomGroup {
  coordinator: Room;
  members: Room[];
  state: PlayState;
}

/** Alle sichtbaren Player der Sonos-Integration, nach Namen sortiert. */
export function findSonosPlayers(hass: HomeAssistant): string[] {
  return Object.values(hass.entities ?? {})
    .filter((entry) => entry !== undefined)
    .filter(
      (entry) =>
        entry.platform === 'sonos' && entry.entity_id.startsWith('media_player.') && !entry.hidden,
    )
    .map((entry) => entry.entity_id)
    .sort((a, b) => roomName(hass, a).localeCompare(roomName(hass, b)));
}

export function isSonos(hass: HomeAssistant, entityId: string): boolean {
  return hass.entities?.[entityId]?.platform === 'sonos';
}

/**
 * Vorbelegung einer neuen Karte: die Sonos-Player, sonst erreichbare andere Player, damit die
 * Kartenauswahl auch ohne Sonos etwas zeigt.
 */
export function suggestPlayers(hass: HomeAssistant): string[] {
  const sonos = findSonosPlayers(hass);
  if (sonos.length) return sonos;
  return Object.keys(hass.states)
    .filter((id) => id.startsWith('media_player.') && !hass.entities?.[id]?.hidden)
    .filter((id) => playState(hass.states[id]?.state) !== 'unavailable')
    .sort((a, b) => roomName(hass, a).localeCompare(roomName(hass, b)))
    .slice(0, 6);
}

export function groupMemberIds(hass: HomeAssistant, entityId: string): string[] {
  const members = hass.states[entityId]?.attributes['group_members'];
  if (!Array.isArray(members)) return [entityId];
  // Direkt nach einer Änderung kann die Liste unvollständig sein. Dann gilt der Raum als einzeln.
  return members.includes(entityId) ? members.filter((id) => typeof id === 'string') : [entityId];
}

export interface RoomOptions {
  /** `false` blendet das Modell überall aus. */
  showModel?: boolean;
  /** Eigene Namen aus der Konfiguration. */
  names?: Record<string, string> | undefined;
}

/** Fasst Räume zu Gruppen zusammen. Jeder Raum kommt genau einmal vor. */
export function buildGroups(
  hass: HomeAssistant,
  entityIds: string[],
  options: RoomOptions = {},
): RoomGroup[] {
  const seen = new Set<string>();
  const groups: RoomGroup[] = [];
  for (const entityId of entityIds) {
    if (seen.has(entityId)) continue;
    const members = groupMemberIds(hass, entityId)
      .filter((id) => !seen.has(id) && (id === entityId || hass.states[id]))
      .map((id) => toRoom(hass, id, options));
    members.forEach((room) => seen.add(room.entityId));
    const coordinator = members[0];
    if (coordinator) groups.push({ coordinator, members, state: coordinator.state });
  }
  return groups;
}

export function groupName(group: RoomGroup): string {
  return group.members.map((room) => room.name).join(' + ');
}

export function countPlaying(groups: RoomGroup[]): number {
  return groups.filter((group) => group.state === 'playing').length;
}

/** Die Gruppe des gewählten Raums, sonst die erste spielende, sonst die erste. */
export function selectGroup(groups: RoomGroup[], entityId?: string): RoomGroup | undefined {
  return (
    groups.find((group) => group.members.some((room) => room.entityId === entityId)) ??
    groups.find((group) => group.state === 'playing') ??
    groups[0]
  );
}

/** Das Modell, außer es lautet wie der Raum (etwa ein Raum namens „Beam“ mit einer Beam). */
export function visibleModel(model: string | null | undefined, name: string): string | undefined {
  const text = model?.trim();
  if (!text) return undefined;
  return text.toLocaleLowerCase() === name.trim().toLocaleLowerCase() ? undefined : text;
}

function toRoom(hass: HomeAssistant, entityId: string, options: RoomOptions): Room {
  const deviceId = hass.entities?.[entityId]?.device_id;
  const name = options.names?.[entityId]?.trim() || roomName(hass, entityId);
  const model =
    options.showModel === false || !deviceId
      ? undefined
      : visibleModel(hass.devices?.[deviceId]?.model, name);
  return {
    entityId,
    name,
    ...(model ? { model } : {}),
    state: playState(hass.states[entityId]?.state),
  };
}

export function roomName(hass: HomeAssistant, entityId: string): string {
  const name = hass.states[entityId]?.attributes['friendly_name'];
  return typeof name === 'string' && name ? name : entityId.replace('media_player.', '');
}

export function playState(state: string | undefined): PlayState {
  switch (state) {
    case undefined:
    case 'unavailable':
    case 'unknown':
      return 'unavailable';
    case 'playing':
    case 'buffering':
      return 'playing';
    case 'paused':
      return 'paused';
    default:
      return 'idle';
  }
}
