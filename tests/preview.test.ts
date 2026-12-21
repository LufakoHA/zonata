import { describe, expect, it } from 'vitest';
import { readSettings } from '../dev/settings';

describe('Einstellungen der Vorschau in der Adresse', () => {
  it('nimmt bei doppelten Namen den letzten Wert', () => {
    // Nach einer Auswahl stehen alle Werte in der Adresse; Angehängtes muss trotzdem gelten.
    const settings = readSettings('?width=800&theme=dark&width=390');
    expect(settings.get('width')).toBe('390');
    expect(settings.get('theme')).toBe('dark');
  });
});
