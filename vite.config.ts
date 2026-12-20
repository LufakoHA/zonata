import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const project = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig(({ command, mode }) => ({
  // Der Entwicklungsserver zeigt nur die Vorschau. Das Bundle entsteht allein aus src/.
  root: command === 'serve' && mode !== 'test' ? `${project}dev` : project,
  publicDir: false,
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
      entry: `${project}src/room-audio-card.ts`,
      formats: ['es'],
      fileName: () => 'room-audio-card.js',
    },
  },
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.test.ts'],
    testTimeout: 5000,
  },
}));
