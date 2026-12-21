import { afterEach, describe, expect, it } from 'vitest';
import { createMockHass, FAVORITE_FOLDERS, withState } from '../dev/mock-hass';
import '../dev/mock-form';
import type { MockHaForm } from '../dev/mock-form';
import { parseConfig } from '../src/config';
import type { ZonataCardEditor } from '../src/editor/editor';
import { applyForm, moveFavorite, toForm, toggleFavorite } from '../src/editor/model';
import { GROUPS, groupSchema, type FormField } from '../src/editor/schema';
import { translator } from '../src/localize';
import type { CardConfig, HomeAssistant } from '../src/types';
import '../src/zonata-card';
import { mountCard } from './helpers';

const LIVING = 'media_player.wohnzimmer';
const BATH = 'media_player.bad';
const IDS = FAVORITE_FOLDERS.flatMap((folder) => folder.items.map((item) => item.media_content_id));
const base = (extra: Partial<CardConfig> = {}): CardConfig => ({
  type: 'custom:zonata-card',
  entities: [LIVING, BATH],
  ...extra,
});
/** Ändert ein Feld so, wie `ha-form` es meldet: mit allen Werten des Formulars. */
const change = (config: CardConfig, field: string, value: unknown) =>
  applyForm(config, { ...toForm(config), [field]: value });

async function settle(element: HTMLElement & { updateComplete: Promise<boolean> }) {
  for (let round = 0; round < 6; round++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await element.updateComplete;
  }
}

async function mountEditor(config: CardConfig, hass: HomeAssistant = createMockHass()) {
  const editor = document.createElement('zonata-card-editor') as ZonataCardEditor;
  editor.setConfig(config);
  editor.hass = hass;
  const saved: CardConfig[] = [];
  editor.addEventListener('config-changed', (event) => {
    const next = (event as CustomEvent<{ config: CardConfig }>).detail.config;
    saved.push(next);
    // Home Assistant reicht die gespeicherte Konfiguration zurück.
    editor.setConfig(next);
  });
  document.body.append(editor);
  await settle(editor);
  const root = editor.shadowRoot!;
  const open = async (group: string) => {
    const details = root.querySelector<HTMLDetailsElement>(`[data-group="${group}"]`)!;
    details.open = true;
    details.dispatchEvent(new Event('toggle'));
    await settle(editor);
    return details;
  };
  return { editor, root, saved, open };
}

afterEach(() => document.body.replaceChildren());

describe('Neue Einstellungen prüfen', () => {
  it('weist unpassende Werte mit verständlicher Meldung ab', () => {
    const invalid: [Record<string, unknown>, string][] = [
      [{ quick_access_count: 0 }, '"quick_access_count" must be a whole number from 1 to 24'],
      [{ quick_access_favorites: ['', 1] }, '"quick_access_favorites" must be a list'],
      [{ sound_controls: ['balance'] }, '"sound_controls" must be a list of: bass'],
      [{ names: { [LIVING]: 5 } }, '"names" must list one text per media player'],
      [{ colors: { accent: 'red;} *{display:none' } }, '"colors": "accent" must look like'],
      [{ colors: { rand: '#ffffff' } }, '"colors" only knows: accent'],
      [{ show_rooms: 'nein' }, '"show_rooms" must be true or false'],
    ];
    for (const [extra, message] of invalid) {
      expect(() => parseConfig(base(extra))).toThrow(message);
    }
  });
});

describe('Formular und Konfiguration', () => {
  const full = base({
    title: 'Musik',
    names: { [LIVING]: 'Stube' },
    show_rooms: false,
    sound_controls: ['bass', 'loudness'],
    sleep_timer_minutes: [7, 25],
    layout: 'auto',
    layout_breakpoint: 500,
    max_height: 640,
    show_quick_access: true,
    quick_access_style: 'row',
    quick_access_favorites: [IDS[2]!, IDS[0]!],
    quick_access_count: 5,
    colors: { accent: '#ff8800' },
    // Von anderen Werkzeugen, die Karte kennt es nicht.
    card_mod: { style: 'x' },
    grid_options: { rows: 8 },
  } as Partial<CardConfig>);

  it('verliert nichts, wenn der Editor nur zeigt oder ein Feld ändert', () => {
    expect(applyForm(full, toForm(full))).toEqual(full);
    expect(change(full, 'title', 'Haus')).toEqual({ ...full, title: 'Haus' });
    expect(change(full, 'show_model', false)).toEqual({ ...full, show_model: false });
  });

  it('entfernt Schlüssel, die wieder dem Standard entsprechen', () => {
    const { show_rooms, ...rest } = full;
    expect(show_rooms).toBe(false);
    expect(change(full, 'show_rooms', true)).toEqual(rest);
    expect(change(base({ title: 'x' }), 'title', '')).toEqual(base());
    expect(change(base({ show_quick_access: true }), 'quick_show', 'auto')).toEqual(base());
  });

  it.each([
    ['entities', [BATH], { entities: [BATH] }],
    [`name:${BATH}`, ' Badezimmer ', { names: { [BATH]: 'Badezimmer' } }],
    ['show_group', false, { show_group: false }],
    ['sound_controls', ['night_mode', 'bass'], { sound_controls: ['bass', 'night_mode'] }],
    ['sleep_timer_minutes', ['90', '5'], { sleep_timer_minutes: [5, 90] }],
    ['layout', 'mini', { layout: 'mini' }],
    ['layout_breakpoint', 480, { layout_breakpoint: 480 }],
    ['height_mode', 'fixed', { height: 560 }],
    ['height_mode', 'max', { max_height: 560 }],
    ['quick_show', 'off', { show_quick_access: false }],
    ['quick_access_style', 'row', { quick_access_style: 'row' }],
    ['quick_access_count', 3, { quick_access_count: 3 }],
  ])('überträgt „%s“', (field, value, expected) => {
    expect(change(base(), field, value)).toEqual(base(expected as Partial<CardConfig>));
  });

  it('überträgt eigene Farben und beginnt mit der Farbe des Themes', () => {
    const theme = { accent: '#0088ff' };
    const config = base();
    const on = applyForm(config, { ...toForm(config, theme), 'custom:accent': true }, theme)!;
    expect(on.colors).toEqual({ accent: '#0088ff' });
    const red = change(on, 'color:accent', [255, 0, 16])!;
    expect(red.colors).toEqual({ accent: '#ff0010' });
    expect(change(red, 'custom:accent', false)).toEqual(config);
  });

  it('nimmt eine geleerte Auswahl als Standard', () => {
    const shown = base({ show_quick_access: true });
    expect(change(shown, 'quick_show', undefined)).toEqual(base());
    expect(change(base({ height: 700 }), 'height_mode', undefined)).toEqual(base());
    expect(change(base({ layout: 'mini' }), 'layout', undefined)).toEqual(base());
  });

  it('wechselt zwischen fester und höchster Höhe und wartet auf eine gültige Zahl', () => {
    const fixed = base({ height: 700 });
    expect(change(fixed, 'height_mode', 'max')).toEqual(base({ max_height: 700 }));
    expect(change(fixed, 'height_px', 5)).toBeUndefined();
    expect(change(fixed, 'height_px', 520)).toEqual(base({ height: 520 }));
  });

  it('hat für jedes Feld eine Beschriftung in beiden Sprachen', () => {
    const data = { ...toForm(full), height_mode: 'max', 'custom:text': true };
    const names = (fields: FormField[]): string[] =>
      fields.flatMap((field) => (field.schema ? names(field.schema) : [field.name]));
    for (const language of ['de', 'en']) {
      const t = translator({ language } as HomeAssistant);
      const fields = GROUPS.flatMap((group) => groupSchema(group, data, [LIVING], t));
      const all = names(fields);
      expect(new Set(all).size).toBe(all.length);
      expect(JSON.stringify(fields)).not.toContain('undefined');
      for (const name of all.filter((entry) => !entry.includes(':'))) {
        expect(t(`ed_${name}` as Parameters<typeof t>[0]), name).toBeTruthy();
      }
    }
  });
});

describe('Favoriten auswählen', () => {
  it('hängt an, entfernt und verschiebt', () => {
    expect(toggleFavorite(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleFavorite(['a', 'b'], 'a')).toEqual(['b']);
    expect(moveFavorite(['a', 'b', 'c'], 'c', -1)).toEqual(['a', 'c', 'b']);
    expect(moveFavorite(['a', 'b'], 'a', -1)).toEqual(['a', 'b']);
  });

  it('speichert Kennungen in der gewählten Reihenfolge', async () => {
    const { root, saved, open, editor } = await mountEditor(base());
    await open('favorites');
    const row = (id: string) => root.querySelector<HTMLElement>(`li[data-id="${id}"]`)!;
    for (const id of [IDS[4]!, IDS[1]!]) {
      row(id).querySelector<HTMLInputElement>('input')!.click();
      await settle(editor);
    }
    expect(saved.at(-1)!.quick_access_favorites).toEqual([IDS[4], IDS[1]]);
    row(IDS[1]!).querySelector<HTMLButtonElement>('.up')!.click();
    await settle(editor);
    expect(saved.at(-1)!.quick_access_favorites).toEqual([IDS[1], IDS[4]]);
    // Oben angekommen ist „nach oben“ gesperrt, der Fokus geht auf „nach unten“.
    expect(root.activeElement).toBe(row(IDS[1]!).querySelector('.down'));
    expect(root.querySelector('.sr-only')!.textContent).toBe('Position 1 von 2');
    root.querySelector<HTMLButtonElement>('.reset')!.click();
    expect(saved.at(-1)).toEqual(base());
  });

  it('behält die Auswahl, wenn sich keine Favoriten laden lassen', async () => {
    const offline = [LIVING, BATH].reduce(
      (hass, id) => withState(hass, id, { state: 'unavailable' }),
      createMockHass(),
    );
    const config = base({ quick_access_favorites: [IDS[3]!] });
    const { root, open, saved } = await mountEditor(config, offline);
    const group = await open('favorites');
    expect(group.textContent).toContain('erreichbaren Sonos-Lautsprecher');
    expect(root.querySelectorAll('li')).toHaveLength(1);
    expect(saved).toHaveLength(0);
  });

  it('bestimmt die Kacheln der Karte; was es nicht mehr gibt, fällt still weg', async () => {
    const chosen = [IDS[6]!, 'FV:2/weg', IDS[0]!];
    const tiles = async (extra: Partial<CardConfig>) => {
      const view = await mountCard(createMockHass(), { entities: [LIVING], ...extra });
      await settle(view.card);
      return view.all('.favorite.quick').map((tile) => tile.textContent!.trim().split(/\s{2,}/)[0]);
    };
    const all = await tiles({ show_quick_access: true, quick_access_count: 8 });
    expect(all).toHaveLength(8);
    expect(await tiles({ show_quick_access: true, quick_access_favorites: chosen })).toEqual([
      all[6],
      all[0],
    ]);
    expect(await tiles({ layout: 'medium', quick_access_favorites: chosen })).toHaveLength(2);
    expect(await tiles({ layout: 'medium', quick_access_count: 2 })).toEqual(all.slice(0, 2));
    expect(await tiles({ layout: 'medium' })).toHaveLength(4);
  });
});

describe('Editor im Ganzen', () => {
  it('meldet Änderungen aus dem Formular und fasst sonst nichts an', async () => {
    const { root, saved } = await mountEditor(base({ title: 'Musik' }));
    const form = root.querySelector<MockHaForm>('ha-form')!;
    form.emit(`name:${LIVING}`, 'Stube');
    expect(saved).toEqual([base({ title: 'Musik', names: { [LIVING]: 'Stube' } })]);
  });

  it('zeigt jede Gruppe, auch die Farben im Raster ohne Namen', async () => {
    const { open } = await mountEditor(base({ colors: { accent: '#ff8800' } }));
    for (const group of GROUPS) {
      const fields = (await open(group)).querySelectorAll('ha-form label');
      expect(fields.length, group).toBeGreaterThan(0);
    }
    expect((await open('colors')).querySelectorAll('ha-form label')).toHaveLength(7);
  });

  it('lehnt eine ungültige Konfiguration ab, damit Home Assistant das YAML zeigt', () => {
    const editor = document.createElement('zonata-card-editor') as ZonataCardEditor;
    expect(() => editor.setConfig(base({ layout: 'klein' } as never))).toThrow('"layout"');
  });

  it('ist über die Karte erreichbar', async () => {
    const { ZonataCard } = await import('../src/zonata-card');
    expect(ZonataCard.getConfigElement().localName).toBe('zonata-card-editor');
  });
});

describe('Wirkung in der Karte', () => {
  it('zeigt eigene Namen überall', async () => {
    const view = await mountCard(createMockHass(), {
      entities: [LIVING],
      names: { [LIVING]: '<b>Stube</b>' },
    });
    expect(view.text('.player-head h2')).toBe('<b>Stube</b> + Küche');
    expect(view.text('.room-name')).toContain('<b>Stube</b>');
  });

  it('blendet Bereiche aus', async () => {
    const view = await mountCard(createMockHass(), {
      entities: [LIVING, BATH],
      show_rooms: false,
      show_favorites: false,
      show_group: false,
      show_sound: false,
      show_sleep_timer: false,
    });
    expect(view.find('.sidebar')).toBeNull();
    expect(view.find('.tabs')).toBeNull();
    expect(view.all('.head-actions button')).toHaveLength(0);
    const compact = await mountCard(createMockHass(), {
      entities: [LIVING],
      layout: 'medium',
      show_rooms: false,
    });
    expect(compact.find('.rooms-button')).toBeNull();
  });

  it('zeigt nur die gewählten Klangeinstellungen', async () => {
    const view = await mountCard(createMockHass(), {
      entities: [LIVING],
      sound_controls: ['bass'],
    });
    await view.click('.sound-button');
    expect(view.all('.sound .slider')).toHaveLength(2);
    expect(view.all('.eq-switch')).toHaveLength(0);
    const none = await mountCard(createMockHass(), { entities: [LIVING], sound_controls: [] });
    expect(none.find('.sound-button')).toBeNull();
  });

  it('setzt eigene Farben nur als Variable und nimmt sie wieder weg', async () => {
    const view = await mountCard(createMockHass(), {
      entities: [LIVING],
      colors: { accent: '#ff8800', text_muted: '#aabbcc' },
    });
    expect(view.card.style.getPropertyValue('--zonata-accent')).toBe('#ff8800');
    expect(view.card.style.getPropertyValue('--zonata-text-muted')).toBe('#aabbcc');
    view.card.setConfig(base());
    expect(view.card.style.getPropertyValue('--zonata-accent')).toBe('');
  });
});
