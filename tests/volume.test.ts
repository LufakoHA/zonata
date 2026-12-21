import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockHass, withState } from '../dev/mock-hass';
import { groupLevel, scaleLevels } from '../src/data/volume';
import { mountCard } from './helpers';

const LIVING = 'media_player.wohnzimmer';
const KITCHEN = 'media_player.kueche';
const BATH = 'media_player.bad';

/** Räume a, b, c … aus Prozentwerten. Ein „m“ steht für stumm. */
const rooms = (...levels: (number | string)[]) =>
  levels.map((level, index) => ({
    entityId: 'abcdef'[index]!,
    level: parseInt(String(level)),
    muted: String(level).endsWith('m'),
  }));
const scaled = (target: number, ...levels: (number | string)[]) => {
  const result = scaleLevels(rooms(...levels), target);
  return levels.map((level, index) => result.get('abcdef'[index]!) ?? parseInt(String(level)));
};

describe('Gruppenlautstärke berechnen', () => {
  it('behält das Verhältnis, leise Räume bleiben leiser', () => {
    expect(scaled(30, 60, 20)).toEqual([45, 15]);
    expect(scaled(60, 60, 20)).toEqual([90, 30]);
  });

  it('gleicht aus, wenn ein Raum 100 erreicht, und erreicht 100 für alle', () => {
    expect(scaled(80, 60, 20)).toEqual([100, 60]);
    expect(scaled(100, 60, 20)).toEqual([100, 100]);
  });

  it('wird durch einen Raum auf 0 nicht blockiert', () => {
    expect(groupLevel(rooms(40, 0))).toBe(40);
    expect(scaled(100, 40, 0)).toEqual([100, 0]);
    expect(scaled(20, 40, 0)).toEqual([20, 0]);
  });

  it('stellt alle auf denselben Wert, wenn alle auf 0 stehen', () => {
    expect(groupLevel(rooms(0, 0))).toBe(0);
    expect(scaled(25, 0, 0)).toEqual([25, 25]);
  });

  it('zählt stumme Räume nicht mit, zieht sie aber im Verhältnis nach', () => {
    expect(groupLevel(rooms(40, '80m'))).toBe(40);
    expect(scaled(20, 40, '80m')).toEqual([20, 40]);
    expect(groupLevel(rooms('40m', '80m'))).toBe(60);
    expect(scaled(30, '40m', '80m')).toEqual([20, 40]);
    expect(scaled(30, 0, '80m')).toEqual([30, 80]);
  });

  it('lässt beim Runden niemanden auf 0 fallen und trifft den Durchschnitt', () => {
    expect(scaled(2, 50, 1)).toEqual([3, 1]);
    for (let target = 5; target <= 100; target += 1) {
      const result = scaled(target, 61, 33, 17);
      expect(groupLevel(rooms(...result)), String(target)).toBe(target);
      expect(result[0]! >= result[1]! && result[1]! >= result[2]!).toBe(true);
      expect(Math.max(...result)).toBeLessThanOrEqual(100);
    }
    expect(scaled(0, 61, 33)).toEqual([0, 0]);
  });
});

describe('Lautstärke bedienen', () => {
  const GROUP = '.volume > .volume-row .slider';
  const ROOM = (index: number) => `.room-volumes li:nth-child(${index})`;
  const ARROW = '.volumes-button';
  const VALUE = '.volume > .volume-row .volume-value';

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime('2026-12-20T10:00:00Z');
  });
  afterEach(() => {
    document.body.replaceChildren();
    vi.useRealTimers();
  });

  it('zeigt bei einem einzelnen Raum einen Regler, bei Gruppen über den Pfeil je Raum einen', async () => {
    const single = await mountCard(createMockHass(), { entities: [BATH] });
    expect(single.all('.volume .slider')).toHaveLength(1);
    expect(single.text('.volume')).toBe('Lautstärke 50 %');
    const group = await mountCard(createMockHass(), { entities: [LIVING] });
    expect(group.all('.volume .slider')).toHaveLength(1);
    expect(group.text(VALUE)).toBe('38 %');
    await group.click(ARROW);
    expect(group.all('.volume .slider')).toHaveLength(3);
  });

  it('blendet den Bereich aus, wenn der Lautsprecher nicht erreichbar ist', async () => {
    const { find } = await mountCard(createMockHass(), { entities: ['media_player.terrasse'] });
    expect(find('.volume')).toBeNull();
  });

  it('sendet beim Ziehen gedrosselt und am Ende immer den letzten Wert', async () => {
    const { drag, release, calls, pass } = await mountCard(createMockHass(), { entities: [BATH] });
    for (let level = 51; level <= 70; level += 1) {
      await drag(GROUP, level);
      await pass(20);
    }
    await release(GROUP);
    await pass(1000);
    const sent = calls().map(([, , data]) => (data as { volume_level: number }).volume_level);
    expect(calls()[0]).toEqual(['media_player.volume_set', BATH, { volume_level: 0.51 }]);
    expect(sent.length).toBeLessThanOrEqual(4);
    expect(sent.at(-1)).toBe(0.7);
  });

  it('hält je Raum nur einen Aufruf gleichzeitig offen', async () => {
    const { drag, release, callService, calls, pass } = await mountCard(createMockHass(), {
      entities: [BATH],
    });
    let finish = () => {};
    callService.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
    for (const level of [60, 65, 70]) {
      await drag(GROUP, level);
      await pass(300);
    }
    await release(GROUP);
    expect(calls()).toHaveLength(1);
    finish();
    await pass(0);
    expect(calls().map(([, , data]) => data)).toEqual([
      { volume_level: 0.6 },
      { volume_level: 0.7 },
    ]);
  });

  it('springt bei verspäteten Meldungen nicht zurück', async () => {
    const { drag, release, change, pass, text } = await mountCard(createMockHass(), {
      entities: [BATH],
    });
    await drag(GROUP, 80);
    await release(GROUP);
    expect(text(VALUE)).toBe('80 %');
    await change(BATH, { attributes: { volume_level: 0.6 } });
    await pass(1700);
    expect(text(VALUE)).toBe('80 %');
    await change(BATH, { attributes: { volume_level: 0.8 } });
    await pass(600);
    // Ab jetzt zählt wieder die Meldung, zum Beispiel aus der Sonos-App.
    await change(BATH, { attributes: { volume_level: 0.3 } });
    expect(text(VALUE)).toBe('30 %');
  });

  it('zeigt nach fünf Sekunden ohne Wirkung wieder den echten Wert', async () => {
    const { drag, release, pass, text } = await mountCard(createMockHass(), { entities: [BATH] });
    await drag(GROUP, 80);
    await release(GROUP);
    await pass(6000);
    expect(text(VALUE)).toBe('50 %');
  });

  it('kehrt bei einem Fehler sofort zum echten Wert zurück', async () => {
    const { drag, callService, pass, text } = await mountCard(createMockHass(), {
      entities: [BATH],
    });
    callService.mockRejectedValueOnce({ message: 'weg' });
    await drag(GROUP, 80);
    await pass(0);
    expect(text(VALUE)).toBe('50 %');
    expect(text('.toast.error')).toContain('weg');
  });

  it('stellt die Gruppe im Verhältnis und zeigt genau den gewählten Wert', async () => {
    const { click, drag, release, calls, text, pass } = await mountCard(createMockHass(), {
      entities: [LIVING],
    });
    await click(ARROW);
    await drag(GROUP, 75);
    await release(GROUP);
    await pass(1000);
    expect(calls()).toEqual([
      ['media_player.volume_set', LIVING, { volume_level: 0.9 }],
      ['media_player.volume_set', KITCHEN, { volume_level: 0.6 }],
    ]);
    expect(text(VALUE)).toBe('75 %');
    expect(text(`${ROOM(2)} .volume-value`)).toBe('60 %');
  });

  it('stellt nach „Gruppe auf 0“ das alte Verhältnis wieder her', async () => {
    const { drag, release, change, pass, calls } = await mountCard(createMockHass(), {
      entities: [LIVING],
    });
    await drag(GROUP, 0);
    await release(GROUP);
    for (const id of [LIVING, KITCHEN]) await change(id, { attributes: { volume_level: 0 } });
    await pass(6000);
    await drag(GROUP, 75);
    await pass(300);
    expect(calls().slice(2)).toEqual([
      ['media_player.volume_set', LIVING, { volume_level: 0.9 }],
      ['media_player.volume_set', KITCHEN, { volume_level: 0.6 }],
    ]);
  });

  it('stellt einen einzelnen Raum, ohne die anderen zu ändern', async () => {
    const { click, drag, calls, text } = await mountCard(createMockHass(), {
      entities: [LIVING],
    });
    await click(ARROW);
    await drag(`${ROOM(2)} .slider`, 10);
    expect(calls()).toEqual([['media_player.volume_set', KITCHEN, { volume_level: 0.1 }]]);
    expect(text(`${ROOM(1)} .volume-value`)).toBe('45 %');
  });

  it('schaltet Gruppe und einzelne Räume stumm und wieder laut', async () => {
    const { click, change, calls, text } = await mountCard(createMockHass(), {
      entities: [LIVING],
    });
    const groupMute = '.volume > .volume-row .mute';
    await click(ARROW);
    await click(`${ROOM(2)} .mute`);
    await change(KITCHEN, { attributes: { is_volume_muted: true } });
    expect(text(`${ROOM(2)} .volume-value`)).toBe('Stumm · 30 %');
    expect(text(VALUE)).toBe('45 %');
    await click(groupMute);
    await change(LIVING, { attributes: { is_volume_muted: true } });
    expect(text(VALUE)).toBe('Stumm · 38 %');
    await click(groupMute);
    expect(calls()).toEqual([
      ['media_player.volume_mute', [KITCHEN], { is_volume_muted: true }],
      ['media_player.volume_mute', [LIVING, KITCHEN], { is_volume_muted: true }],
      ['media_player.volume_mute', [LIVING, KITCHEN], { is_volume_muted: false }],
    ]);
  });

  it('lässt Räume ohne Lautstärkefunktion weg', async () => {
    const hass = withState(createMockHass(), KITCHEN, { attributes: { supported_features: 1 } });
    const { all } = await mountCard(hass, { entities: [LIVING] });
    expect(all('.volume .slider')).toHaveLength(1);
  });
});
