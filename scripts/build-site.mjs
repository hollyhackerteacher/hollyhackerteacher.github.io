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
  await cp(new URL(path, root), new URL(path === 'annastudy' ? 'ApothecaryQuest' : path, output), {
    recursive: true,
    filter: source => !source.split(/[\\/]/).some(part => part.startsWith('.')) &&
      !source.replaceAll('\\', '/').endsWith('/assets/inventory.json')
  });
}

// Ubuntu proxies /_sync. GitHub Pages needs the public API origin.
const quest = new URL('ApothecaryQuest/index.html', output);
const html = await readFile(quest, 'utf8');
const localSync = '<meta name="annastudy-sync-api" content="/_sync">';
if (html.split(localSync).length !== 2) {
  throw new Error('Expected exactly one Ubuntu sync endpoint in the Quest source.');
}
await writeFile(quest, html.replace(localSync,
  '<meta name="annastudy-sync-api" content="https://annastudy-api.fireboltservices.com">'));

// Keep guide links on the same origin as the signed-in Pages session.
const guide = new URL('ApothecaryQuest/guide.html', output);
await writeFile(guide, (await readFile(guide, 'utf8')).replaceAll(
  'apothecaryquest.fireboltservices.com', 'www.fireboltservices.com/ApothecaryQuest'));

// Pages serves static files. Forward existing bookmarks, including ?parent and ?teacher.
await mkdir(new URL('annastudy/', output));
for (const page of ['index.html', 'guide.html', 'privacy.html']) {
  const target = '/ApothecaryQuest/' + (page === 'index.html' ? '' : page);
  await writeFile(new URL(`annastudy/${page}`, output), `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Apothecary Quest</title>
<script>location.replace("${target}" + location.search + location.hash)</script>
<noscript><meta http-equiv="refresh" content="0;url=${target}"></noscript>
</head><body><a href="${target}">Continue to Apothecary Quest</a></body></html>
`);
}
