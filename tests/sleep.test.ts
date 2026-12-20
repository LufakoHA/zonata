import { afterEach, describe, expect, it } from 'vitest';
import { createMockHass } from '../dev/mock-hass';
import { parseConfig } from '../src/config';
import { mountCard } from './helpers';

const LIVING = 'media_player.wohnzimmer';
const KITCHEN = 'media_player.kueche';
const BATH = 'media_player.bad';
const TERRACE = 'media_player.terrasse';

const settle = async (card: { updateComplete: Promise<boolean> }) => {
  for (let round = 0; round < 3; round++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await card.updateComplete;
  }
};

const optionButton = (view: Awaited<ReturnType<typeof mountCard>>, text: string) =>
  view.all('.sleep-options button').find((button) => button.textContent?.trim() === text)!;

afterEach(() => document.body.replaceChildren());

describe('Einschlaftimer', () => {
  it('bietet den Timer nur bei erreichbaren Sonos-Playern an', async () => {
    expect(
      (await mountCard(createMockHass(), { entities: [BATH] })).find('.sleep-button'),
    ).not.toBeNull();
    expect(
      (await mountCard(createMockHass(), { entities: [TERRACE] })).find('.sleep-button'),
    ).toBeNull();
    const hass = createMockHass();
    hass.entities![BATH] = { ...hass.entities![BATH]!, platform: 'andere' };
    expect((await mountCard(hass, { entities: [BATH] })).find('.sleep-button')).toBeNull();
  });

  it('zeigt feste Zeiten, „Timer löschen“ und einen Hinweis statt einer Restzeit', async () => {
    const view = await mountCard(createMockHass(), { entities: [BATH] });
    await view.click('.sleep-button');
    expect(view.all('.sleep-options button').map((button) => button.textContent?.trim())).toEqual([
      '15 Min.',
      '30 Min.',
      '45 Min.',
      '60 Min.',
      '90 Min.',
    ]);
    expect(view.text('.sleep-clear')).toBe('Timer löschen');
    expect(view.text('.sleep > .muted')).toContain('keine Restzeit');
    expect(optionButton(view, '30 Min.').getAttribute('aria-label')).toBe(
      'Timer auf 30 Minuten setzen',
    );
  });

  it('setzt den Timer am Koordinator in Sekunden und sagt nur, dass er gesetzt wurde', async () => {
    const view = await mountCard(createMockHass(), { entities: [KITCHEN] });
    await view.click('.sleep-button');
    optionButton(view, '30 Min.').click();
    await view.card.updateComplete;
    expect(view.all('.sleep-options button:disabled')).toHaveLength(5);
    await settle(view.card);
    expect(view.calls()).toEqual([['sonos.set_sleep_timer', LIVING, { sleep_time: 1800 }]]);
    expect(view.find('.sleep')).toBeNull();
    expect(view.text('.toast')).toBe(
      'Einschlaftimer für Wohnzimmer + Küche auf 30 Minuten gesetzt.',
    );
  });

  it('schließt das Fenster wirklich, auch wenn „close“ wie im Browser verzögert kommt', async () => {
    const original = HTMLDialogElement.prototype.close;
    // Chrome meldet „close“ erst im nächsten Durchlauf. Bis dahin darf nichts das Fenster neu öffnen.
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      setTimeout(() => this.dispatchEvent(new Event('close')), 0);
    };
    try {
      const view = await mountCard(createMockHass(), { entities: [BATH] });
      await view.click('.sleep-button');
      optionButton(view, '45 Min.').click();
      await settle(view.card);
      expect(view.find<HTMLDialogElement>('dialog')!.open).toBe(false);
      expect(view.text('.toast')).toBe('Einschlaftimer für Bad auf 45 Minuten gesetzt.');
    } finally {
      HTMLDialogElement.prototype.close = original;
    }
  });

  it('löscht den Timer', async () => {
    const view = await mountCard(createMockHass(), { entities: [BATH] });
    await view.click('.sleep-button');
    await view.click('.sleep-clear');
    await settle(view.card);
    expect(view.calls()).toEqual([['sonos.clear_sleep_timer', BATH, {}]]);
    expect(view.text('.toast')).toBe('Einschlaftimer für Bad gelöscht.');
  });

  it('lässt das Fenster bei einem Fehler offen und gibt die Knöpfe frei', async () => {
    const view = await mountCard(createMockHass(), { entities: [BATH] });
    view.callService.mockRejectedValueOnce({ message: 'Timer abgelehnt' });
    await view.click('.sleep-button');
    optionButton(view, '15 Min.').click();
    await settle(view.card);
    expect(view.find('.sleep')).not.toBeNull();
    expect(view.text('.dialog-box .toast')).toContain('Timer abgelehnt');
    expect(view.all('.sleep-options button:disabled')).toHaveLength(0);
  });

  it('nimmt eigene Zeiten aus der Konfiguration und prüft sie', async () => {
    const view = await mountCard(createMockHass(), {
      entities: [BATH],
      sleep_timer_minutes: [10, 120],
    });
    await view.click('.sleep-button');
    expect(view.all('.sleep-options button').map((button) => button.textContent?.trim())).toEqual([
      '10 Min.',
      '120 Min.',
    ]);
    const type = 'custom:zonata-card';
    for (const bad of [[], [0], [1440], [2.5], ['30'], 30]) {
      expect(() => parseConfig({ type, sleep_timer_minutes: bad as never })).toThrow(
        'sleep_timer_minutes',
      );
    }
  });
});
