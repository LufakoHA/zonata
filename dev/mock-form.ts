import { html, LitElement, nothing, type TemplateResult } from 'lit';
import type { FormField } from '../src/editor/schema';
import type { HomeAssistant } from '../src/types';

/**
 * Einfacher Ersatz für das `ha-form` von Home Assistant, damit sich der Editor in der Vorschau und
 * in den Tests bedienen lässt. Kennt nur die Selektoren, die der Editor nutzt.
 */
export class MockHaForm extends LitElement {
  static override properties = {
    hass: { attribute: false },
    data: { attribute: false },
    schema: { attribute: false },
    computeLabel: { attribute: false },
    computeHelper: { attribute: false },
  };

  declare hass: HomeAssistant;
  declare data: Record<string, unknown>;
  declare schema: FormField[];
  declare computeLabel: (field: FormField) => string;
  declare computeHelper?: (field: FormField) => string | undefined;

  protected override createRenderRoot() {
    return this;
  }

  emit(name: string, value: unknown): void {
    this.dispatchEvent(
      new CustomEvent('value-changed', { detail: { value: { ...this.data, [name]: value } } }),
    );
  }

  protected override render(): TemplateResult {
    return html`${this.schema.map((field) => this._field(field))}`;
  }

  private _field(field: FormField): TemplateResult {
    // Wie das echte `ha-form`: Auch das Raster bekommt eine Beschriftung, mit leerem Namen.
    if (field.schema)
      return html`<div aria-label=${this.computeLabel(field)}>
        ${field.schema.map((entry) => this._field(entry))}
      </div>`;
    const help = this.computeHelper?.(field);
    return html`<div style="margin: 0 0 12px">
      <label>${this.computeLabel(field)} ${this._input(field.name, field.selector ?? {})}</label>
      ${help ? html`<br /><small>${help}</small>` : nothing}
    </div>`;
  }

  private _input(name: string, selector: Record<string, unknown>): TemplateResult {
    const value = this.data[name];
    const [kind, options] = Object.entries(selector)[0] as [string, Record<string, unknown>];
    const text = (event: Event) => (event.target as HTMLInputElement).value;
    if (kind === 'boolean') {
      return html`<input
        type="checkbox"
        name=${name}
        .checked=${Boolean(value)}
        @change=${() => this.emit(name, !value)}
      />`;
    }
    if (kind === 'color_rgb') {
      const hex = (value as number[]).map((part) => part.toString(16).padStart(2, '0')).join('');
      return html`<input
        type="color"
        name=${name}
        .value=${`#${hex}`}
        @change=${(event: Event) =>
          this.emit(
            name,
            [1, 3, 5].map((start) => parseInt(text(event).slice(start, start + 2), 16)),
          )}
      />`;
    }
    if (kind === 'number') {
      return html`<input
        type="number"
        name=${name}
        .value=${String(value ?? '')}
        @input=${(event: Event) => this.emit(name, text(event) ? Number(text(event)) : undefined)}
      />`;
    }
    if (kind === 'select' || kind === 'entity') {
      const choices =
        kind === 'entity'
          ? Object.keys(this.hass.states)
              .filter((id) => id.startsWith('media_player.'))
              .map((id) => ({ value: id, label: id }))
          : (options['options'] as { value: string; label: string }[]);
      if (!options['multiple']) {
        return html`<select name=${name} @change=${(event: Event) => this.emit(name, text(event))}>
          ${choices.map(
            (entry) =>
              html`<option value=${entry.value} ?selected=${entry.value === value}>
                ${entry.label}
              </option>`,
          )}
        </select>`;
      }
      const chosen = (value ?? []) as string[];
      return html`${choices.map(
        (entry) =>
          html`<br /><input
              type="checkbox"
              name=${name}
              value=${entry.value}
              .checked=${chosen.includes(entry.value)}
              @change=${() =>
                this.emit(
                  name,
                  chosen.includes(entry.value)
                    ? chosen.filter((id) => id !== entry.value)
                    : [...chosen, entry.value],
                )}
            />
            ${entry.label}`,
      )}`;
    }
    return html`<input
      type="text"
      name=${name}
      .value=${String(value ?? '')}
      @change=${(event: Event) => this.emit(name, text(event))}
    />`;
  }
}
if (!customElements.get('ha-form')) customElements.define('ha-form', MockHaForm);
