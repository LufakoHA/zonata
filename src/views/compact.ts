import { html, nothing, type TemplateResult } from 'lit';
import { readMedia } from '../data/media';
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
import { expandIcon, moonIcon, soundIcon, speakerIcon } from './icons';

export type CompactMode = 'medium' | 'mini';

export interface CompactOptions {
  mode: CompactMode;
  hass: HomeAssistant;
  group: RoomGroup;
  t: Translate;
  cover: (picture: string | undefined) => TemplateResult;
  /** Text „x aktiv“. */
  active: string;
  playback: Playback;
  elapsed: number;
  controls: ControlActions;
  volume: TemplateResult | typeof nothing;
  /** Kleine Favoriten (nur mittlere Ansicht). */
  favorites: TemplateResult | typeof nothing;
  /** Fehlt ein Eintrag, entfällt der Knopf. */
  open: {
    rooms: (() => void) | undefined;
    sound: (() => void) | undefined;
    sleep: (() => void) | undefined;
    expand: () => void;
  };
}

/** Knopf nur mit Symbol. Der Name steht als Tooltip und für Bildschirmleser darin. */
function iconButton(
  className: string,
  label: string,
  icon: TemplateResult,
  onClick: () => void,
  dialog = true,
): TemplateResult {
  return html`<button
    type="button"
    class=${`round icon-button ${className}`}
    title=${label}
    aria-haspopup=${dialog ? 'dialog' : nothing}
    @click=${onClick}
  >
    ${icon}<span class="sr-only">${label}</span>
  </button>`;
}

/** Mittlere und Mini-Ansicht. Die volle Ansicht öffnet sich als Fenster (siehe ADR 0004). */
export function compactView(options: CompactOptions): TemplateResult {
  const { mode, hass, group, t, cover, playback, elapsed, controls, open } = options;
  const media = readMedia(hass, group.coordinator.entityId);
  const title =
    media.title ?? t(group.state === 'unavailable' ? 'state_unavailable' : 'nothing_playing');
  const mini = mode === 'mini';
  return html`<section class=${`compact ${mode}`} aria-label=${t('now_playing')}>
    <header class="compact-head">
      <div class="compact-title">
        <h2>${groupName(group)}</h2>
        <span class="pill">${options.active}</span>
      </div>
      <div class="icon-actions">
        ${open.rooms ? iconButton('rooms-button', t('rooms_open'), speakerIcon, open.rooms) : nothing}
        ${open.sound ? iconButton('sound-button', t('sound'), soundIcon, open.sound) : nothing}
        ${open.sleep ? iconButton('sleep-button', t('sleep'), moonIcon, open.sleep) : nothing}
        ${iconButton('expand-button', t('expand'), expandIcon, open.expand)}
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
          <h3>${title}</h3>
          ${media.artist ? html`<p class="artist">${media.artist}</p>` : nothing}
          ${!mini && media.album ? html`<p class="muted">${media.album}</p>` : nothing}
        </div>
        ${mini ? playButton(playback, t, controls.playPause) : nothing}
      </div>
      ${
        mini
          ? html`${thinProgressView(playback, elapsed, t)}
              <div class="mini-row">${stepButtons(playback, t, controls)} ${options.volume}</div>`
          : html`${progressView(playback, elapsed, t, controls, true)}
            ${transportView({ playback, elapsed, t, actions: controls })} ${options.volume}
            ${options.favorites}`
      }
    </div>
  </section>`;
}
