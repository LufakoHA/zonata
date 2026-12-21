import '../src/zonata-card';
import type { ZonataCard } from '../src/zonata-card';
import type { CardConfig } from '../src/types';
import { createMockHass } from './mock-hass';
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

const config = {
  type: 'custom:zonata-card',
  entities: ['wohnzimmer', 'kueche', 'bad', 'buero', 'roam', 'terrasse'].map(
    (key) => `media_player.${key}`,
  ),
};
card.setConfig(config);
stage.append(card);

const params = new URLSearchParams(location.search);
for (const select of form.querySelectorAll('select')) {
  select.value = params.get(select.name) ?? select.value;
}

// Pfade wie /mock-art/… liefert der Vorschauserver selbst aus, nicht ein Home Assistant.
const initial = {
  ...createMockHass(),
  hassUrl: (path = '') => new URL(path, location.origin).href,
};
const simulator = new Simulator(initial, (hass) => (card.hass = hass));

function apply(): void {
  const data = new FormData(form);
  // 32 px sind der Innenabstand der Fläche, gemeint ist die Breite der Karte.
  stage.style.width = `${Number(data.get('width')) + 32}px`;
  document.documentElement.dataset['theme'] = String(data.get('theme'));
  simulator.setLanguage(String(data.get('lang')));
  simulator.mode = data.get('services') as ServiceMode;
  simulator.favorites = data.get('favorites') as FavoritesMode;
  card.setConfig({
    ...config,
    show_model: data.get('model') !== 'hide',
    show_favorite_images: data.get('favorite_images') !== 'off',
    ...HEIGHTS[String(data.get('height'))],
    layout: data.get('layout') as CardConfig['layout'],
    quick_access_style: data.get('quick') as CardConfig['quick_access_style'],
  });
}

form.addEventListener('change', (event) => {
  // Die Auswahl steht in der Adresse, damit sie ein Neuladen übersteht.
  const query = new URLSearchParams(
    [...new FormData(form)].map(([key, value]) => [key, String(value)]),
  );
  history.replaceState(null, '', `?${query}`);
  // Favoriten lädt die Karte einmal. Eine andere Antwort zeigt sich erst nach dem Neuladen.
  if ((event.target as HTMLSelectElement).name === 'favorites') location.reload();
  else apply();
});
apply();
