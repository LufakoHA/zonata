import { html, nothing, type TemplateResult } from 'lit';
import { formatTime, type Playback } from '../data/playback';
import type { Translate } from '../localize';
import {
  nextIcon,
  pauseIcon,
  playIcon,
  previousIcon,
  repeatIcon,
  repeatOneIcon,
  shuffleIcon,
} from './icons';
import { sliderView } from './slider';

export interface ControlActions {
  playPause: () => void;
  previous: () => void;
  next: () => void;
  shuffle: () => void;
  repeat: () => void;
  seekInput: (position: number) => void;
  seekCommit: () => void;
}

export interface ControlsOptions {
  playback: Playback;
  elapsed: number;
  t: Translate;
  actions: ControlActions;
}

export function controlsView(options: ControlsOptions): TemplateResult {
  const { playback, elapsed, t, actions } = options;
  return html`${progressView(playback, elapsed, t, actions)} ${transportView(options)}`;
}

/** Zufall, Zurück, Play/Pause, Weiter, Wiederholen. */
export function transportView({ playback, t, actions }: ControlsOptions): TemplateResult {
  const { can, shuffle, repeat } = playback;
  return html`<div class="transport">
    <button
      type="button"
      class="round mode"
      aria-label=${t('shuffle')}
      title=${t(shuffle ? 'shuffle_on' : 'shuffle_off')}
      aria-pressed=${shuffle ? 'true' : 'false'}
      ?disabled=${!can.shuffle}
      @click=${actions.shuffle}
    >
      ${shuffleIcon}
    </button>
    ${stepButton(t('previous'), previousIcon, can.previous, actions.previous)}
    ${playButton(playback, t, actions.playPause)}
    ${stepButton(t('next'), nextIcon, can.next, actions.next)}
    <button
      type="button"
      class=${repeat === 'off' ? 'round mode' : 'round mode on'}
      aria-label=${t(`repeat_${repeat}`)}
      title=${t(`repeat_${repeat}`)}
      ?disabled=${!can.repeat}
      @click=${actions.repeat}
    >
      ${repeat === 'one' ? repeatOneIcon : repeatIcon}
    </button>
  </div>`;
}

export function playButton(
  { can, playing }: Playback,
  t: Translate,
  onClick: () => void,
): TemplateResult {
  return html`<button
    type="button"
    class="round play"
    aria-label=${t(playing ? 'pause' : 'play')}
    title=${t(playing ? 'pause' : 'play')}
    ?disabled=${!can.playPause}
    @click=${onClick}
  >
    ${playing ? pauseIcon : playIcon}
  </button>`;
}

/** Zurück und Weiter der Mini-Ansicht. `play` steht dazwischen, sichtbar nur auf schmalen Karten. */
export function stepButtons(
  { can }: Playback,
  t: Translate,
  actions: ControlActions,
  play: TemplateResult,
): TemplateResult {
  return html`${stepButton(t('previous'), previousIcon, can.previous, actions.previous)} ${play}
  ${stepButton(t('next'), nextIcon, can.next, actions.next)}`;
}

function stepButton(
  label: string,
  icon: TemplateResult,
  enabled: boolean,
  onClick: () => void,
): TemplateResult {
  return html`<button
    type="button"
    class="round step"
    aria-label=${label}
    title=${label}
    ?disabled=${!enabled}
    @click=${onClick}
  >
    ${icon}
  </button>`;
}

/** Fortschritt mit Springen. `inline`: Zeiten links und rechts neben dem Regler. */
export function progressView(
  { duration, live, can }: Playback,
  elapsed: number,
  t: Translate,
  actions: ControlActions,
  inline = false,
): TemplateResult | typeof nothing {
  if (live) return html`<p class="live">${t('live')}</p>`;
  if (!duration) return nothing;
  const position = formatTime(elapsed);
  const remaining = `−${formatTime(Math.floor(duration) - Math.floor(elapsed))}`;
  if (inline) {
    return html`<div class="progress inline">
      <span class="time" aria-hidden="true">${position}</span>
      ${sliderView({
        label: t('position'),
        value: Math.floor(elapsed),
        max: Math.floor(duration),
        text: t('position_value', { position, duration: formatTime(duration) }),
        disabled: !can.seek,
        onInput: actions.seekInput,
        onCommit: actions.seekCommit,
      })}
      <span class="time" aria-hidden="true">${remaining}</span>
    </div>`;
  }
  return html`<div class="progress">
    ${sliderView({
      label: t('position'),
      value: Math.floor(elapsed),
      max: Math.floor(duration),
      text: t('position_value', { position, duration: formatTime(duration) }),
      disabled: !can.seek,
      onInput: actions.seekInput,
      onCommit: actions.seekCommit,
    })}
    <div class="times" aria-hidden="true">
      <span>${position}</span>
      <span>${remaining}</span>
    </div>
  </div>`;
}

/** Dünner Balken ohne Bedienung (Mini-Ansicht). Springen geht in der vollen Ansicht. */
export function thinProgressView(
  { duration, live }: Playback,
  elapsed: number,
  t: Translate,
): TemplateResult | typeof nothing {
  if (live || !duration) return nothing;
  const percent = Math.min(100, Math.max(0, (elapsed / duration) * 100));
  const text = t('position_value', {
    position: formatTime(elapsed),
    duration: formatTime(duration),
  });
  return html`<div
    class="thin-progress"
    role="progressbar"
    aria-label=${t('position')}
    aria-valuemin="0"
    aria-valuemax=${Math.floor(duration)}
    aria-valuenow=${Math.floor(elapsed)}
    aria-valuetext=${text}
  >
    <span style=${`width: ${percent.toFixed(2)}%`}></span>
  </div>`;
}
