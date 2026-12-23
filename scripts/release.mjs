import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { build } from 'vite';
import { checkDist } from './check-dist.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

try {
  await build({ root, configFile: resolve(root, 'vite.config.js') });
  const files = await checkDist(resolve(root, 'dist'));
  const output = resolve(root, 'release');
  await mkdir(output, { recursive: true });
  const manifest = { createdAt: new Date().toISOString(), files };
  await writeFile(resolve(output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Pages upload verified: ${files.length} static files.`);
  if (process.platform === 'win32') {
    // Fixed arguments and cwd: no user input or photo paths enter a shell.
    await promisify(execFile)('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      `$ErrorActionPreference = 'Stop'
       Add-Type -AssemblyName System.IO.Compression
       Add-Type -AssemblyName System.IO.Compression.FileSystem
       $taskManifest = Get-Content -Raw -Encoding UTF8 './release/manifest.json' | ConvertFrom-Json
       $taskStream = [IO.File]::Open('./release/recap-pages.zip', [IO.FileMode]::Create)
       try {
         $taskZip = [IO.Compression.ZipArchive]::new($taskStream, [IO.Compression.ZipArchiveMode]::Create)
         try {
           foreach ($taskAsset in $taskManifest.files) {
             [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($taskZip, (Join-Path './dist' $taskAsset.path), $taskAsset.path) | Out-Null
           }
         } finally { if ($taskZip) { $taskZip.Dispose() } }
       } finally { $taskStream.Dispose() }`],
    { cwd: root, windowsHide: true });
    const archive = await readFile(resolve(output, 'recap-pages.zip'));
    console.log(`Ready: release/recap-pages.zip (${archive.length} bytes)`);
  } else {
    console.log('Ready: dist/ — upload this folder to Cloudflare Pages. ZIP packaging is provided on Windows.');
  }
  console.log('This command creates local deployment files. It does not publish the site.');
} catch (error) {
  console.error(`Release failed: ${error.message}`);
  console.error('Do not upload an older ZIP. Resolve the error and run the release command again.');
  process.exitCode = 1;
}
