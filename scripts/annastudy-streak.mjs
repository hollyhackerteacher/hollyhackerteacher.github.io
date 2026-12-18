const day=stamp=>{const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Denver',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(stamp);const part=type=>parts.find(item=>item.type===type).value;return `${part('year')}-${part('month')}-${part('day')}`;};
const previous=date=>{const value=new Date(date+'T12:00:00Z');value.setUTCDate(value.getUTCDate()-1);return value.toISOString().slice(0,10);};

export function streakFor(activity=[],now=Date.now()){
  const totals=new Map();
  for(const event of activity){
    if(!Number.isSafeInteger(event?.finished)||event.finished>now+60000||event.finished<0||
      !Number.isInteger(event.answers)||event.answers<1||event.completed===false)continue;
    const date=day(event.finished);
    totals.set(date,(totals.get(date)||0)+event.answers);
  }
  const qualified=[...totals].filter(([,answers])=>answers>=3).map(([date])=>date).sort();
  const today=day(now),yesterday=previous(today);
  let cursor=qualified.includes(today)?today:yesterday;
  let current=0;
  while(qualified.includes(cursor)){current++;cursor=previous(cursor);}
  let best=0,run=0,last='';
  for(const date of qualified){run=last && previous(date)===last?run+1:1;best=Math.max(best,run);last=date;}
  return {current,best,qualifiedToday:qualified.includes(today),qualifiedDays:qualified};
}

export function grantStreakAwards(state,now=Date.now()){
  const streak=streakFor(state.activity||[],now);
  if(!streak.qualifiedToday)return streak;
  state.extras ||= {};
  state.extras.awards ||= [];
  const date=day(now),ids=new Set(state.extras.awards.map(item=>item.id));
  const prizes=[{id:'streak-day-'+date,coins:2}];
  if([3,7,14,30].includes(streak.current))prizes.push({id:'streak-bonus-'+date,coins:{3:5,7:10,14:20,30:30}[streak.current]});
  for(const prize of prizes)if(!ids.has(prize.id))state.extras.awards.push(prize);
  return streak;
}
