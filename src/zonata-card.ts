import { html, LitElement, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { COLORS, LAYOUT_BREAKPOINT, parseConfig, SLEEP_MINUTES } from './config';
import { ConfirmController } from './controllers/confirm';
import { FavoritesController } from './controllers/favorites';
import { PopoverController } from './controllers/popover';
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
  isSonos,
  selectGroup,
  suggestPlayers,
  type RoomGroup,
  type RoomOptions,
} from './data/rooms';
import './editor/editor';
import { canAdjust, eqEntityIds, readRoomEq, type EqSwitch } from './data/eq';
import { canGroup, groupCandidates, type GroupCandidate } from './data/grouping';
import { readLevel, readVolumes, type RoomVolume } from './data/volume';
import { translator, type Translate } from './localize';
import { styles } from './styles';
import type { CardConfig, HomeAssistant } from './types';
import { compactView, type CompactMode } from './views/compact';
import { controlsView, type ControlActions } from './views/controls';
import { coverView } from './views/cover';
import { dialogView, onBackdropClick, onBackdropDown } from './views/dialog';
import {
  favoritesView,
  mediumFavoritesView,
  quickFavoritesView,
  tabsView,
  type FavoritesOptions,
  type Tab,
} from './views/favorites';
import { groupingView, type Regrouping } from './views/grouping';
import { chevronIcon, closeIcon, groupIcon, moonIcon, pauseIcon, soundIcon } from './views/icons';
import { playerView } from './views/player';
import { roomListView } from './views/room-list';
import { sleepView } from './views/sleep';
import { soundView } from './views/sound';
import { fitCompact, fitHeight } from './views/fit';
import { updateMarquees } from './views/marquee';
import { iconButton, menuView, type HeadAction } from './views/menu';
import { scrollListener, updateFades } from './views/scroll-fade';
import { toastView } from './views/toast';
import { volumeView, type VolumeActions } from './views/volume';

const CARD_TYPE = 'zonata-card';
/** Unter dieser Breite der vollen Ansicht klappt die Raumliste über die Wiedergabe. */
const NARROW = 760;
/** So weit nach unten wischen, um das Fenster der vollen Ansicht zu schließen. */
const SWIPE_CLOSE = 80;
/** Abstand über `layout_breakpoint`, ab dem eine kompakte Karte wieder voll wird. */
const HYSTERESIS = 20;

interface GridOptions {
  columns: number | 'full';
  min_columns: number;
  min_rows: number;
  rows?: number;
}

type View = 'full' | CompactMode;
type Dialog = 'group' | 'sound' | 'sleep' | 'rooms';

/**
 * Das Fenster bekommt selbst den ersten Fokus. Sonst umrahmt Safari auch nach einem Tippen den
 * ersten Knopf, und ein Bildschirmleser nennt den Knopf statt des Titels.
 */
const openDialog = (dialog: HTMLDialogElement) => {
  dialog.showModal();
  dialog.focus({ preventScroll: true });
};

const lightClass = (hass: HomeAssistant) => (hass.themes?.darkMode === false ? 'light' : '');

/** Was jede Ansicht zum Zeichnen braucht, einmal je Durchlauf berechnet. */
interface ViewContext {
  hass: HomeAssistant;
  t: Translate;
  groups: RoomGroup[];
  selected: RoomGroup;
  title: string;
  active: string;
  count: number;
  playback: Playback;
  elapsed: number;
  volumes: RoomVolume[];
  candidates: GroupCandidate[];
  pausable: string[];
  cover: (picture: string | undefined) => TemplateResult;
  favorites: FavoritesOptions;
}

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
    _small: { state: true },
    _expanded: { state: true },
    _tooBig: { state: true },
  };

  declare hass?: HomeAssistant;
  declare private _config?: CardConfig;
  declare private _selected?: string;
  declare private _listOpen: boolean;
  declare private _failedPictures: ReadonlySet<string>;
  /** Offenes Fenster. */
  declare private _dialog?: Dialog | undefined;
  declare private _regrouping: Regrouping;
  declare private _tab: Tab;
  /** Favorit, der gerade gestartet wird. */
  declare private _starting?: string | undefined;
  /** Schalter, deren neuer Zustand noch nicht gemeldet ist. */
  declare private _eqPending: ReadonlyMap<string, boolean>;
  declare private _sleepBusy: boolean;
  /** Volle Ansicht schmaler als 760 px: Die Raumliste klappt über die Wiedergabe. */
  declare private _narrow: boolean;
  /** Karte schmaler als `layout_breakpoint`; unbekannt, solange nicht gemessen. */
  declare private _small?: boolean | undefined;
  /** Die volle Ansicht liegt als Fenster über der Seite (mittlere und Mini-Ansicht). */
  declare private _expanded: boolean;
  /**
   * Ansichten, die bei `layout: auto` nicht in die Fläche passten, mit deren Größe. Erst wenn die
   * Karte deutlich größer wird, kommt die Ansicht wieder in Frage.
   */
  declare private _tooBig: ReadonlyMap<View, { width: number; height: number }>;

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
  /** Einzelregler der Gruppe am Gruppenregler. */
  private readonly _volumes = new PopoverController(this, '.volume-popover', '.volumes-button');
  /** Knöpfe der Kopfzeile, die auf schmalen Karten keinen Platz haben. */
  private readonly _menu = new PopoverController(this, '.menu-popover', '.more-button', true);
  private readonly _favorites = new FavoritesController(this, (entityId) =>
    loadFavorites(this.hass!, entityId),
  );
  private _eqCache?: { entities: HomeAssistant['entities']; key: string; ids: string[] };
  private _forced = false;
  private _tick?: ReturnType<typeof setTimeout> | undefined;
  private _resize?: ResizeObserver;
  /** Beobachtete Ansichten: die volle (in der Karte oder im Fenster) und die kompakte. */
  private _watched: HTMLElement[] = [];
  private _width = 0;
  private _fitFrame = 0;
  /**
   * Misst die Breite. Ohne eigene Höhe meldet es keine Änderung, wenn die Ansicht wechselt und
   * die Karte dadurch niedriger wird (sonst meldet der Browser eine ResizeObserver-Schleife).
   */
  private readonly _probe = Object.assign(document.createElement('div'), {
    className: 'width-probe',
  });
  /** `overflow` der Seite vor dem Öffnen des Fensters. */
  private _pageOverflow?: string[] | undefined;

  constructor() {
    super();
    this._listOpen = false;
    this._failedPictures = new Set();
    this._regrouping = new Map();
    this._tab = 'player';
    this._eqPending = new Map();
    this._sleepBusy = false;
    this._narrow = true;
    this._expanded = false;
    this._tooBig = new Map();
  }

  /** Vorbelegung beim Hinzufügen der Karte: alle Sonos-Player, sonst andere Player. */
  static getStubConfig(hass: HomeAssistant): Partial<CardConfig> {
    const entities = suggestPlayers(hass);
    return entities.length ? { entities } : {};
  }

  /** Grafischer Editor. `editor.ts` meldet das Element an. */
  static getConfigElement(): HTMLElement {
    return document.createElement('zonata-card-editor');
  }

  setConfig(config: CardConfig): void {
    this._config = parseConfig(config);
    for (const name of COLORS) {
      const property = `--zonata-${name.replace('_', '-')}`;
      const color = this._config.colors?.[name];
      if (color) this.style.setProperty(property, color);
      else this.style.removeProperty(property);
    }
    this._tooBig = new Map();
    if (this._width) this._measure(this._width);
  }

  /** Eine Einheit sind etwa 50 px. */
  getCardSize(): number {
    const height = this._config?.height;
    const limit = typeof height === 'number' ? height : this._config?.max_height;
    if (limit) return Math.ceil(limit / 50);
    const mode = this._mode();
    return mode === 'mini' ? 4 : mode === 'medium' ? 8 : 12;
  }

  /**
   * Größe im Sections-Layout. Ohne `rows` bestimmt der Inhalt die Höhe. Eine Zeile hat 56 px plus
   * 8 px Abstand. Die kleinste Größe ist die, bei der die Bedienung noch ganz hineinpasst
   * (check:layout prüft das); `auto` darf so klein werden wie die Mini-Ansicht.
   */
  getGridOptions(): GridOptions {
    const { height, layout = 'auto' } = this._config ?? {};
    const rows = typeof height === 'number' ? { rows: Math.ceil((height + 8) / 64) } : {};
    if (layout === 'mini') return { columns: 12, min_columns: 3, min_rows: 2, ...rows };
    if (layout === 'medium') return { columns: 12, min_columns: 6, min_rows: 4, ...rows };
    if (layout === 'full') return { columns: 'full', min_columns: 8, min_rows: 7, ...rows };
    return { columns: 'full', min_columns: 3, min_rows: 2, ...rows };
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

  protected override willUpdate(changed: PropertyValues): void {
    // Das Popover gehört zum gezeigten Regler. Wechselt die Ansicht darunter, schließt es.
    const views = ['_dialog', '_expanded', '_selected', '_tab', '_small', '_listOpen', '_config'];
    if ([...views, '_tooBig'].some((key) => changed.has(key))) {
      this._volumes.close();
      this._menu.close();
    }
    // Wird die Karte breit genug für die volle Ansicht, ist das Fenster überflüssig.
    if (this._expanded && this._mode() === 'full') this._expanded = false;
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
    this._resize ??= new ResizeObserver((entries) => {
      for (const { target, contentRect } of entries) {
        if (target === this._probe) this._measure(contentRect.width);
        else if (target.matches('.layout') && contentRect.width > 0)
          this._narrow = contentRect.width < NARROW;
      }
      // Erst im nächsten Bild: Das Anpassen ändert Größen, die der Beobachter selbst meldet.
      cancelAnimationFrame(this._fitFrame);
      this._fitFrame = requestAnimationFrame(() => {
        this._fit();
        updateFades(this.renderRoot);
      });
    });
    this._resize.observe(this._probe);
    for (const element of this._watched) this._resize.observe(element);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._resize?.disconnect();
    clearTimeout(this._tick);
    cancelAnimationFrame(this._fitFrame);
    this._volumes.close();
    this._menu.close();
    this._dialog = undefined;
    this._expanded = false;
    this._lockPage(false);
  }

  protected override updated(): void {
    if (this.hass && this._config) this._favorites.ensure(this._browsePlayer(this.hass));
    const root = this.renderRoot;
    // Zuerst das Fenster der vollen Ansicht, damit ein Fenster daraus darüber liegt.
    const expanded = root.querySelector<HTMLDialogElement>('dialog.expanded');
    if (this._expanded && expanded && !expanded.open && this.isConnected) {
      openDialog(expanded);
      this._lockPage(true);
    }
    if (!this._expanded) {
      if (expanded?.open) expanded.close();
      // Auch wenn das Fenster mit der Ansicht verschwunden ist und kein „close“ mehr kommt.
      this._lockPage(false);
    }
    const dialog = root.querySelector<HTMLDialogElement>('dialog.sub');
    if (this._dialog && dialog && !dialog.open && this.isConnected) openDialog(dialog);
    if (!this._dialog && dialog?.open) dialog.close();
    this._watch([...root.querySelectorAll<HTMLElement>('.layout, .compact')]);
    this._fit();
    updateFades(root);
  }

  /**
   * Die Breite der vollen Ansicht entscheidet, ob die Raumliste darüber klappt, die Höhe beider
   * Ansichten, wie viel hineinpasst.
   */
  private _watch(elements: HTMLElement[]): void {
    for (const old of this._watched) if (!elements.includes(old)) this._resize?.unobserve(old);
    for (const next of elements) if (!this._watched.includes(next)) this._resize?.observe(next);
    this._watched = elements;
  }

  private _fit(): void {
    const marquee = this._config?.marquee !== false;
    updateMarquees(this.renderRoot, marquee);
    for (const element of this._watched) {
      const fits = element.matches('.layout') ? fitHeight(element) : fitCompact(element);
      if (!element.closest('dialog')) this._checkSize(fits);
    }
    // Das Anpassen ändert, wie viel Platz die Namen haben.
    updateMarquees(this.renderRoot, marquee);
  }

  /** `auto`: Passt die Ansicht nicht in die Fläche, folgt die nächstkleinere statt abzuschneiden. */
  private _checkSize(fits: boolean): void {
    if ((this._config?.layout ?? 'auto') !== 'auto' || !this.isConnected) return;
    const { clientWidth: width, clientHeight: height } = this;
    const mode = this._mode();
    const next = new Map(this._tooBig);
    for (const [view, size] of this._tooBig) {
      if (width > size.width + HYSTERESIS || height > size.height + HYSTERESIS) next.delete(view);
    }
    if (!fits && mode !== 'mini') next.set(mode, { width, height });
    if (next.size !== this._tooBig.size) this._tooBig = next;
  }

  protected override render(): TemplateResult {
    return html`${this._probe}${this._renderCard()}`;
  }

  private _renderCard(): TemplateResult {
    const hass = this.hass;
    clearTimeout(this._tick);
    if (!hass || !this._config) return html``;
    const t = translator(hass);
    const groups = buildGroups(hass, this._playerIds(hass), this._roomOptions);
    const selected = selectGroup(groups, this._selected);
    if (!selected) return html`<ha-card><p class="message">${t('no_players')}</p></ha-card>`;

    const playback = readPlayback(hass, selected.coordinator.entityId);
    const elapsed = this._seek.elapsed(playback, Date.now());
    this._scheduleTick(playback, elapsed);
    const cover = (picture: string | undefined) =>
      coverView(picture, this._failedPictures, (url) => {
        this._failedPictures = new Set([...this._failedPictures, url]);
      });
    const view: ViewContext = {
      hass,
      t,
      groups,
      selected,
      title: this._config.title ?? t('title'),
      active: t('active', { count: countPlaying(groups) }),
      count: countPlaying(groups),
      playback,
      elapsed,
      volumes: readVolumes(hass, selected),
      candidates: groupCandidates(hass, this._playerIds(hass), selected, this._roomOptions),
      pausable: groups
        .map((group) => readPlayback(hass, group.coordinator.entityId))
        .filter((entry) => entry.playing && entry.can.playPause)
        .map((entry) => entry.entityId),
      cover,
      favorites: this._favoritesOptions(hass, selected, t, cover),
    };
    const mode = this._mode();
    if (mode !== 'full') return this._renderCompact(view, mode);
    return html`<ha-card
      class=${lightClass(hass)}
      style=${this._heightStyle()}
      @scroll=${scrollListener}
    >
      ${toastView(this._dialog ? undefined : this._toast.toast)} ${this._fullLayout(view)}
      ${this._subDialog(view)}
    </ha-card>`;
  }

  /** Mittlere oder Mini-Ansicht; die volle Ansicht öffnet sich darüber als Fenster. */
  private _renderCompact(view: ViewContext, mode: CompactMode): TemplateResult {
    const { hass, t, selected, playback, elapsed, volumes } = view;
    const sound = this._hasSound(hass, selected);
    const quick = this._config?.quick_access_style ?? 'grid';
    const toast = this._toast.toast;
    return html`<ha-card
      class=${`compact-card ${lightClass(hass)}`}
      style=${this._heightStyle()}
      @scroll=${scrollListener}
    >
      ${toastView(this._dialog || this._expanded ? undefined : toast)}
      ${compactView({
        mode,
        hass,
        group: selected,
        t,
        cover: view.cover,
        active: view.active,
        count: view.count,
        menu: this._popover(this._menu, !this._expanded),
        playback,
        elapsed,
        controls: this._controlActions(playback, t),
        volume: volumeView({
          rooms: this._volume.shown(volumes),
          level: this._volume.shownGroup(volumes),
          t,
          actions: {
            ...this._volumeActions,
            dragGroup: (level) => this._volume.dragGroup(volumes, level),
          },
          popover: this._popover(this._volumes, !this._expanded),
          compact: true,
        }),
        favorites:
          mode === 'medium' &&
          quick !== 'off' &&
          this._config?.show_quick_access !== false &&
          isSonos(hass, selected.coordinator.entityId)
            ? mediumFavoritesView(view.favorites, quick === 'row', this._config?.quick_access_count)
            : nothing,
        open: {
          rooms: this._showRooms ? () => (this._dialog = 'rooms') : undefined,
          sound: sound ? () => (this._dialog = 'sound') : undefined,
          sleep: this._canSleep(selected) ? () => (this._dialog = 'sleep') : undefined,
          expand: () => (this._expanded = true),
        },
      })}
      ${this._subDialog(view)}
      <dialog
        class="expanded"
        tabindex="-1"
        aria-label=${t('expanded')}
        @pointerdown=${onBackdropDown}
        @click=${onBackdropClick}
        @cancel=${this._onExpandedCancel}
        @close=${this._onExpandedClose}
        @touchstart=${this._swipe}
        @touchmove=${this._swipe}
        @touchend=${this._swipe}
        @touchcancel=${this._swipe}
      >
        ${
          this._expanded
            ? html`<div class="expanded-box">
                ${toastView(this._dialog ? undefined : toast)}
                ${this._fullLayout(view, () => (this._expanded = false))}
              </div>`
            : nothing
        }
      </dialog>
    </ha-card>`;
  }

  /** Raumliste und Wiedergabe. `close`: Die Ansicht liegt im Fenster und bekommt ein X. */
  private _fullLayout(view: ViewContext, close?: () => void): TemplateResult {
    const { hass, t, groups, selected, title, active, playback, elapsed, volumes } = view;
    const toggleText = t(this._listOpen ? 'hide_rooms' : 'show_rooms');
    const quick = this._config?.quick_access_style ?? 'grid';
    // Sonos-Favoriten spielt der Koordinator. Ist er kein Sonos-Player, entfallen sie.
    const sonos = isSonos(hass, selected.coordinator.entityId);
    const favoritesTab = sonos && this._config?.show_favorites !== false;
    const tab = favoritesTab ? this._tab : 'player';
    const sidebar = html`<aside
      class="sidebar"
      aria-label=${t('rooms')}
      @keydown=${this._onListKey}
    >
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
          cover: view.cover,
          onSelect: (group) => void this._select(group.coordinator.entityId),
        })}
        <div class="list-foot">${this._pauseAllButton(view)}</div>
      </div>
    </aside>`;
    return html`<div class=${this._showRooms ? 'layout' : 'layout no-rooms'}>
      ${this._showRooms ? sidebar : nothing}
      ${playerView({
        hass,
        group: selected,
        t,
        cover: view.cover,
        actions: this._headActions(view.candidates, selected, t, close),
        controls: controlsView({
          playback,
          elapsed,
          t,
          actions: this._controlActions(playback, t),
        }),
        volume: volumeView({
          rooms: this._volume.shown(volumes),
          level: this._volume.shownGroup(volumes),
          t,
          actions: {
            ...this._volumeActions,
            dragGroup: (level) => this._volume.dragGroup(volumes, level),
          },
          popover: this._popover(this._volumes, true),
        }),
        tab,
        tabs: favoritesTab ? tabsView(tab, t, (next) => this._showTab(next)) : nothing,
        quick:
          !sonos || quick === 'off' || !this._config?.show_quick_access
            ? nothing
            : quickFavoritesView(
                view.favorites,
                favoritesTab ? () => this._showTab('favorites') : undefined,
                { row: quick === 'row', small: this._narrow },
                this._config.quick_access_count,
              ),
        covered: this._listOpen && this._narrow,
        favorites: () => {
          const browseId = this._browsePlayer(hass);
          return favoritesView(
            view.favorites,
            browseId ? () => void this._favorites.load(browseId) : undefined,
          );
        },
      })}
    </div>`;
  }

  /** `active`: Diese Ansicht liegt oben. Darunter bleibt das Popover zu. */
  private _popover(popover: PopoverController, active: boolean) {
    return { open: active && popover.open, onToggle: () => popover.toggle() };
  }

  private _pauseAllButton({ pausable, t }: ViewContext): TemplateResult {
    return html`<button
      type="button"
      class="secondary"
      ?disabled=${!pausable.length}
      @click=${() => void this._pauseAll(pausable, t)}
    >
      ${pauseIcon}${t('pause_all')}
    </button>`;
  }

  /** Gemeinsames Fenster für Räume, Gruppieren, Klang und Timer. */
  private _subDialog(view: ViewContext): TemplateResult {
    const { hass, selected, candidates, t } = view;
    return html`<dialog
      class="sub"
      tabindex="-1"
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
              : this._dialog === 'rooms'
                ? this._roomsDialog(view)
                : nothing
      }
    </dialog>`;
  }

  /** Raumliste als Fenster (mittlere und Mini-Ansicht), mit Gruppieren und „Alle pausieren“. */
  private _roomsDialog(view: ViewContext): TemplateResult {
    const { hass, groups, selected, t, candidates } = view;
    return dialogView({
      title: view.title,
      subtitle: view.active,
      t,
      toast: toastView(this._toast.toast),
      content: html`${roomListView({
          hass,
          groups,
          selected,
          t,
          cover: view.cover,
          onSelect: (group) => {
            this._selected = group.coordinator.entityId;
            this._dialog = undefined;
          },
        })}
        <div class="rooms-actions">
          ${
            this._canGroup(candidates)
              ? html`<button
                  type="button"
                  class="secondary group-button"
                  @click=${() => (this._dialog = 'group')}
                >
                  ${groupIcon}${t('group')}
                </button>`
              : nothing
          }
          ${this._pauseAllButton(view)}
        </div>`,
    });
  }

  /** Gewählte Ansicht; `auto` richtet sich nach der gemessenen Kartenbreite. */
  private _mode(): View {
    const layout = this._config?.layout ?? 'auto';
    if (layout !== 'auto') return layout;
    if (!this._small && !this._tooBig.has('full')) return 'full';
    return this._tooBig.has('medium') ? 'mini' : 'medium';
  }

  /**
   * Merkt sich die Kartenbreite. Zurück zur vollen Ansicht erst 20 px über der Schwelle: Sonst
   * könnte der Bildlaufbalken der Seite, der mit der Höhe kommt und geht, hin und her schalten.
   */
  private _measure(width: number): void {
    if (width <= 0) return;
    // Nach einer neuen Breite steht der Knopf „⋯“ vielleicht nicht mehr da.
    if (this._width !== width) this._menu.close();
    this._width = width;
    const breakpoint = this._config?.layout_breakpoint ?? LAYOUT_BREAKPOINT;
    this._small = width < breakpoint + (this._small ? HYSTERESIS : 0);
  }

  /** Escape schließt im Fenster zuerst die aufgeklappte Raumliste. */
  private readonly _onExpandedCancel = (event: Event): void => {
    if (!this._listOpen || !this._narrow) return;
    event.preventDefault();
    this._listOpen = false;
  };

  private readonly _onExpandedClose = (): void => {
    this._expanded = false;
    this._listOpen = false;
    this._lockPage(false);
  };

  /** Die Seite hinter dem Fenster scrollt nicht mit. Der alte Wert kommt beim Schließen zurück. */
  private _lockPage(lock: boolean): void {
    const targets = [document.documentElement, document.body];
    if (lock && !this._pageOverflow) {
      this._pageOverflow = targets.map((element) => element.style.overflow);
      targets.forEach((element) => (element.style.overflow = 'hidden'));
    } else if (!lock && this._pageOverflow) {
      const before = this._pageOverflow;
      targets.forEach((element, index) => (element.style.overflow = before[index] ?? ''));
      this._pageOverflow = undefined;
    }
  }

  /**
   * Wischen nach unten schließt das Fenster, wenn der berührte Bereich oben steht. Regler und
   * die wischbare Favoritenreihe bleiben ausgenommen.
   */
  private readonly _swipe = {
    start: undefined as { x: number; y: number; dy: number } | undefined,
    handleEvent: (event: TouchEvent): void => {
      const dialog = event.currentTarget as HTMLElement;
      const touch = event.touches[0] ?? event.changedTouches[0];
      const swipe = this._swipe;
      if (event.type === 'touchstart') {
        const target = event.composedPath()[0];
        const element = target instanceof Element ? target : undefined;
        const scroller = element?.closest('.scroller');
        swipe.start =
          event.touches.length === 1 &&
          touch &&
          !element?.closest('input, .hscroller, .volume-popover') &&
          !(scroller && scroller.scrollTop > 0)
            ? { x: touch.clientX, y: touch.clientY, dy: 0 }
            : undefined;
        return;
      }
      const start = swipe.start;
      if (!start || !touch) return;
      if (event.type === 'touchmove') {
        const dy = touch.clientY - start.y;
        // Seitliche Bewegung oder nach oben: kein Wischen zum Schließen.
        if (Math.abs(touch.clientX - start.x) > Math.abs(dy) || dy < 0) {
          start.dy = 0;
          dialog.style.transform = '';
          return;
        }
        start.dy = dy;
        dialog.style.transform = `translateY(${Math.round(dy)}px)`;
        return;
      }
      dialog.style.transform = '';
      swipe.start = undefined;
      if (event.type === 'touchend' && start.dy > SWIPE_CLOSE) this._expanded = false;
    },
    passive: true,
  };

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
    const tiles =
      state.status === 'ready'
        ? state.items.map((favorite) => ({
            favorite,
            picture: favoritePicture(hass, favorite, showImages),
            playing: isFavoritePlaying(hass, coordinator, favorite),
          }))
        : [];
    const chosen = this._config?.quick_access_favorites;
    return {
      state,
      tiles,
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
  private _browsePlayer(hass: HomeAssistant): string | undefined {
    const groups = buildGroups(hass, this._playerIds(hass), this._roomOptions);
    const selected = selectGroup(groups, this._selected);
    return [selected, ...groups].find(
      (group) =>
        group && group.state !== 'unavailable' && isSonos(hass, group.coordinator.entityId),
    )?.coordinator.entityId;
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

  private _hasSound(hass: HomeAssistant, group: RoomGroup): boolean {
    const { show_sound: show, sound_controls: controls } = this._config ?? {};
    return (
      show !== false && group.members.some((room) => canAdjust(readRoomEq(hass, room, controls)))
    );
  }

  private _canGroup(candidates: GroupCandidate[]): boolean {
    return this._config?.show_group !== false && canGroup(candidates);
  }

  /** Der Timer gehört zur Sonos-Integration und wirkt auf die ganze Gruppe. */
  private _canSleep(group: RoomGroup): boolean {
    const coordinator = group.coordinator.entityId;
    return (
      this._config?.show_sleep_timer !== false &&
      this.hass !== undefined &&
      isSonos(this.hass, coordinator) &&
      group.state !== 'unavailable'
    );
  }

  /**
   * Knöpfe der Kopfzeile, nur als Symbol. Der Name steht als Tooltip und für Bildschirmleser
   * darin.
   */
  private _headActions(
    candidates: GroupCandidate[],
    group: RoomGroup,
    t: Translate,
    close?: () => void,
  ): TemplateResult {
    const hass = this.hass!;
    const sound = this._hasSound(hass, group);
    const action = (
      show: boolean,
      className: string,
      label: string,
      icon: TemplateResult,
      open: Dialog,
    ): HeadAction[] =>
      show ? [{ className, label, icon, onClick: () => (this._dialog = open) }] : [];
    const actions = [
      ...action(sound, 'sound-button', t('sound'), soundIcon, 'sound'),
      ...action(this._canSleep(group), 'sleep-button', t('sleep'), moonIcon, 'sleep'),
      ...action(this._canGroup(candidates), 'group-button', t('group'), groupIcon, 'group'),
    ];
    return html`<div class="head-actions">
      ${actions.map((entry) => iconButton(entry, 'secondary '))}
      ${menuView(actions, this._popover(this._menu, true), t)}
      ${
        close
          ? html`<button
              type="button"
              class="round close-expanded"
              title=${t('close')}
              aria-label=${t('close')}
              @click=${close}
            >
              ${closeIcon}
            </button>`
          : nothing
      }
    </div>`;
  }

  private _soundDialog(hass: HomeAssistant, group: RoomGroup, t: Translate): TemplateResult {
    const rooms = group.members.map((room) => {
      const eq = readRoomEq(hass, room, this._config?.sound_controls);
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

  private _controlActions(playback: Playback, t: Translate): ControlActions {
    const { entityId, playing, shuffle, repeat } = playback;
    const read = (hass: HomeAssistant) => readPlayback(hass, entityId);
    return {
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
    };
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
    return { showModel: this._config?.show_model !== false, names: this._config?.names };
  }

  private get _showRooms(): boolean {
    return this._config?.show_rooms !== false;
  }

  private _playerIds(hass: HomeAssistant): string[] {
    const chosen = this._config?.entities;
    return chosen?.length ? chosen : findSonosPlayers(hass);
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
