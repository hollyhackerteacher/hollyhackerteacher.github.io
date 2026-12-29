'use strict';
// Additive game systems. The original numeric drug IDs and local storage keys stay intact.
const battleViper=typeof Image==='undefined'?null:new Image();
if(battleViper)battleViper.src='./assets/battle/viper.png';
const extraKey='apothecary-expansion-v2';
const battleGear=[
  {id:'ember',name:'🔥 Ember wand',cost:12,effect:'+3 damage on every hit'},
  {id:'ward',name:'🛡️ Moon shield',cost:16,effect:'Take four hits before your guard breaks instead of three'},
  {id:'prism',name:'💎 Prism ring',cost:24,effect:'+6 damage from the third consecutive hit onward'}
];
class Duel {
  constructor(purchases){
    this.gear=new Set(purchases.map(p=>p.item));
    this.maxGuard=this.gear.has('ward')?4:3;
    this.guard=this.maxGuard;
    this.hp=30;
    this.earned=this.xp=this.combo=this.best=this.wins=0;
    this.message='Answer correctly to cast a spell';
  }
  strike(good){
    if(!this.hp)this.hp=30;
    if(!this.guard)this.guard=this.maxGuard;
    if(good){
      this.combo++;
      this.best=Math.max(this.best,this.combo);
      const power=10+2*Math.min(this.combo-1,5)+(this.gear.has('ember')?3:0)+(this.gear.has('prism')&&this.combo>=3?6:0);
      this.hp=Math.max(0,this.hp-power);
      if(!this.hp)this.wins++;
      this.message=(this.hp?'Hit':'Vanquished')+' · '+power+' damage';
    }else{
      this.combo=0;
      this.guard--;
      if(!this.guard)this.hp=30;
      this.message=this.guard?'Miss! Counterattack · −1 guard':'Guard broken! Enemy heals · Regroup';
    }
  }
  play(good){
    this.strike(good);
    if(!this.hp && award('duel-'+localDate(),4))this.message+=' · +4 coins';
    this.draw(good);
  }
  beginTurn(){
    this.balance=coins();
    this.pet=extras.equippedCompanion;
    this.training=extras.companionXp[this.pet]||0;
  }
  collect(){
    const gold=Math.max(0,coins()-this.balance);
    const xp=Math.max(0,(extras.companionXp[this.pet]||0)-this.training);
    this.earned+=gold;this.xp+=xp;
    window.BattleUI?.reward(gold,xp);
  }
  get summary(){
    return '<span class="battle-loot">'+this.wins+' defeated · Best combo ×'+this.best+
      '<br>+'+this.earned+' coins'+(this.xp?' · +'+this.xp+' companion XP':'')+
      '<br>'+mastered()+' / '+drugs.length+' mastered</span>';
  }
  draw(action){
    const node=main.querySelector('.duel');
    if(!node)return;
    const pending=action===undefined;
    const wave=this.wins+1-Number(!pending&&!this.hp);
    const [foe,name]=[['🐍','Bog viper'],['🦂','Stinger'],['🐲','Wyrm'],['👻','Wisp']][(wave-1)%4];
    const hp=pending?this.hp||30:this.hp;
    const shield=pending?this.guard||this.maxGuard:this.guard;
    const pet=companions.find(p=>p.id===extras.equippedCompanion)?.icon||'';
    if(pending)this.distance=(this.distance||0)+(hp===30?190:48);
    node.className='duel '+(pending?'':action?'cast-hit':'counter');
    node.innerHTML=`<div><b>Guard ${shield}/${this.maxGuard}</b><b>${name} ${hp}/30</b></div>
      <div><i style="--fill:${100*shield/this.maxGuard}%"></i><i style="--fill:${100*hp/30}%"></i></div>
      <canvas width="720" height="316" aria-hidden="true"></canvas>
      <div class="trail-hud"><b>${['Moonfen','Ember Ridge','Violet Vale','Spirit Wood'][(wave-1)%4]} · ${wave}</b><b>Combo ×${this.combo}</b></div>
      <strong role="status">${pending?(this.combo?'Keep the combo going!':this.wins?'Cast a spell!':'Answer correctly to cast a spell'):this.message}</strong>`;
    walkTrail(node.querySelector('canvas'),{wave,action,foe,pet,ember:this.gear.has('ember'),hp,distanceEnd:this.distance});
  }
}
// Side-scrolling trail. One animation loop lives only as long as its canvas.
function walkTrail(canvas,{wave,action,foe,pet,ember,hp,distanceEnd}){
  const c=canvas.getContext('2d'),motion=matchMedia('(prefers-reduced-motion: reduce)');
  const start=performance.now(),pending=action===undefined;
  const mage=[".......aa....","......aaaa...",".....aaaaaa..","....aaabba...","...aabbbbb...","..abbbbbbbb..",".ccccccccccc.","...addddddd..","...adddeded..","...abddddd...","..aabccccb...","..abbbaabbbc.",".aabbbccba...",".abbbbaabb...","aabbbbbbbbb..","...dd...dd..."];
  const palette={a:'#563199',b:'#ad7cff',c:'#ffd577',d:'#211837',e:'#8cffff'};
  const area=(wave-1)%4;
  const sky=c.createLinearGradient(0,0,0,158);
  sky.addColorStop(0,['#111941','#391541','#16264b','#102945'][area]);
  sky.addColorStop(.74,['#699cb7','#e69174','#9d81c2','#4dd7ad'][area]);
  const dot=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  const icon=(str,x,y,size)=>{c.font=size+'px system-ui';c.textAlign='center';c.fillStyle='white';c.fillText(str,x,y)};
  const clamp=x=>Math.min(1,Math.max(0,x));
  function frame(now){
    if(!canvas.isConnected)return;
    const t=motion.matches?2:(now-start)/1000;
    const walk=pending?1-clamp(t/(hp===30?1.35:.65)):0;
    const slide=walk*walk*(hp===30?190:48);
    const distance=distanceEnd-slide;
    const launch=pending?0:Math.sin(Math.PI*clamp(t/.42));
    const impact=pending?0:Math.sin(Math.PI*clamp((t-.36)/.31));
    const hero=84-42*walk+(action?21*launch:-13*impact);
    const enemy=278+slide+(action?16*impact:-42*launch);
    c.setTransform(2,0,0,2,0,0);
    c.clearRect(0,0,360,158);
    if(!canvas.closest('.combat-shell')){
    rect(0,0,360,158,sky);
    for(let i=0;i<42;i++)dot((i*83)%360,(i*i*13)%80,1+.55*Math.sin(t*2+i),'#fff5cf99');
    dot(233,41,21,'#fef4c933');dot(233,41,16,'#fff1b6');
    for(let layer=0;layer<3;layer++){
      const stride=[82,52,73][layer],base=96+layer*11;
      const offset=distance*[.12,.34,.8][layer];
      const color=['#434775','#223558','#0c2939'][layer];
      for(let i=-1;i<=360/stride+2;i++){
        const x=i*stride-offset%stride;
        const h=30+Math.abs(Math.sin((i+Math.floor(offset/stride))*34+layer))*55;
        if(!layer){dot(x,base+33,h,color);continue}
        rect(x-3,base-h*.6,6,h*.65,color);
        for(let j=0;j<3;j++){
          const y=base-h+j*h*.21,w=(j+2)*7;
          c.fillStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(x-w,y+h*.45);c.lineTo(x+w,y+h*.45);c.fill();
        }
      }
    }
    rect(0,112,360,46,'#113738');rect(0,122,360,23,'#645569');
    for(let i=0;i<40;i++){
      const x=((i*37-distance)%400+400)%400-12;
      rect(x,124+i*11%20,10,2,'#b2978380');
      rect(x,146+i%9,6,3,'#329080');
      dot(x,110+9*Math.sin(t+i),1.5,'#ffed86');
    }
    }
    for(const x of [hero,enemy]){c.fillStyle='#0c112774';c.beginPath();c.ellipse(x,133,26,5,0,0,7);c.fill()}
    const step=walk?Math.sin(18*t):0;
    const y=82-3*Math.abs(step)+1.5*Math.sin(t*3);
    mage.forEach((row,j)=>[...row].forEach((pixel,i)=>{
      if(pixel!=='.')rect(hero-20+i*3+(j===15?step*(i<6?-5:5):0),y+j*3,3.2,3.2,palette[pixel]);
    }));
    if(pet)icon(pet,hero-34,y+39,23);
    rect(hero+21,y+20,3,28,'#e6ac66');
    const tint=ember?'#ff993c':'#66ffef';
    dot(hero+22,y+19,8,tint+'55');dot(hero+22,y+19,4,tint);
    if(hp||t<.45){
      if(canvas.closest('.combat-shell')&&(wave-1)%4===0&&battleViper?.complete&&battleViper.naturalWidth)c.drawImage(battleViper,enemy-38,66+4*Math.sin(t*3),76,76);
      else icon(foe,enemy,130+4*Math.sin(t*3),48+7*impact);
    }
    else icon('💥',enemy,122,37);
    if(!pending&&t<.75){
      const from=action?hero+22:enemy,to=action?enemy:hero;
      for(let i=0;i<10;i++){
        const f=clamp((t-.1-i*.012)/.32);
        dot(from+(to-from)*f,103-27*Math.sin(Math.PI*f),8-i*.68,action?tint:'#ff658a');
        if(impact)dot(to+36*impact*Math.cos(i*5),105+33*impact*Math.sin(i*5),3,'#fff2a8');
      }
    }
    if(!motion.matches)requestAnimationFrame(frame);
  }
  frame(start);
}
const decorations=[
  {id:'lantern',name:'Mushroom lantern',icon:'🍄',cost:8},
  {id:'fountain',name:'Moon fountain',icon:'⛲',cost:18},
  {id:'cottage',name:'Fairy cottage',icon:'🏠',cost:24},
  {id:'tree',name:'Star tree',icon:'🌳',cost:16},
  {id:'path',name:'Pebble path',icon:'🪨',cost:5},
  {id:'greenhouse',name:'Glass greenhouse',icon:'🏡',cost:30}
];
const costumes=[
  {id:'hat',name:'Apothecary hat',icon:'🎩'},
  {id:'cloak',name:'Enchanted cloak',icon:'🧥'},
  {id:'staff',name:'Healer staff',icon:'🪄'},
  {id:'satchel',name:'Potion satchel',icon:'👜'},
  {id:'amulet',name:'Mystic amulet',icon:'📿'}
];
const companions=[
  {id:'dragon',name:'Dragon',icon:'🐉'},
  {id:'fox',name:'Fox spirit',icon:'🦊'},
  {id:'owl',name:'Owl',icon:'🦉'}
];
let extras={awards:[],purchases:[],placed:[],passed:[],costumeChoices:{},equippedCostume:'',equippedCompanion:'',bossWins:[],companionXp:{},companionDaily:{}};
try {const saved=JSON.parse(localStorage.getItem(extraKey)); if(saved && typeof saved==='object') extras={...extras,...saved};} catch {}
extras.purchases=(extras.purchases||[]).map((purchase,i)=>typeof purchase==='string'?{id:'legacy-'+i+'-'+purchase,item:purchase}:purchase);
function saveExtras(){try{localStorage.setItem(extraKey,JSON.stringify(extras));}catch{storageOK=false;}scheduleSync();}
function gainCompanion(amount){
  const id=extras.equippedCompanion;if(!companions.some(c=>c.id===id))return;
  const key=localDate()+'-'+id,used=extras.companionDaily[key]||0;
  const gain=Math.max(0,Math.min(amount,20-used));
  if(!gain)return;
  extras.companionDaily[key]=used+gain;
  extras.companionXp[id]=(extras.companionXp[id]||0)+gain;
  saveExtras();
}
function mergeCloudExtras(cloud){
  const byId=(local,remote)=>[...local,...remote].filter((item,i,array)=>array.findIndex(other=>other.id===item.id)===i);
  const layout=extras.placed,times=extras.slotTimes||[];
  const localXp=extras.companionXp||{},localDaily=extras.companionDaily||{};
  extras={...extras,...cloud,
    awards:byId(extras.awards||[],cloud.awards||[]),
    bossWins:byId(extras.bossWins||[],cloud.bossWins||[]),
    passed:[...new Set([...(extras.passed||[]),...(cloud.passed||[])])],
    costumeChoices:{...extras.costumeChoices,...cloud.costumeChoices},
    purchases:byId(extras.purchases||[],cloud.purchases||[])};
  extras.slotTimes=Array.from({length:9},(_,i)=>{
    const stamp=cloud.slotTimes?.[i]||0;
    if(times[i]>stamp)extras.placed[i]=layout[i];
    return Math.max(times[i]||0,stamp);
  });
  extras.companionXp=Object.fromEntries(companions.map(c=>[c.id,Math.max(localXp[c.id]||0,cloud.companionXp?.[c.id]||0)]));
  extras.companionDaily={...localDaily,...cloud.companionDaily};
  try{localStorage.setItem(extraKey,JSON.stringify(extras));}catch{storageOK=false;}
}
function award(id,coins){if(extras.awards.some(a=>a.id===id))return false;extras.awards.push({id,coins});saveExtras();return true;}
function backfillMasteryAwards(){
  const existing=new Set(extras.awards.map(item=>item.id));let changed=false;
  for(const drug of drugs)for(let level=1;level<=stage(drug.id);level++){
    const id='mastery-'+drug.id+'-'+level;
    if(existing.has(id))continue;
    extras.awards.push({id,coins:level===3?5:2});existing.add(id);changed=true;
  }
  if(changed)saveExtras();
}
const coinsEarned=()=>extras.awards.reduce((n,a)=>n+a.coins,0);
const purchaseItem=purchase=>typeof purchase==='string'?purchase:purchase?.item;
const shopPrices=new Map([...decorations,...battleGear].map(d=>[d.id,d.cost]));
const coinsSpent=()=>extras.purchases.reduce((n,purchase)=>n+(shopPrices.get(purchaseItem(purchase))||0),0);
const coins=()=>Math.max(0,coinsEarned()-coinsSpent());
const villageGroup=id=>id===0?drugs.filter(d=>d.id<36):drugs.filter(d=>d.quest===id);
const villageName=id=>id===0?'Original anti-infectives':teacherSets[id-10]?.name||'Unknown village';
const villageMastery=id=>{const group=villageGroup(id);return group.length?group.filter(d=>stage(d.id)===3).length/group.length:0;};
rank=function(){
  const n=mastered(),level=1+Math.floor(n/10);
  const title=n>=200?'Master Apothecary':n>=140?'Guild Alchemist':n>=80?'Potion Keeper':n>=30?'Dispensary Scout':'Apprentice';
  document.querySelector('#rank').textContent='Level '+level+' · '+title;
};
const localDate=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Denver'});
function dailyTarget(){
  return teacherSets.length ? teacherSets.map((_,i)=>10+i).sort((a,b)=>villageMastery(a)-villageMastery(b))[0] : 0;
}
function recordCard(drug,good){
  const areas=Array.from({length:quests.length+1},()=>[0,0]);
  areas[drug.quest]=[good?1:0,1];
  pendingUsage.push({id:newEventId(),mode:'flashcards',finished:Date.now(),areas,answers:1,seconds:0,completed:true});
  saveUsage();scheduleSync();gainCompanion(1);
}
function maybeCompleteDaily(id,score){
  if(id!==dailyTarget() || score<.7)return;
  award('daily-'+localDate()+'-'+id,8);
}
function checkPass(id){
  if(id<10)return;
  if(extras.passed.includes(id))return;
  if(villageMastery(id)<.9)return;
  const days=new Set(extras.bossWins.filter(win=>win.villages.length===1 && win.villages[0]===id && win.score>=.9).map(win=>win.date));
  if(days.size<2)return;
  extras.passed.push(id);award('pass-'+id,25);saveExtras();
}
const oldHome=home;
home=function(){
  oldHome();
  const world=main.querySelector('.harbor-map');
  const panel=document.createElement('section');
  panel.className='panel village-map';
  panel.innerHTML=`<div class="row spread"><div><h2>Guild toolkit</h2><p class="muted">Sail between docks, enter a house, then choose a floor to study.</p></div>
    <div class="avatar-display">${costumes.find(c=>c.id===extras.equippedCostume)?.icon||'🧑‍🔬'} ${companions.find(c=>c.id===extras.equippedCompanion)?.icon||''}</div></div>
    <div class="row"><button id="arena" class="primary">⚔️ Grand Arena</button><button id="expanded-garden">🌼 Enchanted garden</button><button id="wardrobe">⚡ Battle gear & wardrobe</button></div>
    <p class="muted">Original anti-infectives quests remain in the list below the dock.</p>`;
  world.after(panel);
  panel.insertAdjacentHTML('beforeend',`<section class="daily-board"><h3>🔥 Study streak</h3><p data-streak-summary>${streakStatus.current} day streak · Best ${streakStatus.best} days · ${streakStatus.qualifiedToday?'Today complete':'Answer 3 questions today'}</p><p>Answer at least 3 questions or flashcards in a day to keep your streak. Earn 2 coins per study day, plus 5, 10, 20, or 30 bonus coins at 3, 7, 14, and 30 days.</p></section>`);
  panel.querySelector('#arena').onclick=bossDesk;
  panel.querySelector('#expanded-garden').onclick=openGarden;
  panel.querySelector('#wardrobe').onclick=openWardrobe;
  const oldGarden=main.querySelector('#garden');if(oldGarden)oldGarden.onclick=openGarden;
  const oldBoss=main.querySelector('#boss');if(oldBoss)oldBoss.onclick=bossDesk;
};
function openVillage(id){
  stopWorld();
  const set=teacherSets[id-10],group=villageGroup(id);
  if(!set)return home();
  checkPass(id);
  const sections=[...new Set(group.map(drug=>drug.section))];
  main.innerHTML=`<button id="back">← Villages</button><section class="panel village-hero" style="--village-color:${set.color}">
    <h2>${set.icon} ${esc(set.name)}</h2><p>${esc(set.label)} · ${group.length} medications · ${Math.round(villageMastery(id)*100)}% mastered</p>
    <progress max="${group.length}" value="${group.filter(d=>stage(d.id)===3).length}"></progress>
    <p>${extras.passed.includes(id)?'Village passed off. Your reward is permanent.':'Pass off goal: 90% mastery and two boss wins of at least 90% on different days.'}</p>
    <div class="row"><button class="primary" id="cards">Flashcards</button><button id="library">Library</button><button id="practice">Practice</button><button id="village-boss">Village guardian</button></div></section>
    <section class="panel"><h3>Floors in this house</h3><p>Each floor follows one section of the teacher sheet. Choose a floor for a smaller study set.</p>
    <ol class="house-floors">${sections.map((section,index)=>{const medicines=group.filter(drug=>drug.section===section);return `<li><button data-floor="${index}" style="--village-color:${set.color}"><span class="floor-number">Floor ${index+1}</span><strong>${esc(section)}</strong><small>${medicines.length} medication${medicines.length===1?'':'s'} · ${medicines.filter(drug=>stage(drug.id)===3).length} mastered</small></button></li>`}).join('')}</ol>
    <p class="muted">Study facts follow the photographed teacher sheet. Check the source review notes for uncertain text.</p></section>`;
  main.querySelector('#back').onclick=home;
  main.querySelectorAll('[data-floor]').forEach(button=>button.onclick=()=>openFloor(id,sections[Number(button.dataset.floor)]));
  main.querySelector('#cards').onclick=()=>openFlashcards(id);
  main.querySelector('#library').onclick=()=>openLibrary(id);
  main.querySelector('#practice').onclick=()=>start(mix(group).slice(0,Math.min(10,group.length)),'names',set.name,id);
  main.querySelector('#village-boss').onclick=()=>bossDesk([id]);
  focusTitle();
}
function openFloor(id,section){
  stopWorld();
  const set=teacherSets[id-10],house=villageGroup(id);
  const number=[...new Set(house.map(drug=>drug.section))].indexOf(section)+1;
  const group=house.filter(drug=>drug.section===section);
  if(!set||!number||!group.length)return openVillage(id);
  main.innerHTML=`<button id="back">← ${esc(set.name)}</button><section class="panel village-hero" style="--village-color:${set.color}">
    <h2>Floor ${number} · ${esc(section)}</h2><p>${esc(set.name)} · ${group.length} medication${group.length===1?'':'s'} · ${group.filter(drug=>stage(drug.id)===3).length} mastered</p>
    <div class="floor-actions"><button id="floor-cards" class="primary">Flashcards</button><button id="floor-library">Library</button><button id="floor-practice">Practice this floor</button></div></section>
    <section class="panel floor-studies"><h3>Medicines on this floor</h3>${group.map(drug=>`<details><summary>${esc(drug.brands.join(' / '))} · ${esc(drug.generic)}</summary><p>${esc(drug.form)} · ${esc(drug.schedule)}</p></details>`).join('')}</section>`;
  main.querySelector('#back').onclick=()=>openVillage(id);
  main.querySelector('#floor-cards').onclick=()=>openFlashcards(id,'mixed',false,0,group,section);
  main.querySelector('#floor-library').onclick=()=>openLibrary(id,section);
  main.querySelector('#floor-practice').onclick=()=>{start(mix(group).slice(0,Math.min(10,group.length)),'names',set.name+' · '+section,id);round.returnFloor=section;};
  focusTitle();
}
function openLibrary(id,section=null){
  stopWorld();
  const set=teacherSets[id-10],group=villageGroup(id).filter(drug=>!section||drug.section===section);
  main.innerHTML=`<button id="back">← ${esc(section||set.name)}</button><section class="panel"><h2>${set.icon} ${section?'Floor library · '+esc(section):'Library'}</h2>
    <p>Open a label to see its teacher-sheet facts. Pick a drug to practice its name.</p>
    ${group.map(d=>`<details><summary>${esc(d.brands.join(' / '))} → ${esc(d.generic)} · ${['New','Seed','Sprout','Enchanted'][stage(d.id)]}</summary>
    <p>${esc(d.section)} · ${esc(d.category)} · ${esc(d.schedule)}</p><p>${esc(d.form)}</p>
    ${d.note?`<p>Packet note: ${esc(d.note)}</p>`:''}<button data-drug="${d.id}">Practice this drug</button></details>`).join('')}</section>`;
  main.querySelector('#back').onclick=()=>section?openFloor(id,section):openVillage(id);
  main.querySelectorAll('[data-drug]').forEach(b=>b.onclick=()=>{start([drugs[Number(b.dataset.drug)]],'names','One-drug practice',id);if(section)round.returnFloor=section;});
  focusTitle();
}
function openFlashcards(id,field='mixed',weak=false,index=0,list=null,floorSection=null){
  stopWorld();
  const set=teacherSets[id-10],source=list||mix(villageGroup(id));
  const group=source.filter(d=>(!weak||stage(d.id)<3||due(d)) &&
    (field!=='form'||d.form&&d.form!=='See teacher sheet'));
  if(!group.length){main.innerHTML='<section class="panel"><h2>No cards match this filter</h2><button id="back">Return to house</button></section>';main.querySelector('#back').onclick=()=>floorSection?openFloor(id,floorSection):openVillage(id);return;}
  const d=group[index%group.length];
  const fields=['brand','generic','class','form','mixed'];
  const requested=field==='mixed'?fields[index%4]:field;
  const chosen=requested==='form'&&d.form==='See teacher sheet'?'class':requested;
  const question=chosen==='brand'?d.generic:chosen==='generic'?d.brands[0]:chosen==='class'?d.generic:d.generic;
  const response=chosen==='brand'?d.brands.join(' / '):chosen==='generic'?d.generic:chosen==='class'?d.category:d.form;
  const cue=chosen==='brand'?'Brand name for':chosen==='generic'?'Generic name for':chosen==='class'?'Drug class for':'Dosage form for';
  main.innerHTML=`<button id="back">← ${esc(floorSection||set.name)}</button><section class="panel"><h2>Flashcards · ${esc(floorSection||set.name)}</h2>
    <div class="row"><label>Study <select id="card-field" class="garden-select">${fields.map(f=>`<option value="${f}" ${f===field?'selected':''}>${f}</option>`).join('')}</select></label>
    <label><input id="weak-only" type="checkbox" ${weak?'checked':''}> Struggling or due only</label></div>
    <p class="muted">Card ${index%group.length+1} of ${group.length} · ${esc(d.section)}</p>
    <div class="flashcard"><p>${cue}</p><h3>${esc(question)}</h3><p id="card-answer" hidden><strong>${esc(response)}</strong>${d.note?'<br>'+esc(d.note):''}</p>
    <button id="reveal" class="primary">Reveal answer</button></div>
    <div id="card-actions" class="row" hidden><button id="again">Need practice</button><button class="primary" id="known">I knew it</button></div>
    <p class="muted">Cards help you study. Correct answers in practice advance mastery.</p></section>`;
  main.querySelector('#back').onclick=()=>floorSection?openFloor(id,floorSection):openVillage(id);
  main.querySelector('#card-field').onchange=e=>openFlashcards(id,e.target.value,weak,0,source,floorSection);
  main.querySelector('#weak-only').onchange=e=>openFlashcards(id,field,e.target.checked,0,source,floorSection);
  main.querySelector('#reveal').onclick=()=>{main.querySelector('#card-answer').hidden=false;main.querySelector('#reveal').hidden=true;main.querySelector('#card-actions').hidden=false;};
  const advanceCard=good=>{recordCard(d,good);openFlashcards(id,field,weak,index+1,source,floorSection);};
  main.querySelector('#again').onclick=()=>advanceCard(false);
  main.querySelector('#known').onclick=()=>advanceCard(true);
  focusTitle();
}
function startConfiguredBoss(config){
  stopWorld();mode='boss';
  const chosen=config.villages.flatMap(villageGroup);
  round={title:'Grand Arena',bossConfig:config,id:newEventId(),answers:0,activeMs:0,
    activity:Array.from({length:quests.length+1},()=>[0,0]),startingSeeds:earnedSeeds(),factOffset:Math.floor(Math.random()*2),results:[]};
  attempts=new Map();
  let pool=chosen;
  if(config.selection==='weak')pool=[...chosen].sort((a,b)=>stage(a.id)-stage(b.id));
  if(config.selection==='assessment')pool=[...chosen].sort((a,b)=>stage(b.id)-stage(a.id));
  const picked=Array.from({length:config.count},(_,i)=>pool[i%pool.length]);
  queue=mix(picked.map((drug,i)=>({drug,area:drug.quest,...makeQuestion(drug,i,i%3===2?'facts':'boss')})));
  planned=queue.length;right=0;misses=0;next();
}
bossDesk=function(preselected=[]){
  stopWorld();
  if(!Array.isArray(preselected))preselected=[...focusUnits];
  const available=[0,...teacherSets.map((_,i)=>i+10)];
  main.innerHTML=`<button id="back">← Villages</button><section class="panel"><h2>⚔️ Grand Arena</h2>
    <p>Choose one or several teacher sets, then set the challenge. Scores appear in the parent report.</p>
    <fieldset><legend>Villages</legend>${available.map(id=>`<label class="check-row"><input type="checkbox" data-arena-village="${id}" ${preselected.includes(id)?'checked':''}> ${esc(villageName(id))}</label>`).join('')}</fieldset>
    <div class="row"><label>Questions <select id="boss-count" class="garden-select">${[10,20,30,50].map(n=>`<option>${n}</option>`).join('')}</select></label>
    <label>Difficulty <select id="boss-difficulty" class="garden-select"><option value="easy">Easy</option><option value="standard" selected>Standard</option><option value="expert">Expert</option></select></label>
    <label>Selection <select id="boss-selection" class="garden-select"><option value="mixed">Mixed review</option><option value="weak">Weak areas</option><option value="assessment">Mastery assessment</option></select></label></div>
    <p id="arena-status" role="status"></p><button id="boss-start" class="primary">Start battle</button></section>`;
  main.querySelector('#back').onclick=home;
  main.querySelector('#boss-start').onclick=()=>{
    const villages=[...main.querySelectorAll('[data-arena-village]:checked')].map(b=>Number(b.dataset.arenaVillage));
    if(!villages.length){main.querySelector('#arena-status').textContent='Select at least one village.';return;}
    startConfiguredBoss({villages,count:Number(main.querySelector('#boss-count').value),difficulty:main.querySelector('#boss-difficulty').value,selection:main.querySelector('#boss-selection').value});
  };
  focusTitle();
};
const oldBossReport=bossReport;
bossReport=function(){
  if(!round.bossConfig)return oldBossReport();
  const config=round.bossConfig,score=right/planned;
  let earnedBossCoins=false;
  if(score>=.9){
    extras.bossWins.push({id:round.id,date:localDate(),villages:config.villages,score});
    earnedBossCoins=award('boss-'+localDate(),10);
    for(const id of config.villages)checkPass(id);
    saveExtras();
  }
  round.duel.collect();
  const byVillage=config.villages.map(id=>({id,name:villageName(id),items:round.results.filter(r=>id===0?r.question.area<9:r.question.area===id)}));
  main.innerHTML=`<section class="panel"><h2>Battle complete</h2><p>${round.duel.summary}</p><p><strong>${right} of ${planned} correct · ${Math.round(score*100)}%</strong></p>
    <p>${score>=.9?earnedBossCoins?'Guardian defeated! You earned 10 garden coins.':'Guardian defeated! Today’s boss coin reward was already claimed.':'Practice the missed questions and try again.'}</p>
    <p>${config.villages.map(id=>esc(villageName(id))).join(' · ')} · ${esc(config.difficulty)} · ${esc(config.selection)}</p>
    ${byVillage.map(({id,name,items})=>`<details><summary>${esc(name)} · ${items.filter(r=>r.good).length}/${items.length}</summary>
      <ul>${items.filter(r=>!r.good).map(r=>`<li>${esc(r.question.prompt)}<br>Correct: ${esc(r.question.correct[0])}</li>`).join('')||'<li>All correct</li>'}</ul>
      <button data-review="${id}">Review village</button></details>`).join('')}
    <p id="boss-sync-status" role="status"></p><div class="row"><button class="primary" id="back">Villages</button><button id="again">Battle again</button><button id="boss-sync">Sync score</button></div></section>`;
  main.querySelector('#back').onclick=home;
  main.querySelector('#again').onclick=()=>bossDesk(config.villages);
  main.querySelector('#boss-sync').onclick=()=>sessionToken||browserKey?syncProgress():openAccount();
  main.querySelectorAll('[data-review]').forEach(b=>b.onclick=()=>Number(b.dataset.review)===0?home():openVillage(Number(b.dataset.review)));
  updateBossSyncStatus();focusTitle();
};
const oldAdvance=advance;
advance=function(id){
  const before=stage(id);oldAdvance(id);
  if(stage(id)>before){award('mastery-'+id+'-'+stage(id),stage(id)===3?5:2);if(drugs[id]?.quest>=10)checkPass(drugs[id].quest);}
};
const oldFinish=finish;
finish=function(){
  round?.duel?.beginTurn();
  if(round?.answers)gainCompanion(Math.min(10,right));
  if(mode!=='boss' && round?.questIndex>=10 && planned){
    maybeCompleteDaily(round.questIndex,right/planned);
    if(right/planned>=.8)award('quest-'+localDate()+'-'+round.questIndex,3);
  }
  if(mode!=='boss')round?.duel?.collect();
  oldFinish();
};
function openWardrobe(){
  stopWorld();
  for(const id of teacherSets.map((_,i)=>i+10))checkPass(id);
  const choices=Object.values(extras.costumeChoices);
  const unlocked=companions.slice(0,Math.min(companions.length,extras.passed.length));
  main.innerHTML=`<button id="back">← Villages</button><section class="panel"><h2>Battle gear · 🪙 ${coins()} coins</h2>
    <p>Defeat your first enemy each day for 4 coins. Earn more through mastery and quests. Gear is permanent and automatically equipped. Each combo adds 2 damage per hit, up to +10. A broken guard restores the enemy’s health. Your study score is independent of gear.</p>
    ${battleGear.map(g=>{
      const owned=extras.purchases.some(p=>p.item===g.id);
      return `<div class="daily-board"><b>${g.name}</b><p>${g.effect}</p>
        <button data-gear="${g.id}" ${owned||coins()<g.cost?'disabled':''}>${owned?'Equipped':'Buy · '+g.cost+' coins'}</button></div>`;
    }).join('')}
    <h2>Wardrobe & companions</h2>
    <p>${extras.passed.length} villages passed · ${choices.length} costume choices earned.</p>
    <div class="avatar-large">${costumes.find(c=>c.id===extras.equippedCostume)?.icon||'🧑‍🔬'} ${companions.find(c=>c.id===extras.equippedCompanion)?.icon||''}</div>
    ${extras.passed.filter(id=>!extras.costumeChoices[id]).map(id=>`<fieldset><legend>Choose your permanent reward for ${esc(teacherSets[id-10].name)}</legend>
      ${costumes.map(c=>`<button data-choose="${id}:${c.id}">${c.icon} ${esc(c.name)}</button>`).join('')}</fieldset>`).join('')}
    <h3>Owned costumes</h3><div class="row">${costumes.filter(c=>choices.includes(c.id)).map(c=>`<button data-equip="${c.id}">${c.icon} ${esc(c.name)} ${extras.equippedCostume===c.id?'✓':''}</button>`).join('')||'Pass a village to choose a piece.'}</div>
    <h3>Companions</h3><p>Each passed village unlocks a companion. Companions evolve as your total mastery grows.</p>
    <div class="row">${unlocked.map(c=>`<button data-companion="${c.id}">${c.icon} ${esc(c.name)} · ${(extras.companionXp[c.id]||0)>=80?'Evolved':(extras.companionXp[c.id]||0)>=30?'Growing':'Young'} · ${extras.companionXp[c.id]||0} XP ${extras.equippedCompanion===c.id?'✓':''}</button>`).join('')||'No companions unlocked yet.'}</div></section>`;
  main.querySelector('#back').onclick=home;
  main.querySelectorAll('[data-gear]').forEach(b=>b.onclick=()=>{
    const gear=battleGear.find(g=>g.id===b.dataset.gear);
    if(!gear||coins()<gear.cost||extras.purchases.some(p=>p.item===gear.id))return;
    extras.purchases.push({id:'gear-'+gear.id,item:gear.id});
    saveExtras();
    openWardrobe();
  });
  main.querySelectorAll('[data-choose]').forEach(b=>b.onclick=()=>{const [id,item]=b.dataset.choose.split(':');extras.costumeChoices[id]=item;extras.equippedCostume=item;saveExtras();openWardrobe();});
  main.querySelectorAll('[data-equip]').forEach(b=>b.onclick=()=>{extras.equippedCostume=b.dataset.equip;saveExtras();openWardrobe();});
  main.querySelectorAll('[data-companion]').forEach(b=>b.onclick=()=>{extras.equippedCompanion=b.dataset.companion;saveExtras();openWardrobe();});
  focusTitle();
}
const oldGarden=openGarden;
let selectedDecoration='';
function plantPhase(d){
  const n=stage(d.id);
  return ['Undiscovered','Seed','Sprout','Enchanted'][n];
}
openGarden=function(){
  stopWorld();
  const target=dailyTarget(),group=villageGroup(target);
  const weak=[...group].sort((a,b)=>stage(a.id)-stage(b.id)).slice(0,4);
  const featured=[...group].sort((a,b)=>stage(b.id)-stage(a.id)).slice(0,4);
  const dailyDone=extras.awards.some(a=>a.id==='daily-'+localDate()+'-'+target);
  const placedCounts={};for(const item of extras.placed)if(item)placedCounts[item]=(placedCounts[item]||0)+1;
  const currency=coins();
  main.innerHTML=`<button id="back">← Villages</button><section class="panel"><div class="row spread"><div><h2>🌼 Enchanted garden</h2>
    <p>Each drug is a plant. Correct practice over separate days grows it from seed to enchanted bloom.</p></div>
    <strong class="coin-badge">🪙 ${currency} coins</strong></div>
    <div class="resource-row"><span>🌱 ${drugs.filter(d=>stage(d.id)>=1).length} discovered</span><span>💧 ${pendingUsage.filter(e=>e.mode==='flashcards').length} cards reviewed</span>
    <span>✨ ${mastered()} enchanted</span></div>
    <section class="daily-board"><h3>🔥 Study streak</h3><p data-streak-summary>${streakStatus.current} day streak · Best ${streakStatus.best} days · ${streakStatus.qualifiedToday?'Today complete':'Answer 3 questions today'}</p><p>Three recorded answers or flashcards keep the streak alive. Earn 2 coins daily, with bonus coins at 3, 7, 14, and 30 days.</p></section>
    <div class="garden-scene" aria-label="Featured mastery plants">
      <div class="garden-sky">☀️ <span>✦</span> ☁️</div>
      <div class="garden-showcase">${featured.map(d=>`<button data-featured="${d.id}"><span aria-hidden="true">${['🫘','🌱','🌿','🌸'][stage(d.id)]}</span><small>${esc(d.brands[0])}</small></button>`).join('')}</div>
      <p>Practice these plants to make them bloom ✨</p>
    </div>
    <section class="daily-board"><h3>📜 Today's garden quest</h3><p>Practice ${esc(quests[target][0])}, your lowest mastery village. Score at least 70% in a name round.</p>
      <p>Focus plants: ${weak.map(d=>esc(d.brands[0])).join(', ')}.</p>
      <p>${dailyDone?'Complete · 8 coins earned':'Reward: 8 coins · refreshes each day'}</p>
      <button id="daily-practice" class="primary">Start daily quest</button></section>
    <h3>Plant collections</h3>
    ${teacherSets.map((set,i)=>{const id=i+10,items=villageGroup(id);return `<details><summary>${set.icon} ${esc(set.name)} · ${items.filter(d=>stage(d.id)===3).length}/${items.length} enchanted</summary>
      <div class="plant-collection">${items.map(d=>`<button data-plant="${d.id}" class="plant-token stage-${stage(d.id)}" title="${esc(d.generic)}">
      <span aria-hidden="true">${['🫘','🌱','🌿','🌸'][stage(d.id)]}</span><small>${esc(d.brands[0])}</small><small>${plantPhase(d)}</small></button>`).join('')}</div></details>`}).join('')}
    <h3>Mini-games</h3><div class="grid"><article class="card"><h3>🧪 Potion brewing</h3><p>Match brands and generics in the selected village.</p><button id="matching">Play matching</button></article>
    <article class="card"><h3>🧺 Garden sorting</h3><p>Choose the right drug class or dosage form.</p><button id="sorting">Play sorting</button></article>
    <article class="card"><h3>🗝️ Treasure hunt</h3><p>Rescue plants due for review.</p><button id="treasure">Find treasure</button></article></div>
    <h3>Decorate your garden</h3><p>Choose an owned item, then choose a square. Select a filled square to move its item back into inventory.</p>
    <div class="decor-grid">${Array.from({length:9},(_,i)=>`<button data-slot="${i}" aria-label="Garden square ${i+1}">${decorations.find(d=>d.id===extras.placed[i])?.icon||'＋'}</button>`).join('')}</div>
    <h3>Garden shop</h3><div class="grid">${decorations.map(d=>`<article class="card"><h3>${d.icon} ${esc(d.name)}</h3>
      <p>${d.cost} coins · ${extras.purchases.filter(p=>purchaseItem(p)===d.id).length-(placedCounts[d.id]||0)} available</p>
      <div class="row"><button data-buy="${d.id}" ${currency<d.cost?'disabled':''}>Buy</button>
      <button data-select="${d.id}" ${extras.purchases.filter(p=>purchaseItem(p)===d.id).length<=(placedCounts[d.id]||0)?'disabled':''}>Place</button></div></article>`).join('')}</div>
    <p id="garden-message" role="status"></p>
    <details><summary>Original homestead planters</summary><p>Your original planted plots remain saved. Open them to view and plant more.</p>
      <button id="legacy-garden">Open original planters</button></details></section>`;
  main.querySelector('#back').onclick=home;
  main.querySelector('#daily-practice').onclick=()=>start(mix(group).slice(0,Math.min(10,group.length)),'names','Daily garden quest',target);
  main.querySelector('#matching').onclick=()=>matchingGame(target);
  main.querySelector('#sorting').onclick=()=>start(mix(group).slice(0,Math.min(8,group.length)),'facts','Garden sorting',target);
  main.querySelector('#treasure').onclick=()=>{const dueGroup=drugs.filter(due);start(mix(dueGroup.length?dueGroup:weak).slice(0,8),'review','Treasure hunt');};
  main.querySelector('#legacy-garden').onclick=oldGarden;
  main.querySelectorAll('[data-featured]').forEach(b=>b.onclick=()=>start([drugs[Number(b.dataset.featured)]],'names','Featured plant',drugs[Number(b.dataset.featured)].quest));
  main.querySelectorAll('[data-plant]').forEach(b=>b.onclick=()=>start([drugs[Number(b.dataset.plant)]],'names','Plant practice',drugs[Number(b.dataset.plant)].quest));
  main.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{const item=decorations.find(d=>d.id===b.dataset.buy);if(coins()<item.cost)return;extras.purchases.push({id:newEventId(),item:item.id});saveExtras();openGarden();});
  main.querySelectorAll('[data-select]').forEach(b=>b.onclick=()=>{selectedDecoration=b.dataset.select;main.querySelector('#garden-message').textContent='Choose a garden square for '+decorations.find(d=>d.id===selectedDecoration).name+'.';});
  main.querySelectorAll('[data-slot]').forEach(b=>b.onclick=()=>{
    const slot=Number(b.dataset.slot),current=extras.placed[slot];
    const put=item=>{
      extras.placed[slot]=item;
      extras.slotTimes ||= Array(9).fill(0);
      extras.slotTimes[slot]=Math.max(Date.now(),(extras.slotTimes[slot]||0)+1);
    };
    if(current){put(null);saveExtras();openGarden();return;}
    if(!selectedDecoration)return;
    const owned=extras.purchases.filter(p=>purchaseItem(p)===selectedDecoration).length;
    const used=extras.placed.filter(id=>id===selectedDecoration).length;
    if(used>=owned)return;
    put(selectedDecoration);selectedDecoration='';saveExtras();openGarden();
  });
  focusTitle();
};
function matchingGame(id){
  stopWorld();
  const source=villageGroup(id),chosen=[],labels=new Set();
  for(const drug of mix(source)){
    const pair=[drug.brands[0],drug.generic].map(label=>label.trim().toLowerCase());
    if(pair.some(label=>labels.has(label)))continue;
    chosen.push(drug);
    pair.forEach(label=>labels.add(label));
    if(chosen.length===4)break;
  }
  if(!chosen.length)return openVillage(id);
  const cards=mix(chosen.flatMap(d=>[{id:d.id,label:d.brands[0],kind:'brand'},{id:d.id,label:d.generic,kind:'generic'}]));
  const found=new Set();let first=null,tries=0;
  main.innerHTML=`<button id="back">← Garden</button><section class="panel"><h2>🧪 Potion brewing</h2><p>Match each brand with its generic. No spelling needed.</p>
    <div class="match-grid">${cards.map((c,i)=>`<button data-match="${i}">${esc(c.label)}</button>`).join('')}</div>
    <p id="match-status" role="status">0 of ${chosen.length} pairs matched</p></section>`;
  main.querySelector('#back').onclick=openGarden;
  main.querySelectorAll('[data-match]').forEach(b=>b.onclick=()=>{
    const i=Number(b.dataset.match),c=cards[i];if(found.has(i)||first===i)return;
    if(first===null){first=i;b.classList.add('selected');return;}
    tries++;
    const previous=cards[first],p=main.querySelector('[data-match="'+first+'"]');
    if(previous.id===c.id&&previous.kind!==c.kind){
      found.add(first);found.add(i);p.classList.remove('selected');p.classList.add('matched');b.classList.add('matched');
      advance(c.id);
      gainCompanion(1);
      const areas=Array.from({length:quests.length+1},()=>[0,0]);areas[id]=[1,1];
      pendingUsage.push({id:newEventId(),mode:'garden',finished:Date.now(),areas,answers:1,seconds:0,completed:true});
      saveUsage();scheduleSync();
      if(found.size===cards.length){const paid=award('matching-'+localDate()+'-'+id,4);main.querySelector('#match-status').textContent=paid?'All pairs matched! 4 coins earned.':'All pairs matched! Today’s coin reward was already claimed.';}
      else main.querySelector('#match-status').textContent=found.size/2+' of '+chosen.length+' pairs matched';
    }else{p.classList.remove('selected');main.querySelector('#match-status').textContent='Try another pair. '+found.size/2+' matched.';}
    first=null;
  });
  focusTitle();
}
// The expansion loads after the original script, so redraw the current view once.
if(!parentView && !teacherView){if(sessionToken && accountId){backfillMasteryAwards();home();}else openAccount();}
