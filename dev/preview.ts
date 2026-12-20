import '../src/klangzone-card';
import type { KlangzoneCard } from '../src/klangzone-card';
import { createMockHass } from './mock-hass';
import { Simulator, type ServiceMode } from './simulator';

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
const card = document.createElement('klangzone-card') as KlangzoneCard;
card.setConfig({
  type: 'custom:klangzone-card',
  entities: ['wohnzimmer', 'kueche', 'bad', 'buero', 'werkstatt', 'terrasse'].map(
    (key) => `media_player.${key}`,
  ),
});
stage.append(card);

const params = new URLSearchParams(location.search);
for (const select of form.querySelectorAll('select')) {
  select.value = params.get(select.name) ?? select.value;
}

const simulator = new Simulator(createMockHass(), (hass) => (card.hass = hass));

function apply(): void {
  const data = new FormData(form);
  // 32 px sind der Innenabstand der Fläche, gemeint ist die Breite der Karte.
  stage.style.width = `${Number(data.get('width')) + 32}px`;
  document.documentElement.dataset['theme'] = String(data.get('theme'));
  simulator.setLanguage(String(data.get('lang')));
  simulator.mode = data.get('services') as ServiceMode;
}

form.addEventListener('change', apply);
apply();
