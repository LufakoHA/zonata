import { html, LitElement, type PropertyValues, type TemplateResult } from 'lit';
import { parseConfig } from './config';
import {
  buildGroups,
  countPlaying,
  findSonosPlayers,
  groupMemberIds,
  groupName,
  selectGroup,
} from './data/rooms';
import { translator } from './localize';
import { styles } from './styles';
import type { CardConfig, HomeAssistant } from './types';
import { coverView } from './views/cover';
import { chevronIcon } from './views/icons';
import { playerView } from './views/player';
import { roomListView } from './views/room-list';

const CARD_TYPE = 'room-audio-card';

export class RoomAudioCard extends LitElement {
  static override styles = styles;

  static override properties = {
    hass: { attribute: false },
    _config: { state: true },
    _selected: { state: true },
    _listOpen: { state: true },
    _failedPictures: { state: true },
  };

  declare hass?: HomeAssistant;
  declare private _config?: CardConfig;
  declare private _selected?: string;
  declare private _listOpen: boolean;
  declare private _failedPictures: ReadonlySet<string>;

  constructor() {
    super();
    this._listOpen = false;
    this._failedPictures = new Set();
  }

  /** Vorbelegung beim Hinzufügen der Karte: alle gefundenen Sonos-Player. */
  static getStubConfig(hass: HomeAssistant): Partial<CardConfig> {
    const entities = findSonosPlayers(hass);
    return entities.length ? { entities } : {};
  }

  setConfig(config: CardConfig): void {
    this._config = parseConfig(config);
  }

  getCardSize(): number {
    return 10;
  }

  /** Ohne "rows" bestimmt der Inhalt die Höhe. */
  getGridOptions() {
    return { columns: 'full', min_columns: 6 };
  }

  /** HA meldet jede Änderung im Haus. Neu gezeichnet wird nur, wenn eigene Player betroffen sind. */
  protected override shouldUpdate(changed: PropertyValues): boolean {
    if (changed.size !== 1 || !changed.has('hass')) return true;
    const before = changed.get('hass') as HomeAssistant | undefined;
    const now = this.hass;
    if (!before || !now) return true;
    if (
      before.entities !== now.entities ||
      before.devices !== now.devices ||
      before.locale !== now.locale ||
      before.language !== now.language
    ) {
      return true;
    }
    return this._playerIds(now)
      .flatMap((id) => [id, ...groupMemberIds(now, id)])
      .some((id) => before.states[id] !== now.states[id]);
  }

  protected override willUpdate(): void {
    if (this._selected || !this.hass || !this._config) return;
    // Die erste Auswahl bleibt bestehen, auch wenn später ein anderer Raum zu spielen beginnt.
    const groups = buildGroups(this.hass, this._playerIds(this.hass));
    this._selected = selectGroup(groups)?.coordinator.entityId;
  }

  protected override render(): TemplateResult {
    const hass = this.hass;
    if (!hass || !this._config) return html``;
    const t = translator(hass);
    const groups = buildGroups(hass, this._playerIds(hass));
    const selected = selectGroup(groups, this._selected);
    if (!selected) return html`<ha-card><p class="message">${t('no_players')}</p></ha-card>`;

    const title = this._config.title ?? t('title');
    const active = t('active', { count: countPlaying(groups) });
    const toggleText = t(this._listOpen ? 'hide_rooms' : 'show_rooms');
    const cover = (picture: string | undefined) =>
      coverView(picture, this._failedPictures, (url) => {
        this._failedPictures = new Set([...this._failedPictures, url]);
      });

    return html`<ha-card>
      <div class="layout">
        <aside class="sidebar" aria-label=${t('rooms')}>
          <button
            type="button"
            class="toggle"
            aria-expanded=${this._listOpen ? 'true' : 'false'}
            aria-controls="list"
            aria-label=${`${title}, ${active}: ${toggleText} (${groupName(selected)})`}
            @click=${() => (this._listOpen = !this._listOpen)}
          >
            <span class="label">${title}</span>
            <span class="pill">${active}</span>
            ${chevronIcon}
          </button>
          <div class="list-head">
            <h2>${title}</h2>
            <span class="pill">${active}</span>
          </div>
          <div id="list" class=${this._listOpen ? 'list open' : 'list'}>
            ${roomListView({
              hass,
              groups,
              selected,
              t,
              cover,
              onSelect: (group) => void this._select(group.coordinator.entityId),
            })}
          </div>
        </aside>
        ${playerView({ hass, group: selected, t, cover })}
      </div>
    </ha-card>`;
  }

  private _playerIds(hass: HomeAssistant): string[] {
    return this._config?.entities ?? findSonosPlayers(hass);
  }

  private async _select(entityId: string): Promise<void> {
    const wasOpen = this._listOpen;
    this._selected = entityId;
    this._listOpen = false;
    if (!wasOpen) return;
    // Die Liste verschwindet. Ohne das verlöre die Tastaturbedienung ihren Platz.
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLElement>('.toggle')?.focus();
  }
}

declare global {
  interface Window {
    customCards?: { type: string; name: string; description: string; preview?: boolean }[];
  }
}

if (!customElements.get(CARD_TYPE)) {
  customElements.define(CARD_TYPE, RoomAudioCard);
  window.customCards = window.customCards ?? [];
  window.customCards.push({
    type: CARD_TYPE,
    name: 'Room Audio Card for Sonos',
    description: 'Sonos rooms and groups with a large now-playing view',
    preview: true,
  });
}
