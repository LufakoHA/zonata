import { html, type TemplateResult } from 'lit';
import { live } from 'lit/directives/live.js';

export interface SliderOptions {
  label: string;
  value: number;
  max: number;
  /** Wert in Worten für Bildschirmleser. */
  text: string;
  disabled?: boolean;
  onInput: (value: number) => void;
  /** Ende der Bedienung. Kann mehrfach kommen, der Empfänger muss das vertragen. */
  onCommit: () => void;
}

export function sliderView(options: SliderOptions): TemplateResult {
  const { label, value, max, text, disabled = false, onInput, onCommit } = options;
  // "change" entfällt, wenn der Regler wieder am Ausgangswert losgelassen wird.
  return html`<input
    type="range"
    class="slider"
    min="0"
    max=${max}
    step="1"
    aria-label=${label}
    aria-valuetext=${text}
    style="--_fill:${max ? (value / max) * 100 : 0}%"
    ?disabled=${disabled}
    .value=${live(String(Math.round(value)))}
    @input=${(event: Event) => onInput(Number((event.target as HTMLInputElement).value))}
    @change=${onCommit}
    @pointerup=${onCommit}
    @pointercancel=${onCommit}
    @blur=${onCommit}
  />`;
}
