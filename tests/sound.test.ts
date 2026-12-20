import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockHass, withState } from '../dev/mock-hass';
import { readRoomEq, signed } from '../src/data/eq';
import { buildGroups } from '../src/data/rooms';
import type { HomeAssistant } from '../src/types';
import { mountCard } from './helpers';

const LIVING = 'media_player.wohnzimmer';
const KITCHEN = 'media_player.kueche';
const BATH = 'media_player.bad';
const ROAM = 'media_player.roam';

const room = (hass: HomeAssistant, entityId: string) =>
  buildGroups(hass, [entityId])
    .flatMap((group) => group.members)
    .find((entry) => entry.entityId === entityId)!;
const keys = (hass: HomeAssistant, entityId: string) => {
  const eq = readRoomEq(hass, room(hass, entityId));
  return [...eq.numbers, ...eq.switches].map((entry) => entry.key);
};

describe('Klangeinstellungen finden', () => {
  it('findet die Entitäten über Gerät, Integration und translation_key', () => {
    const hass = createMockHass();
    expect(keys(hass, LIVING)).toEqual([
      'bass',
      'treble',
      'loudness',
      'night_mode',
      'dialog_level',
    ]);
    expect(keys(hass, KITCHEN)).toEqual(['bass', 'treble', 'loudness']);
    expect(keys(hass, ROAM)).toEqual([]);
    const bass = readRoomEq(hass, room(hass, LIVING)).numbers[0]!;
    expect(bass).toEqual({
      key: 'bass',
      entityId: 'number.wohnzimmer_bass',
      value: 2,
      min: -10,
      max: 10,
      step: 1,
      available: true,
    });
  });

  it('hängt nicht an Entitätsnamen und übergeht Fremdes', () => {
    const hass = createMockHass();
    const entities = { ...hass.entities! };
    // Umbenannt: wird weiter gefunden.
    entities['number.wohnzimmer_bass'] = undefined;
    entities['number.tiefen'] = {
      entity_id: 'number.tiefen',
      device_id: 'wohnzimmer',
      platform: 'sonos',
      translation_key: 'bass',
    };
    // Andere Integration, falsche Domäne, anderes Gerät: alles nicht.
    entities['switch.fremd'] = {
      entity_id: 'switch.fremd',
      device_id: 'wohnzimmer',
      platform: 'andere',
      translation_key: 'night_mode',
    };
    entities['sensor.treble'] = {
      entity_id: 'sensor.treble',
      device_id: 'roam',
      platform: 'sonos',
      translation_key: 'treble',
    };
    const states = {
      ...hass.states,
      'number.tiefen': { entity_id: 'number.tiefen', state: '-3', attributes: {} },
      'switch.fremd': { entity_id: 'switch.fremd', state: 'on', attributes: {} },
      'sensor.treble': { entity_id: 'sensor.treble', state: '1', attributes: {} },
    };
    const changed = { ...hass, entities, states };
    expect(readRoomEq(changed, room(changed, LIVING)).numbers[0]).toMatchObject({
      entityId: 'number.tiefen',
      value: -3,
    });
    expect(keys(changed, ROAM)).toEqual([]);
  });

  it('zeigt nicht verfügbare Einstellungen gesperrt und lässt fehlende Zustände weg', () => {
    let hass = withState(createMockHass(), 'switch.wohnzimmer_loudness', { state: 'unavailable' });
    hass = { ...hass, states: { ...hass.states, 'number.wohnzimmer_treble': undefined } };
    const eq = readRoomEq(hass, room(hass, LIVING));
    expect(eq.numbers.map((entry) => entry.key)).toEqual(['bass']);
    expect(eq.switches.find((entry) => entry.key === 'loudness')!.available).toBe(false);
  });

  it('schreibt Werte mit Vorzeichen', () => {
    expect([signed(3), signed(0), signed(-2)]).toEqual(['+3', '0', '−2']);
  });
});

describe('Fenster „Klang & EQ“', () => {
  const BASS = '.eq-number:nth-of-type(1) .slider';

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime('2026-12-20T10:00:00Z');
  });
  afterEach(() => {
    document.body.replaceChildren();
    vi.useRealTimers();
  });

  it('bietet den Knopf nur an, wenn ein Raum Klangeinstellungen hat', async () => {
    expect(
      (await mountCard(createMockHass(), { entities: [ROAM] })).find('.sound-button'),
    ).toBeNull();
    expect(
      (await mountCard(createMockHass(), { entities: [BATH] })).find('.sound-button'),
    ).not.toBeNull();
  });

  it('zeigt bei einem Lautsprecher nur Bass, Höhen und Loudness', async () => {
    const view = await mountCard(createMockHass(), { entities: [BATH] });
    await view.click('.sound-button');
    expect(view.text('.dialog-head')).toContain('Einstellungen für Bad');
    expect(view.all('.eq-number .volume-name').map((el) => el.textContent)).toEqual([
      'Bass',
      'Höhen',
    ]);
    expect(view.all('.eq-switch .volume-name').map((el) => el.textContent)).toEqual(['Loudness']);
    expect(view.text('.eq-number .volume-value')).toBe('+2');
  });

  it('zeigt bei Gruppen jeden Raum einzeln, die Soundbar mit Nachtmodus und Sprache', async () => {
    let hass = createMockHass();
    for (const id of [LIVING, KITCHEN, ROAM]) {
      hass = withState(hass, id, { attributes: { group_members: [LIVING, KITCHEN, ROAM] } });
    }
    const view = await mountCard(hass, { entities: [LIVING, KITCHEN, ROAM] });
    await view.click('.sound-button');
    const rooms = view.all('.sound-room');
    expect(rooms.map((el) => el.getAttribute('aria-label'))).toEqual([
      'Wohnzimmer',
      'Küche',
      'Roam',
    ]);
    expect(rooms[0]!.textContent).toContain('Nachtmodus');
    expect(rooms[0]!.textContent).toContain('Sprachverbesserung');
    expect(rooms[1]!.textContent).not.toContain('Nachtmodus');
    expect(rooms[2]!.textContent).toContain('keine Klangeinstellungen');
    expect(rooms[1]!.querySelector('.slider')!.getAttribute('aria-label')).toBe('Bass Küche');
  });

  it('sendet Bass gedrosselt, zuletzt immer den letzten Wert, und springt nicht zurück', async () => {
    const view = await mountCard(createMockHass(), { entities: [BATH] });
    await view.click('.sound-button');
    for (let value = 3; value <= 9; value++) {
      await view.drag(BASS, value);
      await view.pass(30);
    }
    await view.release(BASS);
    await view.pass(500);
    const sent = view.calls();
    expect(sent[0]).toEqual(['number.set_value', 'number.bad_bass', { value: 3 }]);
    expect(sent.length).toBeLessThanOrEqual(3);
    expect(sent.at(-1)).toEqual(['number.set_value', 'number.bad_bass', { value: 9 }]);
    // HA meldet noch den alten Wert: Die Anzeige bleibt beim gewählten.
    expect(view.text('.eq-number .volume-value')).toBe('+9');
    await view.change('number.bad_bass', { state: '9' });
    await view.pass(2000);
    expect(view.text('.eq-number .volume-value')).toBe('+9');
  });

  it('schaltet einen Schalter und wartet auf die Meldung von Home Assistant', async () => {
    const view = await mountCard(createMockHass(), { entities: [BATH] });
    await view.click('.sound-button');
    await view.click('.eq-switch');
    expect(view.calls()).toEqual([['switch.turn_off', 'switch.bad_loudness', {}]]);
    const toggle = view.find<HTMLButtonElement>('.eq-switch')!;
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(toggle.textContent).toContain('Aus');
    expect(toggle.disabled).toBe(true);
    await view.change('switch.bad_loudness', { state: 'off' });
    await view.pass(0);
    expect(view.find<HTMLButtonElement>('.eq-switch')!.disabled).toBe(false);
    expect(view.find('.eq-switch')!.getAttribute('aria-checked')).toBe('false');
  });

  it('zeigt den echten Zustand und eine Meldung, wenn der Lautsprecher nicht reagiert', async () => {
    const view = await mountCard(createMockHass(), { entities: [BATH] });
    await view.click('.sound-button');
    await view.click('.eq-switch');
    await view.pass(5100);
    expect(view.text('.toast')).toBe('Keine Rückmeldung vom Lautsprecher.');
    expect(view.find('.eq-switch')!.getAttribute('aria-checked')).toBe('true');
  });

  it('meldet einen Fehler und gibt den Schalter wieder frei', async () => {
    const view = await mountCard(createMockHass(), { entities: [BATH] });
    view.callService.mockRejectedValueOnce({ message: 'nicht erlaubt' });
    await view.click('.sound-button');
    await view.click('.eq-switch');
    await view.pass(0);
    expect(view.text('.toast')).toContain('nicht erlaubt');
    expect(view.find<HTMLButtonElement>('.eq-switch')!.disabled).toBe(false);
    expect(view.find('.eq-switch')!.getAttribute('aria-checked')).toBe('true');
  });
});
