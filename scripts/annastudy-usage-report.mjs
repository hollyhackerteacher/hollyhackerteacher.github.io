import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const directory=process.env.ANNASTUDY_DATA;
if(!directory)throw new Error('Set ANNASTUDY_DATA.');
const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Denver',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(Date.now());
const get=type=>parts.find(part=>part.type===type).value;
const date=process.argv[2] || `${get('year')}-${get('month')}-${get('day')}`;
if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Error('Use a YYYY-MM-DD date.');
let usage={days:{}};
try{usage=JSON.parse(readFileSync(join(directory,'usage.json'),'utf8'));}
catch(error){if(error.code!=='ENOENT')throw error;}
const day=usage.days?.[date] || {};
const count=role=>Object.keys(day[role]||{}).length;
const minutes=role=>(Object.values(day[role]||{}).reduce((sum,seconds)=>sum+seconds,0)/60).toFixed(1);
const studentFiles=[join(directory,'progress.json'),...readdirSync(join(directory,'students')).filter(name=>name.endsWith('.json')).map(name=>join(directory,'students',name))];
let rounds=0,answers=0,answerSeconds=0;
for(const file of studentFiles){
  const progress=JSON.parse(readFileSync(file,'utf8'));
  for(const event of progress.activity||[]){
    const eventParts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Denver',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(event.finished);
    const part=type=>eventParts.find(item=>item.type===type).value;
    if(`${part('year')}-${part('month')}-${part('day')}`!==date)continue;
    rounds++;
    answers+=Number.isInteger(event.answers)?event.answers:0;
    answerSeconds+=Number.isInteger(event.seconds)?event.seconds:0;
  }
}
console.log(`Apothecary Quest usage for ${date} (Mountain time)\n`+
  `Students observed by server: ${count('student')} account(s), ${minutes('student')} estimated app minutes\n`+
  `Parents observed by server: ${count('parent')} account(s), ${minutes('parent')} estimated dashboard minutes\n`+
  `Teachers observed by server: ${count('teacher')} account(s), ${minutes('teacher')} estimated app minutes\n`+
  `Synced study activity: ${rounds} rounds, ${answers} answer attempts, ${(answerSeconds/60).toFixed(1)} recorded answering minutes\n\n`+
  `This report counts only activity that reached the server. A zero does not establish that nobody played: `+
  `offline use, unsynced browser progress, and play before tracking began may be missing. `+
  `App time is estimated from visible-page check-ins and may undercount short visits. `+
  `Counts include accounts that signed in but recorded zero minutes.`);
