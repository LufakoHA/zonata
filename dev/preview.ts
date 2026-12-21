import '../src/zonata-card';
import type { ZonataFavoritesCard, ZonataRoomsCard } from '../src/companions';
import type { ZonataCard } from '../src/zonata-card';
import type { CardConfig } from '../src/types';
import type { ZonataCardEditor } from '../src/editor/editor';
import './mock-form';
import { createMockHass } from './mock-hass';
import { applyScenario } from './scenarios';
import { readSettings } from './settings';
import { Simulator, type FavoritesMode, type ServiceMode } from './simulator';

/** Ersatz für die Kartenhülle, die sonst Home Assistant mitbringt. */
class PreviewHaCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>:host {
      display: block;
      border: 1px solid var(--divider-color, #2e2e36);
      border-radius: var(--ha-card-border-radius, 12px);
    }</style><slot></slot>`;
  }
}
customElements.define('ha-card', PreviewHaCard);

const form = document.querySelector<HTMLFormElement>('#controls')!;
const stage = document.querySelector<HTMLElement>('#stage')!;
const card = document.createElement('zonata-card') as ZonataCard;
/** Auswahl „Höhe“: automatisch, fest oder begrenzt. */
const HEIGHTS: Record<string, { height?: number; max_height?: number }> = {
  auto: {},
  fixed: { height: 480 },
  max: { max_height: 560 },
};

/** Lange Namen, die in keine schmale Kopfzeile passen. */
const LONG_NAMES = {
  'media_player.wohnzimmer': 'Großes Wohnzimmer',
  'media_player.kueche': 'Küche mit Essplatz',
  'media_player.buero': 'Arbeitszimmer im Dachgeschoss links',
};

/** Begleitkarten über und unter der Hauptkarte, verbunden über `link`. */
const companions = [
  { kind: 'rooms', card: document.createElement('zonata-rooms-card') as ZonataRoomsCard },
  {
    kind: 'favorites',
    card: document.createElement('zonata-favorites-card') as ZonataFavoritesCard,
  },
] as const;

const config = {
  type: 'custom:zonata-card',
  entities: ['wohnzimmer', 'kueche', 'bad', 'buero', 'roam', 'terrasse'].map(
    (key) => `media_player.${key}`,
  ),
};
card.setConfig(config);
stage.append(card);

for (const [name, value] of readSettings(location.search)) {
  const select = form.elements.namedItem(name);
  if (!(select instanceof HTMLSelectElement)) continue;
  // Breite und Höhe nehmen jede Zahl, etwa ?width=720.
  if ((name === 'width' || name === 'height') && /^[0-9]{3,4}$/.test(value)) {
    if (![...select.options].some((option) => option.value === value)) {
      select.add(new Option(`${value} px`, value));
    }
  }
  // Unbekannte Werte lassen die Auswahl stehen, statt sie zu leeren.
  if ([...select.options].some((option) => option.value === value)) select.value = value;
}

// Pfade wie /mock-art/… liefert der Vorschauserver selbst aus, nicht ein Home Assistant.
const initial = {
  ...applyScenario(createMockHass(), String(new FormData(form).get('scenario'))),
  hassUrl: (path = '') => new URL(path, location.origin).href,
};
/** Welche Karte der Editor bearbeitet: die Hauptkarte oder eine Begleitkarte. */
const edited =
  companions.find(({ kind }) => kind === new FormData(form).get('editor'))?.card ?? card;
const editor = document.createElement(`${edited.localName}-editor`) as ZonataCardEditor;
const editorArea = document.querySelector<HTMLElement>('#editor')!;
const editorConfig = document.querySelector<HTMLElement>('#editor-config')!;
document.querySelector('#editor-form')!.append(editor);
const simulator = new Simulator(initial, (hass) => {
  card.hass = hass;
  for (const companion of companions) companion.card.hass = hass;
  editor.hass = hass;
});

/** Zeigt Karte, Editor und die Konfiguration als Text, so wie sie gespeichert würde. */
function show(next: CardConfig): void {
  edited.setConfig(next);
  editor.setConfig(next);
  editorConfig.textContent = JSON.stringify(next, null, 2);
}
editor.addEventListener('config-changed', (event) =>
  show((event as CustomEvent<{ config: CardConfig }>).detail.config),
);

function apply(): void {
  const data = new FormData(form);
  // Wie im Abschnitte-Layout von Home Assistant: 12 Spalten, Zeilen zu 56 px, Abstände 8 px.
  const columns = Number(data.get('columns'));
  const rows = Number(data.get('rows'));
  const column = (Number(data.get('section')) - 11 * 8) / 12;
  const width = columns ? columns * (column + 8) - 8 : Number(data.get('width'));
  // 32 px sind der Innenabstand der Fläche, gemeint ist die Größe der Karte.
  stage.style.width = `${width + 32}px`;
  stage.style.height = rows ? `${rows * 64 - 8 + 32}px` : '';
  document.documentElement.dataset['theme'] = String(data.get('theme'));
  document.documentElement.toggleAttribute('data-header', data.get('ha_header') === 'on');
  simulator.setDark(data.get('theme') !== 'light');
  simulator.setLanguage(String(data.get('lang')));
  simulator.mode = data.get('services') as ServiceMode;
  simulator.favorites = data.get('favorites') as FavoritesMode;
  editorArea.hidden = data.get('editor') === 'off';
  const linked = data.get('companions') !== 'off';
  for (const { kind, card: companion } of companions) {
    const area = document.querySelector<HTMLElement>(`#${kind}-stage`)!;
    const lines = Number(data.get(kind === 'rooms' ? 'rooms_rows' : 'fav_rows')) || undefined;
    area.hidden = !linked;
    area.style.width = `${width}px`;
    area.style.height = lines ? `${lines * 64 - 8}px` : '';
    if (!linked) {
      companion.remove();
      continue;
    }
    const style = kind === 'rooms' ? data.get('companions') : data.get('fav_style');
    const next: CardConfig = {
      type: `custom:zonata-${kind}-card`,
      link: 'vorschau',
      style: String(style),
      ...(kind === 'rooms' && style === 'list' && { show_pause_all: true }),
      ...(kind === 'rooms' && data.get('rooms_collapsed') === 'off' && { collapsed: false }),
      ...(lines && { grid_options: { rows: lines } }),
    };
    companion.setConfig(next);
    if (!companion.isConnected) area.append(companion);
    if (companion === edited) show(next);
  }
  const main: CardConfig = {
    ...config,
    ...(linked && { link: 'vorschau' }),
    ...(data.get('model') === 'hide' && { show_model: false }),
    ...(data.get('favorite_images') === 'off' && { show_favorite_images: false }),
    ...(data.get('fav_names') === 'on' && { show_names: true }),
    ...(HEIGHTS[String(data.get('height'))] ?? { height: Number(data.get('height')) }),
    ...(data.get('marquee') === 'off' && { marquee: false }),
    ...(data.get('names') === 'long' && { names: LONG_NAMES }),
    layout: data.get('layout') as CardConfig['layout'],
    ...(data.get('show_quick') !== 'default' && {
      show_quick_access: data.get('show_quick') === 'on',
    }),
    quick_access_style: data.get('quick') as CardConfig['quick_access_style'],
  };
  if (edited === card) show(main);
  else card.setConfig(main);
}

/** Safari erlaubt nur 100 Änderungen der Adresse in 10 Sekunden, daher gesammelt. */
let saving: ReturnType<typeof setTimeout> | undefined;

form.addEventListener('change', (event) => {
  // Die Auswahl steht in der Adresse, damit sie ein Neuladen übersteht.
  const query = new URLSearchParams(
    [...new FormData(form)].map(([key, value]) => [key, String(value)]),
  );
  const save = () => history.replaceState(null, '', `?${query}`);
  clearTimeout(saving);
  // Favoriten lädt die Karte einmal, die Lage gilt ab dem Start: Beides braucht ein Neuladen.
  if (['favorites', 'scenario', 'editor'].includes((event.target as HTMLSelectElement).name)) {
    save();
    location.reload();
  } else {
    saving = setTimeout(save, 200);
    apply();
  }
});
apply();
if (new FormData(form).get('scenario') === 'dissolve') {
  setTimeout(
    () =>
      void card.hass?.callService('media_player', 'unjoin', {}, { entity_id: config.entities[1]! }),
    8000,
  );
}
