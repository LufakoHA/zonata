import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockHass, withState } from '../dev/mock-hass';
import { elapsedAt, FEATURE, formatTime, readPlayback } from '../src/data/playback';
import { mountCard } from './helpers';

const LIVING = 'media_player.wohnzimmer';
const BATH = 'media_player.bad';
const OFFICE = 'media_player.buero';
const WORKSHOP = 'media_player.werkstatt';

const SHUFFLE = '.mode:first-child';
const REPEAT = '.mode:last-child';
const PREVIOUS = '.step';
const NEXT = '.step:nth-child(4)';
const SEEK = '.progress .slider';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime('2026-12-20T10:00:00Z');
});
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('Wiedergabedaten', () => {
  it('rechnet die Position ab der letzten Meldung weiter, höchstens bis zum Ende', () => {
    const playback = { playing: true, position: 84, positionAt: 10_000, duration: 90 };
    expect(elapsedAt(playback, 13_000)).toBe(87);
    expect(elapsedAt(playback, 60_000)).toBe(90);
    expect(elapsedAt({ ...playback, playing: false }, 13_000)).toBe(84);
  });

  it('läuft bei einer nachgehenden Uhr nicht rückwärts', () => {
    expect(elapsedAt({ playing: true, position: 84, positionAt: 10_000 }, 4_000)).toBe(84);
  });

  it('schreibt Zeiten ohne und mit Stunden', () => {
    expect([0, 84.9, 3725].map(formatTime)).toEqual(['0:00', '1:24', '1:02:05']);
  });

  it('erlaubt nur, was der Player unterstützt', () => {
    const all = createMockHass();
    expect(Object.values(readPlayback(all, LIVING).can)).not.toContain(false);
    const limited = withState(all, LIVING, {
      attributes: { supported_features: FEATURE.pause | FEATURE.next },
    });
    expect(readPlayback(limited, LIVING).can).toEqual({
      playPause: true,
      previous: false,
      next: true,
      shuffle: false,
      repeat: false,
      seek: false,
    });
  });

  it('erlaubt bei Radio nur Pause, bei TV und ohne Inhalt nichts', () => {
    const hass = createMockHass();
    const allowed = (entityId: string, states = hass) =>
      Object.entries(readPlayback(states, entityId).can).flatMap(([key, on]) => (on ? [key] : []));
    expect(allowed(BATH)).toEqual(['playPause']);
    expect(allowed(WORKSHOP)).toEqual([]);
    expect(allowed('media_player.terrasse')).toEqual([]);
    const tv = withState(hass, WORKSHOP, { state: 'playing', attributes: { source: 'TV' } });
    expect(allowed(WORKSHOP, tv)).toEqual([]);
  });
});

describe('Wiedergabe steuern', () => {
  it('ruft für jeden Knopf den passenden Dienst am Koordinator auf', async () => {
    const { click, calls } = await mountCard(createMockHass(), {
      entities: ['media_player.kueche'],
    });
    for (const button of ['.play', PREVIOUS, NEXT, SHUFFLE, REPEAT]) await click(button);
    expect(calls()).toEqual([
      ['media_player.media_pause', LIVING, {}],
      ['media_player.media_previous_track', LIVING, {}],
      ['media_player.media_next_track', LIVING, {}],
      ['media_player.shuffle_set', LIVING, { shuffle: true }],
      ['media_player.repeat_set', LIVING, { repeat: 'all' }],
    ]);
  });

  it('setzt einen pausierten Titel fort', async () => {
    const { click, calls, find } = await mountCard(createMockHass(), { entities: [OFFICE] });
    expect(find('.play')!.getAttribute('aria-label')).toBe('Wiedergabe');
    await click('.play');
    expect(calls()).toEqual([['media_player.media_play', OFFICE, {}]]);
  });

  it('schaltet Wiederholen in drei Stufen und nennt die Stufe als Text', async () => {
    const { click, calls, find, change } = await mountCard(createMockHass(), {
      entities: [OFFICE],
    });
    for (const repeat of ['all', 'one', 'off']) {
      await click(REPEAT);
      await change(OFFICE, { attributes: { repeat } });
    }
    expect(calls().map(([, , data]) => data)).toEqual([
      { repeat: 'all' },
      { repeat: 'one' },
      { repeat: 'off' },
    ]);
    expect(find(REPEAT)!.getAttribute('aria-label')).toBe('Wiederholen: aus');
  });

  it('sperrt Knöpfe ohne Wirkung und zeigt bei Radio „Live“ statt eines Balkens', async () => {
    const { all, find, text } = await mountCard(createMockHass(), { entities: [BATH] });
    expect(all('.transport button:disabled')).toHaveLength(4);
    expect(find('.play')!.hasAttribute('disabled')).toBe(false);
    expect(find('.progress')).toBeNull();
    expect(text('.live')).toBe('Live');
  });

  it('pausiert alle spielenden Räume mit einem Aufruf, je Gruppe den Koordinator', async () => {
    const { click, calls, change, text, pass, find } = await mountCard(createMockHass());
    await click('.list-foot button');
    expect(calls()).toEqual([['media_player.media_pause', [BATH, LIVING], {}]]);
    for (const id of [BATH, LIVING, 'media_player.kueche']) await change(id, { state: 'paused' });
    await pass(0);
    expect(text('.toast')).toBe('Alle Räume pausiert');
    expect(find('.list-foot button')!.hasAttribute('disabled')).toBe(true);
  });
});

describe('Fortschritt', () => {
  const times = '.times span';

  it('zählt ohne neue Meldung weiter und hält bei Pause an', async () => {
    const { text, pass, change, find } = await mountCard(createMockHass(), { entities: [LIVING] });
    expect(text(times)).toBe('1:24');
    await pass(3100);
    expect(text(times)).toBe('1:27');
    expect(text('.times span:last-child')).toBe('−2:07');
    expect(find(SEEK)!.getAttribute('aria-valuetext')).toBe('1:27 von 3:34');
    await change(LIVING, {
      state: 'paused',
      attributes: { media_position: 87, media_position_updated_at: new Date().toISOString() },
    });
    await pass(5000);
    expect(text(times)).toBe('1:27');
  });

  it('zählt auch weiter, wenn im selben Moment fremde Zustände eintreffen', async () => {
    const { card, text, pass } = await mountCard(createMockHass(), { entities: [LIVING] });
    const foreign = { ...card.hass!, states: { ...card.hass!.states } };
    card.requestUpdate();
    card.hass = foreign;
    await pass(2100);
    expect(text(times)).toBe('1:26');
  });

  it('springt beim Loslassen einmal und bleibt dort bis zur nächsten Meldung', async () => {
    const { drag, release, calls, text, pass, change } = await mountCard(createMockHass(), {
      entities: [LIVING],
    });
    await drag(SEEK, 150);
    await pass(1000);
    expect(text(times)).toBe('2:30');
    expect(calls()).toEqual([]);
    await release(SEEK);
    await pass(1100);
    expect(calls()).toEqual([['media_player.media_seek', LIVING, { seek_position: 150 }]]);
    expect(text(times)).toBe('2:31');
    await change(LIVING, {
      attributes: { media_position: 149, media_position_updated_at: new Date().toISOString() },
    });
    expect(text(times)).toBe('2:29');
  });

  it('springt nicht im nächsten Titel, wenn der Titel beim Ziehen wechselt', async () => {
    const { drag, release, calls, change, pass, text } = await mountCard(createMockHass(), {
      entities: [LIVING],
    });
    await drag(SEEK, 150);
    await change(LIVING, { attributes: { media_title: 'Neu', media_position: 0 } });
    await release(SEEK);
    await pass(500);
    expect(calls()).toEqual([]);
    expect(text(times)).toBe('0:00');
  });
});

describe('Meldungen', () => {
  it('bestätigt erst, wenn der neue Zustand wirklich da ist, und verschwindet wieder', async () => {
    const { click, change, pass, text, find } = await mountCard(createMockHass(), {
      entities: [OFFICE],
    });
    await click(SHUFFLE);
    await pass(100);
    expect(find('.toast')).toBeNull();
    await change(OFFICE, { attributes: { shuffle: true } });
    await pass(0);
    expect(text('.toast')).toBe('Zufallswiedergabe an');
    expect(find(SHUFFLE)!.getAttribute('aria-pressed')).toBe('true');
    await pass(4000);
    expect(find('.toast')).toBeNull();
  });

  it('meldet, wenn der Lautsprecher nicht reagiert', async () => {
    const { click, pass, text } = await mountCard(createMockHass(), { entities: [OFFICE] });
    await click('.play');
    await pass(5100);
    expect(text('.toast.error')).toBe('Keine Rückmeldung vom Lautsprecher.');
  });

  it('zeigt Fehler selbst an und unterdrückt die doppelte Meldung von Home Assistant', async () => {
    const { click, callService, pass, text } = await mountCard(createMockHass(), {
      entities: [LIVING],
    });
    callService.mockRejectedValueOnce({ message: 'UPnP Error 800' });
    await click(NEXT);
    await pass(0);
    expect(text('.toast.error')).toBe('Das hat nicht geklappt. UPnP Error 800');
    expect(callService.mock.calls[0]![4]).toBe(false);
    // Bei getrennter Verbindung kommt nur eine Zahl.
    callService.mockRejectedValueOnce(3);
    await click('.play');
    await pass(6000);
    expect(text('.toast.error')).toBe('Das hat nicht geklappt.');
  });
});
