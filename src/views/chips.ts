import { html, nothing, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { readMedia } from '../data/media';
import { groupName, type RoomGroup } from '../data/rooms';
import { groupIcon } from './icons';
import type { LongPress } from './long-press';
import { marqueeView } from './marquee';
import { barsView, type RoomListOptions } from './room-list';

/** Gruppieren aus der Leiste: Symbol am Ende, langes Drücken auf einen Raum. */
export interface ChipGrouping {
  /** Fenster mit dem gewählten Raum als Hauptraum. */
  open: () => void;
  /** Lässt sich dieser Raum als Hauptraum gruppieren? */
  can: (group: RoomGroup) => boolean;
  press: LongPress<RoomGroup>;
}

/** Räume und Gruppen als flache, wischbare Leiste. */
export function chipsView(
  options: RoomListOptions & { hint: string | undefined; grouping: ChipGrouping | undefined },
): TemplateResult {
  const { hass, groups, selected, t, cover, onSelect, hint, grouping } = options;
  const press = grouping?.press;
  return html`<ul class="chips hscroller" aria-label=${t('rooms')}>
    ${hint ? html`<li class="link-hint muted">${hint}</li>` : nothing}
    ${repeat(
      groups,
      (group) => group.coordinator.entityId,
      (group) => {
        const long = grouping?.can(group) ? grouping.press : undefined;
        return html`<li>
          <button
            type="button"
            class="chip"
            aria-current=${group === selected ? 'true' : 'false'}
            aria-describedby=${long ? 'chip-group-hint' : nothing}
            aria-keyshortcuts=${long ? 'Shift+F10' : nothing}
            @click=${(event: MouseEvent) => {
              if (!press?.swallow(event)) onSelect(group);
            }}
            @pointerdown=${(event: PointerEvent) => long?.down(event, group)}
            @pointermove=${(event: PointerEvent) => long?.move(event)}
            @pointerup=${() => long?.cancel()}
            @pointercancel=${() => long?.cancel()}
            @pointerleave=${() => long?.cancel()}
            @contextmenu=${(event: Event) => long?.context(event, group)}
            @keydown=${(event: KeyboardEvent) => long?.key(event, group)}
          >
            <span class="chip-cover"
              >${cover(readMedia(hass, group.coordinator.entityId).picture)}</span
            >
            <span class="chip-name">${marqueeView(groupName(group))}</span>
            ${group.state === 'playing' ? barsView(group.state) : nothing}
            <span class="sr-only">${t(`state_${group.state}`)}</span>
          </button>
        </li>`;
      },
    )}
    ${
      grouping
        ? html`<li>
            <button
              type="button"
              class="chip group-chip group-button"
              title=${t('group_title')}
              aria-label=${t('group_title')}
              @click=${grouping.open}
            >
              ${groupIcon}
            </button>
            <span id="chip-group-hint" hidden>${t('group_press_hint')}</span>
          </li>`
        : nothing
    }
  </ul>`;
}
