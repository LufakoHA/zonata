import { afterEach, describe, expect, it } from 'vitest';
import { createMockHass, withState } from '../dev/mock-hass';
import { applyScenario } from '../dev/scenarios';
import type { CardConfig } from '../src/types';
import { mountCard } from './helpers';

const LIVING = 'media_player.wohnzimmer';
const KITCHEN = 'media_player.kueche';
const BATH = 'media_player.bad';
const ROAM = 'media_player.roam';

afterEach(() => document.body.replaceChildren());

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
