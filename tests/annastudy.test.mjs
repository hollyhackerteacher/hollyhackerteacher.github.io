import test from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root=new URL('../',import.meta.url);
const source=readFileSync(new URL('../annastudy/teacher-data.js',import.meta.url),'utf8');
const sets=vm.runInNewContext(source+';teacherSets');

const html=readFileSync(new URL('../annastudy/index.html',import.meta.url),'utf8');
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
    return {status:response.status,data:await response.json()};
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
    assert.equal(progress.data.extras.awards.length,1);
    assert.deepEqual(progress.data.usageAcknowledged,[id]);
    for(const purchase of [{id:'tx-one',item:'lantern'},{id:'tx-two',item:'fountain'}]){
      const changed=await request('/progress',{records:{},beds:Array(8).fill(null),
        extras:{purchases:[purchase]}});
      assert.equal(changed.status,200);
    }
    const merged=await request('/progress',{records:{},beds:Array(8).fill(null)});
    assert.deepEqual(merged.data.extras.purchases.map(item=>item.item),['lantern','fountain']);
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
    cwd:fileURLToPath(root),env:{...process.env,NODE_ENV:'test',ANNASTUDY_PASSWORD:'anna-pass',
      ANNASTUDY_PARENT_PASSWORD:'anna-parent',ANNASTUDY_JOIN_CODE:'catalyst',
      ANNASTUDY_TEST_MAIL_FILE:mailFile,ANNASTUDY_DATA:directory,PORT:String(port)},stdio:'ignore'
  });
  const request=async(path,body,token='')=>{
    const response=await fetch('http://127.0.0.1:'+port+path,{method:'POST',
      headers:{Origin:'https://www.fireboltservices.com','Content-Type':'application/json',
        ...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
    return {status:response.status,data:await response.json()};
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
    assert.equal((await request('/request-access',form(1,'incorrect'))).status,400);
    assert.equal((await request('/request-access',form(1))).status,200);
    assert.equal((await request('/request-access',form(2))).status,200);
    const messages=readFileSync(mailFile,'utf8').trim().split('\n').map(JSON.parse);
    assert.equal(messages.length,4);
    const loginFrom=message=>({username:message.text.match(/Username: ([^\n]+)/)[1],
      password:message.text.match(/Password: ([^\n]+)/)[1]});
    const [studentA,parentA,studentB,parentB]=await Promise.all(messages.map(message=>request('/login',loginFrom(message))));
    assert.ok([studentA,parentA,studentB,parentB].every(login=>login.status===200));
    assert.equal(studentA.data.accountId,parentA.data.accountId);
    assert.equal(studentB.data.accountId,parentB.data.accountId);
    assert.notEqual(studentA.data.accountId,studentB.data.accountId);
    const progress=await request('/progress',{records:{36:{stage:2,due:Date.now()}},beds:Array(8).fill(null)},studentA.data.token);
    assert.equal(progress.status,200);
    const studentBProgress=await request('/progress',{records:{},beds:Array(8).fill(null)},studentB.data.token);
    assert.equal(studentBProgress.status,200);
    assert.equal(studentBProgress.data.records[36],undefined);
    assert.equal((await request('/report',{},parentA.data.token)).data.records[36].stage,2);
    assert.equal((await request('/report',{},parentB.data.token)).data.records[36],undefined);
    assert.equal((await request('/report',{},studentA.data.token)).status,403);
    assert.equal((await request('/progress',{records:{},beds:[]},parentA.data.token)).status,403);
    assert.equal((await request('/guest-progress',{browserKey:'x',usage:[]})).status,401);
    assert.equal(JSON.parse(readFileSync(join(directory,'progress.json'),'utf8')).records[0].stage,3);
  }finally{
    child.kill();
    rmSync(directory,{recursive:true,force:true});
  }
});
