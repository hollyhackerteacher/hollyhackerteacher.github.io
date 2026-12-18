export function denverParts(stamp){
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Denver',year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(stamp);
  const part=type=>parts.find(item=>item.type===type).value;
  return {date:`${part('year')}-${part('month')}-${part('day')}`,minute:Number(part('hour'))*60+Number(part('minute'))};
}
export function dueReport(time,now=Date.now(),configuredAt=0){
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))time='07:10';
  const selected=Number(time.slice(0,2))*60+Number(time.slice(3));
  const current=denverParts(now);
  if(current.minute<selected)return '';
  if(configuredAt){const configured=denverParts(configuredAt);if(configured.date===current.date&&configured.minute>selected)return '';}
  if(selected>=12*60)return current.date;
  const prior=new Date(current.date+'T12:00:00Z');prior.setUTCDate(prior.getUTCDate()-1);
  return prior.toISOString().slice(0,10);
}
