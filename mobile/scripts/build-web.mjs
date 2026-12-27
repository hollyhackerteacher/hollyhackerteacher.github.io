import {cp,mkdir,rm} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const mobile=resolve(fileURLToPath(new URL('../',import.meta.url)));
const source=resolve(mobile,'../annastudy');
const output=resolve(mobile,'www');
if(dirname(output)!==mobile||dirname(source)!==dirname(mobile))
  throw new Error('Unexpected mobile build path.');
await rm(output,{recursive:true,force:true});
await mkdir(output,{recursive:true});
for(const file of ['index.html','teacher-data.js','teacher.js','map.js','adventure.js','adventure.css','apothecary.png','expansion.js','guide.html','privacy.html'])
  await cp(resolve(source,file),resolve(output,file));
console.log('Prepared Apothecary Quest web assets for the mobile app.');
