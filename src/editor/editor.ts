import { html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { keyed } from 'lit/directives/keyed.js';
import { COLORS, normalize, parseConfig } from '../config';
import { FavoritesController } from '../controllers/favorites';
import { mainConfig } from '../controllers/link';
import { loadFavorites } from '../data/favorites';
import { findSonosPlayers, playState, roomName } from '../data/rooms';
import { translator, type TextKey, type Translate } from '../localize';
import { editorStyles } from '../styles';
import type { CardConfig, CardKind, ColorName, HomeAssistant } from '../types';
import { favoritesListView } from './favorites-list';
import { loadHaForm } from './load-form';
import {
  applyForm,
  moveFavorite,
  moveItem,
  setName,
  setPlayers,
  toForm,
  toggleFavorite,
  type FormData,
} from './model';
import { roomsListView } from './rooms-list';
import { addPlayerSchema, EDITOR_GROUPS, groupSchema, type FormField, type Group } from './schema';

/** Theme-Variablen, mit denen eine eigene Farbe startet. */
const THEME_COLORS: Record<ColorName, string> = {
  accent: '--primary-color',
  surface: '--card-background-color',
  raised: '--secondary-background-color',
  border: '--divider-color',
  text: '--primary-text-color',
  text_muted: '--secondary-text-color',
};
/** Felder mit einem erklärenden Satz darunter. */
const HELP: ReadonlySet<string> = new Set([
  'keep_group',
  'link',
  'title',
  'show_rooms',
  'quick_show',
  'quick_access_count',
  'layout',
  'layout_breakpoint',
  'height_mode',
  'show_favorite_images',
  'collapsed',
  'show_names',
]);

/** Grafischer Editor der Karte: Gruppen zum Aufklappen, die Felder zeichnet `ha-form`. */
export class ZonataCardEditor extends LitElement {
  static override styles = editorStyles;

  static override properties = {
    hass: { attribute: false },
    _config: { state: true },
    _ready: { state: true },
    _status: { state: true },
    _editing: { state: true },
  };

  declare hass?: HomeAssistant;
  declare private _config?: CardConfig;
  /** `ha-form` ist geladen; `false`, wenn es das nicht gibt. */
  declare private _ready?: boolean;
  /** Ansage für Bildschirmleser nach dem Verschieben. */
  declare private _status: string;
  /** Raum, dessen Anzeigename gerade ein Textfeld ist. */
  declare private _editing?: string | undefined;

  private readonly _favorites = new FavoritesController(this, (entityId) =>
    loadFavorites(this.hass!, entityId),
  );
  protected readonly kind: CardKind = 'main';
  private _opened?: Set<Group>;

  constructor() {
    super();
    this._status = '';
  }

  /** Eine ungültige Konfiguration lehnt der Editor ab, dann zeigt Home Assistant das YAML. */
  setConfig(config: CardConfig): void {
    parseConfig(config);
    this._config = normalize(config);
  }

  private get _open(): Set<Group> {
    return (this._opened ??= new Set([EDITOR_GROUPS[this.kind][0]!]));
  }

  override connectedCallback(): void {
    super.connectedCallback();
    void loadHaForm().then(() => (this._ready = Boolean(customElements.get('ha-form'))));
  }

  protected override updated(changed: PropertyValues): void {
    if (this._open.has('favorites') || changed.has('_config')) this._loadFavorites();
  }

  private _loadFavorites(): void {
    const player = this._open.has('favorites') ? this._browsePlayer() : undefined;
    if (player) this._favorites.ensure(player);
  }

  protected override render(): TemplateResult | typeof nothing {
    const { hass, _config: config } = this;
    if (!hass || !config) return nothing;
    const t = translator(hass);
    if (this._ready === false) return html`<p class="notice">${t('ed_no_form')}</p>`;
    if (!this._ready) return nothing;
    const data = toForm(config, this._themeColors());
    return html`<div class="editor">
      ${EDITOR_GROUPS[this.kind].map(
        (group) =>
          html`<details
            data-group=${group}
            ?open=${this._open.has(group)}
            @toggle=${(event: Event) => this._toggle(group, event)}
          >
            <summary>${t(`ed_group_${group}`)}</summary>
            <div class="fields">
              ${this._open.has(group) ? this._group(group, data, config, hass, t) : nothing}
            </div>
          </details>`,
      )}
      <p class="sr-only" role="status">${this._status}</p>
    </div>`;
  }

  private _group(
    group: Group,
    data: FormData,
    config: CardConfig,
    hass: HomeAssistant,
    t: Translate,
  ): TemplateResult {
    return html`${group === 'rooms' ? this._roomsList(config, hass, t) : nothing}
      <ha-form
        .hass=${hass}
        .data=${data}
        .schema=${groupSchema(group, data, t, this.kind)}
        .computeLabel=${(field: FormField) => this._label(field.name, t)}
        .computeHelper=${(field: FormField) => this._help(field.name, t)}
        @value-changed=${this._onForm}
      ></ha-form>
      ${group === 'favorites' ? this._favoritesList(config, t) : nothing}
      ${group === 'colors' ? html`<p class="hint">${t('ed_colors_hint')}</p>` : nothing}`;
  }

  /** Erklärender Satz unter einem Feld. „Gruppieren“ wirkt in Haupt- und Raum-Karte verschieden. */
  private _help(name: string, t: Translate): string | undefined {
    if (name === 'show_group')
      return t(this.kind === 'rooms' ? 'ed_group_rooms_help' : 'ed_group_main_help');
    return HELP.has(name) ? t(`ed_${name}_help` as TextKey) : undefined;
  }

  private _label(name: string, t: Translate): string {
    // Home Assistant fragt auch für das Raster ohne Namen nach einer Beschriftung.
    if (!name) return '';
    if (name.startsWith('custom:')) {
      return t('ed_custom_color', {
        color: t(`ed_color_${name.slice('custom:'.length)}` as TextKey),
      });
    }
    if (name.startsWith('color:')) return t(`ed_color_${name.slice('color:'.length)}` as TextKey);
    return t(`ed_${name}` as TextKey);
  }

  private _roomsList(config: CardConfig, hass: HomeAssistant, t: Translate): TemplateResult {
    const players = this._players(config, hass);
    return html`${roomsListView({
      rooms: players.map((id) => ({
        id,
        name: roomName(hass, id),
        custom: config.names?.[id]?.trim() || undefined,
      })),
      editing: this._editing,
      hint: config.entities?.length
        ? 'ed_entities_help'
        : this.kind === 'main'
          ? 'ed_entities_auto'
          : 'ed_entities_linked',
      t,
      onEdit: (id) => void this._rename(id),
      onName: (id, name, refocus) => void this._setName(id, name, refocus),
      onMove: (from, to, refocus) => void this._movePlayer(players, from, to, refocus, t),
      onRemove: (id) =>
        this._save(
          setPlayers(
            this._config!,
            players.filter((entry) => entry !== id),
          ),
        ),
    })}
    ${
      // Nach dem Hinzufügen ein neues, leeres Feld: Das alte behielte die Auswahl.
      keyed(
        players.join(),
        html`<ha-form
          .hass=${hass}
          .data=${{}}
          .schema=${addPlayerSchema(players)}
          .computeLabel=${(field: FormField) => this._label(field.name, t)}
          @value-changed=${(event: CustomEvent<{ value: FormData }>) => {
            event.stopPropagation();
            const id = event.detail.value['add_player'];
            if (typeof id !== 'string' || !id || players.includes(id)) return;
            this._save(setPlayers(this._config!, [...players, id]));
          }}
        ></ha-form>`,
      )
    }`;
  }

  private async _rename(id: string): Promise<void> {
    this._editing = id;
    await this.updateComplete;
    const input = this.renderRoot.querySelector<HTMLInputElement>('.name-input');
    input?.focus();
    input?.select();
  }

  /** Enter und Klick daneben übernehmen, Escape (`undefined`) bricht ab. */
  private async _setName(id: string, name: string | undefined, refocus: boolean): Promise<void> {
    // Mit dem Feld verschwindet auch sein Fokus und meldet sich ein zweites Mal.
    if (this._editing !== id) return;
    this._editing = undefined;
    if (name !== undefined) this._save(setName(this._config!, id, name));
    if (refocus) await this._focusRow(id, '.rename');
  }

  private async _movePlayer(
    players: readonly string[],
    from: number,
    to: number,
    refocus: boolean,
    t: Translate,
  ): Promise<void> {
    this._save(setPlayers(this._config!, moveItem(players, from, to)));
    this._status = t('ed_position', { position: to + 1, count: players.length });
    if (refocus) await this._focusRow(players[from]!, '.handle');
  }

  private async _focusRow(id: string, selector: string): Promise<void> {
    await this.updateComplete;
    [...this.renderRoot.querySelectorAll<HTMLElement>('.rooms li')]
      .find((row) => row.dataset['id'] === id)
      ?.querySelector<HTMLElement>(selector)
      ?.focus();
  }

  private _favoritesList(config: CardConfig, t: Translate): TemplateResult {
    const chosen = config.quick_access_favorites ?? [];
    return favoritesListView({
      state: this._favorites.state,
      chosen,
      reachable: this._browsePlayer() !== undefined,
      t,
      onToggle: (id) => this._setFavorites(toggleFavorite(chosen, id)),
      onMove: (id, step) => void this._move(chosen, id, step, t),
      onReset: () => this._setFavorites([]),
    });
  }

  private async _move(chosen: string[], id: string, step: -1 | 1, t: Translate): Promise<void> {
    const next = moveFavorite(chosen, id, step);
    this._setFavorites(next);
    this._status = t('ed_position', { position: next.indexOf(id) + 1, count: next.length });
    await this.updateComplete;
    // Am Ende der Liste ist der eben gedrückte Knopf gesperrt, dann bekommt der andere den Fokus.
    const row = [...this.renderRoot.querySelectorAll<HTMLElement>('li')].find(
      (element) => element.dataset['id'] === id,
    );
    const direction = step < 0 ? 'up' : 'down';
    (
      row?.querySelector<HTMLButtonElement>(`.${direction}:not([disabled])`) ??
      row?.querySelector<HTMLButtonElement>('.move:not([disabled])')
    )?.focus();
  }

  private _setFavorites(ids: string[]): void {
    const next = { ...this._config! };
    if (ids.length) next.quick_access_favorites = ids;
    else delete next.quick_access_favorites;
    this._save(next);
  }

  private readonly _onForm = (event: CustomEvent<{ value: FormData }>): void => {
    event.stopPropagation();
    const next = applyForm(this._config!, event.detail.value, this._themeColors());
    if (next) this._save(next);
  };

  private _save(config: CardConfig): void {
    if (JSON.stringify(config) === JSON.stringify(this._config)) return;
    this._config = config;
    this.dispatchEvent(
      new CustomEvent('config-changed', { detail: { config }, bubbles: true, composed: true }),
    );
  }

  private _toggle(group: Group, event: Event): void {
    const open = (event.currentTarget as HTMLDetailsElement).open;
    if (open === this._open.has(group)) return;
    if (open) this._open.add(group);
    else this._open.delete(group);
    this.requestUpdate();
  }

  /** Räume der Karte; ohne Auswahl die der Hauptkarte oder alle Sonos-Lautsprecher. */
  private _players(config: CardConfig, hass: HomeAssistant): string[] {
    if (config.entities?.length) return config.entities;
    const linked = this.kind === 'main' ? undefined : mainConfig(config.link)?.entities;
    return linked?.length ? linked : findSonosPlayers(hass);
  }

  /** Favoriten kennt nur ein Sonos-Player; andere Player haben keine. */
  private _browsePlayer(): string | undefined {
    const hass = this.hass;
    if (!hass) return undefined;
    const sonos = findSonosPlayers(hass);
    return (this._config ? this._players(this._config, hass) : sonos).find(
      (id) => sonos.includes(id) && playState(hass.states[id]?.state) !== 'unavailable',
    );
  }

  /** Farben des Themes als Startwert, soweit sie einfache Farbwerte sind. */
  private _themeColors(): Partial<Record<ColorName, string>> {
    const style = getComputedStyle(this);
    const colors: Partial<Record<ColorName, string>> = {};
    for (const name of COLORS) {
      const value = style.getPropertyValue(THEME_COLORS[name]).trim();
      if (/^#[0-9a-f]{6}$/i.test(value)) colors[name] = value;
      else if (/^#[0-9a-f]{3}$/i.test(value)) colors[name] = value.replace(/[0-9a-f]/gi, '$&$&');
    }
    return colors;
  }
}

class RoomsCardEditor extends ZonataCardEditor {
  protected override readonly kind = 'rooms';
}

class FavoritesCardEditor extends ZonataCardEditor {
  protected override readonly kind = 'favorites';
}

for (const [name, editor] of [
  ['zonata-card-editor', ZonataCardEditor],
  ['zonata-rooms-card-editor', RoomsCardEditor],
  ['zonata-favorites-card-editor', FavoritesCardEditor],
] as const) {
  if (!customElements.get(name)) customElements.define(name, editor);
}
