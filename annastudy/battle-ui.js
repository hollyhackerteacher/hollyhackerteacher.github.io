'use strict';
// Presentation only: the existing handlers still own answers, rewards and sync.
window.BattleUI=(()=>{
  let pausedAt=0,pausedTotal=0;
  const clock=()=>pausedTotal+(pausedAt?Date.now()-pausedAt:0);
  function resume(){if(pausedAt){pausedTotal+=Date.now()-pausedAt;pausedAt=0;}}
  function enhance(){
    const duel=main.querySelector('.duel');
    if(!duel){document.body.classList.remove('in-battle');resume();return;}
    if(duel.closest('.combat-shell'))return;
    const shell=duel.closest('section');
    if(!shell)return;
    const solo=!!shell.closest('.solo');
    const prompt=shell.querySelector(solo?'h3':'h2');
    const answers=shell.querySelector(solo?'.ad-grid':'.answers');
    if(!prompt||!answers){document.body.classList.remove('in-battle');return;}
    document.body.classList.add('in-battle');
    shell.classList.add('combat-shell');prompt.classList.add('combat-question');answers.classList.add('combat-spells');
    const title=solo?shell.querySelector('h2'):null;
    const back=main.querySelector('#ad-back,#back');
    const header=document.createElement('div');header.className='combat-header';
    const name=document.createElement('b');name.textContent=title?.textContent|| (mode==='boss'?'Grand Arena':'Study challenge');
    const pause=document.createElement('button');pause.textContent='Ⅱ';pause.setAttribute('aria-label','Pause battle');
    if(back){back.textContent='‹';back.setAttribute('aria-label','Leave battle');header.append(back);}
    header.append(name,pause);shell.prepend(header);title?.remove();
    const label=shell.querySelector(':scope > p');if(label)label.classList.add('combat-location');
    const feedback=shell.querySelector('#feedback,#ad-feedback');feedback?.classList.add('combat-feedback');
    const next=shell.querySelector('#next,#ad-next');next?.classList.add('combat-next');
    const dialog=document.createElement('dialog');dialog.className='combat-pause';
    dialog.innerHTML='<h2>Battle paused</h2><p>Your next spell can wait.</p><button data-resume>Resume battle</button><button data-leave>Leave battle</button>';
    shell.append(dialog);
    pause.onclick=()=>{if(!pausedAt)pausedAt=Date.now();if(!dialog.open)dialog.showModal();};
    dialog.querySelector('[data-resume]').onclick=()=>dialog.close();
    dialog.querySelector('[data-leave]').onclick=()=>{dialog.close();back?.click();};
    dialog.addEventListener('close',resume);
    prompt.tabIndex=-1;prompt.focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  new MutationObserver(enhance).observe(main,{childList:true,subtree:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)main.querySelector('.combat-header button[aria-label="Pause battle"]')?.click();});
  return {get paused(){return !!pausedAt;},clock,reset(){resume();pausedTotal=0;},enhance};
})();
