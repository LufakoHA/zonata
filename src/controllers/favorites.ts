import type { ReactiveController, ReactiveControllerHost } from 'lit';
import type { Favorite } from '../data/favorites';

export type FavoritesState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; items: Favorite[] }
  | { status: 'error' };

/**
 * Hält die Favoriten. Sie gelten für den ganzen Sonos-Haushalt, geladen wird also einmal über
 * irgendeinen erreichbaren Lautsprecher. Ein erneutes Laden behält die alte Liste, bis die neue da ist.
 */
export class FavoritesController implements ReactiveController {
  state: FavoritesState = { status: 'idle' };
  private request = 0;

  constructor(
    private readonly host: ReactiveControllerHost,
    private readonly loader: (entityId: string) => Promise<Favorite[]>,
  ) {
    host.addController(this);
  }

  hostConnected(): void {}

  hostDisconnected(): void {
    // Antworten, die nach dem Entfernen der Karte kommen, werden verworfen.
    this.request++;
    if (this.state.status === 'loading') this.state = { status: 'idle' };
  }

  /** Lädt beim ersten Mal. */
  ensure(entityId: string | undefined): void {
    if (entityId && this.state.status === 'idle') void this.load(entityId);
  }

  async load(entityId: string): Promise<void> {
    const request = ++this.request;
    const previous = this.state;
    if (previous.status !== 'ready') this.state = { status: 'loading' };
    this.host.requestUpdate();
    let next: FavoritesState;
    try {
      next = { status: 'ready', items: await this.loader(entityId) };
    } catch {
      next = previous.status === 'ready' ? previous : { status: 'error' };
    }
    if (request !== this.request) return;
    this.state = next;
    this.host.requestUpdate();
  }
}
