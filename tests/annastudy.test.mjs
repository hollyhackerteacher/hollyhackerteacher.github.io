import test from 'node:test';
import { runInNewContext } from 'node:vm';

test('focus isolates the chosen units and rotates daily mysteries',()=>{
  const html=readFileSync('annastudy/index.html','utf8');
  const drugs=[0,8,10,11,12,13,14,15].map(quest=>({quest}));
  const api=runInNewContext(html.slice(html.indexOf('const studyUnits='),html.indexOf('function unitButton()'))+';({focusUnits,focusCards,adventurePool})',{drugs});
  assert.equal(api.focusCards().length,8);
  api.focusUnits.add(0);
  assert.deepEqual(api.focusCards().map(d=>d.quest),[0,8]);
  api.focusUnits.add(12);
  assert.deepEqual(api.adventurePool(2).map(d=>d.quest),[0,8]);
  assert.equal(api.adventurePool(3)[0].quest,12);
  api.focusUnits.clear();
  assert.equal(api.adventurePool(0)[0].quest,10);
});

test('spell power, recovery and battle upgrades match the native duel',()=>{
  const source=readFileSync('annastudy/expansion.js','utf8');
  const {Duel,battleGear}=runInNewContext(source.slice(source.indexOf('const battleGear='),source.indexOf('const decorations='))+';({Duel,battleGear})');
  const fight=new Duel([]);
  for(const power of [10,12,14]){
    fight.strike(true);
    assert.equal(fight.message.endsWith(power+' damage'),true);
  }
  assert.equal(fight.wins,1);
  fight.strike(false);
  assert.deepEqual([fight.guard,fight.hp,fight.combo,fight.best],[2,30,0,3]);
  const armed=new Duel(battleGear.map(g=>({item:g.id})));
  armed.strike(true);
  for(let i=0;i<3;i++)armed.strike(false);
  assert.deepEqual([armed.guard,armed.hp],[1,17]);
  armed.strike(false);
  assert.equal(armed.hp,30);
  for(let i=0;i<3;i++)armed.strike(true);
  assert.equal(armed.guard,4);
  assert.match(armed.message,/23 damage/);
});

import { createHash, randomFillSync, scryptSync } from 'node:crypto';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import {streakFor,grantStreakAwards} from '../scripts/annastudy-streak.mjs';
import {dueReport} from '../scripts/annastudy-digest-time.mjs';

const root=new URL('../',import.meta.url);
test('streak requires three recorded answers on consecutive Mountain days and awards once',()=>{
  const now=Date.parse('2026-12-17T19:00:00Z');
  const activity=['2026-12-14T18:00:00Z','2026-12-15T18:00:00Z','2026-12-16T18:00:00Z','2026-12-17T18:00:00Z']
    .map((stamp,i)=>({id:String(i),finished:Date.parse(stamp),answers:3,completed:true}));
  const state={activity,extras:{awards:[]}};
  assert.equal(streakFor(activity.slice(0,3),now).current,3);
  assert.equal(grantStreakAwards(state,now).current,4);
  grantStreakAwards(state,now);
  assert.deepEqual(state.extras.awards.map(item=>item.coins),[2]);
  assert.equal(streakFor([...activity,{finished:now,answers:1,completed:true}],now).current,4);
});
test('parent delivery time selects the correct Mountain study day',()=>{
  const at=value=>Date.parse(value);
  assert.equal(dueReport('20:30',at('2026-12-18T03:29:00Z')),'');
  assert.equal(dueReport('20:30',at('2026-12-18T03:30:00Z')),'2026-12-17');
  assert.equal(dueReport('07:10',at('2026-12-18T14:10:00Z')),'2026-12-17');
  assert.equal(dueReport('20:30',at('2026-12-18T03:31:00Z'),at('2026-12-18T03:31:00Z')),'');
  assert.equal(dueReport('20:30',at('2026-07-18T02:30:00Z')),'2026-07-17');
});
test('Anna legacy parent link migrates without replacing login credentials',()=>{
  const directory=mkdtempSync(join(tmpdir(),'annastudy-parent-link-'));
  const passwordFile=join(directory,'parent-password');
  writeFileSync(passwordFile,'legacy-pass');
  writeFileSync(join(directory,'accounts.json'),JSON.stringify({users:{},students:{},shares:{}}));
  const run=()=>execFileSync(process.execPath,[fileURLToPath(new URL('../scripts/annastudy-link-legacy-parent.mjs',import.meta.url))],
    {cwd:fileURLToPath(root),env:{...process.env,ANNASTUDY_DATA:directory,
      ANNASTUDY_LEGACY_PARENT_EMAIL:'davidbowmanbyu@gmail.com',
      ANNASTUDY_ADDITIONAL_PARENT_RECIPIENT:'s_lore@hotmail.com',ANNASTUDY_PARENT_PASSWORD_FILE:passwordFile}});
  try{
    run();
    const first=JSON.parse(readFileSync(join(directory,'accounts.json'),'utf8'));
    assert.equal(first.users.parent.dailyEmailTime,'20:30');
    assert.deepEqual(first.users.parent.dailyEmailAdditionalRecipients,['s_lore@hotmail.com']);
    assert.equal(first.students.anna.studentUsername,'Anna');
    assert.equal(first.users.parent.hash.length,64);
    run();
    const second=JSON.parse(readFileSync(join(directory,'accounts.json'),'utf8'));
    assert.equal(second.users.parent.hash,first.users.parent.hash);
    assert.deepEqual(second.users.parent.dailyEmailAdditionalRecipients,['s_lore@hotmail.com']);
  }finally{rmSync(directory,{recursive:true,force:true});}
});
const source=readFileSync(new URL('../annastudy/teacher-data.js',import.meta.url),'utf8');
const sets=vm.runInNewContext(source+';teacherSets');

const html=readFileSync(new URL('../annastudy/index.html',import.meta.url),'utf8');
const boatDocks=vm.runInNewContext(readFileSync(new URL('../annastudy/map.js',import.meta.url),'utf8')+';boatDocks');
test('the boat reaches each teacher village exactly once in three pairs',()=>{
  assert.deepEqual(Array.from(boatDocks,dock=>Array.from(dock.villages)),[[10,11],[12,13],[14,15]]);
  assert.equal(new Set(boatDocks.flatMap(dock=>dock.villages)).size,sets.length);
  assert.ok(boatDocks.every(dock=>dock.villages.length===2));
});
test('study events get unique IDs when Safari lacks randomUUID',()=>{
  const source=html.slice(html.indexOf('function newEventId(){'),html.indexOf('const search='));
  const makeId=vm.runInNewContext(source+';newEventId',{
    crypto:{getRandomValues:array=>randomFillSync(array)},Uint8Array
  });
  const ids=Array.from({length:200},makeId);
  assert.equal(new Set(ids).size,ids.length);
  assert.ok(ids.every(id=>/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id)));
});
const assembly=html.slice(html.indexOf('const drugs ='),html.indexOf('const key ='));
const catalog=vm.runInNewContext(source+'\n'+assembly+'\ndrugs',{
  rows:Array.from({length:36},()=>[0,'original','original','original']),forms:[],schedules:[],notes:[]
});

test('teacher entries preserve every prior ID and append the verified rows',()=>{
  assert.deepEqual(Array.from(sets,s=>s.drugs.length),[42,37,40,40,47,38]);
  assert.equal(catalog.length,280);
  assert.deepEqual(Array.from(catalog,d=>d.id),Array.from({length:280},(_,i)=>i));
  const identity=Array.from(catalog.slice(36,249),d=>[d.id,d.quest,d.brands,d.generic]);
  assert.equal(createHash('sha256').update(JSON.stringify(identity)).digest('hex'),'abb4141c28192064dbdefdcef1434710761c3d2eb664130881f68c3453750e7c');
  assert.deepEqual(Array.from(catalog.slice(249),d=>d.quest),[...Array(25).fill(11),...Array(2).fill(12),...Array(4).fill(14)]);
  for(const set of sets)for(const drug of set.drugs){
    assert.ok(drug.brands[0] && drug.generic && drug.section && /^IMG_\d+$/.test(drug.source));
  }
  assert.match(html,/apothecary-quest-v1/);
  assert.match(html,/apothecary-homestead-v1/);
});

test('APNs routes generic alerts without family details and retires invalid registrations',async()=>{
  const source=readFileSync(new URL('../scripts/annastudy-sync.mjs',import.meta.url),'utf8');
  const code=source.slice(source.indexOf('const {APNS_KEY_FILE'),source.indexOf('createServer(async'));
  assert.ok(code.includes('async function sendNudges'));
  const {EventEmitter}=await import('node:events');
  const {generateKeyPairSync,sign}=await import('node:crypto');
  const {privateKey}=generateKeyPairSync('ec',{namedCurve:'P-256'});
  const now=Date.now();
  const devices=['sandbox','production'].map((environment,i)=>({
    studentId:'first',deviceToken:String(i).repeat(64),environment,expires:now+10000
  }));
  const saved=[...devices,{...devices[0],studentId:'second'},{...devices[1],expires:now-1}];
  const requests=[];
  const send=vm.runInNewContext(code+';sendNudges',{
    process:{env:{APNS_TEAM_ID:'team',APNS_KEY_ID:'key',APNS_KEY_FILE:'test'}},
    devices:saved,Buffer,sign,readFileSync:()=>privateKey,
    saveDevices:next=>saved.splice(0,saved.length,...next),
    connect:host=>Object.assign(new EventEmitter(),{setTimeout(){},destroy(){},
      request(headers){
        const stream=new EventEmitter();
        stream.resume=()=>{};
        stream.end=body=>{
          requests.push({host,headers,body:JSON.parse(body)});
          stream.emit('response',{':status':host.includes('sandbox')?410:200});
        };
        return stream;
      }
    })
  });
  assert.equal(await send('first'),true);
  assert.deepEqual(requests.map(r=>r.host),['https://api.sandbox.push.apple.com','https://api.push.apple.com']);
  assert.equal(saved.includes(devices[0]),false);
  for(const {headers,body} of requests){
    assert.equal(headers['apns-topic'],'com.fireboltservices.apothecaryquest');
    assert.equal(headers['apns-push-type'],'alert');
    assert.match(headers.authorization,/^bearer \S+$/);
    assert.deepEqual(body,{aps:{alert:{title:'Apothecary Quest',body:'You have a study reminder.'},sound:'default'}});
  }
});

async function freePort(){
  const server=createServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const port=server.address().port;
  await new Promise(resolve=>server.close(resolve));
  return port;
}

test('older progress survives expanded sync and parent report includes new activity',async()=>{
  const directory=mkdtempSync(join(tmpdir(),'annastudy-migration-'));
  const port=await freePort();
  const originalDue=Date.now()+86400000;
  writeFileSync(join(directory,'progress.json'),JSON.stringify({
    records:{0:{stage:3,due:originalDue}},
    beds:[{type:0,planted:Date.now()},null,null,null,null,null,null,null],
    activity:[]
  }));
  const child=spawn(process.execPath,[fileURLToPath(new URL('../scripts/annastudy-sync.mjs',import.meta.url))],{
    cwd:fileURLToPath(root),
    env:{...process.env,ANNASTUDY_PASSWORD:'test-student',ANNASTUDY_PARENT_PASSWORD:'test-parent',
      ANNASTUDY_DATA:directory,PORT:String(port)},stdio:'ignore'
  });
  let studentToken='';
  const request=async(path,body,token=studentToken)=>{
    const response=await fetch('http://127.0.0.1:'+port+path,{method:'POST',
      headers:{Origin:'https://www.fireboltservices.com','Content-Type':'application/json',
        ...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
    return {status:response.status,data:response.status===204?null:await response.json()};
  };
  try{
    let login;
    for(let i=0;i<40;i++){
      try{login=await request('/login',{username:'Anna',password:'test-student'});break;}
      catch{await new Promise(resolve=>setTimeout(resolve,75));}
    }
    assert.equal(login?.status,200);
    studentToken=login.data.token;
    const id='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
    const areas=Array.from({length:17},(_,i)=>i===10?[8,10]:[0,0]);
    const event={id,mode:'boss',finished:Date.now(),areas,answers:10,seconds:45,completed:true,
      missed:[{drugId:36,prompt:'Choose a name',correct:'Bupropion'}],
      config:{villages:[10],count:10,difficulty:'standard',selection:'mixed'}};
    const progress=await request('/progress',{records:{36:{stage:1,due:Date.now()}},
      beds:Array(8).fill(null),usage:[event],
      extras:{awards:[{id:'mastery-36-1',coins:2}],purchases:[],placed:[],passed:[],
        costumeChoices:{},bossWins:[]}});
    assert.equal(progress.status,200);
    assert.equal(progress.data.records[0].stage,3);
    assert.equal(progress.data.records[0].due,originalDue);
    assert.equal(progress.data.records[36].stage,1);
    assert.equal(progress.data.beds[0].type,0);
    assert.equal(progress.data.extras.awards.length,2);
    assert.deepEqual(progress.data.usageAcknowledged,[id]);
    for(const purchase of [{id:'tx-one',item:'lantern'},{id:'tx-two',item:'fountain'},
      {id:'gear-ember',item:'ember'},{id:'gear-ember',item:'ember'},{id:'invalid',item:'ward'}]){
      const changed=await request('/progress',{records:{},beds:Array(8).fill(null),
        extras:{purchases:[purchase]}});
      assert.equal(changed.status,200);
    }
    const merged=await request('/progress',{records:{},beds:Array(8).fill(null)});
    assert.deepEqual(merged.data.extras.purchases.map(item=>item.item),['lantern','fountain','ember']);
    const parent=await request('/login',{username:'parent',password:'test-parent'},'');
    assert.equal(parent.status,200);
    const report=await request('/report',{},parent.data.token);
    assert.equal(report.status,200);
    assert.equal(report.data.activity[0].missed[0].drugId,36);
    assert.deepEqual(report.data.activity[0].config.villages,[10]);
  }finally{
    child.kill();
    rmSync(directory,{recursive:true,force:true});
  }
});

test('class requests issue separate logins and isolate student and parent data',async()=>{
  const directory=mkdtempSync(join(tmpdir(),'annastudy-accounts-'));
  const port=await freePort();
  const mailFile=join(directory,'sent-mail.jsonl');
  writeFileSync(join(directory,'progress.json'),JSON.stringify({records:{0:{stage:3,due:Date.now()}},beds:Array(8).fill(null)}));
  const child=spawn(process.execPath,[fileURLToPath(new URL('../scripts/annastudy-sync.mjs',import.meta.url))],{
    cwd:fileURLToPath(root),env:{...process.env,NODE_ENV:'test',APNS_KEY_FILE:'',ANNASTUDY_PASSWORD:'anna-pass',
      ANNASTUDY_PARENT_PASSWORD:'anna-parent',ANNASTUDY_JOIN_CODE:'catalyst',
      ANNASTUDY_TEST_MAIL_FILE:mailFile,ANNASTUDY_DATA:directory,PORT:String(port)},stdio:'ignore'
  });
  const request=async(path,body,token='')=>{
    const response=await fetch('http://127.0.0.1:'+port+path,{method:'POST',
      headers:{Origin:'https://www.fireboltservices.com','Content-Type':'application/json',
        ...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
    return {status:response.status,data:response.status===204?null:await response.json()};
  };
  const form=(number,joinCode='CaTaLySt')=>({studentFirstName:'Learner',studentEmail:`student${number}@example.com`,
    parentFirstName:'Parent',parentEmail:`parent${number}@example.com`,joinCode,agreed:true});
  try{
    let ready=false;
    for(let i=0;i<40;i++){
      try{await request('/login',{username:'Anna',password:'wrong'});ready=true;break;}
      catch{await new Promise(resolve=>setTimeout(resolve,75));}
    }
    assert.ok(ready);
    const tester={username:'testplayer',password:'fixture-only'};
    assert.equal((await request('/login',tester)).status,401);
    const salt='ab'.repeat(16);
    writeFileSync(join(directory,'practice-login.json'),JSON.stringify({salt,
      hash:scryptSync(tester.password,Buffer.from(salt,'hex'),32).toString('hex')}));
    assert.equal((await request('/login',{...tester,password:'bad'})).status,401);
    const one=(await request('/login',tester)).data;
    const two=(await request('/login',tester)).data;
    assert.match(one.accountId,/^practice-/);
    assert.notEqual(one.accountId,two.accountId);
    const blank={records:{},beds:[]};
    await request('/progress',{records:{7:{stage:2,due:0}},beds:[],adventure:{shop:2}},one.token);
    const current=(await request('/progress',blank,one.token)).data;
    assert.equal(current.records[7].stage,2);
    assert.equal(current.adventure.shop,2);
    const arrange=async(item,stamp)=>(await request('/progress',{...blank,
      extras:{placed:[item],slotTimes:[stamp]}},one.token)).data.extras.placed[0];
    assert.equal(await arrange('lantern',1),'lantern');
    assert.equal(await arrange(null,2),null);
    assert.equal(await arrange('lantern',1),null);
    assert.deepEqual((await request('/progress',blank,two.token)).data.records,{});
    assert.equal((await request('/heartbeat',{},one.token)).status,204);
    assert.equal((await request('/family',{action:'read'},one.token)).status,200);
    for(const path of ['/family','/share-teacher','/report','/student-shares'])
      assert.equal((await request(path,{action:'subscribe'},one.token)).status,403);
    for(const path of ['students/'+one.accountId+'.json','usage.json','accounts.json'])
      assert.throws(()=>readFileSync(join(directory,path)),{code:'ENOENT'});
    const newOrigin=await fetch('http://127.0.0.1:'+port+'/login',{method:'OPTIONS',
      headers:{Origin:'https://apothecaryquest.fireboltservices.com','Access-Control-Request-Method':'POST'}});
    assert.equal(newOrigin.status,204);
    assert.equal(newOrigin.headers.get('access-control-allow-origin'),'https://apothecaryquest.fireboltservices.com');
    for(const origin of ['capacitor://localhost','https://localhost']){
      const native=await fetch('http://127.0.0.1:'+port+'/login',{method:'OPTIONS',
        headers:{Origin:origin,'Access-Control-Request-Method':'POST'}});
      assert.equal(native.status,204);
      assert.equal(native.headers.get('access-control-allow-origin'),origin);
    }
    assert.equal((await request('/request-access',form(1,'incorrect'))).status,400);
    assert.equal((await request('/request-access',form(1))).status,200);
    assert.equal((await request('/request-access',form(2))).status,200);
    const messages=readFileSync(mailFile,'utf8').trim().split('\n').map(JSON.parse);
    assert.equal(messages.length,4);
    const loginFrom=message=>({username:message.text.match(/Username: ([^\n]+)/)[1],
      password:message.text.match(/Password: ([^\n]+)/)[1]});
    assert.ok(messages.every(message=>/^[a-z]{12}$/.test(loginFrom(message).password)));
    for(const [i,portal] of [[1,'student'],[0,'parent'],[0,'teacher']]){
      const denied=await request('/login',{...loginFrom(messages[i]),portal});
      assert.equal(denied.status,403);
      assert.equal(denied.data.token,undefined);
    }
    const [studentA,parentA,studentB,parentB]=await Promise.all(messages.map(message=>request('/login',loginFrom(message))));
    assert.ok([studentA,parentA,studentB,parentB].every(login=>login.status===200));
    assert.equal(studentA.data.accountId,parentA.data.accountId);
    assert.equal(studentB.data.accountId,parentB.data.accountId);
    assert.notEqual(studentA.data.accountId,studentB.data.accountId);
    const family=(login,action,input={})=>request('/family',{action,...input},login.data.token);
    const goal={kind:'mastery',target:1,reward:'30 minutes of screen time',studentId:studentB.data.accountId};
    assert.equal((await family(studentA,'create',goal)).status,403);
    assert.equal((await family(parentA,'create',{...goal,target:281})).status,400);
    const created=await family(parentA,'create',goal);
    assert.equal(created.status,200);
    const id=created.data.family.goals[0].id;
    assert.equal((await family(parentA,'give',{id})).status,409);
    assert.equal((await family(parentB,'remove',{id})).status,404);
    assert.equal((await family(studentB,'read')).data.family.goals.length,0);
    const sync=await request('/progress',{records:{279:{stage:3,due:Date.now()}},beds:[{type:0,planted:Date.now()}],family:{goals:[]}},studentA.data.token);
    assert.ok(sync.data.family.goals[0].earned);
    const preview=(await request('/report',{studentId:studentB.data.accountId},parentA.data.token)).data;
    assert.equal(preview.beds[0].type,0);
    assert.equal(preview.records[279].stage,3);
    assert.equal(preview.token,undefined);
    const separate=(await request('/report',{studentId:studentA.data.accountId},parentB.data.token)).data;
    assert.equal(separate.beds[0],null);
    assert.equal(separate.records[279],undefined);
    assert.equal((await family(studentA,'give',{id})).status,403);
    assert.ok((await family(parentA,'give',{id})).data.family.goals[0].given);
    assert.equal((await family(parentA,'give',{id})).status,409);
    const custom=(await family(parentA,'create',{kind:'custom',title:'Read together',reward:'Candy'})).data.family.goals[0];
    assert.ok((await family(parentA,'confirm',{id:custom.id})).data.family.goals[0].earned);
    const streak=(await family(parentA,'create',{kind:'streak',target:3,reward:'$5'})).data.family.goals[0];
    assert.equal((await family(parentA,'confirm',{id:streak.id})).status,409);
    assert.equal((await family(parentA,'remove',{id:streak.id})).status,200);
    const chest=await family(parentA,'create',{kind:'new',target:1,reward:'Movie night',mystery:true});
    const box=chest.data.family.goals[0];
    assert.equal(box.reward,'Movie night');
    assert.equal(box.current,0);
    assert.equal((await family(studentA,'open',{id:box.id})).status,409);
    assert.equal((await family(studentB,'open',{id:box.id})).status,404);
    assert.equal((await family(parentA,'open',{id:box.id})).status,403);
    const play=async(adventure,records={})=>(await request('/progress',{records,beds:[],adventure},studentA.data.token)).data;
    const unlocked=await play({shop:2,medals:1,recipes:2,pets:1,speed:7},{2:{stage:3,due:Date.now()}});
    assert.ok(unlocked.family.goals[0].earned);
    assert.ok(!JSON.stringify(unlocked).includes('Movie night'));
    assert.ok(!JSON.stringify((await family(studentA,'read')).data).includes('Movie night'));
    const merged=await play({shop:1,recipes:1,medals:2,pets:99,speed:3,vaults:4});
    assert.deepEqual(merged.adventure,{shop:2,speed:7,daily:0,pets:1,recipes:3,vaults:4,medals:3,decor:0});
    assert.deepEqual((await play()).adventure,merged.adventure);
    assert.equal((await family(parentA,'give',{id:box.id})).status,409);
    assert.equal((await family(studentA,'open',{id:box.id})).data.family.goals[0].reward,'Movie night');
    assert.equal((await family(studentA,'open',{id:box.id})).status,409);
    assert.equal((await family(parentA,'give',{id:box.id})).status,200);
    const device={installation:'a'.repeat(36),deviceToken:'12'.repeat(32),environment:'sandbox'};
    assert.equal((await family(parentA,'subscribe',device)).status,403);
    assert.equal((await family(studentA,'subscribe',{...device,environment:'bogus'})).status,400);
    assert.equal((await family(studentA,'subscribe',device)).status,200);
    const sent=await family(parentA,'nudge',{message:'Ready?',studentId:studentB.data.accountId});
    assert.equal(sent.data.pushAccepted,false);
    assert.equal((await family(parentA,'nudge',{message:'Again'})).status,429);
    assert.equal((await family(studentB,'read')).data.family.nudge,null);
    const inbox=(await family(studentA,'read')).data.family;
    assert.equal(inbox.nudge.message,'Ready?');
    assert.equal((await family(studentA,'dismiss',{id:'wrong'})).status,409);
    assert.ok((await family(studentA,'dismiss',{id:inbox.nudge.id})).data.family.nudge.seen);
    assert.equal((await family(studentA,'unsubscribe',device)).status,200);
    assert.deepEqual(JSON.parse(readFileSync(join(directory,'ios-devices.json'),'utf8')),[]);
    const progress=await request('/progress',{studentId:studentB.data.accountId,records:{36:{stage:2,due:Date.now()}},beds:Array(8).fill(null)},studentA.data.token);
    assert.equal(progress.status,200);
    const studentBProgress=await request('/progress',{records:{},beds:Array(8).fill(null)},studentB.data.token);
    assert.equal(studentBProgress.status,200);
    assert.equal(studentBProgress.data.records[36],undefined);
    assert.equal((await request('/report',{studentId:studentB.data.accountId},parentA.data.token)).data.records[36].stage,2);
    assert.equal((await request('/report',{studentId:studentA.data.accountId},parentB.data.token)).data.records[36],undefined);
    assert.equal((await request('/report',{},studentA.data.token)).status,403);
    assert.equal((await request('/progress',{records:{},beds:[]},parentA.data.token)).status,403);
    assert.equal((await request('/parent-email-preference',{enabled:true},studentA.data.token)).status,403);
    assert.equal((await request('/report',{},parentA.data.token)).data.dailyEmail,false);
    assert.equal((await request('/parent-email-preference',{enabled:true,time:'25:00'},parentA.data.token)).status,400);
    assert.equal((await request('/parent-email-preference',{enabled:true,time:'20:30'},parentA.data.token)).status,200);
    assert.equal((await request('/report',{},parentA.data.token)).data.dailyEmail,true);
    assert.equal((await request('/report',{},parentA.data.token)).data.dailyEmailTime,'20:30');
    assert.equal((await request('/report',{},parentB.data.token)).data.dailyEmail,false);
    const event={id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',mode:'names',finished:Date.now(),
      areas:Array.from({length:17},(_,i)=>i===10?[3,3]:[0,0]),answers:3,seconds:40,completed:true};
    const studied=await request('/progress',{records:{},beds:Array(8).fill(null),usage:[event]},studentA.data.token);
    assert.equal(studied.data.streak.current,1);
    assert.ok(studied.data.extras.awards.some(item=>item.id.startsWith('streak-day-')));
    assert.equal((await request('/report',{},parentB.data.token)).data.activity.length,0);
    const digestParts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Denver',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(Date.now());
    const digestPart=type=>digestParts.find(item=>item.type===type).value;
    const digestDate=`${digestPart('year')}-${digestPart('month')}-${digestPart('day')}`;
    const accountsPath=join(directory,'accounts.json');
    const digestAccounts=JSON.parse(readFileSync(accountsPath,'utf8'));
    digestAccounts.users[loginFrom(messages[1]).username].dailyEmailAdditionalRecipients=['second-parent@example.com'];
    writeFileSync(accountsPath,JSON.stringify(digestAccounts));
    const digest=()=>execFileSync(process.execPath,[fileURLToPath(new URL('../scripts/annastudy-parent-digest.mjs',import.meta.url)),digestDate],
      {cwd:fileURLToPath(root),env:{...process.env,NODE_ENV:'test',ANNASTUDY_TEST_MAIL_FILE:mailFile,ANNASTUDY_DATA:directory},encoding:'utf8'});
    assert.match(digest(),/reports sent.*: 2/);
    assert.match(digest(),/reports sent.*: 0/);
    const digestMail=JSON.parse(readFileSync(mailFile,'utf8').trim().split('\n').at(-1));
    assert.equal(digestMail.to,'second-parent@example.com');
    assert.match(digestMail.text,/Recorded answer attempts: 3/);
    const sentLedger=JSON.parse(readFileSync(join(directory,'parent-digest-sent.json'),'utf8'));
    assert.deepEqual(sentLedger[digestDate][loginFrom(messages[1]).username],['parent1@example.com','second-parent@example.com']);
    assert.equal((await request('/parent-email-preference',{enabled:false},parentA.data.token)).status,200);
    assert.equal((await request('/guest-progress',{browserKey:'x',usage:[]})).status,401);
    const invite=await request('/share-teacher',{firstName:'Mira',lastInitial:'Q',teacherEmail:'teacher@example.com'},studentA.data.token);
    assert.equal(invite.status,200);
    const teacherMail=JSON.parse(readFileSync(mailFile,'utf8').trim().split('\n').at(-1));
    assert.match(teacherMail.text,/Mira Q\./);
    assert.match(loginFrom(teacherMail).password,/^[a-z]{12}$/);
    const blocked=await request('/login',{...loginFrom(teacherMail),portal:'student'});
    assert.equal(blocked.status,403);
    assert.equal(blocked.data.token,undefined);
    const teacher=await request('/login',loginFrom(teacherMail));
    assert.equal(teacher.data.role,'teacher');
    assert.equal((await family(teacher,'read')).status,403);
    assert.equal((await family(teacher,'nudge',{message:'Hi'})).status,403);
    const listed=await request('/teacher-students',{},teacher.data.token);
    assert.deepEqual(listed.data.students.map(row=>row.studentId),[studentA.data.accountId]);
    assert.equal(listed.data.students[0].firstName,'Mira');
    assert.equal((await request('/teacher-report',{studentId:studentA.data.accountId},teacher.data.token)).data.records[36].stage,2);
    assert.equal((await request('/teacher-report',{studentId:studentB.data.accountId},teacher.data.token)).status,403);
    assert.equal((await request('/teacher-students',{},parentA.data.token)).status,403);
    const demo=await request('/progress',{records:{42:{stage:1,due:Date.now()}},beds:Array(8).fill(null)},teacher.data.token);
    assert.equal(demo.status,200);
    assert.equal((await request('/teacher-report',{studentId:studentA.data.accountId},teacher.data.token)).data.records[42],undefined);
    assert.equal((await request('/share-teacher',{firstName:'Lina',lastInitial:'R',teacherEmail:'teacher@example.com'},studentB.data.token)).status,200);
    assert.equal((await request('/teacher-students',{},teacher.data.token)).data.students.length,2);
    assert.equal((await request('/revoke-teacher',{teacherEmail:'teacher@example.com'},studentA.data.token)).status,200);
    assert.equal((await request('/teacher-report',{studentId:studentA.data.accountId},teacher.data.token)).status,403);
    assert.equal((await request('/teacher-students',{},teacher.data.token)).data.students.length,1);
    assert.equal((await request('/heartbeat',{},studentA.data.token)).status,204);
    assert.equal((await request('/heartbeat',{},parentA.data.token)).status,204);
    assert.equal((await request('/heartbeat',{},teacher.data.token)).status,204);
    const summary=execFileSync(process.execPath,[fileURLToPath(new URL('../scripts/annastudy-usage-report.mjs',import.meta.url))],
      {cwd:fileURLToPath(root),env:{...process.env,ANNASTUDY_DATA:directory},encoding:'utf8'});
    assert.match(summary,/Students observed by server: 2 account\(s\)/);
    assert.match(summary,/Parents observed by server: 2 account\(s\)/);
    assert.match(summary,/Teachers observed by server: 1 account\(s\)/);
    assert.match(summary,/Synced study activity: 1 rounds/);
    assert.equal(Object.keys(JSON.parse(readFileSync(join(directory,'usage.json'),'utf8')).days).length,1);
    assert.doesNotMatch(summary,/student1@example.com|teacher@example.com/);
    assert.equal(JSON.parse(readFileSync(join(directory,'progress.json'),'utf8')).records[0].stage,3);
  }finally{
    child.kill();
    rmSync(directory,{recursive:true,force:true});
  }
});

test('idle student sessions expire on the server',async()=>{
  const directory=mkdtempSync(join(tmpdir(),'annastudy-idle-'));
  const port=await freePort();
  const child=spawn(process.execPath,[fileURLToPath(new URL('../scripts/annastudy-sync.mjs',import.meta.url))],{
    cwd:fileURLToPath(root),env:{...process.env,ANNASTUDY_PASSWORD:'test-student',ANNASTUDY_DATA:directory,
      ANNASTUDY_IDLE_MS:'500',PORT:String(port)},stdio:'ignore'
  });
  const request=async(path,body,token='')=>{
    const response=await fetch('http://127.0.0.1:'+port+path,{method:'POST',
      headers:{Origin:'https://www.fireboltservices.com','Content-Type':'application/json',
        ...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
    return {status:response.status,data:await response.json()};
  };
  try{
    let login;
    for(let i=0;i<40;i++){
      try{login=await request('/login',{username:'Anna',password:'test-student'});break;}
      catch{await new Promise(resolve=>setTimeout(resolve,75));}
    }
    assert.equal(login?.status,200);
    await new Promise(resolve=>setTimeout(resolve,650));
    assert.equal((await request('/progress',{records:{},beds:Array(8).fill(null)},login.data.token)).status,401);
  }finally{child.kill();rmSync(directory,{recursive:true,force:true});}
});

test('student form rejects misrouted sessions before writing storage',async()=>{
  const handler=html.slice(html.indexOf('form.onsubmit=async event=>',html.indexOf('function openAccount()')),html.indexOf("    document.querySelector('#show-request')"));
  for(const role of ['teacher','parent']){
    let revoked=false;
    const form={querySelector:()=>({value:'fixture'})};
    const context={form,document:{querySelector:()=>({})},browserKey:'',syncEndpoint:'',AbortSignal,
      api:async(path,payload)=>{
        assert.equal(payload.portal,'student');
        return {ok:true,json:async()=>({role,token:'demo',accountId:'child'})};
      },fetch:async(path,options)=>{revoked=options.method==='DELETE';},
      sessionStorage:{setItem(){throw Error('unexpected storage write');}}};
    vm.runInNewContext(handler,context);
    await form.onsubmit({preventDefault(){}});
    assert.ok(revoked);
    assert.equal(context.accountId,undefined);
  }
});
test('mixed practice and verified tetracycline entries stay consistent',()=>{
  const data=vm.runInNewContext(source+'\n'+html.slice(html.indexOf('const quests = ['),html.indexOf("const key = 'apothecary-quest-v1'"))+'\n({drugs,clues})');
  assert.equal(data.drugs.find(d=>d.generic==='Doxycycline').category,'Tetracycline antibiotic');
  assert.equal(data.clues.find(c=>c[0]==='-cycline')[1],'Tetracycline antibiotic');
  assert.match(html,/slice\(0,8\), 'facts', 'Mixed challenge'/);
  assert.ok(html.includes('due:now+10*60000'));
});
