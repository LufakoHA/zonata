import { html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { BaseCard, lightClass, openDialog, type Dialog, type GridOptions } from './base-card';
import { ZonataFavoritesCard, ZonataRoomsCard } from './companions';
import { LAYOUT_BREAKPOINT, SLEEP_MINUTES } from './config';
import { PopoverController } from './controllers/popover';
import { SeekController } from './controllers/seek';
import { VolumeController } from './controllers/volume';
import { canAdjust, eqEntityIds, readRoomEq, type EqSwitch } from './data/eq';
import { groupCandidates, type GroupCandidate } from './data/grouping';
import { nextRepeat, readPlayback, type Playback } from './data/playback';
import {
  buildGroups,
  countPlaying,
  groupName,
  isSonos,
  selectGroup,
  suggestPlayers,
  type RoomGroup,
} from './data/rooms';
import { readVolumes, type RoomVolume } from './data/volume';
import './editor/editor';
import { translator, type Translate } from './localize';
import type { CardConfig, HomeAssistant } from './types';
import { compactView, type CompactMode } from './views/compact';
import { controlsView, type ControlActions } from './views/controls';
import { dialogView, onBackdropClick, onBackdropDown } from './views/dialog';
import {
  favoritesView,
  mediumFavoritesView,
  quickFavoritesView,
  tabsView,
  type FavoritesOptions,
  type Tab,
} from './views/favorites';
import { fitCompact, fitHeight } from './views/fit';
import { chevronIcon, closeIcon, groupIcon, moonIcon, soundIcon } from './views/icons';
import { updateMarquees } from './views/marquee';
import { iconButton, menuView, type HeadAction } from './views/menu';
import { playerView } from './views/player';
import { roomListView } from './views/room-list';
import { scrollListener, updateFades } from './views/scroll-fade';
import { sleepView } from './views/sleep';
import { soundView } from './views/sound';
import { toastView } from './views/toast';
import { volumeView } from './views/volume';

/** Unter dieser Breite der vollen Ansicht klappt die Raumliste über die Wiedergabe. */
const NARROW = 760;
/** So weit nach unten wischen, um das Fenster der vollen Ansicht zu schließen. */
const SWIPE_CLOSE = 80;
/** Abstand über `layout_breakpoint`, ab dem eine kompakte Karte wieder voll wird. */
const HYSTERESIS = 20;

type View = 'full' | CompactMode;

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

export class ZonataCard extends BaseCard {
  static override properties = {
    _listOpen: { state: true },
    _tab: { state: true },
    _eqPending: { state: true },
    _sleepBusy: { state: true },
    _narrow: { state: true },
    _small: { state: true },
    _expanded: { state: true },
    _tooBig: { state: true },
  };

  readonly kind = 'main';
  declare private _listOpen: boolean;
  declare private _tab: Tab;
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

  private readonly _seek = new SeekController(this, (entityId, seek_position) =>
    this._call('media_seek', entityId, { seek_position }),
  );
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
  private _eqCache?: { entities: HomeAssistant['entities']; key: string; ids: string[] };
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

  override setConfig(config: CardConfig): void {
    super.setConfig(config);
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

  /** Das Register ändert sich selten, die Suche darin läuft nur dann neu. */
  protected override _watchedIds(hass: HomeAssistant, players: string[]): string[] {
    return [...players, ...this._eqIds(hass, players)];
  }

  private _eqIds(hass: HomeAssistant, players: string[]): string[] {
    const key = players.join();
    const cache = this._eqCache;
    if (cache && cache.entities === hass.entities && cache.key === key) return cache.ids;
    const ids = eqEntityIds(hass, players);
    this._eqCache = { entities: hass.entities, key, ids };
    return ids;
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    // Das Popover gehört zum gezeigten Regler. Wechselt die Ansicht darunter, schließt es.
    const views = ['_dialog', '_expanded', '_selected', '_tab', '_small', '_listOpen', '_config'];
    if ([...views, '_tooBig'].some((key) => changed.has(key))) {
      this._volumes.close();
      this._menu.close();
    }
    // Wird die Karte breit genug für die volle Ansicht, ist das Fenster überflüssig.
    if (this._expanded && this._mode() === 'full') this._expanded = false;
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
    this._syncDialog();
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
    const groups = buildGroups(hass, this._playerIds(), this._roomOptions);
    const selected = selectGroup(groups, this._selected);
    if (!selected) return html`<ha-card><p class="message">${t('no_players')}</p></ha-card>`;

    const playback = readPlayback(hass, selected.coordinator.entityId);
    const elapsed = this._seek.elapsed(playback, Date.now());
    this._scheduleTick(playback, elapsed);
    const cover = this._cover;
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
      candidates: groupCandidates(hass, this._playerIds(), selected, this._roomOptions),
      pausable: this._pausable(hass, groups),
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
          this._showFavorites &&
          this._config?.show_quick_access !== false &&
          isSonos(hass, selected.coordinator.entityId)
            ? mediumFavoritesView(view.favorites, quick === 'row', this._config?.quick_access_count)
            : nothing,
        open: {
          rooms: this._showRooms ? () => (this._dialog = 'rooms') : undefined,
          group:
            !this._showRooms && this._canGroup(view.candidates)
              ? () => (this._dialog = 'group')
              : undefined,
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
    const favoritesTab = sonos && this._showFavorites;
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
        <div class="list-foot">${this._pauseAllButton(view.pausable, view.t)}</div>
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
          !favoritesTab || quick === 'off' || !this._config?.show_quick_access
            ? nothing
            : quickFavoritesView(
                view.favorites,
                () => this._showTab('favorites'),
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

  /** Gemeinsames Fenster für Räume, Gruppieren, Klang und Timer. */
  private _subDialog(view: ViewContext): TemplateResult {
    const { hass, selected, candidates, t } = view;
    return this._dialogShell(
      this._dialog === 'group'
        ? this._groupDialog(candidates, t)
        : this._dialog === 'sound'
          ? this._soundDialog(hass, selected, t)
          : this._dialog === 'sleep'
            ? this._sleepDialog(selected, t)
            : this._dialog === 'rooms'
              ? this._roomsDialog(view)
              : nothing,
    );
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
            this._setRoom(group.coordinator.entityId);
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
          ${this._pauseAllButton(view.pausable, view.t)}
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

  private _showTab(tab: Tab): void {
    this._tab = tab;
    const browseId = this.hass && this._browsePlayer(this.hass);
    // Beim Öffnen frisch laden, die bisherige Liste bleibt dabei stehen.
    if (tab === 'favorites' && browseId && this._favorites.state.status !== 'loading') {
      void this._favorites.load(browseId);
    }
  }

  private _hasSound(hass: HomeAssistant, group: RoomGroup): boolean {
    const { show_sound: show, sound_controls: controls } = this._config ?? {};
    return (
      show !== false && group.members.some((room) => canAdjust(readRoomEq(hass, room, controls)))
    );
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

  /** Zeichnet zum nächsten vollen Sekundenwechsel neu, solange ein Titel mit Dauer läuft. */
  private _scheduleTick({ playing, duration }: Playback, elapsed: number): void {
    if (!playing || !duration || elapsed >= duration || !this.isConnected) return;
    this._tick = setTimeout(() => this.requestUpdate(), 1000 - ((elapsed * 1000) % 1000) + 5);
  }

  /** Ist eine Raum-Karte verbunden, übernimmt sie die Auswahl, außer `show_rooms` verlangt beides. */
  private get _showRooms(): boolean {
    return this._config?.show_rooms ?? !this._link.has('rooms');
  }

  /** Bietet eine verbundene Raum-Karte „Gruppieren“ an, entfällt es hier, außer bei `show_group: true`. */
  protected override _canGroup(candidates: GroupCandidate[]): boolean {
    if (this._config?.show_group === undefined && this._link.groupingOffered) return false;
    return super._canGroup(candidates);
  }

  private get _showFavorites(): boolean {
    return this._config?.show_favorites ?? !this._link.has('favorites');
  }

  private async _select(entityId: string): Promise<void> {
    const wasOpen = this._listOpen;
    this._setRoom(entityId);
    this._listOpen = false;
    if (!wasOpen) return;
    // Die Liste verschwindet. Ohne das verlöre die Tastaturbedienung ihren Platz.
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLElement>('.toggle')?.focus();
  }
}

/** Alle Karten dieser Datei mit ihrem Eintrag in der Kartenauswahl. */
const CARDS = [
  ['zonata-card', ZonataCard, '', 'Sonos rooms and groups with a large now-playing view'],
  [
    'zonata-rooms-card',
    ZonataRoomsCard,
    ' – Rooms',
    'Small room selection, links to a Zonata card',
  ],
  [
    'zonata-favorites-card',
    ZonataFavoritesCard,
    ' – Favorites',
    'Sonos favorites as tiles, links to a Zonata card',
  ],
] as const;

declare global {
  interface Window {
    customCards?: { type: string; name: string; description: string; preview?: boolean }[];
  }
}

// Eine Zeile in der Konsole zeigt, welche Fassung der Browser geladen hat.
console.info(`Zonata ${__ZONATA_VERSION__}`);

for (const [type, card, suffix, description] of CARDS) {
  if (customElements.get(type)) continue;
  customElements.define(type, card);
  window.customCards = window.customCards ?? [];
  window.customCards.push({ type, name: `Zonata for Sonos${suffix}`, description, preview: true });
}
