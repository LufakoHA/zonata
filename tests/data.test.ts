import { describe, expect, it } from 'vitest';
import { createMockHass, withState } from '../dev/mock-hass';
import { parseConfig } from '../src/config';
import { readMedia } from '../src/data/media';
import {
  buildGroups,
  countPlaying,
  findSonosPlayers,
  groupName,
  selectGroup,
} from '../src/data/rooms';
import { translator } from '../src/localize';
import { de } from '../src/localize/de';
import { en } from '../src/localize/en';

const LIVING = 'media_player.wohnzimmer';
const KITCHEN = 'media_player.kueche';
const BATH = 'media_player.bad';
const OFFICE = 'media_player.buero';
const WORKSHOP = 'media_player.werkstatt';

describe('Räume', () => {
  it('findet nur sichtbare Player der Sonos-Integration, nach Namen sortiert', () => {
    const hass = createMockHass();
    hass.entities![BATH] = { ...hass.entities![BATH]!, hidden: true };
    const names = findSonosPlayers(hass).map((id) => hass.states[id]!.attributes['friendly_name']);
    expect(names).toEqual(['Büro', 'Küche', 'Terrasse', 'Werkstatt', 'Wohnzimmer']);
  });

  it('kommt ohne Register aus', () => {
    expect(findSonosPlayers({ ...createMockHass(), entities: undefined })).toEqual([]);
  });
});

describe('Gruppen', () => {
  it('fasst eine Gruppe zu einem Eintrag zusammen, Koordinator zuerst', () => {
    const groups = buildGroups(createMockHass(), [KITCHEN, BATH, LIVING]);
    expect(groups.map(groupName)).toEqual(['Wohnzimmer + Küche', 'Bad']);
    expect(groups[0]!.coordinator.entityId).toBe(LIVING);
  });

  it('zählt eine spielende Gruppe nur einmal', () => {
    const hass = createMockHass();
    expect(countPlaying(buildGroups(hass, findSonosPlayers(hass)))).toBe(2);
  });

  it('zeigt jeden Raum genau einmal, auch wenn sich die Angaben kurz widersprechen', () => {
    const hass = withState(createMockHass(), KITCHEN, {
      attributes: { group_members: [KITCHEN] },
    });
    const groups = buildGroups(hass, [KITCHEN, LIVING]);
    expect(groups.map(groupName)).toEqual(['Küche', 'Wohnzimmer']);
  });

  it('übergeht Mitglieder ohne Zustand und eine Liste ohne den Raum selbst', () => {
    let hass = withState(createMockHass(), LIVING, {
      attributes: { group_members: [LIVING, 'media_player.weg'] },
    });
    hass = withState(hass, BATH, { attributes: { group_members: [OFFICE] } });
    expect(buildGroups(hass, [LIVING, BATH]).map(groupName)).toEqual(['Wohnzimmer', 'Bad']);
  });

  it('zeigt einen fehlenden Player als nicht verfügbar', () => {
    const [group] = buildGroups(createMockHass(), ['media_player.weg']);
    expect(group!.state).toBe('unavailable');
    expect(groupName(group!)).toBe('weg');
  });

  it('wählt den gewünschten Raum, sonst den ersten spielenden, sonst den ersten', () => {
    const hass = createMockHass();
    const groups = buildGroups(hass, [OFFICE, BATH, LIVING]);
    expect(selectGroup(groups, KITCHEN)!.coordinator.entityId).toBe(LIVING);
    expect(selectGroup(groups)!.coordinator.entityId).toBe(BATH);
    expect(selectGroup(buildGroups(hass, [OFFICE]))!.coordinator.entityId).toBe(OFFICE);
    expect(selectGroup([])).toBeUndefined();
  });
});

describe('Medien', () => {
  it('löst relative Cover über die HA-Adresse auf und lässt vollständige unverändert', () => {
    const picture = (entity_picture: string) =>
      readMedia(withState(createMockHass(), BATH, { attributes: { entity_picture } }), BATH)
        .picture;
    expect(picture('/api/media_player_proxy/x?token=1')).toBe(
      'http://ha.example:8123/api/media_player_proxy/x?token=1',
    );
    expect(picture('https://img.example/a.png')).toBe('https://img.example/a.png');
  });

  it('erfindet nichts, wenn keine Medien gemeldet werden', () => {
    expect(readMedia(createMockHass(), WORKSHOP)).toEqual({});
  });

  it('nennt den Eingang als Titel, aber nicht doppelt', () => {
    const hass = withState(createMockHass(), WORKSHOP, {
      state: 'playing',
      attributes: { source: 'TV' },
    });
    expect(readMedia(hass, WORKSHOP)).toEqual({ title: 'TV' });
  });
});

describe('Konfiguration', () => {
  const type = 'custom:klangzone-card';

  it('lehnt falsche Angaben ab', () => {
    expect(() => parseConfig({ type, entities: ['light.x'] })).toThrow('light.x');
    expect(() => parseConfig({ type, entities: LIVING as never })).toThrow('list');
    expect(() => parseConfig({ type, title: 5 as never })).toThrow('title');
  });

  it('entfernt doppelte Räume', () => {
    expect(parseConfig({ type, entities: [BATH, BATH] }).entities).toEqual([BATH]);
  });
});

describe('Sprache', () => {
  it('folgt der HA-Sprache, sonst Englisch', () => {
    expect(translator(createMockHass('de-CH'))('active', { count: 2 })).toBe('2 aktiv');
    expect(translator(createMockHass('fr'))('active', { count: 2 })).toBe('2 active');
  });

  it('nutzt in beiden Sprachen dieselben Platzhalter', () => {
    const slots = (text: string) => text.match(/\{\w+\}/g) ?? [];
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(slots(de[key]), key).toEqual(slots(en[key]));
    }
  });
});
