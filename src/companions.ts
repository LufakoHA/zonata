import { html, nothing, type TemplateResult } from 'lit';
import { BaseCard, lightClass, type GridOptions } from './base-card';
import { suggestLink } from './controllers/link';
import { PopoverController } from './controllers/popover';
import { groupCandidates } from './data/grouping';
import { buildGroups, countPlaying, isSonos, selectGroup, type RoomGroup } from './data/rooms';
import { translator, type Translate } from './localize';
import type { CardConfig, CardKind, HomeAssistant } from './types';
import { chipsView, type ChipGrouping } from './views/chips';
import { favoritesContent, fitTiles } from './views/favorites';
import { groupIcon } from './views/icons';
import { LongPress } from './views/long-press';
import { updateMarquees } from './views/marquee';
import { collapsedView, roomListView } from './views/room-list';
import { scrollListener, updateFades } from './views/scroll-fade';
import { toastView } from './views/toast';

/** Das übernimmt eine Begleitkarte von der Hauptkarte, solange sie nichts Eigenes angibt. */
const INHERITED = [
  'entities',
  'names',
  'show_model',
  'show_favorite_images',
  'show_names',
  'quick_access_favorites',
  'marquee',
  'colors',
] as const;
/** Unter dieser Höhe passt nur eine flache Reihe hinein. */
const FLAT = 80;

/** Räume samt gemeinsam gewähltem Raum, wie ihn alle Begleitkarten brauchen. */
interface Rooms {
  hass: HomeAssistant;
  t: Translate;
  groups: RoomGroup[];
  /** Fehlt, wenn die Karte den gemeinsamen Raum nicht führt. */
  selected: RoomGroup | undefined;
}

/** Kleine Karte neben der Hauptkarte. */
abstract class CompanionCard extends BaseCard {
  abstract override readonly kind: Exclude<CardKind, 'main'>;
  private _merged?: { own: CardConfig; main: CardConfig | undefined; config: CardConfig };
  private _observer?: ResizeObserver;
  private _frame = 0;

  /** Neue Begleitkarten verbinden sich mit einer Hauptkarte, die schon auf der Seite ist. */
  static getStubConfig(): Partial<CardConfig> {
    const link = suggestLink();
    return link ? { link } : {};
  }

  protected override get _settings(): CardConfig | undefined {
    const own = this._config;
    const main = this._link.main;
    if (!own || !main) return own;
    if (this._merged?.own !== own || this._merged.main !== main) {
      const inherited = INHERITED.filter(
        (key) => own[key] === undefined && main[key] !== undefined,
      );
      const config = Object.assign({ ...own }, ...inherited.map((key) => ({ [key]: main[key] })));
      this._merged = { own, main, config };
    }
    return this._merged.config;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (typeof ResizeObserver === 'undefined') return;
    this._observer ??= new ResizeObserver(() => {
      cancelAnimationFrame(this._frame);
      this._frame = requestAnimationFrame(() => this._layout());
    });
    this._observer.observe(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._observer?.disconnect();
    cancelAnimationFrame(this._frame);
  }

  protected override updated(): void {
    this._syncDialog();
    this._layout();
  }

  protected _layout(): void {
    updateMarquees(this.renderRoot, this._settings?.marquee !== false);
    updateFades(this.renderRoot);
  }

  protected override render(): TemplateResult {
    const { hass, _config: config } = this;
    if (!hass || !config) return html``;
    const t = translator(hass);
    const groups = buildGroups(hass, this._playerIds(), this._roomOptions);
    const selected = groups.find((group) =>
      group.members.some((room) => room.entityId === this._selected),
    );
    return html`<ha-card
      class=${`companion ${this.kind}-card ${lightClass(hass)}`}
      @scroll=${scrollListener}
    >
      ${toastView(this._dialog ? undefined : this._toast.toast)}
      ${
        groups.length
          ? this._content({ hass, t, groups, selected: selected ?? this._fallback?.(groups) })
          : html`<p class="message">${t('no_players')}</p>`
      }
    </ha-card>`;
  }

  /** Hinweis, wenn nach kurzer Wartezeit keine andere Karte mit demselben `link` da ist. */
  protected _hint(t: Translate): string | undefined {
    const partners: CardKind[] = ['main', 'rooms', 'favorites'];
    const alone = !partners.some((kind) => kind !== this.kind && this._link.has(kind));
    return alone && this._link.settled ? t('link_hint') : undefined;
  }

  /** Raum, wenn die Karte den gemeinsamen nicht führt. */
  protected _fallback?(groups: RoomGroup[]): RoomGroup | undefined;
  protected abstract _content(rooms: Rooms): TemplateResult;
}

const hintView = (hint: string | undefined) =>
  hint ? html`<p class="link-hint muted">${hint}</p>` : nothing;

/** Räume zum Antippen: als flache Leiste (`chips`) oder als Liste (`list`). */
export class ZonataRoomsCard extends CompanionCard {
  readonly kind = 'rooms';
  private _shown?: string | undefined;
  /** Hauptraum im Fenster „Räume gruppieren“, sonst der gewählte Raum. */
  private _groupRoom?: string | undefined;
  private _press?: LongPress<RoomGroup>;
  private readonly _picker = new PopoverController(this, '.rooms-popover', '.room-current', true);

  static getConfigElement(): HTMLElement {
    return document.createElement('zonata-rooms-card-editor');
  }

  private get _isList(): boolean {
    return this._config?.style === 'list';
  }

  /** Zugeklappte Liste: eine Zeile, die Liste legt sich beim Öffnen über die Karten darunter. */
  private get _collapsed(): boolean {
    return this._isList && this._config?.collapsed !== false;
  }

  getCardSize(): number {
    return this._isList && !this._collapsed ? 2 + this.ownPlayers().length : 1;
  }

  /** Eine Zeile im Raster hat 56 px, genau so hoch sind Leiste und zugeklappte Liste. */
  getGridOptions(): GridOptions {
    if (this._collapsed) return { columns: 12, rows: 1, min_columns: 6, min_rows: 1 };
    if (this._isList) {
      const group = this.offersGrouping();
      const pause = this._config?.show_pause_all;
      return { columns: 12, min_columns: 6, min_rows: 2 + (group ? 1 : 0) + (pause ? 1 : 0) };
    }
    return { columns: 12, rows: 1, min_columns: 3, min_rows: 1 };
  }

  /** Hier steht nur, was die Karte selbst führt. */
  protected override _playerIds(): string[] {
    return this.ownPlayers();
  }

  /** Ohne Angabe bietet eine verbundene Raum-Karte „Gruppieren“ an, statt der Hauptkarte. */
  offersGrouping(): boolean {
    return this._config?.show_group ?? this._config?.link !== undefined;
  }

  protected override _content({ hass, t, groups, selected }: Rooms): TemplateResult {
    const cover = this._cover;
    const onSelect = (group: RoomGroup) => this._setRoom(group.coordinator.entityId);
    const hint = this._hint(t);
    const candidatesOf = (group: RoomGroup) =>
      groupCandidates(hass, this._playerIds(), group, this._roomOptions);
    const main = groups.find((group) => group.coordinator.entityId === this._groupRoom) ?? selected;
    const candidates = main && candidatesOf(main);
    const offered = this.offersGrouping();
    const canGroup = offered && !!candidates && this._canGroup(candidates);
    const openGroup = (group?: RoomGroup) => {
      this._groupRoom = group?.coordinator.entityId;
      this._dialog = 'group';
    };
    const dialog = this._dialogShell(
      this._dialog === 'group' && candidates ? this._groupDialog(candidates, t) : nothing,
    );
    if (!this._isList) {
      const grouping: ChipGrouping | undefined = canGroup
        ? {
            open: () => openGroup(),
            can: (group) => this._canGroup(candidatesOf(group)),
            press: (this._press ??= new LongPress((group) => openGroup(group))),
          }
        : undefined;
      return html`${chipsView({ hass, groups, selected, t, cover, onSelect, hint, grouping })}
      ${dialog}`;
    }
    const pausable = this._pausable(hass, groups);
    const pauseAll = this._config?.show_pause_all;
    const actions =
      canGroup || pauseAll
        ? html`<div class="rooms-actions">
            ${
              canGroup
                ? html`<button
                    type="button"
                    class="secondary group-button"
                    @click=${() => {
                      this._closePicker();
                      openGroup();
                    }}
                  >
                    ${groupIcon}${t('group')}
                  </button>`
                : nothing
            }
            ${pauseAll ? this._pauseAllButton(pausable, t) : nothing}
          </div>`
        : nothing;
    const title = this._config?.title ?? t('title');
    const active = t('active', { count: countPlaying(groups) });
    if (this._collapsed) {
      const pick = (group: RoomGroup) => {
        onSelect(group);
        this._closePicker();
      };
      return html`<div class="rooms-picker">
          ${collapsedView({ hass, selected, t, cover, hint, active, open: this._picker.open, onToggle: () => this._picker.toggle() })}
          ${
            this._picker.open
              ? html`<div
                  class="rooms-popover scroller"
                  popover="manual"
                  role="dialog"
                  aria-label=${title}
                  tabindex="-1"
                >
                  ${hintView(hint)}
                  ${roomListView({ hass, groups, selected, t, cover, onSelect: pick })} ${actions}
                </div>`
              : nothing
          }
        </div>
        ${dialog}`;
    }
    return html`<header class="companion-head">
        <h2>${title}</h2>
        <span class="pill">${active}</span>
      </header>
      ${hintView(hint)} ${roomListView({ hass, groups, selected, t, cover, onSelect })} ${actions}
      ${dialog}`;
  }

  /** Zuklappen; der Fokus geht an die Zeile zurück, die die Liste öffnet. */
  private _closePicker(): void {
    if (!this._picker.open) return;
    this._picker.close();
    this.renderRoot.querySelector<HTMLElement>('.room-current')?.focus();
  }

  /** Der gewählte Chip rückt ins Bild, wenn der Raum wechselt. */
  protected override _layout(): void {
    super._layout();
    const list = this.renderRoot.querySelector<HTMLElement>('.chips');
    const chip = list?.querySelector<HTMLElement>("[aria-current='true']");
    if (!list || !chip || this._shown === this._selected || !list.clientWidth) return;
    const smooth = this._shown !== undefined && !matchMedia('(prefers-reduced-motion)').matches;
    this._shown = this._selected;
    const box = chip.getBoundingClientRect();
    const area = list.getBoundingClientRect();
    const left = list.scrollLeft + box.left - area.left - (area.width - box.width) / 2;
    list.scrollTo({ left, behavior: smooth ? 'smooth' : 'auto' });
  }
}

/** Kacheln der Sonos-Favoriten. Ein Tipp spielt sie im gemeinsam gewählten Raum. */
export class ZonataFavoritesCard extends CompanionCard {
  readonly kind = 'favorites';

  static getConfigElement(): HTMLElement {
    return document.createElement('zonata-favorites-card-editor');
  }

  private get _isRow(): boolean {
    return this._config?.style === 'row';
  }

  getCardSize(): number {
    return this._isRow ? 2 : 3;
  }

  getGridOptions(): GridOptions {
    return { columns: 12, ...(this._isRow && { rows: 2 }), min_columns: 3, min_rows: 1 };
  }

  /** Irgendwo muss ein Favorit spielen: ohne gemeinsamen Raum wie in der Hauptkarte. */
  protected override _fallback(groups: RoomGroup[]): RoomGroup | undefined {
    return selectGroup(groups);
  }

  protected override _content({ hass, t, selected }: Rooms): TemplateResult {
    const { title, quick_access_count: count } = this._config!;
    const sonos = selected && isSonos(hass, selected.coordinator.entityId);
    const browseId = this._browsePlayer(hass);
    this._favorites.ensure(browseId);
    return html`${title ? html`<header class="companion-head"><h2>${title}</h2></header>` : nothing}
    ${hintView(this._hint(t))}
    ${
      sonos
        ? favoritesContent(
            this._favoritesOptions(hass, selected, t, this._cover),
            browseId ? () => void this._favorites.load(browseId) : undefined,
            { row: this._isRow, small: true },
            count,
          )
        : html`<p class="message">${t('favorites_not_sonos')}</p>`
    }`;
  }

  protected override _layout(): void {
    this.toggleAttribute('data-flat', this.clientHeight > 0 && this.clientHeight < FLAT);
    // Mit fester Zeilenzahl füllen die Kacheln die Höhe, sonst sind es höchstens zwei Reihen.
    const fixed = typeof this._config?.grid_options?.rows === 'number';
    fitTiles(this.renderRoot, fixed ? 'fill' : 2);
    super._layout();
  }
}
