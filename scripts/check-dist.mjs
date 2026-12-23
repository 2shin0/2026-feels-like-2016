import assert from 'node:assert/strict';
import { lstat, readdir, readFile } from 'node:fs/promises';
import { resolve, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const STATIC_FILES = [
  'index.html', '_headers', 'licenses/mediabunny-NOTICE.txt', 'licenses/mediabunny-MPL-2.0.txt',
  'licenses/NOTICE.txt', 'fonts/Griun_AhyoungsHandwriteIn2019-Rg.ttf',
];

// Only the static service and its notices may enter a Pages upload. In
// particular, a new public/ file must be reviewed before it can be shipped.
export async function checkDist(directory) {
  const root = resolve(directory);
  const files = [];
  async function visit(folder) {
    for (const name of await readdir(folder)) {
      const absolute = resolve(folder, name);
      const entry = await lstat(absolute);
      assert(!entry.isSymbolicLink(), `Symbolic links cannot be deployed: ${name}`);
      if (entry.isDirectory()) await visit(absolute);
      else {
        const path = relative(root, absolute).split(sep).join('/');
        assert(entry.isFile(), `Not a regular file: ${path}`);
        assert(entry.size > 0 && entry.size <= 25 * 1024 * 1024, `Invalid Pages asset size: ${path}`);
        assert(STATIC_FILES.includes(path)
          || /^assets\/[\w-]+-[\w-]{8,}\.(?:js|css)$/.test(path), `Unexpected deployment file: ${path}`);
        files.push({ path, bytes: entry.size });
      }
    }
  }
  await visit(root);
  assert(files.length <= 1000, 'Pages dashboard upload supports at most 1,000 files.');
  const paths = new Set(files.map(file => file.path));
  for (const required of STATIC_FILES) {
    assert(paths.has(required), `Missing deployment file: ${required}`);
  }
  assert(files.some(file => file.path.endsWith('.js')), 'Missing JavaScript assets.');
  assert(files.some(file => file.path.endsWith('.css')), 'Missing CSS assets.');
  const html = await readFile(resolve(root, 'index.html'), 'utf8');
  assert(!/<script\b(?![^>]*\bsrc=)[^>]*>/i.test(html), 'Inline scripts conflict with the production CSP.');
  // External navigation links are allowed; automatically loaded resources stay local.
  for (const [tag] of html.matchAll(/<[a-z][^>]*>/gi)) {
    if (/^<a\b/i.test(tag)) continue;
    assert(!/\b(?:src|href|poster|data|srcset)=["'](?:https?:)?\/\//i.test(tag), 'External page resources require review.');
  }
  for (const [, asset] of html.matchAll(/\b(?:src|href)=["'](\/assets\/[^"']+)["']/g)) {
    assert(paths.has(asset.slice(1)), `Missing referenced asset: ${asset}`);
  }
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const files = await checkDist(process.argv[2] || 'dist');
  console.log(`Pages upload verified: ${files.length} files, ${files.reduce((sum, file) => sum + file.bytes, 0)} bytes.`);
}
