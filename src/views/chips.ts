import { html, nothing, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { readMedia } from '../data/media';
import { groupName } from '../data/rooms';
import { marqueeView } from './marquee';
import { barsView, type RoomListOptions } from './room-list';

/** Räume und Gruppen als flache, wischbare Leiste. */
export function chipsView(options: RoomListOptions & { hint: string | undefined }): TemplateResult {
  const { hass, groups, selected, t, cover, onSelect, hint } = options;
  return html`<ul class="chips hscroller" aria-label=${t('rooms')}>
    ${hint ? html`<li class="link-hint muted">${hint}</li>` : nothing}
    ${repeat(
      groups,
      (group) => group.coordinator.entityId,
      (group) =>
        html`<li>
          <button
            type="button"
            class="chip"
            aria-current=${group === selected ? 'true' : 'false'}
            @click=${() => onSelect(group)}
          >
            <span class="chip-cover"
              >${cover(readMedia(hass, group.coordinator.entityId).picture)}</span
            >
            <span class="chip-name">${marqueeView(groupName(group))}</span>
            ${group.state === 'playing' ? barsView(group.state) : nothing}
            <span class="sr-only">${t(`state_${group.state}`)}</span>
          </button>
        </li>`,
    )}
  </ul>`;
}
