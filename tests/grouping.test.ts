import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockHass, withState } from '../dev/mock-hass';
import { Simulator } from '../dev/simulator';
import type { ZonataCard } from '../src/zonata-card';
import type { HomeAssistant } from '../src/types';
import { mountCard } from './helpers';

const LIVING = 'media_player.wohnzimmer';
const KITCHEN = 'media_player.kueche';
const BATH = 'media_player.bad';
const OFFICE = 'media_player.buero';
const ROAM = 'media_player.roam';
const TERRACE = 'media_player.terrasse';
const ALL = [LIVING, KITCHEN, BATH, OFFICE, ROAM, TERRACE];

const ROW = (id: string) => `.candidates li:nth-child(${ALL.indexOf(id) + 1})`;
const BOX = (id: string) => `${ROW(id)} input[type='checkbox']`;
const SELECT_ALL = '.dialog-actions button:first-child';
const UNGROUP = '.dialog-actions button:last-child';

async function openDialog(hass: HomeAssistant = createMockHass(), entities = ALL) {
  const mounted = await mountCard(hass, { entities });
  await mounted.click('.head-actions .group-button');
  return {
    ...mounted,
    box: (id: string) => mounted.find<HTMLInputElement>(BOX(id))!,
    /** Meldet eine neue Gruppe, so wie Home Assistant es an allen Beteiligten tut. */
    regroup: async (...groups: string[][]) => {
      for (const members of groups) {
        for (const id of members)
          await mounted.change(id, { attributes: { group_members: members } });
      }
      await mounted.pass(0);
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime('2026-12-20T10:00:00Z');
});
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('Fenster „Gruppieren“', () => {
  it('zeigt alle Räume mit Haken, Hauptraum, Zustand und Lautstärke', async () => {
    const { find, all, box, text } = await openDialog();
    expect(find<HTMLDialogElement>('dialog')!.open).toBe(true);
    expect(all('.candidates li')).toHaveLength(6);
    expect(ALL.map((id) => box(id).checked)).toEqual([true, true, false, false, false, false]);
    expect(ALL.map((id) => box(id).disabled)).toEqual([true, false, false, false, false, true]);
    expect(text(`${ROW(LIVING)} .room-name`)).toBe('Wohnzimmer Hauptraum');
    expect(text(`${ROW(TERRACE)} .line`)).toBe('Move 2 · Nicht verfügbar');
    expect(all('.candidates .slider')).toHaveLength(5);
  });

  it('nennt die andere Gruppe eines Raums', async () => {
    const { click, text } = await mountCard(createMockHass(), { entities: ALL });
    await click('.rooms li:nth-child(2) button');
    await click('.head-actions .group-button');
    expect(text('.dialog-head p')).toContain('„Bad“');
    expect(text(`${ROW(KITCHEN)} .line`)).toBe('One · gruppiert mit Wohnzimmer');
  });

  it('schließt über „Fertig“ und leert das Fenster', async () => {
    const { click, find, pass } = await openDialog();
    await click('.dialog-foot button');
    await pass(0);
    expect(find<HTMLDialogElement>('dialog')!.open).toBe(false);
    expect(find('.dialog-box')).toBeNull();
  });

  it('bietet den Knopf nur an, wenn es etwas zu gruppieren gibt', async () => {
    const single = await mountCard(createMockHass(), { entities: [BATH, TERRACE] });
    expect(single.find('.head-actions .group-button')).toBeNull();
    const pair = await mountCard(createMockHass(), { entities: [BATH, OFFICE] });
    expect(pair.find('.head-actions .group-button')).not.toBeNull();
    const hass = withState(createMockHass(), OFFICE, { attributes: { supported_features: 0 } });
    const unsupported = await mountCard(hass, { entities: [BATH, OFFICE] });
    expect(unsupported.find('.head-actions .group-button')).toBeNull();
  });
});

describe('Gruppieren', () => {
  it('fügt einen Raum über den Koordinator hinzu und wartet auf die neue Gruppe', async () => {
    const { click, calls, text, box, regroup, pass, all } = await openDialog();
    await click(BOX(BATH));
    await pass(1000);
    expect(calls()).toEqual([['media_player.join', LIVING, { group_members: [BATH] }]]);
    expect(text(`${ROW(BATH)} .line`)).toBe('Era 100 · wird hinzugefügt …');
    expect(box(BATH).checked).toBe(true);
    expect(all('.dialog-actions button:disabled')).toHaveLength(2);
    await regroup([LIVING, KITCHEN, BATH]);
    expect(text('dialog .toast')).toBe('Bad hinzugefügt');
    expect(text(`${ROW(BATH)} .line`)).toBe('Era 100');
    expect(text('.player h2')).toBe('Wohnzimmer + Küche + Bad');
  });

  it('entfernt einen Raum', async () => {
    let hass = createMockHass();
    const three = { attributes: { group_members: [LIVING, KITCHEN, BATH] } };
    for (const id of [LIVING, KITCHEN, BATH]) hass = withState(hass, id, three);
    const { click, calls, text, regroup } = await openDialog(hass);
    await click(BOX(KITCHEN));
    expect(calls()).toEqual([['media_player.unjoin', [KITCHEN], {}]]);
    expect(text(`${ROW(KITCHEN)} .line`)).toBe('One · wird entfernt …');
    await regroup([LIVING, BATH], [KITCHEN]);
    expect(text('dialog .toast')).toBe('Küche entfernt');
  });

  it('wählt alle erreichbaren Räume mit einem Aufruf aus', async () => {
    const { click, calls, text, regroup } = await openDialog();
    await click(SELECT_ALL);
    expect(calls()).toEqual([
      ['media_player.join', LIVING, { group_members: [BATH, OFFICE, ROAM] }],
    ]);
    await regroup([LIVING, KITCHEN, BATH, OFFICE, ROAM]);
    expect(text('dialog .toast')).toBe('5 Räume gruppiert');
  });

  it('hebt nur die gewählte Gruppe auf, der Hauptraum spielt weiter', async () => {
    let hass = createMockHass();
    for (const id of [BATH, OFFICE]) {
      hass = withState(hass, id, { attributes: { group_members: [BATH, OFFICE] } });
    }
    const { click, calls, text, regroup } = await openDialog(hass);
    await click(UNGROUP);
    expect(calls()).toEqual([['media_player.unjoin', [KITCHEN], {}]]);
    await regroup([LIVING], [KITCHEN]);
    expect(text('dialog .toast')).toBe('Gruppierung aufgehoben');
    expect(text('.player h2')).toBe('Wohnzimmer');
    expect(text('.rooms li:nth-child(3) .room-name')).toBe('Bad + Büro');
  });

  it('nimmt während einer Änderung keine zweite an', async () => {
    const { click, calls, box, pass } = await openDialog();
    await click(BOX(BATH));
    await click(BOX(OFFICE));
    await pass(100);
    expect(calls()).toHaveLength(1);
    expect(box(OFFICE).checked).toBe(false);
  });

  it('meldet lange Vorgänge nicht zu früh als gescheitert', async () => {
    const { click, callService, pass, find, regroup, text } = await openDialog();
    let finish = () => {};
    callService.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
    await click(SELECT_ALL);
    await pass(20_000);
    expect(find('.toast')).toBeNull();
    finish();
    await regroup([LIVING, KITCHEN, BATH, OFFICE, ROAM]);
    expect(text('dialog .toast')).toBe('5 Räume gruppiert');
  });

  it('zeigt nach einem Fehler wieder die echte Gruppe', async () => {
    const { click, callService, pass, box, text, find } = await openDialog();
    callService.mockRejectedValueOnce({ message: 'Timeout' });
    await click(BOX(BATH));
    await pass(0);
    expect(text('dialog .toast.error')).toContain('Timeout');
    expect(box(BATH).checked).toBe(false);
    expect(find(SELECT_ALL)!.hasAttribute('disabled')).toBe(false);
  });

  it('stellt die Lautstärke eines Raums, der nicht zur Gruppe gehört', async () => {
    const { drag, click, calls } = await openDialog();
    await drag(`${ROW(BATH)} .slider`, 20);
    await click(`${ROW(BATH)} .mute`);
    expect(calls()).toEqual([
      ['media_player.volume_set', BATH, { volume_level: 0.2 }],
      ['media_player.volume_mute', [BATH], { is_volume_muted: true }],
    ]);
  });
});

describe('Zusammenspiel mit der Vorschau', () => {
  it('gruppiert und trennt Räume über die nachgestellten Dienste', async () => {
    const mounted = await mountCard(createMockHass(), { entities: ALL });
    const card: ZonataCard = mounted.card;
    new Simulator(createMockHass(), (hass) => (card.hass = hass));
    await mounted.click('.head-actions .group-button');
    await mounted.click(SELECT_ALL);
    await mounted.pass(3000);
    expect(mounted.all('.rooms li')).toHaveLength(2);
    expect(mounted.text('dialog .toast')).toBe('5 Räume gruppiert');
    await mounted.click(UNGROUP);
    await mounted.pass(1000);
    expect(mounted.all('.rooms li')).toHaveLength(6);
    expect(mounted.text('.player h2')).toBe('Wohnzimmer');
    expect(mounted.text('.track h3')).toBe('Lichter der Stadt');
    expect(mounted.text('dialog .toast')).toBe('Gruppierung aufgehoben');
  });
});
