// Optional offline browser regression. Run from the repository root with Playwright and Chrome.
const {chromium}=require('playwright');
const fs=require('fs'), assert=require('node:assert/strict');
async function check(browser,site){
const ctx=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
const p=await ctx.newPage(), errors=[],files=new Set();
p.setDefaultTimeout(8500);
p.on('pageerror',e=>errors.push(e.message));
p.on('response',r=>{if(/battle-ui|assets\/battle/.test(r.url())&&r.ok())files.add(r.url().split('/').pop().split('?')[0])});
{
 await p.route('**/*',r=>{
   const url=new URL(r.request().url());
   const path='annastudy/'+(url.pathname.slice(1)||'index.html');
   return url.origin===site.slice(0,-1)&&fs.existsSync(path)&&fs.statSync(path).isFile()?r.fulfill({path}):r.abort();
 });
 await p.addInitScript(()=>{sessionStorage.setItem('apothecary-session','mock');sessionStorage.setItem('apothecary-account','practice-mock')});
}
const tap=s=>p.locator(s).first().tap();
const wait=ms=>p.waitForTimeout(ms);
const pause=async timed=>{
 await tap('[aria-label="Pause battle"]');await p.waitForFunction(()=>BattleUI.paused&&document.querySelector('dialog[open]'));
 if(timed)await wait(300);
 const timer=()=>p.locator('#seconds').textContent();
 const left=timed?await timer():null;
 await wait(timed?2200:150);
 if(timed)assert.equal(await timer(),left);
 await tap('[data-resume]');await p.waitForFunction(()=>!BattleUI.paused);
 if(timed){await wait(1300);assert(parseInt(await timer())<parseInt(left));console.log('clock',left,'held, resumed',await timer())}
};
const layout=async()=>{await p.waitForSelector('.combat-shell');let result=await p.evaluate(()=>{const buttons=[...document.querySelectorAll('.combat-spells button')];return [buttons.length,buttons.every(b=>{let r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.height>=44&&b.scrollWidth<=b.clientWidth+2}),document.documentElement.scrollWidth<=innerWidth+1]});assert.deepEqual(result,[4,true,true])};
const soloAnswer=async correct=>{
 const idx=await p.evaluate(good=>{
 const brand=document.querySelector('.combat-question').textContent.slice('Which generic name matches '.length,-1);
 const matches=drugs.filter(d=>d.brands.includes(brand)).map(d=>d.generic);
 return [...document.querySelectorAll('.combat-spells button')].findIndex(b=>matches.includes(b.textContent)===good)
 },correct);assert(idx>=0);
 await tap('[data-play=choice][data-index="'+idx+'"]');
};
try{
await p.goto(site);
await p.waitForSelector('.solo-entry');assert(await p.evaluate(()=>practiceSession));
await p.evaluate(()=>QuestAdventure.merge({decor:8}));
await tap('.solo-entry');await tap('[data-play=run][data-index="3"]');await tap('[data-play=hall]');await layout();await pause(false);
await tap('#owl-help');
assert.equal(await p.locator('.owl-eliminated:disabled').count(),2);
assert(await p.locator('.owl-eliminated').first().evaluate(el=>getComputedStyle(el).textDecorationLine==='line-through'));
for(let i=0;i<7;i++){
 await soloAnswer(i!==1);
 await p.waitForSelector(i===1?'.combat-spells .wrong':'.combat-spells .correct');
 assert.equal(await p.locator('.combat-spells button:disabled').count(),4);
 if(i===6)assert(await p.evaluate(()=>!!(QuestAdventure.save().vaults&1)&&!!(QuestAdventure.save().medals&8)));
 await tap('#ad-next');
}
await p.waitForSelector('#again-adventure');
assert.match(await p.innerText('main'),/6 of 7 correct/);
assert(await p.evaluate(()=>!!(QuestAdventure.save().vaults&1)&&!!(QuestAdventure.save().medals&8)&&extras.awards.some(a=>a.id.startsWith('duel-'))));
console.log('Dungeon 6/7 vault, medal, daily bounty OK');
await tap('#ad-back');
await tap('[data-play=run][data-index="3"]');
await tap('[data-play=hall][data-index="1"]');
for(let i=0;i<6;i++){
 await soloAnswer(true);
 if(i<5)await tap('#ad-next');
}
await tap('[aria-label="Pause battle"]');await tap('[data-leave]');
assert(await p.evaluate(()=>(QuestAdventure.save().vaults&3)===3&&extras.awards.filter(a=>a.id.startsWith('duel-')).length===1));
await tap('[data-play=run][data-index="2"]');
for(let i=0;i<3;i++){await soloAnswer(true);await tap('#ad-next')}
assert(await p.evaluate(()=>!QuestAdventure.save().recipes&&!(QuestAdventure.save().medals&4)));
for(let i=0;i<3;i++)await tap('[data-play=stir][data-index="'+i+'"]');
assert(await p.evaluate(()=>QuestAdventure.save().recipes===1&&!!(QuestAdventure.save().medals&4)));
console.log('Leave during feedback, single daily bounty and delayed potion reward passed');
await tap('#ad-back');await tap('[data-play=run][data-index="0"]');await pause(true);
await tap('[aria-label="Pause battle"]');await tap('[data-leave]');await tap('#ad-back');
await p.evaluate(()=>start(drugs.slice(0,2),'names','Test'));
for(const correct of [false,true]){
 const idx=await p.evaluate(good=>[...document.querySelectorAll('[data-answer]')].findIndex(b=>current.correct.includes(b.textContent)===good),correct);
 await tap('[data-answer="'+idx+'"]');
 const feedback=p.locator('#feedback.combat-feedback.'+(correct?'good':'bad'));
 await feedback.waitFor();
 assert(await feedback.evaluate(el=>el.getBoundingClientRect().top>=document.querySelector('.combat-spells').getBoundingClientRect().bottom));
 await tap('#next');
}
await tap('#back');
await tap('#arena');await tap('[data-arena-village="10"]');await p.selectOption('#boss-difficulty','easy');
await tap('#boss-start');
await p.waitForSelector('.combat-hint:visible');
await tap('#back');
await tap('[data-arena-village="10"]');
await p.selectOption('#boss-difficulty','standard');
await tap('#boss-start');await layout();await pause(false);
for(let i=0;i<10;i++){
 if(i===1||i===2){await p.setViewportSize(i===1?{width:320,height:640}:{width:844,height:390});await layout()}
 if(i===3)await p.setViewportSize({width:390,height:844});
 const idx=await p.evaluate(good=>[...document.querySelectorAll('[data-answer]')].findIndex(b=>current.correct.includes(b.textContent)===good),i!==0);
 await tap('[data-answer="'+idx+'"]');await p.waitForSelector(i?'.combat-spells .correct':'.combat-spells .wrong');
 await tap('#next');
}
await p.waitForSelector('#again');assert.match(await p.innerText('main'),/9 of 10 correct/);
assert(await p.evaluate(()=>extras.awards.some(a=>a.id.startsWith('boss-')&&a.coins===10)));
console.log('Arena 9/10 +10 coins, layouts passed',Array.from(files));assert.match(await p.innerText('.battle-loot'),/\+10 coins/);assert.equal(files.size,4);assert.deepEqual(errors,[]);
} catch(e){console.error(site,e.message,errors,(await p.innerText('main',{timeout:1000}).catch(()=>'' )).slice(0,200));process.exitCode=1}
finally{await ctx.close()}
}
(async()=>{const b=await chromium.launch({channel:'chrome'});try{await check(b,'https://quest.test/')}finally{await b.close()}})()
