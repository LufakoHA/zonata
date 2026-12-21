import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockHass, FAVORITE_FOLDERS, withState } from '../dev/mock-hass';
import { applyScenario } from '../dev/scenarios';
import type { BaseCard } from '../src/base-card';
import { ZonataFavoritesCard, ZonataRoomsCard } from '../src/companions';
import { parseConfig } from '../src/config';
import { LINK_GRACE_MS, resetLinks } from '../src/controllers/link';
import { ZonataCardEditor } from '../src/editor/editor';
import { applyForm, toForm } from '../src/editor/model';
import { groupSchema } from '../src/editor/schema';
import { translator } from '../src/localize';
import { styles } from '../src/styles';
import type { CardConfig, HomeAssistant } from '../src/types';
import '../src/zonata-card';

const LIVING = 'media_player.wohnzimmer';
const KITCHEN = 'media_player.kueche';
const BATH = 'media_player.bad';
const OFFICE = 'media_player.buero';
const ROOMS = [LIVING, KITCHEN, BATH, OFFICE];
type Type = 'zonata-card' | 'zonata-rooms-card' | 'zonata-favorites-card';

const text = (element: Element | null | undefined) =>
  element?.textContent?.replace(/\s+/g, ' ').trim();

/** Zeichnet alle Karten zu Ende, auch wenn eine die andere anstößt. */
async function settle() {
  for (let round = 0; round < 4; round++) {
    await Promise.resolve();
    await Promise.all([...document.body.children].map((card) => (card as BaseCard).updateComplete));
    await vi.advanceTimersByTimeAsync(0);
  }
}

async function add(type: Type, config: Partial<CardConfig> = {}, hass = createMockHass()) {
  const card = document.createElement(type) as unknown as BaseCard & HTMLElement;
  const callService = vi.fn<HomeAssistant['callService']>(() => Promise.resolve());
  card.setConfig({ type: `custom:${type}`, ...config });
  card.hass = { ...hass, callService };
  document.body.append(card);
  await settle();
  const root = card.shadowRoot!;
  const all = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
  return {
    card,
    callService,
    all,
    find: (selector: string) => root.querySelector<HTMLElement>(selector),
    /** Name in der Kopfzeile der Hauptkarte. */
    room: () => text(root.querySelector('h2 .marquee')),
    current: () => text(root.querySelector("[aria-current='true'] .marquee")),
    names: () => all('[aria-current] .marquee').map(text),
    pick: async (name: string) => {
      all('[aria-current]')
        .find((button) => text(button.querySelector('.marquee')) === name)!
        .click();
      await settle();
    },
  };
}

const main = (config: Partial<CardConfig> = {}, hass?: HomeAssistant) =>
  add('zonata-card', { entities: ROOMS, layout: 'medium', link: 'handy', ...config }, hass);
const rooms = (config: Partial<CardConfig> = {}, hass?: HomeAssistant) =>
  add('zonata-rooms-card', { link: 'handy', ...config }, hass);
const favorites = (config: Partial<CardConfig> = {}, hass?: HomeAssistant) =>
  add('zonata-favorites-card', { link: 'handy', ...config }, hass);

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  resetLinks();
});
afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('Verbindung über „link“', () => {
  it.each(['chips', 'list'])(
    'wechselt den Raum der Hauptkarte aus der Raum-Karte (%s)',
    async (style) => {
      const card = await main();
      const bar = await rooms({ style, collapsed: false });
      expect(card.room()).toBe('Wohnzimmer + Küche');
      expect(bar.current()).toBe('Wohnzimmer + Küche');
      await bar.pick('Büro');
      expect(card.room()).toBe('Büro');
      expect(bar.current()).toBe('Büro');
    },
  );

  it('übernimmt auch die Wahl in der Hauptkarte', async () => {
    const card = await main({ show_rooms: true, layout: 'full' });
    const bar = await rooms();
    await card.pick('Bad');
    expect(bar.current()).toBe('Bad');
  });

  it('trennt Karten mit verschiedenem und ohne „link“', async () => {
    const phone = await main();
    const tablet = await main({ link: 'tablet' });
    const single = await add('zonata-card', { entities: ROOMS, layout: 'medium' });
    const phoneBar = await rooms();
    const tabletBar = await rooms({ link: 'tablet' });
    await phoneBar.pick('Büro');
    await tabletBar.pick('Bad');
    expect([phone, tablet, single].map((card) => card.room())).toEqual([
      'Büro',
      'Bad',
      'Wohnzimmer + Küche',
    ]);
    expect(localStorage.length).toBe(2);
  });

  it('spielt einen Favoriten im Raum der verbundenen Hauptkarte', async () => {
    await main();
    const bar = await rooms();
    const tiles = await favorites();
    await bar.pick('Büro');
    tiles.find('.favorite')!.click();
    await settle();
    expect(tiles.callService).toHaveBeenCalledWith(
      'media_player',
      'play_media',
      expect.objectContaining({ media_content_type: 'favorite_item_id' }),
      { entity_id: OFFICE },
      false,
    );
  });

  it('merkt sich den Raum je Browser, auch wenn später ein anderer spielt', async () => {
    await main();
    await (await rooms()).pick('Büro');
    document.body.replaceChildren();
    resetLinks();
    // Nach dem Neuladen meldet sich die Raum-Karte zuerst.
    const bar = await rooms();
    const card = await main();
    expect([card.room(), bar.current()]).toEqual(['Büro', 'Büro']);
  });

  it('übergeht eine gemerkte Wahl, die keine Karte mehr zeigt', async () => {
    localStorage.setItem('zonata-link-handy', OFFICE);
    expect((await main({ entities: [LIVING, BATH] })).room()).toBe('Wohnzimmer + Küche');
    document.body.replaceChildren();
    resetLinks();
    localStorage.setItem('zonata-link-handy', '<img src=x onerror=alert(1)>');
    expect((await main()).room()).toBe('Wohnzimmer + Küche');
  });

  it('arbeitet ohne Speicher des Browsers bis zum Neuladen', async () => {
    const blocked = () => {
      throw new Error('gesperrt');
    };
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
    const card = await main();
    await (await rooms()).pick('Büro');
    expect(card.room()).toBe('Büro');
    vi.unstubAllGlobals();
  });

  it('zeigt einen Raum, den nur die Raum-Karte führt', async () => {
    const card = await main({ entities: [LIVING] });
    const bar = await rooms({ entities: [LIVING, OFFICE] });
    await bar.pick('Büro');
    expect(card.room()).toBe('Büro');
  });

  it('kommt mit Raum-Karten zur Ruhe, die verschiedene Räume führen', async () => {
    const one = await rooms({ entities: [BATH] });
    const two = await rooms({ entities: [OFFICE] });
    expect([one.current(), two.current()]).toEqual(['Bad', undefined]);
    await two.pick('Büro');
    expect([one.current(), two.current()]).toEqual([undefined, 'Büro']);
  });

  it('prüft Name und Darstellung', () => {
    const rooms = 'custom:zonata-rooms-card';
    expect(() => parseConfig({ type: rooms, link: ' ' })).toThrow('"link" must be a name');
    expect(() => parseConfig({ type: rooms, style: 'grid' })).toThrow('chips, list');
    expect(() => parseConfig({ type: 'custom:zonata-favorites-card', style: 'list' })).toThrow(
      'grid, row',
    );
  });
});

describe('Raum-Karte', () => {
  it('übernimmt Räume, Reihenfolge und Namen der Hauptkarte, eigene gehen vor', async () => {
    await main({ entities: [OFFICE, BATH], names: { [BATH]: 'Badezimmer' } });
    const bar = await rooms();
    expect(bar.names()).toEqual(['Büro', 'Badezimmer']);
    const own = await rooms({ entities: [BATH], names: { [BATH]: 'Bad oben' } });
    expect(own.names()).toEqual(['Bad oben']);
  });

  it('nennt den Zustand als Text und markiert spielende Räume', async () => {
    const bar = await rooms({ entities: ROOMS });
    expect(bar.all('.chip .sr-only').map(text)).toEqual(['Spielt', 'Spielt', 'Pausiert']);
    expect(bar.all('.chip .bars')).toHaveLength(2);
    const [chip] = bar.all('.chip');
    expect(chip!.getAttribute('aria-current')).toBe('true');
  });

  it('zeigt Knöpfe unter der Liste nur auf Wunsch', async () => {
    const plain = await rooms({
      style: 'list',
      entities: ROOMS,
      link: undefined,
      collapsed: false,
    });
    expect(plain.find('.rooms-actions')).toBeNull();
    expect(text(plain.find('.pill'))).toBe('2 aktiv');
    const full = await rooms({
      style: 'list',
      entities: ROOMS,
      show_pause_all: true,
      collapsed: false,
    });
    full.find('.rooms-actions .secondary:not(.group-button)')!.click();
    await settle();
    expect(full.callService.mock.calls[0]).toEqual([
      'media_player',
      'media_pause',
      {},
      { entity_id: [LIVING, BATH] },
      false,
    ]);
    full.find('.group-button')!.click();
    await settle();
    expect(text(full.find('#dialog-title'))).toBe('Räume gruppieren');
  });

  it('weist ohne Partner erst nach kurzer Zeit auf die Verbindung hin', async () => {
    const bar = await rooms();
    expect(bar.find('.link-hint')).toBeNull();
    await vi.advanceTimersByTimeAsync(LINK_GRACE_MS);
    await settle();
    expect(text(bar.find('.link-hint'))).toContain('Nicht verbunden');
    await bar.pick('Büro');
    expect(bar.current()).toBe('Büro');
    await main();
    expect(bar.find('.link-hint')).toBeNull();
  });
});

describe('Favoriten-Karte', () => {
  it('zeigt eigene Auswahl und feste Anzahl, sonst die der Hauptkarte', async () => {
    const titles = (view: Awaited<ReturnType<typeof favorites>>) =>
      view.all('.favorite-title').map(text);
    await main();
    const all = titles(await favorites());
    expect(all).toHaveLength(8);
    expect(titles(await favorites({ quick_access_count: 3 }))).toEqual(all.slice(0, 3));
    const ids = FAVORITE_FOLDERS.flatMap((folder) =>
      folder.items.map((item) => item.media_content_id),
    );
    const own = await favorites({ quick_access_favorites: [ids[2]!, ids[0]!] });
    expect(titles(own)).toEqual([all[2], all[0]]);
  });

  it('erklärt, warum ein Raum ohne Sonos keine Favoriten hat', async () => {
    const hass = applyScenario(createMockHass(), 'foreign');
    await main({}, hass);
    const bar = await rooms({}, hass);
    const tiles = await favorites({}, hass);
    await bar.pick('Bad');
    expect(tiles.all('.favorite')).toHaveLength(0);
    expect(text(tiles.find('.message'))).toContain('kein Sonos-Lautsprecher');
  });

  it('spielt ohne Partner im ersten spielenden Raum und nennt ihn', async () => {
    const hass = withState(createMockHass(), LIVING, { state: 'idle' });
    const tiles = await favorites({}, hass);
    expect(tiles.find('.favorite')!.getAttribute('aria-label')).toMatch(/ in .+ abspielen/);
  });
});

describe('Hauptkarte neben Begleitkarten', () => {
  const doubled = '.sidebar, .rooms-button, .tabs, .favorite';

  it.each(['full', 'medium', 'mini'] as const)('zeigt nichts doppelt (%s)', async (layout) => {
    const card = await main({ layout, ...(layout === 'full' && { show_quick_access: true }) });
    expect(card.all(doubled).length).toBeGreaterThan(0);
    const bar = await rooms();
    const tiles = await favorites();
    expect(card.all(doubled)).toHaveLength(0);
    // Gruppieren bietet jetzt die Raum-Karte an.
    expect(card.all('.group-button')).toHaveLength(0);
    expect(bar.find('.group-chip')).not.toBeNull();
    bar.card.remove();
    tiles.card.remove();
    await settle();
    expect(card.all(doubled).length).toBeGreaterThan(0);
  });

  it('behält auf ausdrücklichen Wunsch beides', async () => {
    const card = await main({ show_rooms: true, show_favorites: true });
    await rooms();
    await favorites();
    expect(card.find('.rooms-button')).not.toBeNull();
    expect(card.all('.favorite').length).toBeGreaterThan(0);
  });

  it('blendet auch ohne Begleitkarte aus, was abgeschaltet ist', async () => {
    const card = await main({ show_room_select: false, show_favorites: false });
    expect(card.all(doubled)).toHaveLength(0);
    const full = await main({ layout: 'full', show_quick_access: true, show_favorites: false });
    expect(full.all('.tabs, .favorite')).toHaveLength(0);
  });
});

describe('Namen unter Favoriten', () => {
  it('zeigt Namen nur mit show_names, in der Favoriten-Karte und im Schnellzugriff', async () => {
    const plain = await favorites();
    expect(plain.all('.favorite-caption')).toHaveLength(0);
    // Den Namen ohne Bild trägt jede kleine Kachel bereit, sichtbar macht ihn styles.ts.
    expect(plain.all('.favorite-label').length).toBe(plain.all('.favorite').length);
    const named = await favorites({ show_names: true, link: 'andere' });
    const captions = named.all('.favorite-caption');
    expect(captions.length).toBe(named.all('.favorite').length);
    expect(captions.map(text)).toEqual(named.all('.favorite-title').map(text));
    expect(captions[0]!.getAttribute('aria-hidden')).toBe('true');
    const card = await main({ show_names: true, link: 'dritte' });
    expect(card.all('.medium-favorites .favorite-caption').length).toBeGreaterThan(0);
  });

  // Fehler 22.12.: In der Reihe machte ein langer Name die Kachel so breit wie den Namen, das Bild wurde riesig.
  it('lässt lange Namen die Kachel in der Reihe nicht verbreitern', () => {
    const rule = (selector: string) =>
      new RegExp(`${selector.replace(/[.>]/g, (char) => `\\${char}`)}\\s*\\{([^}]*)\\}`).exec(
        styles.cssText,
      )?.[1] ?? '';
    expect(rule('.favorite-grid.swipe > li')).toMatch(/min-width:\s*0/);
    const caption = rule('.favorite-caption');
    expect(caption).toMatch(/overflow:\s*hidden/);
    expect(caption).toMatch(/max-width:\s*100%/);
    expect(rule('.marquee')).toMatch(/white-space:\s*nowrap/);
  });

  it('übernimmt show_names von der Hauptkarte', async () => {
    await main({ show_names: true });
    const tiles = await favorites();
    expect(tiles.all('.favorite.named').length).toBeGreaterThan(0);
    expect(() =>
      parseConfig({ type: 'custom:zonata-favorites-card', show_names: 1 } as never),
    ).toThrow('show_names');
  });

  it('speichert show_names im Editor nur, wenn es an ist', () => {
    const base: CardConfig = { type: 'custom:zonata-favorites-card' };
    expect(toForm(base)).toMatchObject({ show_names: false });
    expect(applyForm(base, { ...toForm(base), show_names: true })).toEqual({
      ...base,
      show_names: true,
    });
  });
});

describe('Zugeklappte Raum-Liste', () => {
  const list = (config: Partial<CardConfig> = {}) => rooms({ style: 'list', ...config });

  it('zeigt eine Zeile mit gewähltem Raum, Zustand und „x aktiv“', async () => {
    await main();
    const bar = await list();
    expect(bar.find('.rooms')).toBeNull();
    const row = bar.find('.room-current')!;
    expect(row.getAttribute('aria-expanded')).toBe('false');
    expect(text(row.querySelector('.marquee'))).toBe('Wohnzimmer + Küche');
    expect(text(row.querySelector('.line'))).toBe('Spielt · 2 aktiv');
    expect((bar.card as ZonataRoomsCard).getGridOptions()).toEqual({
      columns: 12,
      rows: 1,
      min_columns: 6,
      min_rows: 1,
    });
  });

  it('klappt auf, wählt einen Raum und klappt wieder zu', async () => {
    const card = await main();
    const bar = await list({ show_pause_all: true });
    bar.find('.room-current')!.click();
    await settle();
    expect(bar.find('.room-current')!.getAttribute('aria-expanded')).toBe('true');
    const popover = bar.find('.rooms-popover')!;
    expect(popover.querySelector('.group-button')).not.toBeNull();
    expect(text(popover)).toContain('Alle Räume pausieren');
    await bar.pick('Büro');
    expect(card.room()).toBe('Büro');
    expect(bar.find('.rooms-popover')).toBeNull();
    expect(bar.card.shadowRoot!.activeElement).toBe(bar.find('.room-current'));
    expect(text(bar.find('.room-current .marquee'))).toBe('Büro');
  });

  it('klappt mit Escape zu', async () => {
    await main();
    const bar = await list();
    bar.find('.room-current')!.click();
    await settle();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle();
    expect(bar.find('.rooms-popover')).toBeNull();
  });

  it('öffnet aus der aufgeklappten Liste „Räume gruppieren“', async () => {
    await main();
    const bar = await list();
    bar.find('.room-current')!.click();
    await settle();
    bar.find('.rooms-popover .group-button')!.click();
    await settle();
    expect(bar.find('.rooms-popover')).toBeNull();
    expect(text(bar.find('#dialog-title'))).toBe('Räume gruppieren');
  });

  it('bleibt mit collapsed: false immer offen', async () => {
    const bar = await list({ collapsed: false });
    expect(bar.find('.room-current')).toBeNull();
    expect(bar.all('.rooms .room').length).toBeGreaterThan(0);
    expect(() =>
      parseConfig({ type: 'custom:zonata-rooms-card', collapsed: 'ja' } as never),
    ).toThrow('collapsed');
  });
});

describe('Gruppieren über die Raum-Karte', () => {
  const subtitle = (view: Awaited<ReturnType<typeof rooms>>) =>
    text(view.find('#dialog-title + p'));

  it('öffnet das Fenster über das Symbol am Ende der Leiste', async () => {
    await main();
    const bar = await rooms();
    bar.find('.group-chip')!.click();
    await settle();
    expect(text(bar.find('#dialog-title'))).toBe('Räume gruppieren');
    expect(subtitle(bar)).toContain('Wohnzimmer');
  });

  it('nimmt nach langem Drücken diesen Raum als Hauptraum und wählt ihn nicht', async () => {
    const card = await main();
    const bar = await rooms();
    const chip = bar.all('.chip[aria-current]').find((button) => text(button)?.includes('Büro'))!;
    expect(chip.getAttribute('aria-describedby')).toBe('chip-group-hint');
    expect(text(bar.find('#chip-group-hint'))).toContain('Umschalt+F10');
    chip.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 5, clientY: 5 }));
    await vi.advanceTimersByTimeAsync(400);
    expect(bar.find('#dialog-title')).toBeNull();
    await vi.advanceTimersByTimeAsync(200);
    await settle();
    expect(subtitle(bar)).toContain('Büro');
    chip.dispatchEvent(new PointerEvent('pointerup'));
    chip.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
    await settle();
    expect(card.room()).toBe('Wohnzimmer + Küche');
  });

  it('bricht langes Drücken beim Wischen ab', async () => {
    await main();
    const bar = await rooms();
    const chip = bar.all('.chip[aria-current]')[1]!;
    chip.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 5, clientY: 5 }));
    chip.dispatchEvent(new PointerEvent('pointermove', { clientX: 40, clientY: 5 }));
    await vi.advanceTimersByTimeAsync(800);
    await settle();
    expect(bar.find('#dialog-title')).toBeNull();
  });

  it.each([
    ['Kontextmenü-Taste', { key: 'ContextMenu' }],
    ['Umschalt+F10', { key: 'F10', shiftKey: true }],
  ])('öffnet das Fenster mit der Tastatur (%s)', async (_name, init) => {
    const card = await main();
    const bar = await rooms();
    const chip = bar.all('.chip[aria-current]').find((button) => text(button)?.includes('Büro'))!;
    chip.dispatchEvent(new KeyboardEvent('keydown', { ...init, bubbles: true }));
    await settle();
    expect(subtitle(bar)).toContain('Büro');
    // Ein Klick per Tastatur wählt danach wie gewohnt.
    bar.card.shadowRoot!.querySelector('dialog')!.close();
    chip.dispatchEvent(new MouseEvent('click', { detail: 0, bubbles: true }));
    await settle();
    expect(card.room()).toBe('Büro');
  });

  it('bietet Gruppieren nur verbunden oder auf Wunsch an', async () => {
    expect((await rooms({ link: undefined })).find('.group-chip')).toBeNull();
    expect((await rooms({ link: undefined, show_group: true })).find('.group-chip')).not.toBeNull();
    expect((await rooms({ show_group: false })).find('.group-chip')).toBeNull();
    expect((await rooms({ style: 'list', collapsed: false })).find('.group-button')).not.toBeNull();
  });

  it('lässt der Hauptkarte das Symbol, wenn die Raum-Karte nicht gruppiert oder show_group: true', async () => {
    const card = await main();
    await rooms({ show_group: false });
    expect(card.find('.group-button')).not.toBeNull();
    document.body.replaceChildren();
    resetLinks();
    const kept = await main({ show_group: true });
    await rooms();
    expect(kept.find('.group-button')).not.toBeNull();
  });
});

describe('Editor der Begleitkarten', () => {
  it('schlägt die Verbindung einer Hauptkarte auf der Seite vor', async () => {
    expect(ZonataRoomsCard.getStubConfig()).toEqual({});
    await main();
    expect(ZonataRoomsCard.getStubConfig()).toEqual({ link: 'handy' });
    expect(ZonataFavoritesCard.getStubConfig()).toEqual({ link: 'handy' });
    for (const card of [ZonataRoomsCard, ZonataFavoritesCard]) {
      expect(card.getConfigElement()).toBeInstanceOf(ZonataCardEditor);
    }
  });

  it('speichert nur Abweichungen vom Standard', () => {
    const base: CardConfig = { type: 'custom:zonata-rooms-card', link: 'handy' };
    const change = (config: CardConfig, value: Record<string, unknown>) =>
      applyForm(config, { ...toForm(config), ...value });
    expect(toForm(base)).toMatchObject({
      style: 'chips',
      show_group: true,
      show_pause_all: false,
    });
    expect(toForm({ type: base.type })).toMatchObject({ show_group: false });
    const list = change(base, { style: 'list', show_group: false })!;
    expect(list).toEqual({ ...base, style: 'list', show_group: false });
    expect(change(list, { style: 'chips', show_group: true })).toEqual(base);
    expect(change(base, { link: ' ' })).toEqual({ type: base.type });
  });

  it('behält das Gruppieren-Symbol der Hauptkarte über einen eigenen Schalter', () => {
    const base: CardConfig = { type: 'custom:zonata-card', link: 'handy' };
    const change = (config: CardConfig, value: Record<string, unknown>) =>
      applyForm(config, { ...toForm(config), ...value });
    expect(toForm(base)).toMatchObject({ show_group: true, keep_group: false });
    const kept = change(base, { keep_group: true })!;
    expect(kept).toEqual({ ...base, show_group: true });
    expect(toForm(kept)).toMatchObject({ show_group: true, keep_group: true });
    expect(change(kept, { keep_group: false })).toEqual(base);
    expect(change(kept, { show_group: false })).toEqual({ ...base, show_group: false });
    const fields = (data: Record<string, unknown>) =>
      groupSchema('areas', data, translator(undefined), 'main').map((field) => field.name);
    expect(fields(toForm(base))).toContain('keep_group');
    expect(fields(toForm({ ...base, show_group: false }))).not.toContain('keep_group');
    expect(translator(undefined)('ed_keep_group')).toBe(
      'Keep the group button, even with a linked room card',
    );
  });
});
