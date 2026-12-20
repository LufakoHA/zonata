import { describe, expect, it } from 'vitest';
import { findPrivate } from '../scripts/privacy-patterns.mjs';

// Die Beispiele werden zusammengesetzt, damit diese Datei selbst die Prüfung besteht.
const dot = (...parts: string[]) => parts.join('.');

describe('Prüfung auf private Angaben', () => {
  it('erkennt echte Hostnamen mit lokaler Domäne', () => {
    for (const line of [
      `Server unter ${dot('nas', 'local')} erreichbar`,
      `http://${dot('homeassistant', 'local')}:8123/`,
      `Ende des Satzes: ${dot('drucker', 'local')}.`,
      dot('router', 'fritz', 'box'),
      dot('mein-haus', 'duckdns', 'org'),
    ]) {
      expect(findPrivate(line), line).toContain('Hostname');
    }
  });

  it('meldet Dateinamen mit .local nicht als Hostname', () => {
    for (const line of [
      `Projekteinstellung in .claude/${dot('settings', 'local', 'json')}`,
      `Vorlage: ${dot('.env', 'local', 'example')}`,
      dot('config', 'internal', 'yaml'),
    ]) {
      expect(findPrivate(line), line).not.toContain('Hostname');
    }
  });

  it('erkennt weiterhin IPs, Pfade und E-Mail-Adressen', () => {
    expect(findPrivate(dot('192', '168', '0', '20'))).toContain('private IP');
    expect(findPrivate(['C:', 'Users', 'jemand'].join('\\'))).toContain('Laufwerkspfad');
    expect(findPrivate(['person', 'example.org'].join('@'))).toContain('E-Mail-Adresse');
  });
});
