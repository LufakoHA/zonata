import { html, nothing, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import type { FavoritesState } from '../controllers/favorites';
import type { Translate } from '../localize';
import { chevronIcon } from '../views/icons';

export interface FavoritesListOptions {
  state: FavoritesState;
  chosen: readonly string[];
  /** Es gibt einen erreichbaren Sonos-Lautsprecher, über den sich Favoriten laden lassen. */
  reachable: boolean;
  t: Translate;
  onToggle: (id: string) => void;
  onMove: (id: string, step: -1 | 1) => void;
  onReset: () => void;
}

/**
 * Favoriten für den Schnellzugriff: angehakte zuerst in ihrer Reihenfolge, darunter der Rest.
 * Gespeichert wird die Kennung; eine unbekannte bleibt stehen, bis man sie abwählt.
 */
export function favoritesListView(options: FavoritesListOptions): TemplateResult {
  const { state, chosen, reachable, t } = options;
  const items = state.status === 'ready' ? state.items : [];
  const known = new Map(items.map((favorite) => [favorite.id, favorite]));
  const rows = [
    ...chosen.map((id) => ({ id, checked: true })),
    ...items.filter(({ id }) => !chosen.includes(id)).map(({ id }) => ({ id, checked: false })),
  ];
  const notice = !reachable
    ? t('ed_favorites_unreachable')
    : state.status === 'error'
      ? t('favorites_error')
      : state.status !== 'ready'
        ? t('favorites_loading')
        : items.length
          ? undefined
          : t('favorites_empty');
  const move = (id: string, title: string, step: -1 | 1, disabled: boolean) => {
    const label = t(step < 0 ? 'ed_move_up' : 'ed_move_down', { name: title });
    return html`<button
      type="button"
      class=${step < 0 ? 'move up' : 'move down'}
      aria-label=${label}
      title=${label}
      ?disabled=${disabled}
      @click=${() => options.onMove(id, step)}
    >
      ${chevronIcon}
    </button>`;
  };
  return html`<fieldset class="favorites">
    <legend>${t('ed_favorites_pick')}</legend>
    <p class="hint">${t('ed_favorites_hint')}</p>
    ${notice ? html`<p class="notice" role="status">${notice}</p>` : nothing}
    <ul>
      ${repeat(
        rows,
        ({ id }) => id,
        ({ id, checked }, index) => {
          const favorite = known.get(id);
          const title = favorite?.title ?? (state.status === 'ready' ? t('ed_favorite_gone') : id);
          return html`<li class=${checked ? 'chosen' : ''} data-id=${id}>
            <label>
              <input type="checkbox" .checked=${checked} @change=${() => options.onToggle(id)} />
              <span>
                ${title} ${favorite?.kind ? html`<small>${favorite.kind}</small>` : nothing}
              </span>
            </label>
            ${
              checked
                ? html`${move(id, title, -1, index === 0)}
                  ${move(id, title, 1, index === chosen.length - 1)}`
                : nothing
            }
          </li>`;
        },
      )}
    </ul>
    ${
      chosen.length
        ? html`<button type="button" class="reset" @click=${options.onReset}>
            ${t('ed_favorites_reset')}
          </button>`
        : nothing
    }
  </fieldset>`;
}
