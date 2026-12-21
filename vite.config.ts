import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { mockArt } from './dev/mock-art.ts';
import { minifyTemplatesPlugin } from './scripts/minify-templates.ts';

const project = fileURLToPath(new URL('.', import.meta.url));
const { version } = JSON.parse(readFileSync(`${project}package.json`, 'utf8')) as {
  version: string;
};

/** Kurzer Git-Hash des Stands, aus dem das Bundle entsteht. Ohne Git bleibt er leer. */
function commit(): string {
  try {
    const args = ['rev-parse', '--short', 'HEAD'];
    return execFileSync('git', args, { cwd: project, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return '';
  }
}

/** Lit steht unter BSD-3-Clause: Der Hinweis gehört in jede ausgelieferte Datei. */
const BANNER = `/*! Zonata ${version} | MIT | LufakoHA/zonata
 * Contains Lit, Copyright (c) 2017 Google LLC, BSD-3-Clause.
 * License texts: THIRD-PARTY-NOTICES.md in the repository. */`;

export default defineConfig(({ command, mode }) => ({
  // Der Entwicklungsserver zeigt nur die Vorschau. Das Bundle entsteht allein aus src/.
  root: command === 'serve' && mode !== 'test' ? `${project}dev` : project,
  publicDir: false,
  plugins: [mockArt(), minifyTemplatesPlugin()],
  define: { __ZONATA_VERSION__: JSON.stringify([version, commit()].filter(Boolean).join(' ')) },
  server: {
    host: '127.0.0.1',
    port: 5190,
    strictPort: true,
    fs: { allow: [project] },
  },
  build: {
    target: 'es2022',
    outDir: `${project}dist`,
    emptyOutDir: true,
    lib: {
      entry: `${project}src/zonata-card.ts`,
      formats: ['es'],
      fileName: () => 'zonata-card.js',
    },
    rollupOptions: { output: { banner: BANNER } },
  },
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.test.ts'],
    testTimeout: 5000,
  },
}));
