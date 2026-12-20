import { html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { parseConfig, SLEEP_MINUTES } from './config';
import { ConfirmController } from './controllers/confirm';
import { FavoritesController } from './controllers/favorites';
import { SeekController } from './controllers/seek';
import { ToastController } from './controllers/toast';
import { VolumeController } from './controllers/volume';
import {
  FAVORITE_TYPE,
  favoritePicture,
  isFavoritePlaying,
  loadFavorites,
  type Favorite,
} from './data/favorites';
import { nextRepeat, readPlayback, type Playback } from './data/playback';
import {
  buildGroups,
  countPlaying,
  findSonosPlayers,
  groupMemberIds,
  groupName,
  selectGroup,
  type RoomGroup,
  type RoomOptions,
} from './data/rooms';
import { eqEntityIds, hasEq, readRoomEq, type EqSwitch } from './data/eq';
import { canGroup, groupCandidates, type GroupCandidate } from './data/grouping';
import { readLevel, readVolumes, type RoomVolume } from './data/volume';
import { translator, type Translate } from './localize';
import { styles } from './styles';
import type { CardConfig, HomeAssistant } from './types';
import { controlsView } from './views/controls';
import { coverView } from './views/cover';
import { dialogView, onBackdropClick, onBackdropDown } from './views/dialog';
import {
  favoritesView,
  quickFavoritesView,
  tabsView,
  type FavoritesOptions,
  type Tab,
} from './views/favorites';
import { groupingView, type Regrouping } from './views/grouping';
import { chevronIcon, groupIcon, moonIcon, pauseIcon, soundIcon } from './views/icons';
import { playerView } from './views/player';
import { roomListView } from './views/room-list';
import { sleepView } from './views/sleep';
import { soundView } from './views/sound';
import { scrollListener, updateFades } from './views/scroll-fade';
import { toastView } from './views/toast';
import { volumeView, type VolumeActions } from './views/volume';

const CARD_TYPE = 'zonata-card';

export class ZonataCard extends LitElement {
  static override styles = styles;

  static override properties = {
    hass: { attribute: false },
    _config: { state: true },
    _selected: { state: true },
    _listOpen: { state: true },
    _failedPictures: { state: true },
    _dialog: { state: true },
    _regrouping: { state: true },
    _tab: { state: true },
    _starting: { state: true },
    _eqPending: { state: true },
    _sleepBusy: { state: true },
    _narrow: { state: true },
  };

  declare hass?: HomeAssistant;
  declare private _config?: CardConfig;
  declare private _selected?: string;
  declare private _listOpen: boolean;
  declare private _failedPictures: ReadonlySet<string>;
  /** Offenes Fenster. */
  declare private _dialog?: 'group' | 'sound' | 'sleep' | undefined;
  declare private _regrouping: Regrouping;
  declare private _tab: Tab;
  /** Favorit, der gerade gestartet wird. */
  declare private _starting?: string | undefined;
  /** Schalter, deren neuer Zustand noch nicht gemeldet ist. */
  declare private _eqPending: ReadonlyMap<string, boolean>;
  declare private _sleepBusy: boolean;
  /** Karte schmaler als 720 px: Die Raumliste klappt über die Wiedergabe. */
  declare private _narrow: boolean;

  private readonly _toast = new ToastController(this);
  private readonly _confirm = new ConfirmController(this, () => this.hass);
  private readonly _seek = new SeekController(this, (entityId, seek_position) =>
    this._call('media_seek', entityId, { seek_position }),
  );
  private readonly _volume = new VolumeController(this, {
    send: (entityId, level) => this._call('volume_set', entityId, { volume_level: level / 100 }),
    reported: (entityId) => this.hass && readLevel(this.hass, entityId),
  });
  /** Bass und Höhen: gedrosselt wie die Lautstärke, der gewählte Wert bleibt stehen. */
  private readonly _eqLevels = new VolumeController(this, {
    send: (entityId, value) => this._call('set_value', entityId, { value }, 'number'),
    reported: (entityId) => {
      const state = this.hass?.states[entityId]?.state;
      const value = Number(state);
      return state !== undefined && state !== '' && Number.isFinite(value) ? value : undefined;
    },
  });
  private readonly _favorites = new FavoritesController(this, (entityId) =>
    loadFavorites(this.hass!, entityId),
  );
  private _eqCache?: { entities: HomeAssistant['entities']; key: string; ids: string[] };
  private _forced = false;
  private _tick?: ReturnType<typeof setTimeout> | undefined;
  private _resize?: ResizeObserver;

  constructor() {
    super();
    this._listOpen = false;
    this._failedPictures = new Set();
    this._regrouping = new Map();
    this._tab = 'player';
    this._eqPending = new Map();
    this._sleepBusy = false;
    this._narrow = true;
  }

  /** Vorbelegung beim Hinzufügen der Karte: alle gefundenen Sonos-Player. */
  static getStubConfig(hass: HomeAssistant): Partial<CardConfig> {
    const entities = findSonosPlayers(hass);
    return entities.length ? { entities } : {};
  }

  setConfig(config: CardConfig): void {
    this._config = parseConfig(config);
  }

  /** Eine Einheit sind etwa 50 px. */
  getCardSize(): number {
    const height = this._config?.height;
    const limit = typeof height === 'number' ? height : this._config?.max_height;
    return limit ? Math.ceil(limit / 50) : 10;
  }

  /** Ohne "rows" bestimmt der Inhalt die Höhe. Eine Zeile im Sections-Layout: 56 px plus 8 px Abstand. */
  getGridOptions() {
    const height = this._config?.height;
    return typeof height === 'number'
      ? { columns: 'full', min_columns: 6, rows: Math.ceil((height + 8) / 64) }
      : { columns: 'full', min_columns: 6 };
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
      before.language !== now.language
    ) {
      return true;
    }
    const players = this._playerIds(now).flatMap((id) => [id, ...groupMemberIds(now, id)]);
    return [...players, ...this._eqIds(now, players)].some(
      (id) => before.states[id] !== now.states[id],
    );
  }

  /** Das Register ändert sich selten, die Suche darin läuft nur dann neu. */
  private _eqIds(hass: HomeAssistant, players: string[]): string[] {
    const key = players.join();
    const cache = this._eqCache;
    if (cache && cache.entities === hass.entities && cache.key === key) return cache.ids;
    const ids = eqEntityIds(hass, players);
    this._eqCache = { entities: hass.entities, key, ids };
    return ids;
  }

  protected override willUpdate(): void {
    if (this._selected || !this.hass || !this._config) return;
    // Die erste Auswahl bleibt bestehen, auch wenn später ein anderer Raum zu spielen beginnt.
    const groups = buildGroups(this.hass, this._playerIds(this.hass), this._roomOptions);
    this._selected = selectGroup(groups)?.coordinator.entityId;
  }

  /** Ein Aufruf ohne Namen verlangt das Neuzeichnen, auch wenn gleichzeitig ein neues `hass` kommt. */
  override requestUpdate(...args: Parameters<LitElement['requestUpdate']>): void {
    if (args[0] === undefined) this._forced = true;
    super.requestUpdate(...args);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.requestUpdate();
    if (typeof ResizeObserver === 'undefined') return;
    this._resize ??= new ResizeObserver(([entry]) => {
      if (entry) this._narrow = entry.contentRect.width < 720;
      updateFades(this.renderRoot);
    });
    this._resize.observe(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._resize?.disconnect();
    clearTimeout(this._tick);
    this._dialog = undefined;
  }

  protected override updated(): void {
    if (this.hass && this._config) this._favorites.ensure(this._browsePlayer(this.hass));
    const dialog = this.renderRoot.querySelector('dialog');
    if (this._dialog && dialog && !dialog.open && this.isConnected) dialog.showModal();
    if (!this._dialog && dialog?.open) dialog.close();
    updateFades(this.renderRoot);
  }

  protected override render(): TemplateResult {
    const hass = this.hass;
    clearTimeout(this._tick);
    if (!hass || !this._config) return html``;
    const t = translator(hass);
    const groups = buildGroups(hass, this._playerIds(hass), this._roomOptions);
    const selected = selectGroup(groups, this._selected);
    if (!selected) return html`<ha-card><p class="message">${t('no_players')}</p></ha-card>`;

    const title = this._config.title ?? t('title');
    const active = t('active', { count: countPlaying(groups) });
    const toggleText = t(this._listOpen ? 'hide_rooms' : 'show_rooms');
    const playback = readPlayback(hass, selected.coordinator.entityId);
    const elapsed = this._seek.elapsed(playback, Date.now());
    this._scheduleTick(playback, elapsed);
    const volumes = readVolumes(hass, selected);
    const candidates = groupCandidates(hass, this._playerIds(hass), selected, this._roomOptions);
    const pausable = groups
      .map((group) => readPlayback(hass, group.coordinator.entityId))
      .filter((entry) => entry.playing && entry.can.playPause)
      .map((entry) => entry.entityId);
    const cover = (picture: string | undefined) =>
      coverView(picture, this._failedPictures, (url) => {
        this._failedPictures = new Set([...this._failedPictures, url]);
      });
    const favorites = this._favoritesOptions(hass, selected, t, cover);

    return html`<ha-card style=${this._heightStyle()} @scroll=${scrollListener}>
      ${toastView(this._dialog ? undefined : this._toast.toast)}
      <div class="layout">
        <aside class="sidebar" aria-label=${t('rooms')} @keydown=${this._onListKey}>
          <button
            type="button"
            class="toggle"
            aria-expanded=${this._listOpen ? 'true' : 'false'}
            aria-controls="list"
            aria-label=${`${title}, ${active}: ${toggleText} (${groupName(selected)})`}
            @click=${() => (this._listOpen = !this._listOpen)}
          >
            <span class="label">${title}</span>
            <span class="pill">${active}</span>
            ${chevronIcon}
          </button>
          <div class="list-head">
            <h2>${title}</h2>
            <span class="pill">${active}</span>
          </div>
          <div id="list" class=${this._listOpen ? 'list open' : 'list'}>
            ${roomListView({
              hass,
              groups,
              selected,
              t,
              cover,
              onSelect: (group) => void this._select(group.coordinator.entityId),
            })}
            <div class="list-foot">
              <button
                type="button"
                class="secondary"
                ?disabled=${!pausable.length}
                @click=${() => void this._pauseAll(pausable, t)}
              >
                ${pauseIcon}${t('pause_all')}
              </button>
            </div>
          </div>
        </aside>
        ${playerView({
          hass,
          group: selected,
          t,
          cover,
          actions: this._headActions(candidates, selected, t),
          controls: this._controls(playback, elapsed, t),
          volume: volumeView({
            rooms: this._volume.shown(volumes),
            level: this._volume.shownGroup(volumes),
            t,
            actions: {
              ...this._volumeActions,
              dragGroup: (level) => this._volume.dragGroup(volumes, level),
            },
          }),
          tab: this._tab,
          tabs: tabsView(this._tab, t, (tab) => this._showTab(tab)),
          quick: quickFavoritesView(favorites, () => this._showTab('favorites')),
          covered: this._listOpen && this._narrow,
          favorites: () => {
            const browseId = this._browsePlayer(hass);
            return favoritesView(
              favorites,
              browseId ? () => void this._favorites.load(browseId) : undefined,
            );
          },
        })}
      </div>
      <dialog
        aria-labelledby="dialog-title"
        @pointerdown=${onBackdropDown}
        @click=${onBackdropClick}
        @close=${() => (this._dialog = undefined)}
      >
        ${
          this._dialog === 'group'
            ? this._groupDialog(candidates, t)
            : this._dialog === 'sound'
              ? this._soundDialog(hass, selected, t)
              : this._dialog === 'sleep'
                ? this._sleepDialog(selected, t)
                : nothing
        }
      </dialog>
    </ha-card>`;
  }

  /** Feste oder höchste Höhe aus der Konfiguration. Im Sections-Raster gilt die Höhe der Zelle. */
  private _heightStyle(): string {
    const { height, max_height: max } = this._config ?? {};
    if (typeof height === 'number') {
      return `height: ${height}px; min-height: 100%; max-height: 100%`;
    }
    return max ? `max-height: ${max}px` : '';
  }

  /** Escape schließt die aufgeklappte Raumliste und kehrt zum Knopf zurück. */
  private readonly _onListKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || !this._listOpen || !this._narrow) return;
    event.stopPropagation();
    this._listOpen = false;
    this.renderRoot.querySelector<HTMLButtonElement>('.toggle')?.focus();
  };

  private _favoritesOptions(
    hass: HomeAssistant,
    group: RoomGroup,
    t: Translate,
    cover: FavoritesOptions['cover'],
  ): FavoritesOptions {
    const state = this._favorites.state;
    const coordinator = group.coordinator.entityId;
    const showImages = this._config?.show_favorite_images !== false;
    return {
      state,
      tiles:
        state.status === 'ready'
          ? state.items.map((favorite) => ({
              favorite,
              picture: favoritePicture(hass, favorite, showImages),
              playing: isFavoritePlaying(hass, coordinator, favorite),
            }))
          : [],
      room: groupName(group),
      available: group.state !== 'unavailable',
      starting: this._starting,
      t,
      cover,
      onPlay: (favorite) => void this._playFavorite(favorite, group, t),
    };
  }

  /** Die Favoriten gelten für alle Räume. Geladen wird über den gewählten oder einen erreichbaren. */
  private _browsePlayer(hass: HomeAssistant): string | undefined {
    const groups = buildGroups(hass, this._playerIds(hass), this._roomOptions);
    const selected = selectGroup(groups, this._selected);
    return [selected, ...groups].find((group) => group && group.state !== 'unavailable')
      ?.coordinator.entityId;
  }

  private _showTab(tab: Tab): void {
    this._tab = tab;
    const browseId = this.hass && this._browsePlayer(this.hass);
    // Beim Öffnen frisch laden, die bisherige Liste bleibt dabei stehen.
    if (tab === 'favorites' && browseId && this._favorites.state.status !== 'loading') {
      void this._favorites.load(browseId);
    }
  }

  /** Spielt im Koordinator, also in der ganzen Gruppe. Bestätigt, sobald HA die Wiedergabe meldet. */
  private async _playFavorite(favorite: Favorite, group: RoomGroup, t: Translate): Promise<void> {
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

  private _headActions(
    candidates: GroupCandidate[],
    group: RoomGroup,
    t: Translate,
  ): TemplateResult {
    const hass = this.hass!;
    const sound = group.members.some((room) => hasEq(readRoomEq(hass, room)));
    const coordinator = group.coordinator.entityId;
    // Der Dienst gehört zur Sonos-Integration und wirkt auf die ganze Gruppe.
    const sleep =
      hass.entities?.[coordinator]?.platform === 'sonos' && group.state !== 'unavailable';
    return html`<div class="head-actions">
      ${
        sound
          ? html`<button
              type="button"
              class="secondary sound-button"
              aria-haspopup="dialog"
              @click=${() => (this._dialog = 'sound')}
            >
              ${soundIcon}${t('sound')}
            </button>`
          : nothing
      }
      ${
        sleep
          ? html`<button
              type="button"
              class="secondary sleep-button"
              aria-haspopup="dialog"
              @click=${() => (this._dialog = 'sleep')}
            >
              ${moonIcon}${t('sleep')}
            </button>`
          : nothing
      }
      ${
        canGroup(candidates)
          ? html`<button
              type="button"
              class="secondary group-button"
              aria-haspopup="dialog"
              @click=${() => (this._dialog = 'group')}
            >
              ${groupIcon}${t('group')}
            </button>`
          : nothing
      }
    </div>`;
  }

  private _soundDialog(hass: HomeAssistant, group: RoomGroup, t: Translate): TemplateResult {
    const rooms = group.members.map((room) => {
      const eq = readRoomEq(hass, room);
      const shown = this._eqLevels.shown(
        eq.numbers.map((entry) => ({ ...entry, level: entry.value, muted: false })),
      );
      return { ...eq, numbers: shown.map((entry) => ({ ...entry, value: entry.level })) };
    });
    return dialogView({
      title: t('sound'),
      subtitle:
        rooms.length > 1 ? t('sound_group') : t('sound_for', { room: group.coordinator.name }),
      t,
      toast: toastView(this._toast.toast),
      content: soundView({
        rooms,
        pending: this._eqPending,
        t,
        actions: {
          drag: (entityId, value) => this._eqLevels.dragRoom(entityId, value),
          commit: () => this._eqLevels.commit(),
          toggle: (entry, on) => void this._toggleEq(entry, on),
        },
      }),
    });
  }

  private _sleepDialog(group: RoomGroup, t: Translate): TemplateResult {
    return dialogView({
      title: t('sleep'),
      subtitle: t('sleep_for', { room: groupName(group) }),
      t,
      toast: toastView(this._toast.toast),
      content: sleepView({
        minutes: this._config?.sleep_timer_minutes ?? SLEEP_MINUTES,
        busy: this._sleepBusy,
        t,
        onSet: (minutes) => void this._setSleep(group, minutes, t),
        onClear: () => void this._setSleep(group, undefined, t),
      }),
    });
  }

  /**
   * Setzt oder löscht den Timer am Koordinator. Home Assistant meldet danach nichts, deshalb
   * bestätigt die Karte nur den gelungenen Aufruf und schließt das Fenster.
   */
  private async _setSleep(group: RoomGroup, minutes: number | undefined, t: Translate) {
    this._sleepBusy = true;
    const room = groupName(group);
    const ok = await this._call(
      minutes ? 'set_sleep_timer' : 'clear_sleep_timer',
      group.coordinator.entityId,
      minutes ? { sleep_time: minutes * 60 } : {},
      'sonos',
    );
    this._sleepBusy = false;
    if (!ok) return;
    // Erst den Zustand, dann das Fenster: „close“ kommt im Browser verzögert.
    this._dialog = undefined;
    this._toast.show(minutes ? t('sleep_set', { room, minutes }) : t('sleep_cleared', { room }));
  }

  /** Schaltet sofort sichtbar um und wartet, bis Home Assistant den neuen Zustand meldet. */
  private async _toggleEq(entry: EqSwitch, on: boolean): Promise<void> {
    this._eqPending = new Map([...this._eqPending, [entry.entityId, on]]);
    try {
      await this._callAndConfirm(on ? 'turn_on' : 'turn_off', entry.entityId, {
        key: `eq:${entry.entityId}`,
        domain: 'switch',
        check: (hass) => hass.states[entry.entityId]?.state === (on ? 'on' : 'off'),
      });
    } finally {
      const pending = new Map(this._eqPending);
      pending.delete(entry.entityId);
      this._eqPending = pending;
    }
  }

  private _groupDialog(candidates: GroupCandidate[], t: Translate): TemplateResult {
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
  private async _regroup(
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

  private _controls(playback: Playback, elapsed: number, t: Translate): TemplateResult {
    const { entityId, playing, shuffle, repeat } = playback;
    const read = (hass: HomeAssistant) => readPlayback(hass, entityId);
    return controlsView({
      playback,
      elapsed,
      t,
      actions: {
        playPause: () =>
          void this._callAndConfirm(playing ? 'media_pause' : 'media_play', entityId, {
            key: `play:${entityId}`,
            check: (hass) => read(hass).playing !== playing,
          }),
        previous: () => void this._call('media_previous_track', entityId),
        next: () => void this._call('media_next_track', entityId),
        shuffle: () =>
          void this._callAndConfirm('shuffle_set', entityId, {
            key: `shuffle:${entityId}`,
            data: { shuffle: !shuffle },
            check: (hass) => read(hass).shuffle !== shuffle,
            done: t(shuffle ? 'shuffle_off' : 'shuffle_on'),
          }),
        repeat: () => {
          const mode = nextRepeat(repeat);
          void this._callAndConfirm('repeat_set', entityId, {
            key: `repeat:${entityId}`,
            data: { repeat: mode },
            check: (hass) => read(hass).repeat === mode,
            done: t(`repeat_${mode}`),
          });
        },
        seekInput: (position) => this._seek.drag(playback, position),
        seekCommit: () => this._seek.commit(playback),
      },
    });
  }

  private readonly _volumeActions: Omit<VolumeActions, 'dragGroup'> = {
    dragRoom: (entityId, level) => this._volume.dragRoom(entityId, level),
    commit: () => this._volume.commit(),
    mute: (rooms, muted) => void this._mute(rooms, muted),
  };

  private _mute(rooms: RoomVolume[], muted: boolean): Promise<void> {
    const ids = rooms.filter((room) => room.canMute).map((room) => room.entityId);
    return this._callAndConfirm('volume_mute', ids, {
      key: `mute:${ids.join()}`,
      data: { is_volume_muted: muted },
      check: (hass) =>
        ids.every((id) => (hass.states[id]?.attributes['is_volume_muted'] === true) === muted),
    });
  }

  private _pauseAll(entityIds: string[], t: Translate): Promise<void> {
    return this._callAndConfirm('media_pause', entityIds, {
      key: 'pause_all',
      check: (hass) => entityIds.every((id) => !readPlayback(hass, id).playing),
      done: t('paused_all'),
    });
  }

  /** Zeichnet zum nächsten vollen Sekundenwechsel neu, solange ein Titel mit Dauer läuft. */
  private _scheduleTick({ playing, duration }: Playback, elapsed: number): void {
    if (!playing || !duration || elapsed >= duration || !this.isConnected) return;
    this._tick = setTimeout(() => this.requestUpdate(), 1000 - ((elapsed * 1000) % 1000) + 5);
  }

  /** Ruft einen Dienst auf. Fehler erscheinen in der Karte, nicht zusätzlich in Home Assistant. */
  private async _call(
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

  private async _callAndConfirm(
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

  private get _roomOptions(): RoomOptions {
    return { showModel: this._config?.show_model !== false };
  }

  private _playerIds(hass: HomeAssistant): string[] {
    return this._config?.entities ?? findSonosPlayers(hass);
  }

  private async _select(entityId: string): Promise<void> {
    const wasOpen = this._listOpen;
    this._selected = entityId;
    this._listOpen = false;
    if (!wasOpen) return;
    // Die Liste verschwindet. Ohne das verlöre die Tastaturbedienung ihren Platz.
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLElement>('.toggle')?.focus();
  }
}

declare global {
  interface Window {
    customCards?: { type: string; name: string; description: string; preview?: boolean }[];
  }
}

if (!customElements.get(CARD_TYPE)) {
  customElements.define(CARD_TYPE, ZonataCard);
  window.customCards = window.customCards ?? [];
  window.customCards.push({
    type: CARD_TYPE,
    name: 'Zonata for Sonos',
    description: 'Sonos rooms and groups with a large now-playing view',
    preview: true,
  });
}
