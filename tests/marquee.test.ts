import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMockHass } from '../dev/mock-hass';
import { parseConfig } from '../src/config';
import { updateMarquees } from '../src/views/marquee';
import { mountCard } from './helpers';

const LIVING = 'media_player.wohnzimmer';

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

/** Zeile von 100 px Breite mit einem Text der angegebenen Breite. */
function line(textWidth: number) {
  const root = document.createElement('div');
  root.innerHTML = '<span class="marquee" title="Name"><span data-text="Name">Name</span></span>';
  const element = root.firstElementChild as HTMLElement;
  Object.defineProperty(element, 'clientWidth', { value: 100 });
  element.firstElementChild!.getBoundingClientRect = () => ({ width: textWidth }) as DOMRect;
  return { root, element };
}

describe('Lauftext', () => {
  it('läuft nur, wenn der Text nicht passt', () => {
    const long = line(252);
    updateMarquees(long.root, true);
    expect(long.element.hasAttribute('data-run')).toBe(true);
    // Ein Durchlauf reicht bis zur Kopie hinter dem Ende, langsam und mit Pause am Anfang.
    expect(long.element.style.getPropertyValue('--_shift')).toBe('-300px');
    expect(long.element.style.getPropertyValue('--_time')).toBe('12.5s');
    const short = line(80);
    updateMarquees(short.root, true);
    expect(short.element.hasAttribute('data-run')).toBe(false);
  });

  it('steht still bei „marquee: false“ und wenn das System weniger Bewegung wünscht', () => {
    const { root, element } = line(252);
    updateMarquees(root, true);
    updateMarquees(root, false);
    expect(element.hasAttribute('data-run')).toBe(false);
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    updateMarquees(root, true);
    expect(element.hasAttribute('data-run')).toBe(false);
    expect(element.title).toBe('Name');
  });

  it('zeigt Namen und Titel nur als Text, der volle Text steht im Tooltip', async () => {
    const evil = '<img src=x onerror=alert(1)>';
    const view = await mountCard(createMockHass(), {
      entities: [LIVING],
      names: { [LIVING]: evil },
    });
    await view.change(LIVING, { attributes: { media_title: evil } });
    for (const selector of ['.player-head h2', '.track h3', '.room-name']) {
      expect(view.text(selector)).toContain(evil);
      expect(view.find(`${selector} .marquee`)!.title).toContain(evil);
      expect(view.find(`${selector} img`)).toBeNull();
    }
  });

  it('nimmt als Einstellung nur an oder aus', () => {
    const config = { type: 'custom:zonata-card' };
    expect(parseConfig({ ...config, marquee: false }).marquee).toBe(false);
    expect(() => parseConfig({ ...config, marquee: 'nein' } as never)).toThrow(
      '"marquee" must be true or false',
    );
  });
});
