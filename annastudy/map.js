'use strict';

// The route groups change navigation only. Drug IDs and teacher-set groupings stay intact.
const boatDocks=[
  {name:'CNS & Pain Dock',caption:'Mind and comfort',villages:[10,11]},
  {name:'Heart & Breath Dock',caption:'Circulation and breathing',villages:[12,13]},
  {name:'Endocrine & Guild Dock',caption:'Hormones and the market',villages:[14,15]}
];
let boatDockIndex=0;

function mountWorld(){
  const scene=main.querySelector('.harbor-map');
  if(!scene)return;
  const dock=boatDocks[boatDockIndex];
  scene.querySelector('#dock-title').textContent=dock.name;
  scene.querySelector('#dock-caption').textContent=dock.caption;
  scene.querySelector('#dock-position').textContent=`Dock ${boatDockIndex+1} of ${boatDocks.length}`;
  scene.querySelector('#harbor-houses').innerHTML=dock.villages.map(id=>{
    const set=teacherSets[id-10];
    const group=drugs.filter(drug=>drug.quest===id);
    const floorCount=new Set(group.map(drug=>drug.section)).size;
    const grown=group.filter(drug=>stage(drug.id)===3).length;
    return `<button class="harbor-house" data-house="${id}" style="--roof-color:${set.color}">
      <span class="house-art" aria-hidden="true"><span class="house-roof"></span><span class="house-wall"><span class="house-window"></span><span class="house-window"></span><span class="house-door"></span></span></span>
      <span class="house-name">${esc(set.name)}</span><span class="house-detail">${floorCount} floors · ${grown}/${group.length} mastered</span>
    </button>`;
  }).join('');
  scene.querySelectorAll('[data-house]').forEach(button=>button.onclick=()=>openVillage(Number(button.dataset.house)));
  scene.querySelector('#dock-routes').innerHTML=boatDocks.map((route,index)=>index===boatDockIndex?'':
    `<button data-sail="${index}">Sail to ${esc(route.name)}</button>`).join('');
  scene.querySelectorAll('[data-sail]').forEach(button=>button.onclick=()=>{
    boatDockIndex=Number(button.dataset.sail);
    mountWorld();
    const title=scene.querySelector('#dock-title');
    title.tabIndex=-1;
    title.focus();
  });
}
