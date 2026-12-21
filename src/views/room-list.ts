import { html, nothing, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { missingTitle, readMedia } from '../data/media';
import { groupName, type PlayState, type RoomGroup } from '../data/rooms';
import type { Translate } from '../localize';
import type { HomeAssistant } from '../types';
import { chevronIcon } from './icons';
import { marqueeView } from './marquee';

export interface RoomListOptions {
  hass: HomeAssistant;
  groups: RoomGroup[];
  selected: RoomGroup | undefined;
  t: Translate;
  cover: (picture: string | undefined) => TemplateResult;
  onSelect: (group: RoomGroup) => void;
}

/** Balken, die sich bei laufender Musik bewegen. Der Zustand steht daneben als Text. */
export const barsView = (state: PlayState): TemplateResult =>
  html`<span class="bars ${state}" aria-hidden="true"><i></i><i></i><i></i></span>`;

export function roomListView(options: RoomListOptions): TemplateResult {
  return html`<ul class="rooms scroller">
    ${repeat(
      options.groups,
      (group) => group.coordinator.entityId,
      (group) => html`<li>${roomView(group, options)}</li>`,
    )}
  </ul>`;
}

function roomView(
  group: RoomGroup,
  { hass, selected, t, cover, onSelect }: RoomListOptions,
): TemplateResult {
  const media = readMedia(hass, group.coordinator.entityId);
  const details =
    group.members.length > 1
      ? t('speakers', { count: group.members.length })
      : group.coordinator.model;
  // Ist der Lautsprecher nicht erreichbar, ist unbekannt, ob etwas läuft.
  const fallback = group.state === 'unavailable' ? nothing : t(missingTitle(group.state));
  const nowPlaying = [media.title, media.artist].filter(Boolean).join(' · ') || fallback;
  return html`<button
    type="button"
    class="room"
    aria-current=${group === selected ? 'true' : 'false'}
    @click=${() => onSelect(group)}
  >
    <span class="thumb">${cover(media.picture)}</span>
    <span class="room-text">
      <span class="room-name">${marqueeView(groupName(group))}</span>
      <span class="line">${nowPlaying}</span>
      <span class="line">
        ${[t(`state_${group.state}`), details].filter(Boolean).join(' · ')}
      </span>
    </span>
    ${barsView(group.state)}
  </button>`;
}

/** Zugeklappte Raum-Liste: gewählter Raum oder gewählte Gruppe in einer Zeile, ein Tipp öffnet. */
export function collapsedView(options: {
  hass: HomeAssistant;
  selected: RoomGroup | undefined;
  t: Translate;
  cover: RoomListOptions['cover'];
  /** Hinweis auf die fehlende Verbindung statt des Zustands. */
  hint: string | undefined;
  /** „x aktiv“ */
  active: string;
  open: boolean;
  onToggle: () => void;
}): TemplateResult {
  const { hass, selected, t, cover, hint, active, open, onToggle } = options;
  const media = selected && readMedia(hass, selected.coordinator.entityId);
  const state = selected ? t(`state_${selected.state}`) : '';
  return html`<button
    type="button"
    class="room room-current"
    aria-haspopup="dialog"
    aria-expanded=${open ? 'true' : 'false'}
    @click=${onToggle}
  >
    <span class="thumb">${cover(media?.picture)}</span>
    <span class="room-text">
      <span class="room-name">${marqueeView(selected ? groupName(selected) : t('rooms'))}</span>
      <span class="line">${hint ?? [state, active].filter(Boolean).join(' · ')}</span>
    </span>
    ${selected ? barsView(selected.state) : nothing}
    <span class="room-chevron">${chevronIcon}</span>
    <span class="sr-only">${t(open ? 'hide_rooms' : 'show_rooms')}</span>
  </button>`;
}
