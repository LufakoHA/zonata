import { html, nothing, type TemplateResult } from 'lit';
import { missingTitle, readMedia } from '../data/media';
import type { Playback } from '../data/playback';
import { groupName, type RoomGroup } from '../data/rooms';
import type { Translate } from '../localize';
import type { HomeAssistant } from '../types';
import {
  playButton,
  progressView,
  stepButtons,
  thinProgressView,
  transportView,
  type ControlActions,
} from './controls';
import { expandIcon, groupIcon, moonIcon, soundIcon, speakerIcon } from './icons';
import { iconButton, menuView, type HeadAction } from './menu';
import { marqueeView } from './marquee';
import type { RoomPopover } from './volume';

export type CompactMode = 'medium' | 'mini';

export interface CompactOptions {
  mode: CompactMode;
  hass: HomeAssistant;
  group: RoomGroup;
  t: Translate;
  cover: (picture: string | undefined) => TemplateResult;
  /** Text „x aktiv“. */
  active: string;
  /** Dieselbe Zahl ohne Text, für schmale Karten. */
  count: number;
  playback: Playback;
  elapsed: number;
  controls: ControlActions;
  volume: TemplateResult | typeof nothing;
  /** Kleine Favoriten (nur mittlere Ansicht). */
  favorites: TemplateResult | typeof nothing;
  /** Fehlt ein Eintrag, entfällt der Knopf. */
  open: {
    group: (() => void) | undefined;
    rooms: (() => void) | undefined;
    sound: (() => void) | undefined;
    sleep: (() => void) | undefined;
    expand: () => void;
  };
  /** Menü mit den Knöpfen der Kopfzeile, die keinen Platz haben. */
  menu: RoomPopover;
}

/** Mittlere und Mini-Ansicht. Die volle Ansicht öffnet sich als Fenster (siehe ADR 0004). */
export function compactView(options: CompactOptions): TemplateResult {
  const { mode, hass, group, t, cover, playback, elapsed, controls, open } = options;
  const media = readMedia(hass, group.coordinator.entityId);
  const title = media.title ?? t(missingTitle(group.state));
  const mini = mode === 'mini';
  const action = (
    className: string,
    label: string,
    icon: TemplateResult,
    onClick: (() => void) | undefined,
  ): HeadAction[] => (onClick ? [{ className, label, icon, onClick }] : []);
  const actions = [
    ...action('rooms-button', t('rooms_open'), speakerIcon, open.rooms),
    ...action('group-button', t('group'), groupIcon, open.group),
    ...action('sound-button', t('sound'), soundIcon, open.sound),
    ...action('sleep-button', t('sleep'), moonIcon, open.sleep),
    ...action('expand-button', t('expand'), expandIcon, open.expand),
  ];
  return html`<section class=${`compact ${mode}`} aria-label=${t('now_playing')}>
    <header class="compact-head">
      <div class="compact-title">
        <h2>${marqueeView(groupName(group))}</h2>
        <span class="pill" data-count=${options.count}><span>${options.active}</span></span>
      </div>
      <div class="icon-actions">
        ${actions.map((action) => iconButton(action))} ${menuView(actions, options.menu, t)}
      </div>
    </header>
    <div class="compact-body scroller">
      <div class="compact-now">
        <button
          type="button"
          class="compact-cover"
          aria-label=${t('expand')}
          aria-haspopup="dialog"
          @click=${open.expand}
        >
          ${cover(media.picture)}
        </button>
        <div class="compact-track">
          <h3>${marqueeView(title)}</h3>
          ${media.artist ? html`<p class="artist">${marqueeView(media.artist)}</p>` : nothing}
          ${!mini && media.album ? html`<p class="muted">${marqueeView(media.album)}</p>` : nothing}
        </div>
        ${mini ? playButton(playback, t, controls.playPause) : nothing}
      </div>
      ${
        mini
          ? html`${thinProgressView(playback, elapsed, t)}
              <div class="mini-row">
                ${stepButtons(playback, t, controls, playButton(playback, t, controls.playPause))}
                ${options.volume}
              </div>`
          : html`${progressView(playback, elapsed, t, controls, true)}
            ${transportView({ playback, elapsed, t, actions: controls })} ${options.volume}
            ${options.favorites}`
      }
    </div>
  </section>`;
}
