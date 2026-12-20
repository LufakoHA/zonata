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

export function controlsView({ playback, elapsed, t, actions }: ControlsOptions): TemplateResult {
  const { can, playing, shuffle, repeat } = playback;
  return html`${progressView(playback, elapsed, t, actions)}
    <div class="transport">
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
      <button
        type="button"
        class="round play"
        aria-label=${t(playing ? 'pause' : 'play')}
        title=${t(playing ? 'pause' : 'play')}
        ?disabled=${!can.playPause}
        @click=${actions.playPause}
      >
        ${playing ? pauseIcon : playIcon}
      </button>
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

function progressView(
  { duration, live, can }: Playback,
  elapsed: number,
  t: Translate,
  actions: ControlActions,
): TemplateResult | typeof nothing {
  if (live) return html`<p class="live">${t('live')}</p>`;
  if (!duration) return nothing;
  const position = formatTime(elapsed);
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
      <span>−${formatTime(Math.floor(duration) - Math.floor(elapsed))}</span>
    </div>
  </div>`;
}
