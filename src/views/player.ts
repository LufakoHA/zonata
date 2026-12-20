import { html, nothing, type TemplateResult } from 'lit';
import { readMedia } from '../data/media';
import { groupName, type RoomGroup } from '../data/rooms';
import type { Translate } from '../localize';
import type { HomeAssistant } from '../types';
import type { Tab } from './favorites';

export interface PlayerOptions {
  hass: HomeAssistant;
  group: RoomGroup;
  t: Translate;
  cover: (picture: string | undefined) => TemplateResult;
  /** Knöpfe in der Kopfzeile. */
  actions: TemplateResult;
  controls: TemplateResult;
  volume: TemplateResult | typeof nothing;
  tab: Tab;
  tabs: TemplateResult;
  /** Schnellzugriff unter der Wiedergabe. */
  quick: TemplateResult | typeof nothing;
  /** Inhalt des Reiters „Sonos Favoriten“. */
  favorites: () => TemplateResult;
  /** Die Raumliste liegt darüber (schmale Karte). */
  covered: boolean;
}

export function playerView({
  hass,
  group,
  t,
  cover,
  actions,
  controls,
  volume,
  tab,
  tabs,
  quick,
  favorites,
  covered,
}: PlayerOptions): TemplateResult {
  const media = readMedia(hass, group.coordinator.entityId);
  const count = group.members.length;
  const status = [t(`state_${group.state}`), count === 1 ? group.coordinator.model : undefined];
  const onPlayer = tab === 'player';
  return html`<section class="player" aria-label=${t('now_playing')} ?inert=${covered}>
    <header class="player-head">
      <div class="head-text">
        <h2>${groupName(group)}</h2>
        ${count > 1 ? html`<span class="pill">${t('grouped', { count })}</span>` : nothing}
        <p class="muted">${status.filter(Boolean).join(' · ')}</p>
      </div>
      ${actions}
    </header>
    ${tabs}
    <div class="panel" role="tabpanel" id=${`panel-${tab}`} aria-labelledby=${`tab-${tab}`}>
      <!-- Die Wiedergabe bleibt auch unter den Favoriten bestehen und hält so die Höhe der Karte. -->
      <div class=${onPlayer ? 'view scroller' : 'view scroller hidden'} ?inert=${!onPlayer}>
        <div class="now">
          <div class="art">
            <div class="glow" aria-hidden="true">${cover(media.picture)}</div>
            <div class="cover">${cover(media.picture)}</div>
          </div>
          <div class="track">
            <h3>
              ${media.title ?? t(group.state === 'unavailable' ? 'state_unavailable' : 'nothing_playing')}
            </h3>
            ${media.artist ? html`<p class="artist">${media.artist}</p>` : nothing}
            ${media.album ? html`<p class="muted">${media.album}</p>` : nothing}
            ${media.source ? html`<p><span class="pill">${media.source}</span></p>` : nothing}
            ${controls} ${volume}
          </div>
        </div>
        ${quick}
      </div>
      ${onPlayer ? nothing : html`<div class="layer scroller">${favorites()}</div>`}
    </div>
  </section>`;
}
