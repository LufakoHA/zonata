import { html, nothing, type TemplateResult } from 'lit';
import { readMedia } from '../data/media';
import { groupName, type RoomGroup } from '../data/rooms';
import type { Translate } from '../localize';
import type { HomeAssistant } from '../types';
import type { Tab } from './favorites';
import { marqueeView } from './marquee';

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
  /** Entfällt, wenn der Reiter „Sonos Favoriten“ ausgeblendet ist. */
  tabs: TemplateResult | typeof nothing;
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
  const title =
    media.title ?? t(group.state === 'unavailable' ? 'state_unavailable' : 'nothing_playing');
  return html`<section class="player" aria-label=${t('now_playing')} ?inert=${covered}>
    <header class="player-head">
      <div class="head-text">
        <h2>${marqueeView(groupName(group))}</h2>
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
            ${
              media.picture
                ? html`<div class="glow" aria-hidden="true">${cover(media.picture)}</div>`
                : nothing
            }
            <div class="cover">${cover(media.picture)}</div>
          </div>
          <div class="track">
            <h3>${marqueeView(title)}</h3>
            ${
              media.artist || media.album
                ? html`<p class="byline">
                    ${marqueeView(
                      [media.artist, media.album].filter(Boolean).join(' · '),
                      html`${media.artist ? html`<span class="artist">${media.artist}</span>` : nothing}
                      ${media.artist && media.album ? html`<span aria-hidden="true">·</span>` : nothing}
                      ${media.album ? html`<span class="muted">${media.album}</span>` : nothing}`,
                    )}
                  </p>`
                : nothing
            }
            ${media.source ? html`<p class="source"><span class="pill">${media.source}</span></p>` : nothing}
          </div>
          <div class="deck">${controls} ${volume}</div>
        </div>
        ${quick}
      </div>
      ${onPlayer ? nothing : html`<div class="layer scroller">${favorites()}</div>`}
    </div>
  </section>`;
}
