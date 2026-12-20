import { html, nothing, type TemplateResult } from 'lit';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import type { GroupCandidate } from '../data/grouping';
import type { Translate } from '../localize';
import { roomVolumeView, type VolumeActions } from './volume';

/** Laufende Änderung je Raum. Sonos gruppiert nacheinander, das dauert teils Sekunden. */
export type Regrouping = ReadonlyMap<string, 'join' | 'leave'>;

export interface GroupingOptions {
  candidates: GroupCandidate[];
  regrouping: Regrouping;
  t: Translate;
  onJoin: (entityIds: string[]) => void;
  onLeave: (entityIds: string[]) => void;
  volume: Omit<VolumeActions, 'dragGroup'>;
}

export function groupingView(options: GroupingOptions): TemplateResult {
  const { candidates, regrouping, t, onJoin, onLeave } = options;
  const ids = (entries: GroupCandidate[]) => entries.map((entry) => entry.room.entityId);
  const missing = ids(candidates.filter((entry) => !entry.member && entry.available));
  // Der Hauptraum bleibt übrig und spielt ohne Unterbrechung weiter.
  const others = ids(candidates.filter((entry) => entry.member && !entry.main));
  const busy = regrouping.size > 0;
  return html`<div class="dialog-actions">
      <button
        type="button"
        class="secondary"
        ?disabled=${busy || !missing.length}
        @click=${() => onJoin(missing)}
      >
        ${t('select_all')}
      </button>
      <button
        type="button"
        class="secondary"
        ?disabled=${busy || !others.length}
        @click=${() => onLeave(others)}
      >
        ${t('ungroup')}
      </button>
    </div>
    <ul class="candidates scroller" aria-busy=${busy ? 'true' : 'false'}>
      ${repeat(
        candidates,
        (entry) => entry.room.entityId,
        (entry) => html`<li>${candidateView(entry, options)}</li>`,
      )}
    </ul>`;
}

function candidateView(
  { room, member, main, available, groupedWith, volume }: GroupCandidate,
  { regrouping, t, onJoin, onLeave, volume: volumeActions }: GroupingOptions,
): TemplateResult {
  const change = regrouping.get(room.entityId);
  const checked = change ? change === 'join' : member;
  const busy = regrouping.size > 0;
  const status = change
    ? t(change === 'join' ? 'joining' : 'leaving')
    : room.state === 'unavailable'
      ? t('state_unavailable')
      : groupedWith.length
        ? t('grouped_with', { rooms: groupedWith.join(', ') })
        : undefined;
  return html`<div class=${checked ? 'candidate member' : 'candidate'}>
    <label>
      <input
        type="checkbox"
        .checked=${live(checked)}
        ?disabled=${main || !available}
        aria-disabled=${busy ? 'true' : 'false'}
        @click=${(event: Event) => {
          // Nur gesperrt statt abgeschaltet, damit die Tastatur ihren Platz behält.
          if (busy) event.preventDefault();
        }}
        @change=${() => (checked ? onLeave : onJoin)([room.entityId])}
      />
      <span class="room-text">
        <span class="room-name">
          ${room.name}${main ? html` <span class="pill">${t('main_room')}</span>` : nothing}
        </span>
        <span class="line">${[room.model, status].filter(Boolean).join(' · ')}</span>
      </span>
    </label>
    ${
      volume
        ? roomVolumeView(volume, t('volume_of', { room: room.name }), t, volumeActions)
        : nothing
    }
  </div>`;
}
