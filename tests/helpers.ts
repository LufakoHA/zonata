import { vi } from 'vitest';
import { withState } from '../dev/mock-hass';
import '../src/klangzone-card';
import type { KlangzoneCard } from '../src/klangzone-card';
import type { CardConfig, HomeAssistant } from '../src/types';

/** Karte mit mitgeschriebenen Dienstaufrufen. Zustände ändern sich nur über `change`. */
export async function mountCard(initial: HomeAssistant, config: Partial<CardConfig> = {}) {
  const callService = vi.fn<HomeAssistant['callService']>(() => Promise.resolve());
  const card = document.createElement('klangzone-card') as KlangzoneCard;
  card.setConfig({ type: 'custom:klangzone-card', ...config });
  card.hass = { ...initial, callService };
  document.body.append(card);
  await card.updateComplete;
  const root = card.shadowRoot!;

  const find = <T extends HTMLElement = HTMLElement>(selector: string) =>
    root.querySelector<T>(selector);
  return {
    card,
    callService,
    find,
    all: (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)],
    text: (selector: string) => find(selector)?.textContent?.replace(/\s+/g, ' ').trim(),
    /** Aufrufe als kurze Liste: Dienst, Ziel, Daten. */
    calls: () =>
      callService.mock.calls.map(([domain, service, data, target]) => [
        `${domain}.${service}`,
        target?.entity_id,
        data,
      ]),
    click: async (selector: string) => {
      const element = find<HTMLButtonElement>(selector);
      if (!element) throw new Error(`${selector} fehlt`);
      element.click();
      await card.updateComplete;
    },
    /** Ziehen ohne Loslassen. */
    drag: async (selector: string, value: number) => {
      const slider = find<HTMLInputElement>(selector)!;
      slider.value = String(value);
      slider.dispatchEvent(new Event('input'));
      await card.updateComplete;
    },
    release: async (selector: string) => {
      const slider = find(selector)!;
      slider.dispatchEvent(new Event('pointerup'));
      slider.dispatchEvent(new Event('change'));
      await card.updateComplete;
    },
    change: async (
      entityId: string,
      update: { state?: string; attributes?: Record<string, unknown> },
    ) => {
      card.hass = withState(card.hass!, entityId, update);
      await card.updateComplete;
    },
    /** Lässt Zeit vergehen, einschließlich aller Antworten und Neuzeichnungen. */
    pass: async (milliseconds: number) => {
      await vi.advanceTimersByTimeAsync(milliseconds);
      await card.updateComplete;
    },
  };
}
