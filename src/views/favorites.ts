import { html, nothing, type TemplateResult } from 'lit';
import { MAX_QUICK } from '../config';
import type { FavoritesState } from '../controllers/favorites';
import type { Favorite } from '../data/favorites';
import type { Translate } from '../localize';
import { hourglassIcon, playIcon } from './icons';
import { marqueeView } from './marquee';

export type Tab = 'player' | 'favorites';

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
  /** Namen unter kleinen Kacheln (`show_names`). */
  showNames?: boolean;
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
  const named = small && options.showNames;
  const classes = [
    'favorite',
    quick ? 'quick' : 'row',
    small ? 'small' : '',
    named ? 'named' : '',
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
        ${small ? html`<span class="favorite-label" aria-hidden="true">${marqueeView(favorite.title)}</span>` : nothing}
      </span>
      ${named ? html`<span class="favorite-caption" aria-hidden="true">${marqueeView(favorite.title)}</span>` : nothing}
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
  onShowAll: () => void,
  style: QuickStyle = { row: false, small: false },
  count?: number,
): TemplateResult | typeof nothing {
  if (options.state.status !== 'ready' || !(options.quick ?? options.tiles).length) return nothing;
  return html`<section class="quick-favorites" aria-labelledby="quick-title">
    <div class="quick-inner">
      <div class="section-head">
        <h3 id="quick-title">${options.t('quick_favorites')}</h3>
        <button type="button" class="link" @click=${onShowAll}>${options.t('show_all')}</button>
      </div>
      ${quickList(options, count, style)}
    </div>
  </section>`;
}

/** Reihe kleiner Kacheln in der mittleren Ansicht, ohne Überschrift. */
export function mediumFavoritesView(
  options: FavoritesOptions,
  row: boolean,
  count?: number,
): TemplateResult | typeof nothing {
  if (options.state.status !== 'ready' || !(options.quick ?? options.tiles).length) return nothing;
  return html`<section class="medium-favorites" aria-label=${options.t('quick_favorites')}>
    ${quickList(options, count, { row, small: true })}
  </section>`;
}

/** Ohne `count` zeigt das Raster eine Reihe: so viele Kacheln, wie in die Breite passen. */
function quickList(options: FavoritesOptions, count: number | undefined, style: QuickStyle) {
  const classes = [
    'favorite-grid quick',
    style.row ? 'swipe hscroller' : '',
    style.small ? 'small' : '',
    count || style.row ? '' : 'one-row',
  ];
  return html`<ul class=${classes.filter(Boolean).join(' ')}>
    ${(options.quick ?? options.tiles).slice(0, count ?? MAX_QUICK).map((info) => tile(options, info, true, style.small))}
  </ul>`;
}

/** Alle Favoriten als Liste oder als Kacheln (`quick`), sonst Lade-, Leer- oder Fehlerzustand. */
export function favoritesContent(
  options: FavoritesOptions,
  onRetry: (() => void) | undefined,
  quick?: QuickStyle,
  count?: number,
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
  if (!onRetry && state.status !== 'ready') return notice(t('favorites_no_player'));
  if (state.status === 'error') return notice(t('favorites_error'), true);
  if (state.status !== 'ready') return notice(t('favorites_loading'));
  if (!(options.quick ?? options.tiles).length) return notice(t('favorites_empty'), true);
  if (quick) return quickList(options, count, quick);
  return html`<ul class="favorite-grid">
    ${options.tiles.map((info) => tile(options, info, false))}
  </ul>`;
}

/** Reiter mit allen Favoriten. */
export function favoritesView(
  options: FavoritesOptions,
  onRetry: (() => void) | undefined,
): TemplateResult {
  const { t } = options;
  return html`<section class="favorites" aria-labelledby="favorites-title">
    <h3 id="favorites-title">${t('tab_favorites')}</h3>
    <p class="muted">
      ${
        options.available
          ? t('favorites_hint', { room: options.room })
          : t('favorites_room_unavailable', { room: options.room })
      }
    </p>
    ${favoritesContent({ ...options, quick: undefined }, onRetry)}
  </section>`;
}

/**
 * Lässt von `one-row` nur die Kacheln der ersten Reihen stehen (`fill`: bis zur Höhe der Liste). Der Browser verteilt die Spalten,
 * hier wird nur gezählt; ausgeblendete Kacheln sind auch mit der Tastatur nicht erreichbar.
 */
export function fitTiles(root: ParentNode, rows: number | 'fill' = 1): void {
  for (const list of root.querySelectorAll<HTMLElement>('.one-row')) {
    const columns = getComputedStyle(list).gridTemplateColumns;
    // Ohne Layout, etwa ausgeblendet, steht hier noch die Regel statt der Spaltenbreiten.
    if (!/^[\d.]+px/.test(columns)) continue;
    let lines = rows;
    if (lines === 'fill') {
      const gap = parseFloat(getComputedStyle(list).rowGap) || 0;
      // Kacheln sind quadratisch, mit Namen darunter etwas höher.
      const tile = list.firstElementChild?.getBoundingClientRect().height || parseFloat(columns);
      const line = tile + gap;
      lines = Math.max(1, Math.floor((list.clientHeight + gap + 1) / line));
    }
    const count = columns.split(' ').length * lines;
    [...list.children].forEach((item, index) => item.toggleAttribute('hidden', index >= count));
  }
}
