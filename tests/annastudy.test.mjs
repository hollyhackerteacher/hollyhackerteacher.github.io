import test from 'node:test';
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

test('teacher sets append without changing the original drug IDs',()=>{
  assert.deepEqual(Array.from(sets,s=>s.drugs.length),[42,12,38,40,43,38]);
  assert.equal(sets.reduce((sum,set)=>sum+set.drugs.length,0),213);
  assert.equal(sets[0].offset,0);
  assert.equal(sets.at(-1).offset+sets.at(-1).drugs.length,213);
  for(const set of sets)for(const drug of set.drugs){
    assert.ok(drug.brands[0] && drug.generic && drug.section && /^IMG_\d+$/.test(drug.source));
  }
  const html=readFileSync(new URL('../annastudy/index.html',import.meta.url),'utf8');
  assert.match(html,/id:36\+set\.offset\+index/);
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
