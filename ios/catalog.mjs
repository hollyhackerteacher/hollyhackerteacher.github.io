import {readFile, writeFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';

const source = file => readFile(new URL('../annastudy/' + file, import.meta.url), 'utf8');
const html = await source('index.html');
const start = html.indexOf('const quests = [');
const end = html.indexOf("const key = 'apothecary-quest-v1'", start);
assert(start >= 0 && end > start, 'Study data boundaries changed');

// Evaluate only the trusted repository's data declarations at build time.
const prompts = html.slice(html.indexOf('const definitions = ['),html.indexOf('function makeQuestion('));
const catalog = runInNewContext(await source('teacher-data.js') + '\n' + html.slice(start, end) + prompts + `
  ({
    definitions, cases: pharmacyCases, clues,
    regions: quests.map(([name, icon, story], id) => ({id, name, icon, story})),
    cards: drugs.map(({id, quest, brands, generic, category, form, section}) =>
      ({id, quest, brands, generic, category, form, section}))
  })`, {}, {timeout: 2000});

assert.equal(catalog.cards.length, 280);
assert.equal(catalog.regions.length, 16);
for (const [index, card] of catalog.cards.entries()) {
  assert.equal(card.id, index);
  assert(catalog.regions[card.quest] && card.generic && card.category && card.brands[0]);
}
await writeFile(new URL('App/Catalog.json', import.meta.url), JSON.stringify(catalog));
console.log('Prepared', catalog.cards.length, 'study cards for Apothecary Quest.');
