import { afterEach, describe, expect, it } from 'vitest';
import { createMockHass } from '../dev/mock-hass';
import { placePopover } from '../src/controllers/popover';
import type { CardConfig } from '../src/types';
import { mountCard } from './helpers';

const LIVING = 'media_player.wohnzimmer';
const ROOMS = [LIVING, 'media_player.kueche', 'media_player.bad'];
const ARROW = '.volumes-button';

async function open(extra: Partial<CardConfig> = {}) {
  const view = await mountCard(createMockHass(), { entities: ROOMS, ...extra });
  await view.click(ARROW);
  return view;
}

const press = (target: EventTarget) =>
  target.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));

afterEach(() => document.body.replaceChildren());

describe('Lage des Popovers', () => {
  const view = { width: 400, height: 800 };
  const anchor = { left: 20, top: 500, width: 350, height: 60 };

  it('liegt über dem Regler, sonst darunter', () => {
    expect(placePopover(anchor, 120, view)).toEqual({
      left: 20,
      top: 372,
      width: 350,
      maxHeight: 120,
    });
    expect(placePopover({ ...anchor, top: 60 }, 120, view).top).toBe(128);
  });

  it('bleibt im Bild und wird bei wenig Platz niedriger', () => {
    const low = placePopover(anchor, 2000, view);
    expect([low.top, low.maxHeight]).toEqual([8, 484]);
    const right = placePopover({ ...anchor, left: 300, width: 90 }, 100, view);
    expect(right.left + right.width).toBe(392);
  });

  // Fehler 21.12.: Am Handy lag die aufgeklappte Raum-Liste über der Kopfzeile von Home Assistant.
  it('bleibt unter der Kopfzeile und über dem sicheren Rand unten', () => {
    const header = { ...view, top: 56, bottom: 20 };
    const up = placePopover(anchor, 2000, header);
    expect([up.top, up.maxHeight]).toEqual([64, 428]);
    const fits = placePopover(anchor, 120, header);
    expect(fits.top).toBe(372);
    const below = placePopover({ ...anchor, top: 70 }, 2000, header, true);
    expect(below.top + below.maxHeight).toBe(800 - 20 - 8);
  });
});

describe('Einzelregler der Gruppe', () => {
  it.each(['full', 'medium', 'mini'] as const)('öffnen über den Pfeil in „%s“', async (layout) => {
    const view = await open({ layout });
    const popover = view.find('.volume-popover')!;
    expect(popover.getAttribute('role')).toBe('dialog');
    expect(popover.getAttribute('aria-label')).toBe('Lautstärke je Raum');
    expect(view.find(ARROW)!.getAttribute('aria-expanded')).toBe('true');
    expect(view.all('.room-volumes .slider')).toHaveLength(2);
    expect(view.all('.room-volumes .mute')).toHaveLength(2);
    await view.click(ARROW);
    expect(view.find('.volume-popover')).toBeNull();
    expect(view.find(ARROW)!.getAttribute('aria-expanded')).toBe('false');
  });

  it('schließen mit Klick daneben, nicht mit Klick hinein', async () => {
    const view = await open();
    press(view.find('.room-volumes .slider')!);
    await view.card.updateComplete;
    expect(view.find('.volume-popover')).not.toBeNull();
    press(document.body);
    await view.card.updateComplete;
    expect(view.find('.volume-popover')).toBeNull();
  });

  it('schließen mit Escape, der Fokus geht zurück zum Pfeil', async () => {
    const view = await open();
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    document.body.dispatchEvent(event);
    await view.card.updateComplete;
    expect(event.defaultPrevented).toBe(true);
    expect(view.find('.volume-popover')).toBeNull();
    expect(view.card.shadowRoot!.activeElement).toBe(view.find(ARROW));
  });

  it('öffnen im Fenster der vollen Ansicht nur dort', async () => {
    const view = await mountCard(createMockHass(), { entities: ROOMS, layout: 'medium' });
    await view.click('.expand-button');
    await view.click(`dialog.expanded ${ARROW}`);
    expect(view.all('.volume-popover')).toHaveLength(1);
    expect(view.find('dialog.expanded .volume-popover')).not.toBeNull();
    // Ein Tipp neben das Fenster schließt zuerst nur das Popover.
    const dialog = view.find<HTMLDialogElement>('dialog.expanded')!;
    press(dialog);
    dialog.click();
    await view.card.updateComplete;
    expect(view.find('.volume-popover')).toBeNull();
    expect(dialog.open).toBe(true);
  });

  it('bleiben offen, wenn Safari dem Fenster statt dem Pfeil den Fokus gibt', async () => {
    const view = await open({ layout: 'mini' });
    const popover = view.find('.volume-popover')!;
    const leave = (relatedTarget: Element) =>
      popover.dispatchEvent(new FocusEvent('focusout', { relatedTarget }));
    leave(popover.parentElement!);
    await view.card.updateComplete;
    expect(view.find('.volume-popover')).not.toBeNull();
    // Auf ein Element daneben, etwa mit Tab: Dann schließt es.
    leave(view.find('.play')!);
    await view.card.updateComplete;
    expect(view.find('.volume-popover')).toBeNull();
  });

  it('schließen, wenn die Gruppe aufgelöst oder ein anderer Raum gewählt wird', async () => {
    const view = await open();
    await view.change(LIVING, { attributes: { group_members: [LIVING] } });
    expect(view.find('.volume-popover')).toBeNull();
    const other = await open();
    other
      .all('.room')
      .find((room) => room.textContent?.includes('Bad'))!
      .click();
    await other.card.updateComplete;
    expect(other.find('.volume-popover')).toBeNull();
  });
});
