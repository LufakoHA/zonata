import { afterEach, describe, expect, it, vi } from 'vitest';
import { browseFavorites, createMockHass, FAVORITE_FOLDERS } from '../dev/mock-hass';
import { loadFavorites } from '../src/data/favorites';
import type { HomeAssistant } from '../src/types';
import { mountCard } from './helpers';

const LIVING = 'media_player.wohnzimmer';
const BATH = 'media_player.bad';
const TERRACE = 'media_player.terrasse';
const XSS = '<img src=x onerror=alert(1)>';

type Message = { type: string } & Record<string, unknown>;

/** `hass` mit eigenem Medienbrowser. Standard: die Favoriten der Vorschau. */
function hassWith(browse: (message: Message) => unknown = browseFavorites) {
  const callWS = vi.fn((message: Message) => Promise.resolve().then(() => browse(message)));
  const hass: HomeAssistant = { ...createMockHass(), callWS: callWS as HomeAssistant['callWS'] };
  return { hass, callWS };
}

/** Wartet, bis die Favoriten geladen und gezeichnet sind. */
async function settle(card: HTMLElement & { updateComplete: Promise<boolean> }) {
  for (let round = 0; round < 5; round++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await card.updateComplete;
  }
}

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('Favoriten laden', () => {
  it('fragt erst die Ordner, dann deren Inhalt und behält die Art', async () => {
    const { hass, callWS } = hassWith();
    const favorites = await loadFavorites(hass, LIVING);
    expect(callWS.mock.calls[0]![0]).toEqual({
      type: 'media_player/browse_media',
      entity_id: LIVING,
      media_content_type: 'favorites',
      media_content_id: '',
    });
    expect(callWS.mock.calls[1]![0]).toMatchObject({
      media_content_type: 'favorites_folder',
      media_content_id: FAVORITE_FOLDERS[0]!.id,
    });
    expect(favorites).toHaveLength(8);
    expect(favorites[0]).toMatchObject({ title: 'Ruhiger Abend', kind: 'Playlists' });
    expect(favorites.find((entry) => entry.title === 'Stadtfunk Jazz')!.thumbnail).toBeUndefined();
  });

  it('übergeht Einträge, die sich nicht abspielen lassen', async () => {
    const { hass } = hassWith((message) =>
      message['media_content_type'] === 'favorites'
        ? {
            children: [
              { title: 'Direkt', media_content_type: 'favorite_item_id', media_content_id: 'FV:1' },
              { title: 'Ordner', media_content_type: 'favorites_folder', media_content_id: 'a' },
            ],
          }
        : {
            children: [
              {
                title: 'Gesperrt',
                media_content_type: 'favorite_item_id',
                media_content_id: 'FV:2',
                can_play: false,
              },
              { title: '', media_content_type: 'favorite_item_id', media_content_id: 'FV:3' },
              {
                title: 'Unterordner',
                media_content_type: 'favorites_folder',
                media_content_id: 'b',
              },
              { title: 'Gut', media_content_type: 'favorite_item_id', media_content_id: 'FV:4' },
            ],
          },
    );
    const favorites = await loadFavorites(hass, LIVING);
    expect(favorites.map((entry) => `${entry.title}/${entry.kind}`)).toEqual([
      'Direkt/',
      'Gut/Ordner',
    ]);
  });

  it('zeigt die übrigen Ordner, wenn einer nicht lädt, und meldet einen Fehler, wenn alle scheitern', async () => {
    const partly = hassWith((message) => {
      if (message['media_content_id'] === FAVORITE_FOLDERS[1]!.id) throw new Error('weg');
      return browseFavorites(message);
    });
    expect(await loadFavorites(partly.hass, LIVING)).toHaveLength(5);

    const none = hassWith((message) => {
      if (message['media_content_type'] === 'favorites_folder') throw new Error('weg');
      return browseFavorites(message);
    });
    await expect(loadFavorites(none.hass, LIVING)).rejects.toThrow('weg');
  });
});

describe('Reiter und Schnellzugriff', () => {
  it('zeigt höchstens sechs Kacheln im Schnellzugriff und alle im Reiter', async () => {
    const { hass } = hassWith();
    const view = await mountCard(hass, { entities: [LIVING, BATH], show_quick_access: true });
    await settle(view.card);
    expect(view.all('.quick-favorites .favorite')).toHaveLength(6);
    expect(view.text('#tab-player')).toBe('Wiedergabe');

    await view.click('.quick-favorites .link');
    await settle(view.card);
    expect(view.find('#tab-favorites')!.getAttribute('aria-selected')).toBe('true');
    expect(view.find('[role="tabpanel"]')!.id).toBe('panel-favorites');
    expect(view.all('.favorites .favorite')).toHaveLength(8);
    // Die Wiedergabe bleibt unsichtbar und unbedienbar stehen, damit die Karte ihre Höhe behält.
    expect(view.find('.view .now')).not.toBeNull();
    expect(view.find('.view')!.hasAttribute('inert')).toBe(true);
    expect(view.text('.favorites > .muted')).toContain('Wohnzimmer + Küche');
  });

  it('wechselt die Reiter mit den Pfeiltasten', async () => {
    const { hass } = hassWith();
    const view = await mountCard(hass, { entities: [LIVING] });
    view.find('.tabs')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await view.card.updateComplete;
    expect(view.find('#tab-favorites')!.getAttribute('tabindex')).toBe('0');
    expect(view.find('#tab-player')!.getAttribute('tabindex')).toBe('-1');
  });

  it('markiert den laufenden Favoriten mit Text, nicht nur mit Farbe', async () => {
    const { hass } = hassWith();
    const view = await mountCard(hass, { entities: [LIVING], show_quick_access: true });
    await settle(view.card);
    const playing = view.all('.favorite.playing');
    expect(playing).toHaveLength(1);
    expect(playing[0]!.textContent).toContain('Ruhiger Abend');
    expect(playing[0]!.textContent).toContain('Läuft');
    expect(playing[0]!.getAttribute('aria-label')).toBe(
      'Ruhiger Abend (Playlists) in Wohnzimmer + Küche abspielen, Läuft',
    );
  });
});

describe('Favorit abspielen', () => {
  it('spielt im Koordinator der Gruppe und bestätigt erst, wenn HA die Wiedergabe meldet', async () => {
    const { hass } = hassWith();
    const view = await mountCard(hass, { entities: [LIVING], show_quick_access: true });
    await settle(view.card);
    const tile = view
      .all('.quick-favorites .favorite')
      .find((el) => el.textContent?.includes('Laufrunde'))!;
    tile.click();
    await view.card.updateComplete;
    expect(view.calls()).toEqual([
      [
        'media_player.play_media',
        LIVING,
        { media_content_type: 'favorite_item_id', media_content_id: expect.stringMatching(/^FV:/) },
      ],
    ]);
    expect(view.text('.toast')).toBeUndefined();
    await settle(view.card);
    expect(view.all('.favorite:disabled').length).toBeGreaterThan(0);

    await view.change(LIVING, { attributes: { media_playlist: 'Laufrunde' } });
    await settle(view.card);
    expect(view.text('.toast')).toBe('„Laufrunde“ läuft in Wohnzimmer + Küche.');
    expect(view.all('.favorite:disabled')).toHaveLength(0);
  });

  it('meldet einen abgelehnten Aufruf und gibt die Kacheln wieder frei', async () => {
    const { hass } = hassWith();
    const view = await mountCard(hass, { entities: [LIVING], show_quick_access: true });
    view.callService.mockRejectedValueOnce({ message: 'UPnP Error 800' });
    await settle(view.card);
    view.find<HTMLButtonElement>('.quick-favorites .favorite')!.click();
    await settle(view.card);
    expect(view.text('.toast')).toContain('UPnP Error 800');
    expect(view.all('.favorite:disabled')).toHaveLength(0);
  });

  it('sperrt die Kacheln, wenn der Raum nicht erreichbar ist, und lädt über einen anderen', async () => {
    const { hass, callWS } = hassWith();
    const view = await mountCard(hass, { entities: [TERRACE, BATH] });
    view
      .all('.room')
      .find((room) => room.textContent?.includes('Terrasse'))!
      .click();
    await view.click('#tab-favorites');
    await settle(view.card);
    expect(callWS.mock.calls[0]![0]['entity_id']).toBe(BATH);
    expect(view.text('.favorites > .muted')).toBe('Terrasse ist nicht erreichbar.');
    const tiles = view.all('.favorites .favorite') as HTMLButtonElement[];
    expect(tiles.length).toBe(8);
    expect(tiles.every((tile) => tile.disabled)).toBe(true);
  });
});

describe('Leere Liste, Fehler und Bilder', () => {
  it('zeigt einen Hinweis bei leerer Liste und lässt den Schnellzugriff weg', async () => {
    const { hass } = hassWith((message) => ({
      ...(browseFavorites(message) as object),
      children: [],
    }));
    const view = await mountCard(hass, { entities: [LIVING], show_quick_access: true });
    await settle(view.card);
    expect(view.find('.quick-favorites')).toBeNull();
    await view.click('#tab-favorites');
    await settle(view.card);
    expect(view.text('.favorites-notice p')).toBe(
      'Keine Sonos-Favoriten vorhanden. Favoriten legst du in der Sonos-App an.',
    );
  });

  it('zeigt einen Ladefehler mit „Erneut laden“', async () => {
    let fail = true;
    const { hass, callWS } = hassWith((message) => {
      if (fail) throw { code: 'browse_media_failed', message: 'weg' };
      return browseFavorites(message);
    });
    const view = await mountCard(hass, { entities: [LIVING] });
    await view.click('#tab-favorites');
    await settle(view.card);
    expect(view.text('.favorites-notice p')).toBe('Die Favoriten konnten nicht geladen werden.');
    fail = false;
    const calls = callWS.mock.calls.length;
    await view.click('.favorites-notice button');
    await settle(view.card);
    expect(callWS.mock.calls.length).toBeGreaterThan(calls);
    expect(view.all('.favorites .favorite')).toHaveLength(8);
  });

  it('zeigt Bilder nur mit sicherer Adresse und gar keine, wenn abgeschaltet', async () => {
    const thumbnails = [
      'https://bilder.example/a.jpg',
      '/api/bild/b.jpg',
      'javascript:alert(1)',
      'data:image/png;base64,AAAA',
    ];
    const { hass } = hassWith((message) =>
      message['media_content_type'] === 'favorites'
        ? {
            children: [
              { title: 'Ordner', media_content_type: 'favorites_folder', media_content_id: 'a' },
            ],
          }
        : {
            children: thumbnails.map((thumbnail, index) => ({
              title: `Eintrag ${index}`,
              media_content_type: 'favorite_item_id',
              media_content_id: `FV:${index}`,
              thumbnail,
            })),
          },
    );
    const view = await mountCard(hass, { entities: [LIVING], show_quick_access: true });
    await settle(view.card);
    const sources = view
      .all('.quick-favorites .favorite-art img')
      .map((img) => img.getAttribute('src'));
    expect(sources).toEqual([
      'https://bilder.example/a.jpg',
      'http://ha.example:8123/api/bild/b.jpg',
    ]);
    expect(view.all('.quick-favorites .favorite-art .no-cover')).toHaveLength(2);

    const off = await mountCard(hass, {
      entities: [LIVING],
      show_favorite_images: false,
      show_quick_access: true,
    });
    await settle(off.card);
    expect(off.all('.quick-favorites .favorite-art img')).toHaveLength(0);
    expect(off.all('.quick-favorites .favorite-art .no-cover')).toHaveLength(4);
  });

  it('stellt fremde Namen nur als Text dar', async () => {
    const { hass } = hassWith((message) =>
      message['media_content_type'] === 'favorites'
        ? {
            children: [
              { title: XSS, media_content_type: 'favorites_folder', media_content_id: 'a' },
            ],
          }
        : {
            children: [
              { title: XSS, media_content_type: 'favorite_item_id', media_content_id: 'FV:1' },
            ],
          },
    );
    const view = await mountCard(hass, { entities: [LIVING], show_quick_access: true });
    await settle(view.card);
    expect(view.text('.quick-favorites .favorite-title')).toBe(XSS);
    expect(view.all('.favorite-text img')).toHaveLength(0);
  });
});
