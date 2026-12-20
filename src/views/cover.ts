import { html, type TemplateResult } from 'lit';
import { musicIcon } from './icons';

/** Cover oder neutrales Symbol. Das Bild ist Schmuck, der Titel steht immer daneben. */
export function coverView(
  picture: string | undefined,
  failed: ReadonlySet<string>,
  onError: (picture: string) => void,
): TemplateResult {
  return picture && !failed.has(picture)
    ? html`<img src=${picture} alt="" decoding="async" @error=${() => onError(picture)} />`
    : html`<span class="no-cover">${musicIcon}</span>`;
}
