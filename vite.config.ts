import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { mockArt } from './dev/mock-art.ts';
import { minifyTemplatesPlugin } from './scripts/minify-templates.ts';

const project = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig(({ command, mode }) => ({
  // Der Entwicklungsserver zeigt nur die Vorschau. Das Bundle entsteht allein aus src/.
  root: command === 'serve' && mode !== 'test' ? `${project}dev` : project,
  publicDir: false,
  plugins: [mockArt(), minifyTemplatesPlugin()],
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
  },
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.test.ts'],
    testTimeout: 5000,
  },
}));
