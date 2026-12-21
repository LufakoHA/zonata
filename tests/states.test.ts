import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMockHass, withState } from '../dev/mock-hass';
import { applyScenario } from '../dev/scenarios';
import type { CardConfig } from '../src/types';
import { mountCard } from './helpers';

const LIVING = 'media_player.wohnzimmer';
const KITCHEN = 'media_player.kueche';
const BATH = 'media_player.bad';
const ROAM = 'media_player.roam';

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

/** Karte in einer besonderen Lage, mit geladenen Favoriten. */
async function mount(scenario: string, config: Partial<CardConfig> = {}) {
  const view = await mountCard(applyScenario(createMockHass(), scenario), config);
  for (let round = 0; round < 6; round++) {
    await new Promise((resolve) => setTimeout(resolve));
    await view.card.updateComplete;
  }
  return view;
}

describe('Player, die nicht von Sonos sind', () => {
  const entities = [BATH, LIVING, KITCHEN];
  const select = (view: Awaited<ReturnType<typeof mount>>, name: string) => {
    view
      .all('.room')
      .find((room) => room.textContent?.includes(name))!
      .click();
    return view.card.updateComplete;
  };

  it('haben weder Reiter noch Schnellzugriff, der Sonos-Raum daneben schon', async () => {
    const view = await mount('foreign', { entities, show_quick_access: true });
    await select(view, 'Bad');
    expect(view.all('[role=tab]')).toHaveLength(0);
    expect(view.find('.quick-favorites')).toBeNull();
    await select(view, 'Wohnzimmer');
    expect(view.all('[role=tab]')).toHaveLength(2);
    expect(view.find('.quick-favorites')).not.toBeNull();
  });

  it('zeigen die Wiedergabe, auch wenn der Reiter „Sonos Favoriten“ offen war', async () => {
    const view = await mount('foreign', { entities });
    await select(view, 'Wohnzimmer');
    await view.click('#tab-favorites');
    await select(view, 'Bad');
    expect(view.find('.favorites')).toBeNull();
    expect(view.find('.now')).not.toBeNull();
  });

  it('haben auch in der mittleren Ansicht keine Favoritenreihe', async () => {
    const view = await mount('foreign', { entities: [BATH], layout: 'medium' });
    expect(view.find('.medium-favorites')).toBeNull();
    const sonos = await mount('foreign', { entities: [LIVING], layout: 'medium' });
    expect(sonos.find('.medium-favorites')).not.toBeNull();
  });

  it('entscheiden in einer gemischten Gruppe als Koordinator', async () => {
    const group = (members: string[]) => {
      const hass = applyScenario(createMockHass(), 'foreign');
      return members.reduce(
        (now, id) => withState(now, id, { attributes: { group_members: members } }),
        hass,
      );
    };
    const tabs = async (members: string[]) =>
      (await mountCard(group(members), { entities: [members[0]!] })).all('[role=tab]').length;
    expect(await tabs([BATH, ROAM])).toBe(0);
    expect(await tabs([ROAM, BATH])).toBe(2);
  });

  it('werden nie nach Sonos-Favoriten gefragt', async () => {
    const asked: string[] = [];
    const hass = applyScenario(createMockHass(), 'foreign');
    const callWS = hass.callWS;
    hass.callWS = <T>(message: { type: string } & Record<string, unknown>) => {
      asked.push(String(message['entity_id']));
      return callWS<T>(message);
    };
    await mountCard(hass, { entities: [BATH] });
    expect(asked).toEqual([]);
    await mountCard(hass, { entities: [BATH, LIVING] });
    expect(asked[0]).toBe(LIVING);
  });
});

describe('Lautsprecher nicht erreichbar', () => {
  it.each(['full', 'medium', 'mini'] as const)(
    'zeigt in „%s“ keinen toten Knopf',
    async (layout) => {
      const view = await mount('offline', { entities: [LIVING], layout });
      expect(view.text('.layout, .compact')).toContain('Nicht verfügbar');
      expect(view.find('.sound-button')).toBeNull();
      expect(view.find('.sleep-button')).toBeNull();
      expect(view.find('.volume')).toBeNull();
      expect(view.find('.glow')).toBeNull();
      for (const button of view.all('.play, .step'))
        expect((button as HTMLButtonElement).disabled).toBe(true);
    },
  );

  it('behält „Klang“, solange ein Raum der Gruppe erreichbar ist', async () => {
    const view = await mount('normal', { entities: [LIVING, KITCHEN] });
    expect(view.find('.sound-button')).not.toBeNull();
  });
});

describe('Es läuft nichts', () => {
  it('sagt das und zeigt weder leere Zeilen noch einen Schein', async () => {
    const view = await mount('idle', { entities: [LIVING] });
    expect(view.text('.track h3')).toBe('Es läuft nichts');
    expect(view.find('.byline')).toBeNull();
    expect(view.find('.glow')).toBeNull();
    expect(view.find('.volume.single')).not.toBeNull();
  });
});

describe('Keine Klangeinstellungen', () => {
  it('blenden nur den Knopf „Klang“ aus', async () => {
    const view = await mount('no_eq', { entities: [LIVING] });
    expect(view.find('.sound-button')).toBeNull();
    expect(view.find('.sleep-button')).not.toBeNull();
  });
});

describe('Die Gruppe zerfällt', () => {
  const entities = [LIVING, KITCHEN];
  const alone = { attributes: { group_members: [LIVING] } };

  it('während das Popover offen ist: Der Fokus geht auf den verbliebenen Regler', async () => {
    const view = await mountCard(createMockHass(), { entities });
    await view.click('.volumes-button');
    view.find('.room-volumes input')!.focus();
    await view.change(LIVING, alone);
    expect(view.find('.volume-popover')).toBeNull();
    expect(view.card.shadowRoot!.activeElement).toBe(view.find('.volume input'));
  });

  it('beim Ziehen im Popover: Danach gilt wieder, was der Lautsprecher meldet', async () => {
    vi.useFakeTimers();
    const view = await mountCard(createMockHass(), { entities });
    await view.click('.volumes-button');
    await view.drag('.room-volumes li input', 80);
    await view.change(LIVING, alone);
    // Kein „change“ mehr: Der gezogene Regler ist weg.
    await view.pass(12_000);
    await view.change(LIVING, { attributes: { volume_level: 0.11 } });
    expect(view.find<HTMLInputElement>('.volume input')!.value).toBe('11');
  });

  it('im Fenster „Gruppieren“ und in der vollen Ansicht als Fenster', async () => {
    const grouping = await mountCard(createMockHass(), { entities });
    await grouping.click('.group-button');
    await grouping.change(LIVING, alone);
    expect(grouping.find<HTMLDialogElement>('dialog.sub')!.open).toBe(true);
    expect(grouping.all('dialog.sub input:checked')).toHaveLength(1);

    const expanded = await mountCard(createMockHass(), { entities, layout: 'medium' });
    await expanded.click('.expand-button');
    await expanded.click('dialog.expanded .volumes-button');
    await expanded.change(LIVING, alone);
    expect(expanded.find('.volume-popover')).toBeNull();
    expect(expanded.find<HTMLDialogElement>('dialog.expanded')!.open).toBe(true);
  });
});

describe('Spielt ohne gemeldeten Titel', () => {
  it.each([
    ['full', '.track h3'],
    ['medium', '.compact-track h3'],
    ['mini', '.compact-track h3'],
  ] as const)('sagt in der Ansicht „%s“ nicht „Es läuft nichts“', async (layout, title) => {
    const view = await mount('untitled', { layout, entities: [LIVING, KITCHEN] });
    expect(view.text(title)).toBe('Kein Titel gemeldet');
  });

  it('gilt auch in der Raumliste; ein leerer Raum bleibt bei „Es läuft nichts“', async () => {
    const view = await mount('untitled', { entities: [LIVING, ROAM] });
    const rows = view.all('.room').map((room) => room.querySelector('.line')?.textContent);
    expect(rows).toEqual(['Kein Titel gemeldet', 'Es läuft nichts']);
  });
});

describe('Helles Theme', () => {
  it('nutzt den kräftigeren Akzent und folgt dem Umschalten', async () => {
    const view = await mountCard({ ...createMockHass(), themes: { darkMode: false } });
    expect(view.find('ha-card')!.classList.contains('light')).toBe(true);
    view.card.hass = { ...view.card.hass!, themes: { darkMode: true } };
    await view.card.updateComplete;
    expect(view.find('ha-card')!.classList.contains('light')).toBe(false);
  });
});
