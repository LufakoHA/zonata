import {
  html,
  LitElement,
  nothing,
  type PropertyDeclarations,
  type PropertyValues,
  type TemplateResult,
} from 'lit';
import { COLORS, parseConfig } from './config';
import { ConfirmController } from './controllers/confirm';
import { FavoritesController } from './controllers/favorites';
import { LinkController, type LinkMember } from './controllers/link';
import { ToastController } from './controllers/toast';
import { VolumeController } from './controllers/volume';
import {
  FAVORITE_TYPE,
  favoritePicture,
  isFavoritePlaying,
  loadFavorites,
  type Favorite,
} from './data/favorites';
import { canGroup, type GroupCandidate } from './data/grouping';
import { readPlayback } from './data/playback';
import {
  buildGroups,
  findSonosPlayers,
  groupMemberIds,
  groupName,
  isSonos,
  selectGroup,
  type RoomGroup,
  type RoomOptions,
} from './data/rooms';
import { readLevel, type RoomVolume } from './data/volume';
import { translator, type Translate } from './localize';
import { styles } from './styles';
import type { CardConfig, CardKind, HomeAssistant } from './types';
import { coverView } from './views/cover';
import { dialogView, onBackdropClick, onBackdropDown } from './views/dialog';
import type { FavoritesOptions } from './views/favorites';
import { groupingView, type Regrouping } from './views/grouping';
import { pauseIcon } from './views/icons';
import { toastView } from './views/toast';
import type { VolumeActions } from './views/volume';

export interface GridOptions {
  columns: number | 'full';
  min_columns: number;
  min_rows: number;
  rows?: number;
}

export type Dialog = 'group' | 'sound' | 'sleep' | 'rooms';

/**
 * Das Fenster bekommt selbst den ersten Fokus. Sonst umrahmt Safari auch nach einem Tippen den
 * ersten Knopf, und ein Bildschirmleser nennt den Knopf statt des Titels.
 */
export const openDialog = (dialog: HTMLDialogElement) => {
  dialog.showModal();
  dialog.focus({ preventScroll: true });
};

export const lightClass = (hass: HomeAssistant) => (hass.themes?.darkMode === false ? 'light' : '');

/**
 * Was die Hauptkarte und die Begleitkarten gemeinsam haben: Räume, gewählter Raum samt Verbindung,
 * Dienstaufrufe mit Rückmeldung, Favoriten und das Fenster zum Gruppieren.
 */
export abstract class BaseCard extends LitElement implements LinkMember {
  static override styles = styles;

  static override properties: PropertyDeclarations = {
    hass: { attribute: false },
    _config: { state: true },
    _selected: { state: true },
    _failedPictures: { state: true },
    _dialog: { state: true },
    _regrouping: { state: true },
    _starting: { state: true },
  };

  declare hass?: HomeAssistant;
  declare protected _config?: CardConfig;
  declare protected _selected?: string;
  declare protected _failedPictures: ReadonlySet<string>;
  /** Offenes Fenster. */
  declare protected _dialog?: Dialog | undefined;
  declare protected _regrouping: Regrouping;
  /** Favorit, der gerade gestartet wird. */
  declare protected _starting?: string | undefined;

  abstract readonly kind: CardKind;
  protected readonly _link = new LinkController(this);
  protected readonly _toast = new ToastController(this);
  protected readonly _confirm = new ConfirmController(this, () => this.hass);
  protected readonly _volume = new VolumeController(this, {
    send: (entityId, level) => this._call('volume_set', entityId, { volume_level: level / 100 }),
    reported: (entityId) => this.hass && readLevel(this.hass, entityId),
  });
  protected readonly _favorites = new FavoritesController(this, (entityId) =>
    loadFavorites(this.hass!, entityId),
  );
  private _forced = false;
  private _colors?: CardConfig['colors'];

  constructor() {
    super();
    this._failedPictures = new Set();
    this._regrouping = new Map();
  }

  setConfig(config: CardConfig): void {
    this._config = parseConfig(config);
    this._link.setName(this._config.link);
  }

  get config(): CardConfig | undefined {
    return this._config;
  }

  /** Geltende Einstellungen. Begleitkarten übernehmen darin, was ihre Hauptkarte vorgibt. */
  protected get _settings(): CardConfig | undefined {
    return this._config;
  }

  /** HA meldet jede Änderung im Haus. Neu gezeichnet wird nur, wenn eigene Player betroffen sind. */
  protected override shouldUpdate(changed: PropertyValues): boolean {
    const forced = this._forced;
    this._forced = false;
    if (forced || changed.size !== 1 || !changed.has('hass')) return true;
    const before = changed.get('hass') as HomeAssistant | undefined;
    const now = this.hass;
    if (!before || !now) return true;
    if (
      before.entities !== now.entities ||
      before.devices !== now.devices ||
      before.locale !== now.locale ||
      before.language !== now.language ||
      before.themes?.darkMode !== now.themes?.darkMode
    ) {
      return true;
    }
    const players = this._playerIds().flatMap((id) => [id, ...groupMemberIds(now, id)]);
    return this._watchedIds(now, players).some((id) => before.states[id] !== now.states[id]);
  }

  /** Ein Aufruf ohne Namen verlangt das Neuzeichnen, auch wenn gleichzeitig ein neues `hass` kommt. */
  override requestUpdate(...args: Parameters<LitElement['requestUpdate']>): void {
    if (args[0] === undefined) this._forced = true;
    super.requestUpdate(...args);
  }

  /** Entitäten, deren Änderung ein Neuzeichnen verlangt. */
  protected _watchedIds(_hass: HomeAssistant, players: string[]): string[] {
    return players;
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this._applyColors();
    if (!this.hass || !this._config) return;
    const shared = this._link.selected;
    if (shared) this._selected = shared;
    else if (this._link.active || !this._selected) {
      // Mit Hauptkarte belegt sie den Raum vor, die anderen folgen ihr.
      if (this.kind !== 'main' && this._link.has('main')) return;
      // Die erste Auswahl bleibt bestehen, auch wenn später ein anderer Raum zu spielen beginnt.
      const groups = buildGroups(this.hass, this._playerIds(), this._roomOptions);
      const first = selectGroup(groups)?.coordinator.entityId;
      if (!first) return;
      this._selected = first;
      this._link.select(first, true);
    }
  }

  private _applyColors(): void {
    const colors = this._settings?.colors;
    if (colors === this._colors) return;
    this._colors = colors;
    for (const name of COLORS) {
      const property = `--zonata-${name.replace('_', '-')}`;
      const color = colors?.[name];
      if (color) this.style.setProperty(property, color);
      else this.style.removeProperty(property);
    }
  }

  /** Wechselt den Raum, auch in allen verbundenen Karten. */
  protected _setRoom(entityId: string): void {
    this._selected = entityId;
    this._link.select(entityId);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._dialog = undefined;
  }

  /** Öffnet oder schließt das gemeinsame Fenster nach dem Zeichnen. */
  protected _syncDialog(): void {
    const dialog = this.renderRoot.querySelector<HTMLDialogElement>('dialog.sub');
    if (this._dialog && dialog && !dialog.open && this.isConnected) openDialog(dialog);
    if (!this._dialog && dialog?.open) dialog.close();
  }

  protected _dialogShell(content: TemplateResult | typeof nothing): TemplateResult {
    return html`<dialog
      class="sub"
      tabindex="-1"
      aria-labelledby="dialog-title"
      @pointerdown=${onBackdropDown}
      @click=${onBackdropClick}
      @close=${() => (this._dialog = undefined)}
    >
      ${content}
    </dialog>`;
  }

  protected readonly _cover = (picture: string | undefined): TemplateResult =>
    coverView(picture, this._failedPictures, (url) => {
      this._failedPictures = new Set([...this._failedPictures, url]);
    });

  /** Spielende Räume, die sich pausieren lassen. */
  protected _pausable(hass: HomeAssistant, groups: RoomGroup[]): string[] {
    return groups
      .map((group) => readPlayback(hass, group.coordinator.entityId))
      .filter((entry) => entry.playing && entry.can.playPause)
      .map((entry) => entry.entityId);
  }

  protected _pauseAllButton(pausable: string[], t: Translate): TemplateResult {
    return html`<button
      type="button"
      class="secondary"
      ?disabled=${!pausable.length}
      @click=${() => void this._pauseAll(pausable, t)}
    >
      ${pauseIcon}${t('pause_all')}
    </button>`;
  }

  protected _favoritesOptions(
    hass: HomeAssistant,
    group: RoomGroup,
    t: Translate,
    cover: FavoritesOptions['cover'],
  ): FavoritesOptions {
    const state = this._favorites.state;
    const coordinator = group.coordinator.entityId;
    const showImages = this._settings?.show_favorite_images !== false;
    const tiles =
      state.status === 'ready'
        ? state.items.map((favorite) => ({
            favorite,
            picture: favoritePicture(hass, favorite, showImages),
            playing: isFavoritePlaying(hass, coordinator, favorite),
          }))
        : [];
    const chosen = this._settings?.quick_access_favorites;
    return {
      state,
      tiles,
      showNames: this._settings?.show_names === true,
      // Was es in Sonos nicht mehr gibt, fällt still weg.
      quick: chosen?.length
        ? chosen.flatMap((id) => tiles.find((entry) => entry.favorite.id === id) ?? [])
        : undefined,
      room: groupName(group),
      available: group.state !== 'unavailable',
      starting: this._starting,
      t,
      cover,
      onPlay: (favorite) => void this._playFavorite(favorite, group, t),
    };
  }

  /** Die Favoriten gelten für alle Sonos-Räume. Geladen wird über den gewählten oder einen erreichbaren. */
  protected _browsePlayer(hass: HomeAssistant): string | undefined {
    const groups = buildGroups(hass, this._playerIds(), this._roomOptions);
    const selected = selectGroup(groups, this._selected);
    return [selected, ...groups].find(
      (group) =>
        group && group.state !== 'unavailable' && isSonos(hass, group.coordinator.entityId),
    )?.coordinator.entityId;
  }

  /** Spielt im Koordinator, also in der ganzen Gruppe. Bestätigt, sobald HA die Wiedergabe meldet. */
  protected async _playFavorite(favorite: Favorite, group: RoomGroup, t: Translate): Promise<void> {
    const entityId = group.coordinator.entityId;
    const before = this.hass?.states[entityId];
    const media = (entity: typeof before) =>
      ['media_title', 'media_channel', 'media_playlist', 'entity_picture']
        .map((key) => String(entity?.attributes[key] ?? ''))
        .join('|');
    this._starting = favorite.id;
    try {
      await this._callAndConfirm('play_media', entityId, {
        key: 'favorite',
        data: { media_content_type: FAVORITE_TYPE, media_content_id: favorite.id },
        check: (hass) => {
          const now = hass.states[entityId];
          if (now?.state !== 'playing') return false;
          return (
            before?.state !== 'playing' ||
            media(now) !== media(before) ||
            isFavoritePlaying(hass, entityId, favorite)
          );
        },
        done: t('favorite_started', { title: favorite.title, room: groupName(group) }),
      });
    } finally {
      this._starting = undefined;
    }
  }

  protected _canGroup(candidates: GroupCandidate[]): boolean {
    return this._settings?.show_group !== false && canGroup(candidates);
  }

  protected _groupDialog(candidates: GroupCandidate[], t: Translate): TemplateResult {
    const main = candidates.find((entry) => entry.main)!.room;
    return dialogView({
      title: t('group_title'),
      subtitle: t('group_hint', { room: main.name }),
      t,
      toast: toastView(this._toast.toast),
      content: groupingView({
        candidates: candidates.map((entry) => ({
          ...entry,
          volume: entry.volume && this._volume.shown([entry.volume])[0],
        })),
        regrouping: this._regrouping,
        t,
        onJoin: (ids) => void this._regroup('join', main.entityId, ids, candidates, t),
        onLeave: (ids) => void this._regroup('leave', main.entityId, ids, candidates, t),
        volume: this._volumeActions,
      }),
    });
  }

  /** Ziel ist immer der Koordinator. Ein anderes Mitglied würde beim Beitritt seine Gruppe verlassen. */
  protected async _regroup(
    kind: 'join' | 'leave',
    mainId: string,
    ids: string[],
    candidates: GroupCandidate[],
    t: Translate,
  ): Promise<void> {
    const join = kind === 'join';
    const members = candidates.filter((entry) => entry.member).length;
    const [first] = ids;
    const room = candidates.find((entry) => entry.room.entityId === first)?.room.name ?? '';
    let done = t(join ? 'joined' : 'left', { room });
    if (join && ids.length > 1) done = t('grouped', { count: members + ids.length });
    if (!join && members - ids.length === 1) done = t('ungrouped');
    this._regrouping = new Map(ids.map((id) => [id, kind]));
    await this._callAndConfirm(join ? 'join' : 'unjoin', join ? mainId : ids, {
      key: 'group',
      data: join ? { group_members: ids } : {},
      check: (hass) => {
        const current = groupMemberIds(hass, mainId);
        return ids.every((id) => current.includes(id) === join);
      },
      done,
    });
    this._regrouping = new Map();
  }

  protected readonly _volumeActions: Omit<VolumeActions, 'dragGroup'> = {
    dragRoom: (entityId, level) => this._volume.dragRoom(entityId, level),
    commit: () => this._volume.commit(),
    mute: (rooms, muted) => void this._mute(rooms, muted),
  };

  protected _mute(rooms: RoomVolume[], muted: boolean): Promise<void> {
    const ids = rooms.filter((room) => room.canMute).map((room) => room.entityId);
    return this._callAndConfirm('volume_mute', ids, {
      key: `mute:${ids.join()}`,
      data: { is_volume_muted: muted },
      check: (hass) =>
        ids.every((id) => (hass.states[id]?.attributes['is_volume_muted'] === true) === muted),
    });
  }

  protected _pauseAll(entityIds: string[], t: Translate): Promise<void> {
    return this._callAndConfirm('media_pause', entityIds, {
      key: 'pause_all',
      check: (hass) => entityIds.every((id) => !readPlayback(hass, id).playing),
      done: t('paused_all'),
    });
  }

  /** Ruft einen Dienst auf. Fehler erscheinen in der Karte, nicht zusätzlich in Home Assistant. */
  protected async _call(
    service: string,
    entity_id: string | string[],
    data: Record<string, unknown> = {},
    domain = 'media_player',
  ): Promise<boolean> {
    try {
      await this.hass!.callService(domain, service, data, { entity_id }, false);
      return true;
    } catch (error) {
      const detail = (error as { message?: unknown } | null)?.message;
      const text = translator(this.hass)('action_failed');
      this._toast.show(typeof detail === 'string' && detail ? `${text} ${detail}` : text, true);
      return false;
    }
  }

  protected async _callAndConfirm(
    service: string,
    entityId: string | string[],
    options: {
      key: string;
      data?: Record<string, unknown>;
      domain?: string;
      check: (hass: HomeAssistant) => boolean;
      done?: string;
    },
  ): Promise<void> {
    const confirmation = this._confirm.wait(options.key, options.check);
    if (!(await this._call(service, entityId, options.data, options.domain))) {
      this._confirm.cancel(options.key);
      return;
    }
    confirmation.startTimeout();
    const result = await confirmation.result;
    if (result === false) this._toast.show(translator(this.hass)('no_response'), true);
    else if (result && options.done) this._toast.show(options.done);
  }

  protected get _roomOptions(): RoomOptions {
    return { showModel: this._settings?.show_model !== false, names: this._settings?.names };
  }

  ownPlayers(): string[] {
    const chosen = this._settings?.entities;
    if (chosen?.length) return chosen;
    return this.hass ? findSonosPlayers(this.hass) : [];
  }

  /** Eigene Räume, dazu der gemeinsam gewählte, falls ihn nur eine verbundene Karte führt. */
  protected _playerIds(): string[] {
    const own = this.ownPlayers();
    const shared = this._link.selected;
    return shared && !own.includes(shared) ? [...own, shared] : own;
  }
}
