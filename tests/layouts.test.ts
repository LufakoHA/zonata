import { afterEach, describe, expect, it } from 'vitest';
import { createMockHass } from '../dev/mock-hass';
import { parseConfig } from '../src/config';
import type { CardConfig } from '../src/types';
import type { ZonataCard } from '../src/zonata-card';
import { fitTiles } from '../src/views/favorites';
import { fitHeight } from '../src/views/fit';
import { mountCard } from './helpers';

const LIVING = 'media_player.wohnzimmer';
const ROOMS = [LIVING, 'media_player.kueche', 'media_player.bad', 'media_player.buero'];
const config = (extra: Partial<CardConfig>) => ({ type: 'custom:zonata-card', ...extra });

/** happy-dom misst nichts; die Breite kommt sonst vom ResizeObserver. */
async function setWidth(card: ZonataCard, width: number) {
  (card as unknown as { _measure(width: number): void })._measure(width);
  await card.updateComplete;
}

/** Wartet, bis die Favoriten geladen und gezeichnet sind. */
async function settle(card: ZonataCard) {
  for (let round = 0; round < 5; round++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await card.updateComplete;
  }
}

function touch(target: EventTarget, type: string, y: number, x = 100) {
  const event = new Event(type, { bubbles: true, composed: true });
  const point = { clientX: x, clientY: y };
  Object.defineProperties(event, {
    touches: { value: type === 'touchend' ? [] : [point] },
    changedTouches: { value: [point] },
  });
  target.dispatchEvent(event);
}

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.style.overflow = '';
  document.body.style.overflow = '';
});

describe('Einstellungen Ansicht und Schnellzugriff', () => {
  it('nimmt gültige Werte an', () => {
    for (const layout of ['auto', 'full', 'medium', 'mini'] as const) {
      expect(parseConfig(config({ layout })).layout).toBe(layout);
    }
    for (const style of ['grid', 'row', 'off'] as const) {
      expect(parseConfig(config({ quick_access_style: style })).quick_access_style).toBe(style);
    }
    expect(parseConfig(config({ layout_breakpoint: 500 })).layout_breakpoint).toBe(500);
  });

  it('weist unpassende Werte mit verständlicher Meldung ab', () => {
    expect(() => parseConfig(config({ layout: 'klein' } as never))).toThrow(
      '"layout" must be one of: auto, full, medium, mini',
    );
    expect(() => parseConfig(config({ quick_access_style: 'liste' } as never))).toThrow(
      '"quick_access_style" must be one of: grid, row, off',
    );
    for (const value of [100, 450.5, '450']) {
      expect(() => parseConfig(config({ layout_breakpoint: value } as never))).toThrow(
        '"layout_breakpoint" must be whole pixels from 200 to 2000',
      );
    }
  });
});

describe('Ansicht nach Kartenbreite', () => {
  it('zeigt ohne Messung die volle Ansicht, schmal die mittlere', async () => {
    const view = await mountCard(createMockHass(), { entities: ROOMS });
    expect(view.find('.layout')).not.toBeNull();
    await setWidth(view.card, 390);
    expect(view.find('.compact.medium')).not.toBeNull();
    expect(view.find('.layout')).toBeNull();
    expect(view.card.getCardSize()).toBe(8);
    await setWidth(view.card, 800);
    expect(view.find('.layout')).not.toBeNull();
    expect(view.card.getCardSize()).toBe(12);
  });

  it('schaltet erst 20 px über der Schwelle zurück, damit nichts hin und her springt', async () => {
    const view = await mountCard(createMockHass(), { entities: ROOMS, layout_breakpoint: 500 });
    await setWidth(view.card, 490);
    expect(view.find('.compact')).not.toBeNull();
    await setWidth(view.card, 510);
    expect(view.find('.compact')).not.toBeNull();
    await setWidth(view.card, 521);
    expect(view.find('.compact')).toBeNull();
    await setWidth(view.card, 505);
    expect(view.find('.compact')).toBeNull();
  });

  it('hält sich an eine feste Ansicht, unabhängig von der Breite', async () => {
    const view = await mountCard(createMockHass(), { entities: ROOMS, layout: 'mini' });
    await setWidth(view.card, 1200);
    expect(view.find('.compact.mini')).not.toBeNull();
    expect(view.card.getCardSize()).toBe(4);
    const full = await mountCard(createMockHass(), { entities: ROOMS, layout: 'full' });
    await setWidth(full.card, 390);
    expect(full.find('.layout')).not.toBeNull();
  });
});

describe('Ansicht passt nicht in die Fläche', () => {
  /** happy-dom misst nichts: Größe der Karte und Ergebnis der Messung vorgeben. */
  function area(card: ZonataCard, width: number, height: number) {
    Object.defineProperties(card, {
      clientWidth: { value: width, configurable: true },
      clientHeight: { value: height, configurable: true },
    });
  }
  const check = async (card: ZonataCard, fits: boolean) => {
    (card as unknown as { _checkSize(fits: boolean): void })._checkSize(fits);
    await card.updateComplete;
  };

  it('wählt eine Stufe kleiner: voll, mittel, mini', async () => {
    const view = await mountCard(createMockHass(), { entities: ROOMS });
    area(view.card, 800, 300);
    await check(view.card, false);
    expect(view.find('.compact.medium')).not.toBeNull();
    await check(view.card, false);
    expect(view.find('.compact.mini')).not.toBeNull();
    // Kleiner als mini geht nicht.
    await check(view.card, false);
    expect(view.find('.compact.mini')).not.toBeNull();
  });

  it('kommt erst bei deutlich mehr Platz zurück, damit nichts hin und her springt', async () => {
    const view = await mountCard(createMockHass(), { entities: ROOMS });
    area(view.card, 800, 300);
    await check(view.card, false);
    area(view.card, 815, 300);
    await check(view.card, true);
    expect(view.find('.compact.medium')).not.toBeNull();
    area(view.card, 800, 440);
    await check(view.card, true);
    expect(view.find('.layout')).not.toBeNull();
  });

  it('lässt eine fest gewählte Ansicht stehen', async () => {
    const view = await mountCard(createMockHass(), { entities: ROOMS, layout: 'medium' });
    area(view.card, 300, 120);
    await check(view.card, false);
    expect(view.find('.compact.medium')).not.toBeNull();
  });
});

describe('⋯-Menü der Kopfzeile', () => {
  it('enthält alle Knöpfe mit Text, öffnet das Fenster und schließt sich', async () => {
    const view = await mountCard(createMockHass(), { entities: ROOMS, layout: 'medium' });
    await view.click('.more-button');
    expect(view.find('.more-button')!.getAttribute('aria-expanded')).toBe('true');
    const items = view.all('.menu-item');
    expect(items.map((item) => item.textContent?.trim())).toEqual([
      'Räume & Gruppen',
      'Klang & EQ',
      'Einschlaftimer',
      'Volle Ansicht öffnen',
    ]);
    items[1]!.click();
    await view.card.updateComplete;
    expect(view.find('.menu-popover')).toBeNull();
    expect(view.text('dialog.sub .dialog-head h2')).toBe('Klang & EQ');
  });

  it('führt in der vollen Ansicht zu Klang, Timer und Gruppieren', async () => {
    const view = await mountCard(createMockHass(), { entities: ROOMS, layout: 'full' });
    await view.click('.head-actions .more-button');
    expect(view.all('.menu-item').map((item) => item.textContent?.trim())).toEqual([
      'Klang & EQ',
      'Einschlaftimer',
      'Gruppieren',
    ]);
    view.all('.menu-item')[2]!.click();
    await view.card.updateComplete;
    expect(view.text('dialog.sub .dialog-head h2')).toBe('Räume gruppieren');
  });
});

describe('Mittlere Ansicht', () => {
  it('zeigt Kopfzeile mit Symbolen, Cover, Titel, Steuerung, Lautstärke und Favoriten', async () => {
    const view = await mountCard(createMockHass(), { entities: ROOMS, layout: 'medium' });
    await settle(view.card);
    expect(view.text('.compact-title h2')).toBe('Wohnzimmer + Küche');
    expect(view.text('.compact-title .pill')).toBe('2 aktiv');
    const icons = view.all('.icon-actions button:not(.more-button)');
    expect(icons.map((button) => button.title)).toEqual([
      'Räume & Gruppen',
      'Klang & EQ',
      'Einschlaftimer',
      'Volle Ansicht öffnen',
    ]);
    // Der Name steht auch für Bildschirmleser im Knopf.
    expect(icons.map((button) => button.textContent?.trim())).toEqual(
      icons.map((button) => button.title),
    );
    expect(view.find('.compact-cover')!.getAttribute('aria-label')).toBe('Volle Ansicht öffnen');
    expect(view.text('.compact-track h3')).toBe('Lichter der Stadt');
    expect(view.find('.progress.inline input')).not.toBeNull();
    expect(view.all('.compact .transport button')).toHaveLength(5);
    expect(view.find('.volume-row.inline input')!.getAttribute('aria-label')).toBe(
      'Gruppenlautstärke',
    );
    const tiles = view.all('.medium-favorites .favorite.small');
    expect(tiles).toHaveLength(8);
    // Der laufende Favorit trägt nur ein Zeichen, das Wort steht im Tooltip und für Bildschirmleser.
    expect(tiles[0]!.title).toBe('Ruhiger Abend (Playlists), Läuft');
    expect(tiles[0]!.getAttribute('aria-label')).toMatch(/^Ruhiger Abend .*, Läuft$/);
    expect(tiles[0]!.querySelector('.favorite-badge')!.textContent?.trim()).toBe('');
  });

  it('steuert die Wiedergabe direkt', async () => {
    const view = await mountCard(createMockHass(), { entities: ROOMS, layout: 'medium' });
    await view.click('.compact .round.play');
    expect(view.calls()[0]).toEqual(['media_player.media_pause', LIVING, {}]);
  });

  it('zeigt eine wischbare Reihe oder keine Favoriten', async () => {
    const row = await mountCard(createMockHass(), {
      entities: ROOMS,
      layout: 'medium',
      quick_access_style: 'row',
    });
    await settle(row.card);
    expect(row.find('.medium-favorites .swipe.hscroller')).not.toBeNull();
    expect(row.all('.medium-favorites .favorite')).toHaveLength(8);
    const off = await mountCard(createMockHass(), {
      entities: ROOMS,
      layout: 'medium',
      quick_access_style: 'off',
    });
    await settle(off.card);
    expect(off.find('.medium-favorites')).toBeNull();
  });
});

describe('Mini-Ansicht', () => {
  it('zeigt Cover, Titel, Play, dünnen Fortschritt, Zurück/Weiter und Lautstärke', async () => {
    const view = await mountCard(createMockHass(), { entities: ROOMS, layout: 'mini' });
    await settle(view.card);
    expect(view.find('.compact-now .round.play')).not.toBeNull();
    const bar = view.find('.thin-progress')!;
    expect(bar.getAttribute('role')).toBe('progressbar');
    expect(bar.getAttribute('aria-valuetext')).toMatch(/^[0-9]+:[0-9]{2} von [0-9]+:[0-9]{2}$/);
    expect(view.all('.mini-row .round.step')).toHaveLength(2);
    expect(view.find('.mini-row .volume-row input')).not.toBeNull();
    expect(view.find('.round.mode')).toBeNull();
    expect(view.find('.favorite')).toBeNull();
  });
});

describe('Volle Ansicht als Fenster', () => {
  async function open(layout: 'medium' | 'mini' = 'medium', opener = '.expand-button') {
    const view = await mountCard(createMockHass(), { entities: ROOMS, layout });
    await view.click(opener);
    const dialog = view.find<HTMLDialogElement>('dialog.expanded')!;
    return { ...view, dialog };
  }

  it.each([
    ['Pfeil', '.expand-button'],
    ['Cover', '.compact-cover'],
  ])('öffnet über %s mit Reitern und sperrt die Seite dahinter', async (_, opener) => {
    const view = await open('mini', opener);
    expect(view.dialog.open).toBe(true);
    expect(view.dialog.querySelector('.layout [role="tablist"]')).not.toBeNull();
    expect(view.dialog.querySelector('.now .cover')).not.toBeNull();
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('schließt mit X und gibt die Seite wieder frei', async () => {
    document.documentElement.style.overflow = 'auto';
    const view = await open();
    await view.click('.close-expanded');
    view.dialog.dispatchEvent(new Event('close'));
    await view.card.updateComplete;
    expect(view.dialog.open).toBe(false);
    expect(view.find('.expanded-box')).toBeNull();
    expect(document.documentElement.style.overflow).toBe('auto');
    expect(document.body.style.overflow).toBe('');
  });

  it('schließt mit einem Tipp neben das Fenster', async () => {
    const view = await open();
    view.dialog.dispatchEvent(new Event('pointerdown'));
    view.dialog.click();
    await view.card.updateComplete;
    expect(view.dialog.open).toBe(false);
  });

  it('Escape schließt zuerst die aufgeklappte Raumliste, dann das Fenster', async () => {
    const view = await open();
    await view.click('.expanded-box .toggle');
    expect(view.find('.list.open')).not.toBeNull();
    const first = new Event('cancel', { cancelable: true });
    view.dialog.dispatchEvent(first);
    await view.card.updateComplete;
    expect(first.defaultPrevented).toBe(true);
    expect(view.find('.list.open')).toBeNull();
    const second = new Event('cancel', { cancelable: true });
    view.dialog.dispatchEvent(second);
    expect(second.defaultPrevented).toBe(false);
  });

  it('schließt beim Wischen nach unten, nicht bei kurzem oder seitlichem Wischen', async () => {
    const view = await open();
    touch(view.dialog, 'touchstart', 100);
    touch(view.dialog, 'touchmove', 140);
    expect(view.dialog.style.transform).toBe('translateY(40px)');
    touch(view.dialog, 'touchend', 140);
    await view.card.updateComplete;
    expect(view.dialog.open).toBe(true);
    expect(view.dialog.style.transform).toBe('');

    touch(view.dialog, 'touchstart', 100, 100);
    touch(view.dialog, 'touchmove', 220, 400);
    touch(view.dialog, 'touchend', 220, 400);
    await view.card.updateComplete;
    expect(view.dialog.open).toBe(true);

    const slider = view.dialog.querySelector('input')!;
    touch(slider, 'touchstart', 100);
    touch(slider, 'touchmove', 300);
    touch(slider, 'touchend', 300);
    await view.card.updateComplete;
    expect(view.dialog.open).toBe(true);

    touch(view.dialog, 'touchstart', 100);
    touch(view.dialog, 'touchmove', 200);
    touch(view.dialog, 'touchend', 200);
    await view.card.updateComplete;
    expect(view.dialog.open).toBe(false);
  });

  it('öffnet Klang & EQ darüber, das Fenster bleibt offen', async () => {
    const view = await open();
    await view.click('.expanded-box .sound-button');
    expect(view.find<HTMLDialogElement>('dialog.sub')!.open).toBe(true);
    expect(view.text('dialog.sub .dialog-head h2')).toBe('Klang & EQ');
    expect(view.dialog.open).toBe(true);
  });

  it('schließt, wenn die Karte breit genug für die volle Ansicht wird', async () => {
    const view = await mountCard(createMockHass(), { entities: ROOMS });
    await setWidth(view.card, 390);
    await view.click('.expand-button');
    expect(view.find<HTMLDialogElement>('dialog.expanded')!.open).toBe(true);
    await setWidth(view.card, 900);
    expect(view.find('dialog.expanded')).toBeNull();
    expect(document.documentElement.style.overflow).toBe('');
    expect(view.find('.layout')).not.toBeNull();
  });
});

describe('Fenster aus der kompakten Kopfzeile', () => {
  it.each([
    ['.sound-button', 'Klang & EQ'],
    ['.sleep-button', 'Einschlaftimer'],
    ['.rooms-button', 'Räume & Gruppen'],
  ])('%s öffnet „%s“', async (button, title) => {
    const view = await mountCard(createMockHass(), { entities: ROOMS, layout: 'mini' });
    await view.click(`.icon-actions ${button}`);
    expect(view.find<HTMLDialogElement>('dialog.sub')!.open).toBe(true);
    expect(view.text('.dialog-head h2')).toBe(title);
  });

  it('wählt in der Raumliste einen Raum und schließt sie', async () => {
    const view = await mountCard(createMockHass(), { entities: ROOMS, layout: 'medium' });
    await view.click('.rooms-button');
    const bath = view.all('dialog.sub .room').find((room) => room.textContent?.includes('Bad'))!;
    bath.click();
    await view.card.updateComplete;
    expect(view.find<HTMLDialogElement>('dialog.sub')!.open).toBe(false);
    expect(view.text('.compact-title h2')).toBe('Bad');
  });

  it('führt aus der Raumliste zum Gruppieren und pausiert alle', async () => {
    const view = await mountCard(createMockHass(), { entities: ROOMS, layout: 'medium' });
    await view.click('.rooms-button');
    expect(view.text('.rooms-actions')).toContain('Alle Räume pausieren');
    await view.click('.rooms-actions .group-button');
    expect(view.text('.dialog-head h2')).toBe('Räume gruppieren');
    expect(view.find<HTMLDialogElement>('dialog.sub')!.open).toBe(true);
  });
});

describe('Cover bei begrenzter Höhe', () => {
  const layout = (natural: number) => {
    const element = document.createElement('div');
    element.innerHTML = '<div class="view"><div class="now"><div class="deck"></div></div></div>';
    const view = element.querySelector('.view')!;
    const deck = element.querySelector('.deck')!;
    element.querySelector('.now')!.getBoundingClientRect = () => ({ bottom: 200 }) as DOMRect;
    view.getBoundingClientRect = () => ({ bottom: 480 }) as DOMRect;
    // Eng gesetzt ist der Inhalt niedriger, das darf die Messung nicht beeinflussen.
    deck.getBoundingClientRect = () =>
      ({ bottom: element.hasAttribute('data-tight') ? 300 : natural }) as DOMRect;
    return element;
  };

  it('schaltet auf das kleine Vorschaubild, wenn die Bedienung nicht hineinpasst', () => {
    const small = layout(560);
    fitHeight(small);
    fitHeight(small);
    expect(small.hasAttribute('data-tight')).toBe(true);
    const enough = layout(470);
    enough.setAttribute('data-tight', '');
    fitHeight(enough);
    expect(enough.hasAttribute('data-tight')).toBe(false);
  });
});

describe('Volle Ansicht auf schmalen Karten', () => {
  it('zeigt die Knöpfe der Kopfzeile mit Tooltip, der Name bleibt für Bildschirmleser', async () => {
    const view = await mountCard(createMockHass(), { entities: ROOMS, layout: 'full' });
    const buttons = view.all('.head-actions button:not(.more-button)');
    expect(buttons.map((button) => button.title)).toEqual([
      'Klang & EQ',
      'Einschlaftimer',
      'Gruppieren',
    ]);
    expect(buttons.map((button) => button.querySelector('.sr-only')?.textContent)).toEqual(
      buttons.map((button) => button.title),
    );
    expect(view.find('.close-expanded')).toBeNull();
  });

  it.each([
    ['grid', '.quick-favorites .favorite-grid.small', 8],
    ['row', '.quick-favorites .favorite-grid.swipe', 8],
    ['off', '.quick-favorites', 0],
  ] as const)('Schnellzugriff „%s“', async (style, selector, tiles) => {
    const view = await mountCard(createMockHass(), {
      entities: ROOMS,
      layout: 'full',
      show_quick_access: true,
      quick_access_style: style,
    });
    await settle(view.card);
    expect(view.all(selector)).toHaveLength(tiles ? 1 : 0);
    expect(view.all('.quick-favorites .favorite')).toHaveLength(tiles);
  });

  it('zeigt ohne feste Anzahl nur die Kacheln, die in die erste Reihe passen', async () => {
    const shown = async (count?: number) => {
      const view = await mountCard(createMockHass(), {
        entities: ROOMS,
        layout: 'medium',
        ...(count && { quick_access_count: count }),
      });
      await settle(view.card);
      const list = view.find<HTMLElement>('.medium-favorites ul')!;
      // happy-dom verteilt keine Spalten, deshalb stehen die gemessenen Breiten hier fest.
      return (columns: string) => {
        list.style.gridTemplateColumns = columns;
        fitTiles(view.card.renderRoot);
        return view.all('.medium-favorites li:not([hidden])').length;
      };
    };
    const auto = await shown();
    expect(auto('66px 66px 66px 66px 66px')).toBe(5);
    expect(auto('70px 70px')).toBe(2);
    expect(auto('64px 64px 64px 64px 64px 64px 64px 64px 64px')).toBe(8);
    const fixed = await shown(6);
    expect(fixed('70px 70px')).toBe(6);
  });

  it('zeigt ohne Angabe Favoriten nur in der mittleren Ansicht, „false“ nirgends', async () => {
    const tiles = async (extra: Partial<CardConfig>) => {
      const view = await mountCard(createMockHass(), { entities: ROOMS, ...extra });
      await settle(view.card);
      return view.all('.favorite.quick').length;
    };
    expect(await tiles({ layout: 'full' })).toBe(0);
    expect(await tiles({ layout: 'medium' })).toBe(8);
    expect(await tiles({ layout: 'medium', show_quick_access: false })).toBe(0);
    expect(() => parseConfig(config({ show_quick_access: 'ja' } as never))).toThrow(
      '"show_quick_access" must be true or false',
    );
  });
});
