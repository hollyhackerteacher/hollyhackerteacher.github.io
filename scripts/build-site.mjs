import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const output = new URL('../_site/', import.meta.url);

// Resolve and check the exact generated directory before recursive cleanup.
const rootPath = resolve(fileURLToPath(root));
const outputPath = resolve(fileURLToPath(output));
if (outputPath !== resolve(rootPath, '_site') || dirname(outputPath) !== rootPath) {
  throw new Error('Refusing to clean outside the generated site directory.');
}
await rm(outputPath, { recursive: true, force: true });

// Publish only website files. Credentials, tooling, tests and Git history never
// enter the Pages artifact. Each Actions run starts with a clean checkout.
await mkdir(output, { recursive: true });
for (const path of ['index.html', 'styles.css', 'script.js', 'shop.mjs', 'CNAME', 'google81804ec376f649d3.html', 'shop', 'assets', 'annastudy']) {
  await cp(new URL(path, root), new URL(path, output), {
    recursive: true,
    filter: source => !source.split(/[\\/]/).some(part => part.startsWith('.')) &&
      !source.replaceAll('\\', '/').endsWith('/assets/inventory.json')
  });
}

// Ubuntu proxies /_sync. GitHub Pages needs the public API origin.
const quest = new URL('annastudy/index.html', output);
const html = await readFile(quest, 'utf8');
const localSync = '<meta name="annastudy-sync-api" content="/_sync">';
if (html.split(localSync).length !== 2) {
  throw new Error('Expected exactly one Ubuntu sync endpoint in the Quest source.');
}
await writeFile(quest, html.replace(localSync,
  '<meta name="annastudy-sync-api" content="https://annastudy-api.fireboltservices.com">'));
