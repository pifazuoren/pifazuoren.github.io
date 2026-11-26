import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { cp } from 'node:fs/promises';
import { resolve } from 'node:path';
import { readingPagesPlugin } from './scripts/reading-pages.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));

// The demo uses the same application, with its own catalog and no user film assets.
export default defineConfig(({ mode }) => {
  const demo = mode === 'film-demo';
  const outDir = demo ? 'dist-film-demo' : 'dist';
  return {
    base: '/',
    plugins: [react(), readingPagesPlugin(root), demo && {
      name: 'copy-film-demo-public',
      apply: 'build',
      async writeBundle() {
        const film = resolve(root, 'public/film');
        await cp(resolve(root, 'public'), resolve(root, outDir), {
          recursive: true,
          filter: source => source !== film,
        });
        await cp(resolve(root, 'dev/film-public/film'), resolve(root, outDir, 'film'), { recursive: true });
      },
    }],
    build: {
      outDir,
      copyPublicDir: !demo,
      rollupOptions: {
        input: {
          main: resolve(root, 'index.html'),
          review: resolve(root, 'review.html'),
        },
      },
    },
  };
});
