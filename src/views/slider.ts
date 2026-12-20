import { html, type TemplateResult } from 'lit';
import { live } from 'lit/directives/live.js';

export interface SliderOptions {
  label: string;
  value: number;
  /** Standard 0. */
  min?: number;
  max: number;
  /** Standard 1. */
  step?: number;
  /** Wert in Worten für Bildschirmleser. */
  text: string;
  disabled?: boolean;
  onInput: (value: number) => void;
  /** Ende der Bedienung. Kann mehrfach kommen, der Empfänger muss das vertragen. */
  onCommit: () => void;
}

export function sliderView(options: SliderOptions): TemplateResult {
  const {
    label,
    value,
    min = 0,
    max,
    step = 1,
    text,
    disabled = false,
    onInput,
    onCommit,
  } = options;
  const span = max - min;
  // "change" entfällt, wenn der Regler wieder am Ausgangswert losgelassen wird.
  return html`<input
    type="range"
    class="slider"
    min=${min}
    max=${max}
    step=${step}
    aria-label=${label}
    aria-valuetext=${text}
    style="--_fill:${span > 0 ? ((value - min) / span) * 100 : 0}%"
    ?disabled=${disabled}
    .value=${live(String(Math.round(value)))}
    @input=${(event: Event) => onInput(Number((event.target as HTMLInputElement).value))}
    @change=${onCommit}
    @pointerup=${onCommit}
    @pointercancel=${onCommit}
    @blur=${onCommit}
  />`;
}
