import { afterEach, describe, expect, it, vi } from 'vitest';
import { browseFavorites, createMockHass, MANY_FOLDER } from '../dev/mock-hass';
import { parseConfig } from '../src/config';
import type { CardConfig, HomeAssistant } from '../src/types';
import { updateFade } from '../src/views/scroll-fade';
import { mountCard } from './helpers';

const LIVING = 'media_player.wohnzimmer';
const config = (extra: Partial<CardConfig>) => ({ type: 'custom:zonata-card', ...extra });

function hassWith(many: boolean): HomeAssistant {
  const callWS = vi.fn((message: Record<string, unknown>) =>
    Promise.resolve().then(() => browseFavorites(message, many)),
  );
  return { ...createMockHass(), callWS: callWS as HomeAssistant['callWS'] };
}

async function settle(card: HTMLElement & { updateComplete: Promise<boolean> }) {
  for (let round = 0; round < 5; round++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await card.updateComplete;
  }
}

/** Setzt die Maße, die happy-dom nicht berechnet. */
function measure(element: Element, scrollTop: number, clientHeight: number, scrollHeight: number) {
  Object.defineProperties(element, {
    scrollTop: { value: scrollTop, configurable: true },
    clientHeight: { value: clientHeight, configurable: true },
    scrollHeight: { value: scrollHeight, configurable: true },
  });
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('Einstellung Höhe', () => {
  it('nimmt auto, ganze Pixel und eine Höchstgrenze an', () => {
    expect(parseConfig(config({ height: 'auto' })).height).toBe('auto');
    expect(parseConfig(config({ height: 480 })).height).toBe(480);
    expect(parseConfig(config({ max_height: 600 })).max_height).toBe(600);
  });

  it('weist unpassende Werte mit verständlicher Meldung ab', () => {
    for (const height of [100, 480.5, '480px', 5000]) {
      expect(() => parseConfig(config({ height } as Partial<CardConfig>))).toThrow(
        '"height" must be auto or whole pixels from 240 to 2000',
      );
    }
    expect(() => parseConfig(config({ max_height: 10 }))).toThrow('"max_height"');
    expect(() => parseConfig(config({ height: 480, max_height: 600 }))).toThrow(
      '"max_height" only works with height: auto',
    );
  });

  it('passt Zeilen im Sections-Layout und Kartengröße an', async () => {
    const auto = await mountCard(createMockHass(), { entities: [LIVING] });
    expect(auto.card.getGridOptions()).toEqual({ columns: 'full', min_columns: 3, min_rows: 2 });
    expect(auto.card.getCardSize()).toBe(12);

    const fixed = await mountCard(createMockHass(), { entities: [LIVING], height: 480 });
    // 7 Zeilen zu 56 px plus 6 Abstände zu 8 px = 440 px, 8 Zeilen = 504 px.
    expect(fixed.card.getGridOptions()).toEqual({
      columns: 'full',
      min_columns: 3,
      min_rows: 2,
      rows: 8,
    });
    const mini = await mountCard(createMockHass(), { entities: [LIVING], layout: 'mini' });
    expect(mini.card.getGridOptions()).toEqual({ columns: 12, min_columns: 3, min_rows: 2 });
    const medium = await mountCard(createMockHass(), { entities: [LIVING], layout: 'medium' });
    expect(medium.card.getGridOptions()).toMatchObject({ min_columns: 6, min_rows: 4 });
    const full = await mountCard(createMockHass(), { entities: [LIVING], layout: 'full' });
    expect(full.card.getGridOptions()).toMatchObject({ min_columns: 8, min_rows: 7 });
    expect(fixed.card.getCardSize()).toBe(10);
    expect(fixed.find('ha-card')!.getAttribute('style')).toBe(
      'height: 480px; min-height: 100%; max-height: 100%',
    );

    const max = await mountCard(createMockHass(), { entities: [LIVING], max_height: 600 });
    expect(max.find('ha-card')!.getAttribute('style')).toBe('max-height: 600px');
    expect(auto.find('ha-card')!.getAttribute('style')).toBe('');
  });
});

describe('Kartenhöhe beim Reiterwechsel', () => {
  it.each([
    ['wenigen', false, 8],
    ['vielen', true, 8 + MANY_FOLDER.items.length],
  ])('lässt die Wiedergabe bei %s Favoriten als Höhenmaß stehen', async (_, many, count) => {
    const view = await mountCard(hassWith(many), { entities: [LIVING] });
    await settle(view.card);
    const before = view.find('.view')!;
    expect(before.hasAttribute('inert')).toBe(false);

    await view.click('#tab-favorites');
    await settle(view.card);
    // Dasselbe Element bleibt im Fluss; die Favoriten liegen als scrollende Ebene darüber.
    expect(view.find('.view')).toBe(before);
    expect(before.classList.contains('hidden')).toBe(true);
    expect(before.hasAttribute('inert')).toBe(true);
    expect(view.find('.view .now')).not.toBeNull();
    const layer = view.find('.panel > .layer')!;
    expect(layer.classList.contains('scroller')).toBe(true);
    expect(layer.querySelectorAll('.favorite')).toHaveLength(count);

    await view.click('#tab-player');
    expect(view.find('.layer')).toBeNull();
    expect(view.find('.view')!.hasAttribute('inert')).toBe(false);
  });
});

describe('Scrollen ohne Balken', () => {
  it('blendet nur dort aus, wo es weitergeht', () => {
    const element = document.createElement('div');
    measure(element, 0, 300, 300);
    updateFade(element);
    expect([
      element.hasAttribute('data-fade-top'),
      element.hasAttribute('data-fade-bottom'),
    ]).toEqual([false, false]);
    measure(element, 0, 300, 900);
    updateFade(element);
    expect([
      element.hasAttribute('data-fade-top'),
      element.hasAttribute('data-fade-bottom'),
    ]).toEqual([false, true]);
    measure(element, 200, 300, 900);
    updateFade(element);
    expect([
      element.hasAttribute('data-fade-top'),
      element.hasAttribute('data-fade-bottom'),
    ]).toEqual([true, true]);
    measure(element, 600, 300, 900);
    updateFade(element);
    expect([
      element.hasAttribute('data-fade-top'),
      element.hasAttribute('data-fade-bottom'),
    ]).toEqual([true, false]);
  });

  it('reagiert auf das Scrollen in der Liste der Favoriten', async () => {
    const view = await mountCard(hassWith(true), { entities: [LIVING] });
    await settle(view.card);
    await view.click('#tab-favorites');
    await settle(view.card);
    const layer = view.find('.layer')!;
    measure(layer, 400, 500, 1400);
    layer.dispatchEvent(new Event('scroll'));
    expect(layer.hasAttribute('data-fade-top')).toBe(true);
    expect(layer.hasAttribute('data-fade-bottom')).toBe(true);
  });

  it('kennzeichnet alle scrollenden Bereiche', async () => {
    const view = await mountCard(createMockHass(), { entities: [LIVING] });
    expect(view.find('.rooms')!.classList.contains('scroller')).toBe(true);
    expect(view.find('.view')!.classList.contains('scroller')).toBe(true);
    await view.click('.sound-button');
    expect(view.find('.sound')!.classList.contains('scroller')).toBe(true);
  });
});

describe('Raumliste auf schmalen Karten', () => {
  it('liegt über der Wiedergabe, sperrt sie und schließt mit Escape', async () => {
    const view = await mountCard(createMockHass(), { entities: [LIVING, 'media_player.bad'] });
    expect(view.find('.player')!.hasAttribute('inert')).toBe(false);
    await view.click('.toggle');
    expect(view.find('.list.open')).not.toBeNull();
    expect(view.find('.player')!.hasAttribute('inert')).toBe(true);

    view
      .find('.rooms button')!
      .dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
      );
    await view.card.updateComplete;
    expect(view.find('.list.open')).toBeNull();
    expect(view.find('.player')!.hasAttribute('inert')).toBe(false);
    expect(view.card.shadowRoot!.activeElement).toBe(view.find('.toggle'));
  });
});
