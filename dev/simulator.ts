import type { HomeAssistant } from '../src/types';
import { PLAYLIST, withState } from './mock-hass';

/** Verhalten der nachgestellten Dienste. „silent“: Aufruf gelingt, der Lautsprecher tut nichts. */
export type ServiceMode = 'normal' | 'slow' | 'silent' | 'error';

const DELAY_MS: Record<ServiceMode, number> = { normal: 150, slow: 2500, silent: 150, error: 150 };

type Data = Record<string, unknown>;

const NO_MEDIA = Object.fromEntries(
  ['title', 'artist', 'album_name', 'playlist', 'channel', 'duration', 'position']
    .map((key) => [`media_${key}`, undefined] as [string, unknown])
    .concat([['entity_picture', undefined]]),
);

/** Stellt die Dienste der Sonos-Integration so weit nach, dass die Vorschau bedienbar ist. */
export class Simulator {
  mode: ServiceMode = 'normal';
  private hass: HomeAssistant;

  constructor(
    initial: HomeAssistant,
    private readonly publish: (hass: HomeAssistant) => void,
  ) {
    this.hass = {
      ...initial,
      callService: (domain, service, data = {}, target) =>
        this.call(`${domain}.${service}`, data, [target?.entity_id ?? []].flat()),
    };
    publish(this.hass);
    setInterval(() => this.playOn(), 1000);
  }

  setLanguage(language: string): void {
    this.update({ ...this.hass, language, locale: { language } });
  }

  private async call(service: string, data: Data, entityIds: string[]): Promise<void> {
    const { mode } = this;
    await new Promise((resolve) => setTimeout(resolve, DELAY_MS[mode]));
    if (mode === 'error') throw { message: 'UPnP Error 800 (simuliert)' };
    if (mode === 'silent') return;
    if (service === 'media_player.join') {
      for (const id of data['group_members'] as string[]) await this.join(entityIds[0]!, id);
      return;
    }
    const handler = this.handlers[service];
    if (!handler) throw { message: `Action ${service} not found` };
    for (const entityId of entityIds) handler(entityId, data);
  }

  private readonly handlers: Record<string, (entityId: string, data: Data) => void> = {
    'media_player.media_play': (id) => this.setPlaying(id, 'playing'),
    'media_player.media_pause': (id) => this.setPlaying(id, 'paused'),
    'media_player.media_next_track': (id) => this.skip(id, 1),
    'media_player.media_previous_track': (id) => this.skip(id, -1),
    'media_player.media_seek': (id, data) =>
      this.changeGroup(id, { attributes: positionNow(Number(data['seek_position'])) }),
    'media_player.shuffle_set': (id, data) => this.changeGroup(id, { attributes: data }),
    'media_player.repeat_set': (id, data) => this.changeGroup(id, { attributes: data }),
    'media_player.unjoin': (id) => this.leave(id),
    'media_player.volume_set': (id, data) => this.changeRoom(id, data),
    'media_player.volume_mute': (id, data) => this.changeRoom(id, data),
  };

  private setPlaying(entityId: string, state: string): void {
    this.changeGroup(entityId, { state, attributes: positionNow(this.position(entityId)) });
  }

  private skip(entityId: string, step: number): void {
    const title = this.attributes(entityId)['media_title'];
    const index = PLAYLIST.findIndex((track) => track.media_title === title);
    const track = PLAYLIST[(index + step + PLAYLIST.length) % PLAYLIST.length]!;
    this.changeGroup(entityId, { attributes: { ...track, ...positionNow(0) } });
  }

  /** Am Ende eines Titels folgt der nächste. */
  private playOn(): void {
    for (const [entityId, entity] of Object.entries(this.hass.states)) {
      const duration = Number(entity?.attributes['media_duration']);
      const isCoordinator = this.members(entityId)[0] === entityId;
      if (entity?.state !== 'playing' || !isCoordinator || !duration) continue;
      if (this.position(entityId) >= duration) this.skip(entityId, 1);
    }
  }

  private position(entityId: string): number {
    const attributes = this.attributes(entityId);
    const since = Date.now() - Date.parse(String(attributes['media_position_updated_at']));
    const running = this.hass.states[entityId]?.state === 'playing' ? since / 1000 : 0;
    return Number(attributes['media_position'] ?? 0) + (running || 0);
  }

  private attributes(entityId: string): Data {
    return this.hass.states[entityId]?.attributes ?? {};
  }

  private members(entityId: string): string[] {
    return (this.attributes(entityId)['group_members'] as string[] | undefined) ?? [entityId];
  }

  /** Medien und Zustand gelten immer für die ganze Gruppe. */
  private changeGroup(entityId: string, change: { state?: string; attributes?: Data }): void {
    let hass = this.hass;
    for (const id of this.members(entityId)) hass = withState(hass, id, change);
    this.update(hass);
  }

  /** Wie die Integration: ein Raum nach dem anderen, Medien und Zustand kommen vom Koordinator. */
  private async join(coordinatorId: string, entityId: string): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 400));
    this.leave(entityId);
    const members = [...this.members(coordinatorId), entityId];
    const { state, attributes } = this.hass.states[coordinatorId]!;
    const shared = Object.fromEntries(
      Object.entries(attributes).filter(([key]) =>
        /^(media_|entity_picture|shuffle|repeat)/.test(key),
      ),
    );
    let hass = withState(this.hass, entityId, { state, attributes: { ...NO_MEDIA, ...shared } });
    for (const id of members)
      hass = withState(hass, id, { attributes: { group_members: members } });
    this.update(hass);
  }

  /** Der Raum steht danach allein und ohne Inhalt da, die übrigen spielen weiter. */
  private leave(entityId: string): void {
    const members = this.members(entityId);
    if (members.length < 2) return;
    const rest = members.filter((id) => id !== entityId);
    let hass = withState(this.hass, entityId, {
      state: 'idle',
      attributes: { ...NO_MEDIA, group_members: [entityId] },
    });
    for (const id of rest) hass = withState(hass, id, { attributes: { group_members: rest } });
    this.update(hass);
  }

  private changeRoom(entityId: string, attributes: Data): void {
    this.update(withState(this.hass, entityId, { attributes }));
  }

  private update(hass: HomeAssistant): void {
    this.hass = hass;
    this.publish(hass);
  }
}

function positionNow(position: number): Data {
  return { media_position: position, media_position_updated_at: new Date().toISOString() };
}
