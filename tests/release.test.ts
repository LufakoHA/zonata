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
});
