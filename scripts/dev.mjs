import { access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const [major, minor] = process.versions.node.split('.').map(Number);
const supported = major === 20 && minor >= 19 || major === 22 && minor >= 12 || major > 22;

try {
  if (!supported) throw new Error(`Node.js ${process.versions.node} is unsupported. Use Node.js 20.19+ or 22.12+.`);
  await access(new URL('../node_modules/vite/package.json', import.meta.url));
  const { createServer } = await import('vite');
  if (process.argv.includes('--check')) {
    console.log(`Ready: Node.js ${process.versions.node}, Vite available.`);
  } else {
    const server = await createServer({ root, server: { host: '127.0.0.1', port: 5173, strictPort: true } });
    await server.listen();
    console.log('Recap development server is running.');
    console.log('Service: http://127.0.0.1:5173/');
    console.log('MP4 check: http://127.0.0.1:5173/tests/encoding.html');
    console.log('Press Ctrl+C in this terminal to stop.');
    const stop = () => { void server.close().finally(() => process.exit(0)); };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  }
} catch (error) {
  console.error(error.code === 'ENOENT'
    ? 'Dependencies are missing. Install Node.js with npm, then run npm ci in this folder.'
    : error.message);
  process.exitCode = 1;
}
