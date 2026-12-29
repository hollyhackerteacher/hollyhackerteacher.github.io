'use strict';
// Adventure unlocks are permanent. Stars come from the existing study records.
window.QuestAdventure=(()=>{
  const key='apothecary-adventure-v1';
  const book={shop:0,medals:0,recipes:0,vaults:0,speed:0,daily:0,pets:0,decor:0};
  const modes=[
    ['⏳','Speed Round','Beat your best in 45 seconds.'],
    ['🎴','Memory Match','Turn over four brand and generic pairs.'],
    ['⚗️','Potion Rush','Collect ingredients and fill a fantasy order.'],
    ['⚔️','Dungeon Run','Defeat two guards and a boss.'],
    ['📖','Relaxed Study','Get three of six at your own pace.'],
    ['🔮','Daily Mystery','A new expedition each day in your selected units.']
  ];
  const shops=['Dusty stall','Oak counter','Herb loft','Lantern arcade','Dragon workshop','Moonlit village'];
  const costs=[0,3,10,24,50,90];
  const pets=['🐣 Pip','🐲 Sprig','🦊 Ember','🐉 Jade','🦄 Nova','🐦‍🔥 Sol'];
  const needs=['Finish an adventure','Master 10 cards','Reach a 3-day streak','Evolve Sprig at 50 mastered','Master 100 cards','Master all 280 cards'];
  const ingredients=()=>book.shop>=3?['🌠 Comet silk','🔮 Prism dust','🪷 Night lotus']:['🌙 Moonpetal','💎 Star salt','🍄 Glowcap'];
  const potions=['Aurora ink','Cloud lantern','Whisper mist'];
  const halls=['Moss crypt','Ember peak','Tidal vault'];
  const enemies=[['🐌','🕷️','🐍'],['🦇','🦂','🐲'],['🦀','🪼','🐙']];
  const visitors=()=>book.shop===5?['👑 The moon queen','🦄 The star rider','🧞 The sea genie']:['🧙 The archivist','🧚 The lamplighter','🧜 The tide singer'];
  const effects=['The lost map glows!','A floating light guides the caravan!','The harbor fills with music!'];
  const decor=['🪴 Herb shelf','🏮 Paper lantern','🔭 Star tower'];
  const today=()=>Math.floor(Date.parse(new Date().toLocaleDateString('sv-SE',{timeZone:'America/Denver'})+'T00:00:00Z')/86400000);
  const bits=x=>x.toString(2).split('1').length-1;
  const materials=()=>earnedSeeds()+bits(book.medals)*2+bits(book.recipes)*3+bits(book.vaults)*4;
  const save=()=>({...book});
  function persist(){
    try{localStorage.setItem(key,JSON.stringify(book));}catch{storageOK=false;}
  }
  function merge(remote){
    for(const name of Object.keys(book)){
      const n=remote?.[name];
      if(!Number.isInteger(n)||n<0)continue;
      book[name]=['shop','speed','daily'].includes(name)?Math.max(n,book[name]):book[name]|n;
    }
    persist();
  }
  try{merge(JSON.parse(localStorage.getItem(key)));}catch{}
  function change(patch){merge(patch);scheduleSync();}
  const bind=(query,fn)=>main.querySelectorAll(query).forEach(button=>button.onclick=()=>fn(+button.dataset.index));
  const btn=(action,i,text,disabled=false)=>'<button data-play="'+action+'" data-index="'+i+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
  function art(){
    const shelf=decor.map((item,i)=>book.decor&(1<<i)?item.split(' ')[0]:'').join(' ');
    return '<div class="shop-art shop-'+book.shop+'"><div><small>APOTHECARY QUEST · LV '+(book.shop+1)+'</small><h2>'+shops[book.shop]+'</h2>'+
      '<span>✦ '+materials()+' materials · '+bits(book.medals)+'/6 medals</span></div><span class="shelf">'+shelf+'</span></div>';
  }
  function mount(){
    const entry=document.createElement('button');
    entry.className='solo-entry';
    entry.innerHTML='<span><b>Enter your apothecary</b><br>Solo adventures · Shop · Creatures</span><span>Explore →</span>';
    entry.onclick=hub;main.prepend(entry);
  }
  function screen(title,body,back=hub){
    stopWorld();stopWorld=()=>{};
    main.innerHTML='<div class="solo"><button id="ad-back">← '+(back===home?'Quest map':'Shop')+'</button><section class="panel"><h2>'+title+'</h2>'+body+'</section></div>';
    main.querySelector('#ad-back').onclick=back;
    focusTitle();
  }
  function hub(){
    const tier=book.shop;
    const ready=[!!book.medals,mastered()>=10,streakStatus.best>=3,mastered()>=50&&!!(book.pets&2),mastered()>=100,mastered()>=280];
    const staff=['Walk-in customers','🌿 Herb courier','🦉 Owl assistant','🧙 Guild merchants','🐉 Dragon assistant','🏘️ Village festival'];
    screen('Your apothecary',art()+'<p>'+staff[tier]+' · Study stars and first clears unlock permanent upgrades.</p>'+
      (tier<5?btn('build',tier+1,'Build '+shops[tier+1]+' · '+costs[tier+1]+' materials',materials()<costs[tier+1]):'Village complete!')+
      unitButton()+'<h3>Choose an adventure</h3><div class="ad-grid">'+modes.map(([icon,name,hint],i)=>btn('run',i,
        '<b>'+icon+' '+name+((book.medals&(1<<i))?' ✓':'')+'</b><br>'+hint+(i===0?' Best '+book.speed+'/10':i===5&&book.daily===today()?' Cleared today!':''))).join('')+'</div>'+
      '<h3>Creature nursery</h3><div class="ad-grid">'+pets.map((p,i)=>btn('hatch',i,book.pets&(1<<i)?p+' ✓':ready[i]?(i===3?'Evolve Sprig':'🥚 Hatch mystery egg'):'🔒 '+needs[i],!!(book.pets&(1<<i))||!ready[i])).join('')+'</div>'+
      '<h3>Furnish the shop</h3><div class="row">'+decor.map((d,i)=>btn('place',i,d+((book.decor&(1<<i))?' ✓':' · Lv '+(i+2)),tier<i+1||!!(book.decor&(1<<i)))).join('')+'</div>'+
      '<h3>Hire assistants</h3><div class="ad-grid">'+
      btn('hire',8,'🦉 Owl · Remove two wrong options once per dungeon'+(book.decor&8?' ✓':' · Lv 3'),tier<2||!!(book.decor&8))+
      btn('hire',16,'🐉 Dragon · Guide each brew'+(book.decor&16?' ✓':' · Lv 5'),tier<4||!!(book.decor&16))+'</div>'+
      '<h3>Collection</h3>'+potions.map((p,i)=>'<p>'+((book.recipes&(1<<i))?'🧪 '+p:'🔒 Potion '+(i+1))+' · '+halls[i]+((book.vaults&(1<<i))?' 🏆':' 🔒')+'</p>').join(''),home);
    main.querySelector('#unit-focus').onclick=()=>chooseUnits(hub);
    bind('[data-play=build]',i=>{change({shop:i});hub();});
    bind('[data-play=hire]',i=>{change({decor:i});hub();});
    bind('[data-play=place]',i=>{change({decor:1<<i});hub();});
    bind('[data-play=hatch]',i=>{change({pets:1<<i});screen('A new companion!', '<div class="magical">'+pets[i]+'</div><p>'+needs[i]+' · Added to your nursery.</p>');});
    bind('[data-play=run]',i=>i===3?chooseHall():launch(i));
  }
  function chooseHall(){
    screen('Choose a dungeon','<div class="ad-grid">'+halls.map((name,i)=>btn('hall',i,name+' '+enemies[i].join(' '))).join('')+'</div>');
    bind('[data-play=hall]',i=>launch(3,i));
  }
  // A snapshot replaces earlier attempts with the same ID in the existing activity queue.
  function journal(mode){
    const event={id:newEventId(),mode,areas:Array.from({length:quests.length+1},()=>[0,0]),answers:0,seconds:0,missed:[]};
    function publish(completed){
      if(!event.answers)return;
      pendingUsage=pendingUsage.filter(x=>x.id!==event.id);
      pendingUsage.push(structuredClone({...event,finished:Date.now(),completed}));
      saveUsage();scheduleSync();
    }
    const record=(card,good,prompt,correct,elapsed,last)=>{
      const pair=event.areas[card.quest];
      pair[1]++;event.answers++;event.seconds+=Math.min(60,Math.max(0,Math.round(elapsed/1000)));
      if(good){pair[0]++;if(mode==='names')advance(card.id);}
      else event.missed.push({drugId:card.id,prompt,correct});
      publish(last);
    };
    record.complete=()=>publish(true);
    return record;
  }
  function results(kind,hits,count,won,patch={},story='',summary=''){
    if(won && patch){patch.medals=1<<kind;change(patch);}
    screen(won?'Adventure complete':'Try another expedition',
      '<div class="magical">'+(won?'🏅':'🌱')+'</div><p>'+hits+' of '+count+' correct. '+story+'</p>'+
      (won?'<p>'+modes[kind][1]+' medal · '+materials()+' total materials</p>':'')+
      summary+'<button id="again-adventure">Play again</button>');
    main.querySelector('#again-adventure').onclick=()=>kind===3?chooseHall():launch(kind);
  }
  function memory(){
    const cards=[],names=new Set();
    for(const d of mix(focusCards())){
      const keys=[d.brands[0],d.generic].map(x=>x.toLowerCase());
      if(keys.some(x=>names.has(x))||keys[0]===keys[1])continue;
      keys.forEach(x=>names.add(x));cards.push(d);
      if(cards.length===4)break;
    }
    const tiles=mix(cards.flatMap(d=>[{d,name:d.brands[0]},{d,name:d.generic}]));
    const found=new Set(),missed=new Set(),record=journal('garden');
    let first=-1,tries=0,shown=Date.now(),busy=false;
    screen('Memory Match','<p id="pairs">Find four brand and generic pairs.</p><div class="ad-grid">'+tiles.map((t,i)=>btn('tile',i,'✦ '+(i+1))).join('')+'</div>');
    const buttons=main.querySelectorAll('[data-play=tile]');
    const label=(button,i)=>button.setAttribute('aria-label','Face-down card '+(i+1)+' of '+tiles.length);
    buttons.forEach(label);
    bind('[data-play=tile]',i=>{
      if(busy||i===first)return;
      const tile=tiles[i];buttons[i].removeAttribute('aria-label');buttons[i].textContent=tile.name;
      if(first<0){first=i;return;}
      tries++;
      const a=first;first=-1;
      if(tiles[a].d.id===tile.d.id){
        found.add(tile.d.id);buttons[a].disabled=buttons[i].disabled=true;
        const good=!missed.has(tile.d.id);
        record(tile.d,good,tile.d.brands[0],tile.d.generic,Date.now()-shown,found.size===4);
        if(good)advance(tile.d.id);
        shown=Date.now();
        if(found.size===4){results(1,4-missed.size,4,true,{},'All four matched in '+tries+' turns. Score counts first matches.');return;}
      }else{
        missed.add(tiles[a].d.id);missed.add(tile.d.id);busy=true;
        const timer=setTimeout(()=>{for(const n of [a,i]){buttons[n].textContent='✦ '+(n+1);label(buttons[n],n);}busy=false;},950);
        stopWorld=()=>clearTimeout(timer);
      }
      main.querySelector('#pairs').textContent=found.size+' pairs · '+tries+' turns';
    });
  }
  function brew(hits,count,recipe,summary){
    const reagents=ingredients();
    const order=[recipe,(recipe+1)%3,(recipe+2)%3];
    let step=0;
    screen('Potion Rush','<div class="magical">⚗️</div><p>'+visitors()[recipe]+' orders <b>'+potions[recipe]+'</b>.</p>'+
      '<p>Stir in this order: '+order.map(i=>reagents[i]).join(' → ')+'</p><div class="row">'+mix([0,1,2]).map(i=>btn('stir',i,reagents[i])).join('')+'</div><p role="status" id="stir"></p>');
    const guide=()=>{
      if(book.decor&16)main.querySelector('#stir').textContent='🐉 Next: '+reagents[order[step]];
    };
    guide();
    bind('[data-play=stir]',i=>{
      const good=i===order[step];
      if(good)step++;else step=0;
      if(step===3){results(2,hits,count,true,{recipes:1<<recipe},potions[recipe]+' bottled! '+effects[recipe],summary);return;}
      main.querySelector('#stir').textContent=good?step+' of 3 added':'The cauldron fizzled. Start with '+reagents[order[0]]+'.';
      guide();
    });
  }
  const goals=[1,4,3,6,3,4];
  function launch(kind,hall=0){
    window.BattleUI?.reset();
    if(kind===1)return memory();
    const day=today(),daily=kind===5;
    const pool=daily?adventurePool(day):focusCards();
    const deck=daily?Array.from({length:6},(_,i)=>pool[(day+i)%pool.length]):mix(pool).slice(0,[10,4,8,10,6,6][kind]);
    const recipe=[0,1,2].find(i=>!(book.recipes&(1<<i)))??day%3;
    const duel=new Duel(extras.purchases);
    const record=journal('names'),deadline=Date.now()+45000;
    let hits=0,count=0,ended=false,hintUsed=false;
    function finishRun(){
      if(ended)return;
      ended=true;
      if(kind===0&&count<deck.length){
        record.complete();
        if(hits)change({speed:hits,medals:1});
      }
      if(kind===2&&hits>=3)return brew(hits,count,recipe,duel.summary);
      const won=hits>=goals[kind];

      const story=kind===0?'Personal best: '+Math.max(hits,book.speed):won&&kind===3?'🗝️ '+halls[hall]+' treasure recovered!':
        won&&daily?'Today’s relic: '+['🪶','💍','🧭','🪬','🪞','💎','🪈'][day%7]:!won?'Use the answer hints and try again.':'';
      results(kind,hits,count,won,null,story,duel.summary);
    }
    function ask(){
      const card=deck[count],brand=mix(card.brands)[0],answer=card.generic;
      const matches=new Set(drugs.filter(d=>d.brands.includes(brand)).map(d=>d.generic.toLowerCase()));
      const options=mix([answer,...mix([...new Set(pool.map(d=>d.generic))].filter(n=>!matches.has(n.toLowerCase()))).slice(0,3)]);
      const label=kind===3?halls[hall]+' · '+hits+'/6 hits to unlock the vault':
        kind===2?visitors()[recipe]+' needs '+potions[recipe]+' · '+hits+'/3 ingredients':
        daily?esc(unitName(unitOf(pool[0])))+' · Get four right to claim today’s relic':kind===0?'Beat '+book.speed+' · <span id="seconds"></span>':'Take as long as you like.';
      const prompt='Which generic name matches '+brand+'?';
      screen(modes[kind][1],'<p>'+label+'</p>'+'<div class="duel"></div>'+
        '<progress value="'+count+'" max="'+deck.length+'"></progress><h3>'+esc(prompt)+'</h3>'+
        (kind===3&&!hintUsed&&(book.decor&8)?'<button id="owl-help">🦉 Ask the owl</button>':'')+
        '<div class="ad-grid">'+options.map((n,i)=>btn('choice',i,esc(n))).join('')+'</div><p id="ad-feedback" role="status"></p><button id="ad-next" hidden>Next</button>');
      duel.draw();
      const owl=main.querySelector('#owl-help');
      if(owl)owl.onclick=()=>{
        hintUsed=true;owl.remove();
        [...main.querySelectorAll('[data-play=choice]')].filter(b=>b.textContent!==answer).slice(0,2).forEach(b=>{
          b.disabled=true;
          b.classList.add('owl-eliminated');
          b.setAttribute('aria-label',b.textContent+', eliminated by the owl');
        });
      };
      const shown=Date.now(),pausedShown=window.BattleUI?.clock()||0;
      let answered=false;
      if(kind===0){
        const tick=()=>{const left=Math.ceil((deadline-Date.now()+(window.BattleUI?.clock()||0))/1000);if(left<=0)return finishRun();main.querySelector('#seconds').textContent=left+'s';};
        const timer=setInterval(tick,200);stopWorld=()=>clearInterval(timer);tick();
      }
      bind('[data-play=choice]',i=>{
        if(answered||window.BattleUI?.paused)return;
        if(kind===0 && Date.now()>=deadline+(window.BattleUI?.clock()||0))return finishRun();
        answered=true;
        owl?.remove();
        const good=options[i]===answer;
        count++;if(good)hits++;
        const last=count===deck.length||kind===3&&hits===6||kind===2&&hits===3;
        duel.beginTurn();
        record(card,good,prompt,answer,Math.max(0,Date.now()-shown-((window.BattleUI?.clock()||0)-pausedShown)),last);
        for(const b of main.querySelectorAll('[data-play=choice]')){
          b.disabled=true;
          if(options[+b.dataset.index]===answer)b.classList.add('correct');
        }
        if(!good)main.querySelector('[data-play=choice][data-index="'+i+'"]')?.classList.add('wrong');
        // Leaving during feedback must not forfeit a completed run. Brewing is a separate step.
        if(last && kind!==2 && hits>=goals[kind]){
          const patch=kind===0?{speed:hits}:kind===3?{vaults:1<<hall}:daily?{daily:day}:{};
          change({...patch,medals:1<<kind});
        }
        duel.play(good);
        duel.collect();
        main.querySelector('#ad-feedback').textContent=good?(kind===3?'✨ Spell hit!':kind===2?'Collected '+ingredients()[(recipe+hits-1)%3]:'Correct!'):'Remember: '+brand+' → '+answer;
        const next=main.querySelector('#ad-next');next.hidden=false;next.textContent=last?(kind===2&&hits===3?'Brew':'Results'):'Next';
        next.onclick=last?finishRun:ask;next.focus();
      });
    }
    ask();
  }
  return {mount,save,merge};
})();
