import { afterEach, describe, expect, it } from 'vitest';
import { createMockHass, withState } from '../dev/mock-hass';
import { ZonataCard } from '../src/zonata-card';
import type { CardConfig, HomeAssistant } from '../src/types';

const BATH = 'media_player.bad';
const OFFICE = 'media_player.buero';
const ROAM = 'media_player.roam';

async function mount(hass: HomeAssistant, config: Partial<CardConfig> = {}) {
  const card = document.createElement('zonata-card') as ZonataCard;
  card.setConfig({ type: 'custom:zonata-card', ...config });
  card.hass = hass;
  document.body.append(card);
  await card.updateComplete;
  const root = card.shadowRoot!;
  return {
    card,
    text: (selector: string) =>
      root.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim(),
    all: (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)],
  };
}

afterEach(() => document.body.replaceChildren());

describe('Karte', () => {
  it('meldet sich bei Home Assistant an', () => {
    expect(customElements.get('zonata-card')).toBe(ZonataCard);
    expect(window.customCards?.map((card) => card.type)).toEqual([
      'zonata-card',
      'zonata-rooms-card',
      'zonata-favorites-card',
    ]);
  });

  it('schlägt die gefundenen Player vor', () => {
    expect(ZonataCard.getStubConfig(createMockHass()).entities).toHaveLength(6);
    expect(ZonataCard.getStubConfig({ ...createMockHass(), states: {}, entities: {} })).toEqual({});
  });

  it('schlägt ohne Sonos andere erreichbare Player vor, mit Sonos nur diese', () => {
    const hass = createMockHass();
    const foreign = 'media_player.fernseher';
    expect(ZonataCard.getStubConfig(hass).entities).not.toContain(foreign);
    const entities = { [foreign]: hass.entities![foreign] };
    const states = {
      [foreign]: hass.states[foreign],
      'media_player.terrasse': hass.states['media_player.terrasse'],
    };
    expect(ZonataCard.getStubConfig({ ...hass, entities, states })).toEqual({
      entities: [foreign],
    });
  });

  it('zeigt Raumliste, Zähler und den ersten spielenden Raum', async () => {
    const { text, all } = await mount(createMockHass(), {
      entities: [OFFICE, 'media_player.kueche', ROAM],
    });
    expect(all('.room')).toHaveLength(3);
    expect(text('.list-head .pill')).toBe('1 aktiv');
    expect(text('.player h2')).toBe('Wohnzimmer + Küche');
    expect(text('.track h3')).toBe('Lichter der Stadt');
    expect(text('.room[aria-current="true"] .room-name')).toBe('Wohnzimmer + Küche');
  });

  it('wechselt den Raum, schließt die Liste und behält die Auswahl', async () => {
    const { card, text, all } = await mount(createMockHass(), { entities: [BATH, ROAM] });
    all('.toggle')[0]!.click();
    await card.updateComplete;
    expect(all('.toggle')[0]!.getAttribute('aria-expanded')).toBe('true');
    all('.room')[1]!.click();
    await card.updateComplete;
    expect(text('.player h2')).toBe('Roam');
    expect(text('.track h3')).toBe('Es läuft nichts');
    expect(all('.list.open')).toHaveLength(0);

    card.hass = withState(card.hass!, BATH, { state: 'paused' });
    await card.updateComplete;
    expect(text('.player h2')).toBe('Roam');
    expect(text('.list-head .pill')).toBe('0 aktiv');
  });

  it('bleibt beim ersten Raum, wenn später ein anderer zu spielen beginnt', async () => {
    const { card, text } = await mount(createMockHass(), { entities: [OFFICE, ROAM] });
    card.hass = withState(card.hass!, ROAM, { state: 'playing' });
    await card.updateComplete;
    expect(text('.player h2')).toBe('Büro');
  });

  it('zeichnet bei fremden Änderungen nicht neu', async () => {
    const { card } = await mount(createMockHass(), { entities: [BATH] });
    const before = card.hass!;
    const needsUpdate = (next: HomeAssistant) => {
      card.hass = next;
      return card['shouldUpdate'](new Map([['hass', before]]));
    };
    expect(needsUpdate(withState(before, 'media_player.fernseher', { state: 'off' }))).toBe(false);
    expect(needsUpdate(withState(before, BATH, { state: 'paused' }))).toBe(true);
    // Klangeinstellungen der eigenen Räume zählen mit, sonst bliebe das Fenster „Klang & EQ“ stehen.
    expect(needsUpdate(withState(before, 'switch.bad_loudness', { state: 'off' }))).toBe(true);
    expect(needsUpdate(withState(before, 'number.buero_bass', { state: '5' }))).toBe(false);
  });

  it('behauptet bei einem nicht erreichbaren Lautsprecher nicht, dass nichts läuft', async () => {
    const { card, text } = await mount(createMockHass(), { entities: ['media_player.terrasse'] });
    expect(text('.room-text')).toBe('Terrasse Nicht verfügbar · Move 2');
    expect(text('.track h3')).toBe('Nicht verfügbar');
    expect(card.shadowRoot!.textContent).not.toContain('Es läuft nichts');
  });

  it('wiederholt den Raumnamen nicht als Modell und blendet das Modell auf Wunsch aus', async () => {
    const roam = await mount(createMockHass(), { entities: [ROAM] });
    expect(roam.text('.room-text')).toBe('Roam Es läuft nichts Bereit');
    expect(roam.card.shadowRoot!.textContent).not.toMatch(/·\s*Roam/);
    const hidden = await mount(createMockHass(), { entities: [BATH], show_model: false });
    expect(hidden.text('.room-text')).not.toContain('Era 100');
    expect(hidden.card.shadowRoot!.textContent).not.toContain('Era 100');
  });

  it('ersetzt ein nicht ladbares Cover durch ein Symbol', async () => {
    const { card, all } = await mount(createMockHass(), { entities: [BATH] });
    all('.cover img')[0]!.dispatchEvent(new Event('error'));
    await card.updateComplete;
    expect(all('img')).toHaveLength(0);
    expect(all('.cover .no-cover')).toHaveLength(1);
  });

  it('zeigt ohne Sonos-Player einen Hinweis statt eines Fehlers', async () => {
    const { text } = await mount({ ...createMockHass('en'), entities: {} });
    expect(text('.message')).toContain('No Sonos speakers found');
  });
});
