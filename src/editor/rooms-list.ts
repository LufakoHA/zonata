import { html, nothing, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import type { Translate } from '../localize';
import { closeIcon, dragIcon, pencilIcon } from '../views/icons';
import { startDrag } from './reorder';

export interface RoomRow {
  id: string;
  /** Name aus Home Assistant. */
  name: string;
  /** Eigener Name aus der Konfiguration. */
  custom: string | undefined;
}

export interface RoomsListOptions {
  rooms: readonly RoomRow[];
  /** Zeile, deren Anzeigename gerade bearbeitet wird. */
  editing: string | undefined;
  /** Die Räume stehen nicht in der Konfiguration, es sind alle gefundenen. */
  automatic: boolean;
  t: Translate;
  onEdit: (id: string) => void;
  /** `undefined`: abgebrochen. `refocus`: Der Fokus kehrt zum Stift zurück. */
  onName: (id: string, name: string | undefined, refocus: boolean) => void;
  onMove: (from: number, to: number, refocus: boolean) => void;
  onRemove: (id: string) => void;
}

/** Lautsprecher in ihrer Reihenfolge, je Zeile mit Anzeigename, Stift, X und Griff. */
export function roomsListView(options: RoomsListOptions): TemplateResult {
  const { rooms, editing, t } = options;
  return html`<fieldset class="rooms">
    <legend>${t('ed_entities')}</legend>
    <p class="hint">${t(options.automatic ? 'ed_entities_auto' : 'ed_entities_help')}</p>
    <ul>
      ${repeat(
        rooms,
        ({ id }) => id,
        (room, index) => row(options, room, index, editing === room.id),
      )}
    </ul>
  </fieldset>`;
}

function row(
  { rooms, t, onEdit, onName, onMove, onRemove }: RoomsListOptions,
  { id, name, custom }: RoomRow,
  index: number,
  editing: boolean,
): TemplateResult {
  const shown = custom ?? name;
  const button = (className: string, label: string, icon: TemplateResult, run: () => void) =>
    html`<button type="button" class=${className} title=${label} aria-label=${label} @click=${run}>
      ${icon}
    </button>`;
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== 'Escape') return;
    // Sonst schlösse Home Assistant den ganzen Editor.
    event.preventDefault();
    event.stopPropagation();
    const value = (event.target as HTMLInputElement).value;
    onName(id, event.key === 'Enter' ? value : undefined, true);
  };
  const onHandleKey = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (!step) return;
    event.preventDefault();
    if (rooms[index + step]) onMove(index, index + step, true);
  };
  const handle = t('ed_drag', { name: shown });
  return html`<li data-id=${id}>
    ${
      editing
        ? html`<input
            type="text"
            class="name-input"
            .value=${custom ?? ''}
            placeholder=${name}
            aria-label=${t('ed_name', { room: name })}
            @keydown=${onKey}
            @blur=${(event: Event) => onName(id, (event.target as HTMLInputElement).value, false)}
          />`
        : html`<span class="room-name">
            <span>${shown}</span>
            ${custom ? html`<small>${name}</small>` : nothing}
          </span>`
    }
    ${editing ? nothing : button('tool rename', t('ed_rename', { name: shown }), pencilIcon, () => onEdit(id))}
    ${button('tool remove', t('ed_remove', { name: shown }), closeIcon, () => onRemove(id))}
    <button
      type="button"
      class="tool handle"
      title=${handle}
      aria-label=${handle}
      @pointerdown=${(event: PointerEvent) =>
        startDrag(event, (event.currentTarget as HTMLElement).closest('li')!, (from, to) =>
          onMove(from, to, false),
        )}
      @keydown=${onHandleKey}
    >
      ${dragIcon}
    </button>
  </li>`;
}
