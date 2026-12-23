import { defineConfig } from 'vite';

// Compile browser-only validation pages without publishing them in dist/.
export default defineConfig({
  build: {
    target: 'es2022',
    outDir: '.cache/checks-dist',
    rollupOptions: {
      input: { encoding: 'tests/encoding.html', visual: 'tests/visual.html' },
    },
  },
});
