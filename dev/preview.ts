import '../src/room-audio-card';
import type { RoomAudioCard } from '../src/room-audio-card';
import { createMockHass } from './mock-hass';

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
const card = document.createElement('room-audio-card') as RoomAudioCard;
card.setConfig({
  type: 'custom:room-audio-card',
  entities: ['wohnzimmer', 'kueche', 'bad', 'buero', 'werkstatt', 'terrasse'].map(
    (key) => `media_player.${key}`,
  ),
});
stage.append(card);

const params = new URLSearchParams(location.search);
for (const select of form.querySelectorAll('select')) {
  select.value = params.get(select.name) ?? select.value;
}

function apply(): void {
  const data = new FormData(form);
  // 32 px sind der Innenabstand der Fläche, gemeint ist die Breite der Karte.
  stage.style.width = `${Number(data.get('width')) + 32}px`;
  document.documentElement.dataset['theme'] = String(data.get('theme'));
  card.hass = createMockHass(String(data.get('lang')));
}

form.addEventListener('change', apply);
apply();
