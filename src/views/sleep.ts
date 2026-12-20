import { html, type TemplateResult } from 'lit';
import type { Translate } from '../localize';

export interface SleepOptions {
  minutes: number[];
  /** Solange ein Aufruf läuft, sind alle Knöpfe gesperrt. */
  busy: boolean;
  t: Translate;
  onSet: (minutes: number) => void;
  onClear: () => void;
}

/** Feste Zeiten und „Timer löschen“. Keine Restzeit, die kennt Home Assistant nicht. */
export function sleepView({ minutes, busy, t, onSet, onClear }: SleepOptions): TemplateResult {
  return html`<div class="sleep scroller">
    <p class="muted">${t('sleep_hint')}</p>
    <ul class="sleep-options">
      ${minutes.map(
        (value) =>
          html`<li>
            <button
              type="button"
              class="secondary"
              aria-label=${t('sleep_minutes_label', { minutes: value })}
              ?disabled=${busy}
              @click=${() => onSet(value)}
            >
              ${t('sleep_minutes', { minutes: value })}
            </button>
          </li>`,
      )}
    </ul>
    <button type="button" class="secondary sleep-clear" ?disabled=${busy} @click=${onClear}>
      ${t('sleep_clear')}
    </button>
  </div>`;
}
