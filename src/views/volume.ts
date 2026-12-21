import { html, nothing, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import type { RoomVolume } from '../data/volume';
import type { Translate } from '../localize';
import { mutedIcon, volumeIcon } from './icons';
import { sliderView } from './slider';

export interface VolumeActions {
  dragRoom: (entityId: string, level: number) => void;
  dragGroup: (level: number) => void;
  commit: () => void;
  mute: (rooms: RoomVolume[], muted: boolean) => void;
}

export interface VolumeOptions {
  rooms: RoomVolume[];
  /** Wert des Gruppenreglers. */
  level: number;
  t: Translate;
  actions: VolumeActions;
}

export function volumeView(options: VolumeOptions): TemplateResult | typeof nothing {
  const { rooms, level, t, actions } = options;
  const [first] = rooms;
  if (!first) return nothing;
  if (rooms.length === 1) {
    return html`<div class="volume">${roomVolumeView(first, t('volume'), t, actions)}</div>`;
  }
  return html`<div class="volume">
    ${rowView({
      label: t('group_volume'),
      level,
      muted: rooms.every((room) => room.muted),
      canMute: rooms.some((room) => room.canMute),
      t,
      onInput: actions.dragGroup,
      onCommit: actions.commit,
      onMute: (muted) => actions.mute(rooms, muted),
    })}
    <ul class="room-volumes">
      ${repeat(
        rooms,
        (room) => room.entityId,
        (room) => html`<li>${roomVolumeView(room, room.name, t, actions)}</li>`,
      )}
    </ul>
  </div>`;
}

/** Eine Zeile: Stumm, Regler, Wert. Bei Gruppen der Gruppenregler. */
export function compactVolumeView(options: VolumeOptions): TemplateResult | typeof nothing {
  const { rooms, level, t, actions } = options;
  const [first] = rooms;
  if (!first) return nothing;
  if (rooms.length === 1) {
    return rowView({
      ...first,
      label: t('volume'),
      t,
      onInput: (value) => actions.dragRoom(first.entityId, value),
      onCommit: actions.commit,
      onMute: (muted) => actions.mute([first], muted),
      compact: true,
    });
  }
  return rowView({
    label: t('group_volume'),
    level,
    muted: rooms.every((room) => room.muted),
    canMute: rooms.some((room) => room.canMute),
    t,
    onInput: actions.dragGroup,
    onCommit: actions.commit,
    onMute: (muted) => actions.mute(rooms, muted),
    compact: true,
  });
}

export function roomVolumeView(
  room: RoomVolume,
  label: string,
  t: Translate,
  actions: Pick<VolumeActions, 'dragRoom' | 'commit' | 'mute'>,
): TemplateResult {
  return rowView({
    ...room,
    label,
    t,
    onInput: (level) => actions.dragRoom(room.entityId, level),
    onCommit: actions.commit,
    onMute: (muted) => actions.mute([room], muted),
  });
}

interface RowOptions {
  label: string;
  level: number;
  muted: boolean;
  canMute: boolean;
  t: Translate;
  onInput: (level: number) => void;
  onCommit: () => void;
  onMute: (muted: boolean) => void;
  /** Wert neben dem Regler statt darüber. */
  compact?: boolean;
}

function rowView(options: RowOptions): TemplateResult {
  const { label, level, muted, canMute, t, onInput, onCommit, onMute, compact } = options;
  const percent = t('percent', { level });
  const muteLabel = t(muted ? 'unmute' : 'mute');
  const slider = sliderView({
    label,
    value: level,
    max: 100,
    text: muted ? `${t('muted')}, ${percent}` : percent,
    onInput,
    onCommit,
  });
  return html`<div class=${compact ? 'volume-row inline' : 'volume-row'}>
    ${
      canMute
        ? html`<button
            type="button"
            class=${muted ? 'round mute on' : 'round mute'}
            aria-label=${`${label}: ${muteLabel}`}
            title=${muteLabel}
            @click=${() => onMute(!muted)}
          >
            ${muted ? mutedIcon : volumeIcon}
          </button>`
        : nothing
    }
    ${
      compact
        ? html`<div class="volume-main">${slider}</div>
            <span class="volume-value" aria-hidden="true">${muted ? t('muted') : percent}</span>`
        : html`<div class="volume-main">
            <div class="volume-head" aria-hidden="true">
              <span class="volume-name">${label}</span>
              <span class="volume-value">${muted ? `${t('muted')} · ${percent}` : percent}</span>
            </div>
            ${slider}
          </div>`
    }
  </div>`;
}
