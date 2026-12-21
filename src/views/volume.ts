import { html, nothing, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import type { RoomVolume } from '../data/volume';
import type { Translate } from '../localize';
import { chevronIcon, mutedIcon, volumeIcon } from './icons';
import { sliderView } from './slider';

export interface VolumeActions {
  dragRoom: (entityId: string, level: number) => void;
  dragGroup: (level: number) => void;
  commit: () => void;
  mute: (rooms: RoomVolume[], muted: boolean) => void;
}

/** Einzelregler einer Gruppe: Pfeil neben dem Gruppenregler und Popover daran. */
export interface RoomPopover {
  open: boolean;
  onToggle: () => void;
}

export interface VolumeOptions {
  rooms: RoomVolume[];
  /** Wert des Gruppenreglers. */
  level: number;
  t: Translate;
  actions: VolumeActions;
  popover: RoomPopover;
  /** Eine Zeile ohne Rahmen (mittlere und Mini-Ansicht). */
  compact?: boolean;
}

/** Ein Raum: sein Regler. Gruppe: der Gruppenregler, die Räume stehen im Popover. */
export function volumeView(options: VolumeOptions): TemplateResult | typeof nothing {
  const { rooms, level, t, actions, popover, compact = false } = options;
  const [first] = rooms;
  if (!first) return nothing;
  const className = compact ? 'volume compact-volume' : 'volume';
  if (rooms.length === 1) {
    return html`<div class=${`${className} single`}>
      ${roomVolumeView(first, t('volume'), t, actions, compact)}
    </div>`;
  }
  const toggleText = t(popover.open ? 'room_volumes_hide' : 'room_volumes_show');
  return html`<div class=${className}>
    ${rowView({
      label: t('group_volume'),
      level,
      muted: rooms.every((room) => room.muted),
      canMute: rooms.some((room) => room.canMute),
      t,
      onInput: actions.dragGroup,
      onCommit: actions.commit,
      onMute: (muted) => actions.mute(rooms, muted),
      compact,
      trailing: html`<button
        type="button"
        class="round icon-button volumes-button"
        aria-label=${toggleText}
        title=${toggleText}
        aria-haspopup="dialog"
        aria-expanded=${popover.open ? 'true' : 'false'}
        @click=${popover.onToggle}
      >
        ${chevronIcon}
      </button>`,
    })}
    ${
      popover.open
        ? html`<div
            class="volume-popover scroller"
            popover="manual"
            role="dialog"
            aria-label=${t('room_volumes')}
            tabindex="-1"
          >
            <ul class="room-volumes">
              ${repeat(
                rooms,
                (room) => room.entityId,
                (room) => html`<li>${roomVolumeView(room, room.name, t, actions)}</li>`,
              )}
            </ul>
          </div>`
        : nothing
    }
  </div>`;
}

export function roomVolumeView(
  room: RoomVolume,
  label: string,
  t: Translate,
  actions: Pick<VolumeActions, 'dragRoom' | 'commit' | 'mute'>,
  compact = false,
): TemplateResult {
  return rowView({
    ...room,
    label,
    t,
    onInput: (level) => actions.dragRoom(room.entityId, level),
    onCommit: actions.commit,
    onMute: (muted) => actions.mute([room], muted),
    compact,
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
  /** Knopf am Ende der Zeile. */
  trailing?: TemplateResult;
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
    ${options.trailing ?? nothing}
  </div>`;
}
