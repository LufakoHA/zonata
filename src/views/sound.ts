import { html, nothing, type TemplateResult } from 'lit';
import { signed, type EqNumber, type EqSwitch, type RoomEq } from '../data/eq';
import type { Translate } from '../localize';
import { sliderView } from './slider';

export interface SoundActions {
  drag: (entityId: string, value: number) => void;
  commit: () => void;
  toggle: (entry: EqSwitch, on: boolean) => void;
}

export interface SoundOptions {
  rooms: RoomEq[];
  /** Schalter, deren Änderung noch nicht bestätigt ist, mit dem gewünschten Zustand. */
  pending: ReadonlyMap<string, boolean>;
  t: Translate;
  actions: SoundActions;
}

function numberRow(entry: EqNumber, room: string, options: SoundOptions): TemplateResult {
  const { t, actions } = options;
  const name = t(`eq_${entry.key}`);
  const label = options.rooms.length > 1 ? t('eq_of', { setting: name, room }) : name;
  const value = signed(entry.value);
  return html`<div class="eq-number">
    <div class="volume-head">
      <span class="volume-name">${name}</span>
      <span class="volume-value">${value}</span>
    </div>
    ${sliderView({
      label,
      value: entry.value,
      min: entry.min,
      max: entry.max,
      step: entry.step,
      text: value,
      disabled: !entry.available,
      onInput: (level) => actions.drag(entry.entityId, level),
      onCommit: actions.commit,
    })}
  </div>`;
}

function switchRow(entry: EqSwitch, room: string, options: SoundOptions): TemplateResult {
  const { t, actions, pending } = options;
  const name = t(`eq_${entry.key}`);
  const on = pending.get(entry.entityId) ?? entry.on;
  const label = options.rooms.length > 1 ? t('eq_of', { setting: name, room }) : name;
  return html`<button
    type="button"
    class="eq-switch"
    role="switch"
    aria-checked=${on ? 'true' : 'false'}
    aria-label=${label}
    ?disabled=${!entry.available || pending.has(entry.entityId)}
    @click=${() => actions.toggle(entry, !on)}
  >
    <span class="eq-switch-text">
      <span class="volume-name">${name}</span>
      <span class="muted">${t(`eq_${entry.key}_hint`)}</span>
    </span>
    <span class="eq-switch-state">${t(on ? 'on' : 'off')}</span>
    <span class=${on ? 'switch-track on' : 'switch-track'} aria-hidden="true">
      <span class="switch-knob"></span>
    </span>
  </button>`;
}

/** Klangeinstellungen je Raum. Was ein Raum nicht hat, erscheint nicht. */
export function soundView(options: SoundOptions): TemplateResult {
  const grouped = options.rooms.length > 1;
  return html`<div class="sound scroller">
    ${options.rooms.map(({ room, numbers, switches }) => {
      const empty = !numbers.length && !switches.length;
      return html`<section class="sound-room" aria-label=${room.name}>
        ${
          grouped
            ? html`<h3>
                ${room.name}${room.model ? html` <span class="muted">${room.model}</span>` : nothing}
              </h3>`
            : nothing
        }
        ${empty ? html`<p class="muted">${options.t('sound_none')}</p>` : nothing}
        ${numbers.map((entry) => numberRow(entry, room.name, options))}
        ${switches.map((entry) => switchRow(entry, room.name, options))}
      </section>`;
    })}
  </div>`;
}
