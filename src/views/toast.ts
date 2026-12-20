import { html, nothing, type TemplateResult } from 'lit';
import type { Toast } from '../controllers/toast';
import { alertIcon } from './icons';

/** Der Bereich bleibt immer stehen, sonst lesen Bildschirmleser die Meldung nicht vor. */
export function toastView(toast: Toast | undefined): TemplateResult {
  const content = toast
    ? html`<p class=${toast.error ? 'toast error' : 'toast'}>
        ${toast.error ? alertIcon : nothing}<span>${toast.text}</span>
      </p>`
    : nothing;
  return html`<div class="toast-area" role="status" aria-live="polite">${content}</div>`;
}
