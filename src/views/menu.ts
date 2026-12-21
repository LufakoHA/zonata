import { html, nothing, type TemplateResult } from 'lit';
import type { Translate } from '../localize';
import { moreIcon } from './icons';
import type { RoomPopover } from './volume';

/** Ein Knopf der Kopfzeile. Auf schmalen Karten steht er stattdessen im ⋯-Menü. */
export interface HeadAction {
  className: string;
  label: string;
  icon: TemplateResult;
  onClick: () => void;
}

/** Knopf nur mit Symbol. Der Name steht als Tooltip und für Bildschirmleser darin. */
export function iconButton(
  { className, label, icon, onClick }: HeadAction,
  style = '',
): TemplateResult {
  return html`<button
    type="button"
    class=${`${style}round icon-button ${className}`}
    title=${label}
    aria-haspopup="dialog"
    @click=${onClick}
  >
    ${icon}<span class="sr-only">${label}</span>
  </button>`;
}

/**
 * Knopf „⋯“ mit den Einträgen der Kopfzeile. Sichtbar ist er nur, wenn die Symbole selbst keinen
 * Platz haben (Container Queries in styles.ts).
 */
export function menuView(
  actions: HeadAction[],
  menu: RoomPopover,
  t: Translate,
): TemplateResult | typeof nothing {
  if (!actions.length) return nothing;
  const pick = (event: Event, action: HeadAction) => {
    // Der Fokus geht zuerst an den Knopf zurück: Dorthin kehrt er nach dem Fenster zurück.
    const button = (event.currentTarget as Element)
      .closest('.menu-popover')
      ?.parentElement?.querySelector<HTMLElement>('.more-button');
    menu.onToggle();
    button?.focus();
    action.onClick();
  };
  return html`<button
      type="button"
      class="round icon-button more-button"
      title=${t('more')}
      aria-haspopup="dialog"
      aria-expanded=${menu.open ? 'true' : 'false'}
      @click=${menu.onToggle}
    >
      ${moreIcon}<span class="sr-only">${t('more')}</span>
    </button>
    ${
      menu.open
        ? html`<div
            class="menu-popover scroller"
            popover="manual"
            role="dialog"
            aria-label=${t('more')}
            tabindex="-1"
          >
            ${actions.map(
              (action) =>
                html`<button
                  type="button"
                  class="menu-item"
                  @click=${(event: Event) => pick(event, action)}
                >
                  ${action.icon}${action.label}
                </button>`,
            )}
          </div>`
        : nothing
    }`;
}
