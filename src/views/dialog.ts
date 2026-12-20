import { html, type TemplateResult } from 'lit';
import type { Translate } from '../localize';
import { closeIcon } from './icons';

export interface DialogOptions {
  title: string;
  subtitle: string;
  content: TemplateResult;
  /** Meldungen. Solange das Fenster offen ist, wären sie in der Karte verdeckt. */
  toast: TemplateResult;
  t: Translate;
}

/** Ob der Druck auf der Abdunklung begann. Ein Regler darf beim Loslassen dort nichts schließen. */
let pressedBackdrop = false;

/** Inhalt des gemeinsamen Fensters. Öffnen, Fokus und Escape übernimmt das `dialog`-Element. */
export function dialogView({ title, subtitle, content, toast, t }: DialogOptions): TemplateResult {
  const close = (event: Event) => (event.currentTarget as HTMLElement).closest('dialog')?.close();
  return html`<div class="dialog-box">
    <header class="dialog-head">
      <div>
        <h2 id="dialog-title">${title}</h2>
        <p class="muted">${subtitle}</p>
      </div>
      <button type="button" class="round" aria-label=${t('close')} @click=${close}>
        ${closeIcon}
      </button>
    </header>
    ${content}
    <footer class="dialog-foot">
      ${toast}
      <button type="button" class="primary" @click=${close}>${t('done')}</button>
    </footer>
  </div>`;
}

export function onBackdropDown(event: Event): void {
  pressedBackdrop = event.target === event.currentTarget;
}

export function onBackdropClick(event: Event): void {
  const dialog = event.currentTarget as HTMLDialogElement;
  if (pressedBackdrop && event.target === dialog) dialog.close();
  pressedBackdrop = false;
}
