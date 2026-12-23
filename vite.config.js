import { defineConfig } from 'vite';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

// Publish the selected original font. Other user-supplied comparison files stay
// intact locally and are excluded from the static deployment.
function publicServiceAssets() {
  let directory;
  return {
    name: 'public-service-assets',
    apply: 'build',
    configResolved(config) { directory = config.publicDir; },
    async generateBundle() {
      const emitDirectory = async (relative = '') => {
        for (const entry of await readdir(join(directory, relative), { withFileTypes: true })) {
          const path = relative ? `${relative}/${entry.name}` : entry.name;
          if (entry.isDirectory()) await emitDirectory(path);
          else if (entry.isFile()) {
            if (path.startsWith('fonts/') && path !== 'fonts/Griun_AhyoungsHandwriteIn2019-Rg.ttf') continue;
            this.emitFile({ type: 'asset', fileName: path, source: await readFile(join(directory, path)) });
          }
          else throw new Error(`Unsupported public asset: ${path}`);
        }
      };
      await emitDirectory();
    },
  };
}

export default defineConfig({
  plugins: [publicServiceAssets()],
  build: { target: 'es2022', copyPublicDir: false },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
