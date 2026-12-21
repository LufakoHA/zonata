import { html, nothing, type TemplateResult } from 'lit';
import type { FavoritesState } from '../controllers/favorites';
import type { Favorite } from '../data/favorites';
import type { Translate } from '../localize';
import { hourglassIcon, playIcon } from './icons';

export type Tab = 'player' | 'favorites';

/** Höchstens so viele Kacheln im Schnellzugriff unter der Wiedergabe. */
export const QUICK_COUNT = 6;
/** Kacheln in der Reihe der mittleren Ansicht. */
export const MEDIUM_COUNT = 4;

/** Darstellung des Schnellzugriffs. */
export interface QuickStyle {
  /** Eine wischbare Reihe statt eines Rasters. */
  row: boolean;
  /** Kleine Kacheln nur mit Bild, der Name steht im Tooltip und für Bildschirmleser. */
  small: boolean;
}

export interface FavoriteTileInfo {
  favorite: Favorite;
  picture: string | undefined;
  playing: boolean;
}

export interface FavoritesOptions {
  state: FavoritesState;
  tiles: FavoriteTileInfo[];
  /** Eigene Auswahl für den Schnellzugriff in ihrer Reihenfolge, sonst die ersten. */
  quick?: FavoriteTileInfo[] | undefined;
  /** Name des Raums oder der Gruppe, in dem gespielt wird. */
  room: string;
  /** `false`, wenn der Raum nicht erreichbar ist. */
  available: boolean;
  /** Kennung des Favoriten, der gerade gestartet wird. */
  starting: string | undefined;
  t: Translate;
  cover: (picture: string | undefined) => TemplateResult;
  onPlay: (favorite: Favorite) => void;
}

/** Umschalter „Wiedergabe“ / „Sonos Favoriten“ mit Pfeiltasten wie bei Reitern üblich. */
export function tabsView(tab: Tab, t: Translate, onSelect: (tab: Tab) => void): TemplateResult {
  const tabs: Tab[] = ['player', 'favorites'];
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next = tab === 'player' ? 'favorites' : 'player';
    onSelect(next);
    const list = event.currentTarget as HTMLElement;
    queueMicrotask(() => list.querySelector<HTMLElement>(`#tab-${next}`)?.focus());
  };
  return html`<div class="tabs" role="tablist" aria-label=${t('tabs')} @keydown=${onKeyDown}>
    ${tabs.map(
      (entry) =>
        html`<button
          type="button"
          role="tab"
          id=${`tab-${entry}`}
          aria-controls=${`panel-${entry}`}
          aria-selected=${entry === tab ? 'true' : 'false'}
          tabindex=${entry === tab ? '0' : '-1'}
          @click=${() => onSelect(entry)}
        >
          ${entry === 'player' ? t('tab_player') : favoritesLabel(t('tab_favorites'))}
        </button>`,
    )}
  </div>`;
}

/** „Sonos“ entfällt auf sehr schmalen Karten nur fürs Auge, Bildschirmleser lesen es weiter. */
function favoritesLabel(label: string) {
  const [, brand, rest] = /^(Sonos )(.*)$/.exec(label) ?? [];
  return rest ? html`<span class="brand">${brand}</span>${rest}` : label;
}

function tile(
  options: FavoritesOptions,
  info: FavoriteTileInfo,
  quick: boolean,
  small = false,
): TemplateResult {
  const { favorite, picture, playing } = info;
  const { t, room, available, starting } = options;
  const isStarting = starting === favorite.id;
  const name = favorite.kind ? `${favorite.title} (${favorite.kind})` : favorite.title;
  const status = isStarting ? t('favorite_starting') : playing ? t('favorite_playing') : '';
  const classes = [
    'favorite',
    quick ? 'quick' : 'row',
    small ? 'small' : '',
    playing ? 'playing' : '',
  ];
  return html`<li>
    <button
      type="button"
      class=${classes.filter(Boolean).join(' ')}
      title=${small ? [name, status].filter(Boolean).join(', ') : nothing}
      aria-label=${[t('favorite_play', { name, room }), status].filter(Boolean).join(', ')}
      ?disabled=${!available || starting !== undefined}
      @click=${() => options.onPlay(favorite)}
    >
      <span class="favorite-art">
        ${options.cover(picture)}
        ${small && status ? html`<span class="favorite-badge">${isStarting ? hourglassIcon : playIcon}</span>` : nothing}
      </span>
      <span class="favorite-text">
        <span class="favorite-title">${favorite.title}</span>
        ${favorite.kind ? html`<span class="muted">${favorite.kind}</span>` : nothing}
        ${status ? html`<span class="favorite-status">${status}</span>` : nothing}
      </span>
    </button>
  </li>`;
}

/** Schnellzugriff unter der Wiedergabe. Ohne Favoriten entfällt er ganz. */
export function quickFavoritesView(
  options: FavoritesOptions,
  /** Fehlt, wenn der Reiter „Sonos Favoriten“ ausgeblendet ist. */
  onShowAll: (() => void) | undefined,
  style: QuickStyle = { row: false, small: false },
  count = QUICK_COUNT,
): TemplateResult | typeof nothing {
  if (options.state.status !== 'ready' || !(options.quick ?? options.tiles).length) return nothing;
  return html`<section class="quick-favorites" aria-labelledby="quick-title">
    <div class="quick-inner">
      <div class="section-head">
        <h3 id="quick-title">${options.t('quick_favorites')}</h3>
        ${
          onShowAll
            ? html`<button type="button" class="link" @click=${onShowAll}>
                ${options.t('show_all')}
              </button>`
            : nothing
        }
      </div>
      ${quickList(options, count, style)}
    </div>
  </section>`;
}

/** Reihe kleiner Kacheln in der mittleren Ansicht, ohne Überschrift. */
export function mediumFavoritesView(
  options: FavoritesOptions,
  row: boolean,
  count = row ? QUICK_COUNT : MEDIUM_COUNT,
): TemplateResult | typeof nothing {
  if (options.state.status !== 'ready' || !(options.quick ?? options.tiles).length) return nothing;
  return html`<section class="medium-favorites" aria-label=${options.t('quick_favorites')}>
    ${quickList(options, count, { row, small: true }, true)}
  </section>`;
}

function quickList(options: FavoritesOptions, count: number, style: QuickStyle, four = false) {
  const classes = [
    'favorite-grid quick',
    style.row ? 'swipe hscroller' : '',
    style.small ? 'small' : '',
    four && !style.row ? 'four' : '',
  ];
  return html`<ul class=${classes.filter(Boolean).join(' ')}>
    ${(options.quick ?? options.tiles).slice(0, count).map((info) => tile(options, info, true, style.small))}
  </ul>`;
}

/** Reiter mit allen Favoriten, Lade-, Leer- und Fehlerzustand. */
export function favoritesView(
  options: FavoritesOptions,
  onRetry: (() => void) | undefined,
): TemplateResult {
  const { state, t } = options;
  const notice = (text: string, retry = false) =>
    html`<div class="favorites-notice" role="status">
      <p>${text}</p>
      ${
        retry && onRetry
          ? html`<button type="button" class="secondary" @click=${onRetry}>${t('retry')}</button>`
          : nothing
      }
    </div>`;
  let content: TemplateResult;
  if (!onRetry && state.status !== 'ready') content = notice(t('favorites_no_player'));
  else if (state.status === 'error') content = notice(t('favorites_error'), true);
  else if (state.status !== 'ready') content = notice(t('favorites_loading'));
  else if (!options.tiles.length) content = notice(t('favorites_empty'), true);
  else
    content = html`<ul class="favorite-grid">
      ${options.tiles.map((info) => tile(options, info, false))}
    </ul>`;
  return html`<section class="favorites" aria-labelledby="favorites-title">
    <h3 id="favorites-title">${t('tab_favorites')}</h3>
    <p class="muted">
      ${
        options.available
          ? t('favorites_hint', { room: options.room })
          : t('favorites_room_unavailable', { room: options.room })
      }
    </p>
    ${content}
  </section>`;
}
