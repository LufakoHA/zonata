import { html, type TemplateResult } from 'lit';

/** Eigene Strichsymbole, damit die Karte ohne nachgeladene Icons auskommt. */
export const musicIcon: TemplateResult = html`<svg
  class="icon"
  viewBox="0 0 24 24"
  aria-hidden="true"
>
  <path d="M9 18V6l10-2v12" />
  <circle cx="6.5" cy="18" r="2.5" />
  <circle cx="16.5" cy="16" r="2.5" />
</svg>`;

export const chevronIcon: TemplateResult = html`<svg
  class="icon"
  viewBox="0 0 24 24"
  aria-hidden="true"
>
  <path d="m6 9 6 6 6-6" />
</svg>`;
