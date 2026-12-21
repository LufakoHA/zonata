import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Vitest startet im Projektordner.
const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');
const json = (path: string) => JSON.parse(read(path)) as Record<string, unknown>;

describe('Veröffentlichung', () => {
  it('nennt die Version aus package.json im Änderungsprotokoll', () => {
    const { version } = json('package.json');
    expect(read('CHANGELOG.md')).toContain(`## [${String(version)}]`);
  });

  it('führt die gebündelten Lit-Pakete mit ihrer installierten Version auf', () => {
    const notices = read('THIRD-PARTY-NOTICES.md');
    for (const name of ['lit', 'lit-html', 'lit-element', '@lit/reactive-element']) {
      const { version } = json(`node_modules/${name}/package.json`);
      expect(notices).toContain(`- ${name} ${String(version)}`);
    }
    expect(notices).toContain('BSD 3-Clause License');
  });

  it('passt zur Prüfung von HACS: Dateiname im Release, Kategorie und Mindestversion', () => {
    const hacs = json('hacs.json');
    expect(hacs['filename']).toBe('zonata-card.js');
    expect(read('vite.config.ts')).toContain("fileName: () => 'zonata-card.js'");
    expect(read('.github/workflows/release.yml')).toContain('dist/zonata-card.js');
    expect(read('.github/workflows/hacs.yml')).toMatch(/category: plugin/);
    const minimum = String(hacs['homeassistant']).replace(/\.0$/, '');
    expect(read('README.md')).toContain(`Home Assistant **${minimum}** or newer`);
    expect(read('README.de.md')).toContain(`Home Assistant **${minimum}** oder neuer`);
  });

  it('gibt Actions nur Leserechte und pinnt sie per Commit-Hash', () => {
    for (const name of ['ci', 'release', 'hacs']) {
      const workflow = read(`.github/workflows/${name}.yml`);
      expect(workflow).toMatch(/^permissions:\n {2}contents: read$/m);
      for (const [, ref] of workflow.matchAll(/uses: [\w./-]+@(\S+)/g)) {
        expect(ref).toMatch(/^[0-9a-f]{40}$/);
      }
    }
    // Schreibrecht nur für den Job, der die Datei an das Release hängt.
    expect(read('.github/workflows/ci.yml')).not.toContain('write');
    expect(read('.github/workflows/hacs.yml')).not.toContain('write');
    expect(read('.github/workflows/release.yml').match(/write/g)).toHaveLength(1);
  });

  it('nennt kein KI-Werkzeug als Mitwirkenden', () => {
    const files = ['README.md', 'README.de.md', 'CHANGELOG.md', 'SECURITY.md', 'vite.config.ts'];
    for (const file of files) {
      expect(read(file)).not.toMatch(/claude|anthropic|co-authored|generated with/i);
    }
  });
});
