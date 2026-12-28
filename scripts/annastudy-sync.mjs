import { createServer } from 'node:http';
import { connect } from 'node:http2';
import { sign, createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isIP } from 'node:net';
import nodemailer from 'nodemailer';
import {grantStreakAwards,streakFor} from './annastudy-streak.mjs';

const password = process.env.ANNASTUDY_PASSWORD;
const directory = process.env.ANNASTUDY_DATA;
if (!password || !directory) throw new Error('Set ANNASTUDY_PASSWORD and ANNASTUDY_DATA before starting the service.');
const salt = randomBytes(16);
const verifiers = {Anna:scryptSync(password, salt, 32)};
if (process.env.ANNASTUDY_PARENT_PASSWORD) verifiers.parent=scryptSync(process.env.ANNASTUDY_PARENT_PASSWORD,salt,32);
const activityModes = ['names','review','facts','clues','cases','definitions','boss','flashcards','garden'];
const origins = new Set(['https://www.fireboltservices.com','https://apothecaryquest.fireboltservices.com',
  'capacitor://localhost','https://localhost']);
const siteUrl='https://apothecaryquest.fireboltservices.com/';
mkdirSync(directory, {recursive:true,mode:0o700});
const file = join(directory,'progress.json');
const guestKeyFile = join(directory,'guest-signing-key');
try { writeFileSync(guestKeyFile, randomBytes(32), {flag:'wx',mode:0o600}); }
catch (error) { if (error.code !== 'EEXIST') throw error; }
const guestKey=readFileSync(guestKeyFile);
function guestSignature(id) {
  return createHmac('sha256',guestKey).update(id).digest('hex');
}
function issueGuestToken() {
  const id=randomBytes(16).toString('hex');
  return id+'.'+guestSignature(id);
}
function guestBrowser(token) {
  if (typeof token!=='string' || !/^[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token)) return '';
  const [id,signature]=token.split('.');
  return timingSafeEqual(Buffer.from(signature,'hex'),Buffer.from(guestSignature(id),'hex')) ? 'Browser '+id.slice(0,8).toUpperCase() : '';
}
let state = {records:{},beds:Array(8).fill(null),extras:{}};
try { state = JSON.parse(readFileSync(file,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const studentsDirectory=join(directory,'students');
mkdirSync(studentsDirectory,{recursive:true,mode:0o700});
const accountsFile=join(directory,'accounts.json');
let accounts={users:{},students:{},shares:{}};
try { accounts=JSON.parse(readFileSync(accountsFile,'utf8')); }
catch (error) { if(error.code!=='ENOENT') throw error; }
accounts.shares ||= {};
const usageFile=join(directory,'usage.json');
let usage={days:{}};
try { usage=JSON.parse(readFileSync(usageFile,'utf8')); }
catch(error){if(error.code!=='ENOENT')throw error;}
const denverDate=stamp=>{
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Denver',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(stamp);
  const get=type=>parts.find(part=>part.type===type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
};
function recordUse(session,now,seconds=0){
  if(session.practice)return;
  const date=denverDate(now);
  usage.days[date] ||= {student:{},parent:{},teacher:{}};
  const role=usage.days[date][session.role] ||= {};
  role[session.username]=(role[session.username]||0)+seconds;
  for(const day of Object.keys(usage.days))if(day<denverDate(now-95*86400000))delete usage.days[day];
  writeFileSync(usageFile+'.tmp',JSON.stringify(usage),{mode:0o600});
  renameSync(usageFile+'.tmp',usageFile);
}
const joinCode=process.env.ANNASTUDY_JOIN_CODE?.trim().toLowerCase() || '';
const smtpUser=process.env.ANNASTUDY_SMTP_USER || '';
const smtpPassword=process.env.ANNASTUDY_SMTP_PASSWORD || '';
const smtpPort=Number(process.env.ANNASTUDY_SMTP_PORT || 587);
const mailer=smtpUser && smtpPassword ? nodemailer.createTransport({
  host:process.env.ANNASTUDY_SMTP_HOST || 'smtp.gmail.com',
  port:smtpPort,secure:smtpPort===465,requireTLS:smtpPort!==465,
  connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000,
  auth:{user:smtpUser,pass:smtpPassword}
}) : null;
const testMailFile=process.env.NODE_ENV==='test' ? process.env.ANNASTUDY_TEST_MAIL_FILE : '';
const outbound=testMailFile ? {sendMail:async message=>{
  writeFileSync(testMailFile,JSON.stringify(message)+'\n',{flag:'a',mode:0o600});
}} : mailer;
const studentFile=id=>id==='anna'?file:join(studentsDirectory,id+'.json');
function studentState(id){
  if(id==='anna')return state;
  try{return JSON.parse(readFileSync(studentFile(id),'utf8'));}
  catch(error){if(error.code==='ENOENT')return {records:{},beds:Array(8).fill(null),extras:{}};throw error;}
}
function saveAccounts(){
  writeFileSync(accountsFile+'.tmp',JSON.stringify(accounts),{mode:0o600});
  renameSync(accountsFile+'.tmp',accountsFile);
}
// Provisioned separately from family accounts. No login exists by default.
function practiceLogin(username,secret){
  if(username!=='testplayer' || !secret || secret.length>200)return false;
  try{
    const entry=JSON.parse(readFileSync(join(directory,'practice-login.json'),'utf8'));
    return /^[a-f0-9]{32}$/.test(entry.salt) && /^[a-f0-9]{64}$/.test(entry.hash) &&
      safeEqual(passwordHash(secret,entry.salt),entry.hash);
  }catch{return false;}
}
function passwordHash(value,saltValue){return scryptSync(value,Buffer.from(saltValue,'hex'),32).toString('hex');}
function safeEqual(a,b){const x=Buffer.from(a,'hex'),y=Buffer.from(b,'hex');return x.length===y.length && timingSafeEqual(x,y);}
function emailAddress(value){return typeof value==='string' && value.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())?value.trim().toLowerCase():'';}
function displayName(value){return typeof value==='string' && /^[\p{L}\p{M} .'-]{1,40}$/u.test(value.trim())?value.trim():'';}
function firstName(value){return typeof value==='string' && /^[\p{L}\p{M}'-]{1,40}$/u.test(value.trim())?value.trim():'';}
function lastInitial(value){return typeof value==='string' && /^\p{L}$/u.test(value.trim())?value.trim().toUpperCase():'';}
function readablePassword(){
  const consonants='bcdfghjklmnpqrstvwxyz',vowels='aeiou';
  let phrase='';
  for(let i=0;i<3;i++)phrase+=consonants[randomInt(consonants.length)]+vowels[randomInt(vowels.length)]+
    consonants[randomInt(consonants.length)]+vowels[randomInt(vowels.length)];
  return phrase;
}
function createCredentials(role,id,email){
  const username=role+'-'+randomBytes(5).toString('hex');
  const secret=readablePassword();
  const accountSalt=randomBytes(16).toString('hex');
  return {username,secret,stored:{role,studentId:id,email,salt:accountSalt,hash:passwordHash(secret,accountSalt)}};
}
function clientAddress(req){
  const forwarded=req.socket.remoteAddress==='127.0.0.1' || req.socket.remoteAddress==='::1' ?
    String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
  return isIP(forwarded) ? forwarded : req.socket.remoteAddress;
}

const sessions = new Map();
const failed = new Map();
const requests = new Map();
const pendingEmails = new Set();
const teacherInvites = new Map();
const windowMs = 15*60*1000;
const expiresIn = 12*60*60*1000;
const idleMs = Number(process.env.ANNASTUDY_IDLE_MS || 2*60*60*1000);
function sweep(now) {
  for (const [token,session] of sessions) if (session.expiry<=now || session.lastSeen+idleMs<=now) sessions.delete(token);
  for (const [ip,record] of failed) if (record.until<=now) failed.delete(ip);
  for (const [ip,record] of requests) if (record.until<=now) requests.delete(ip);
  for (const [user,record] of teacherInvites) if (record.until<=now) teacherInvites.delete(user);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 1048576) throw new RangeError('Body too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function mergeProgress(input, now, browser='', guest=false, state=studentState('anna')) {
  if (!input || !input.records || !Array.isArray(input.beds)) throw new TypeError('Invalid progress');
  const records = {...state.records};
  for (let i=0; i<512; i++) {
    const item = input.records[i];
    if (!Number.isInteger(item?.stage) || item.stage<1 || item.stage>3 ||
        !Number.isSafeInteger(item.due) || item.due<0 || item.due>now+4*86400000) continue;
    const old = records[i];
    if (!old || item.stage>old.stage || (item.stage===old.stage && item.due>old.due)) {
      records[i] = {stage:item.stage,due:item.due};
    }
  }
  let seeds = Object.values(records).reduce((sum,item)=>sum+item.stage,0);
  const beds = [...state.beds];
  seeds -= beds.reduce((sum,bed)=>sum+(bed ? bed.type+1 : 0),0);
  for (let i=0;i<beds.length;i++) {
    const plant = input.beds[i];
    if (beds[i] || !Number.isInteger(plant?.type) || plant.type<0 || plant.type>2 ||
        !Number.isSafeInteger(plant.planted) || plant.planted<0 || plant.planted>now+60000 || plant.type+1>seeds) continue;
    beds[i] = {type:plant.type,planted:plant.planted};
    seeds -= plant.type+1;
  }
  const activity = new Map((state.activity || []).map(event=>[event.id,event]));
  const acknowledged = [];
  const usageAcknowledged = [];
  const incoming = (Array.isArray(input.activity) ? input.activity.slice(0,30) : []).map(event=>[event,false])
    .concat((Array.isArray(input.usage) ? input.usage.slice(0,30) : []).map(event=>[event,true]));
  for (const [event,isUsage] of incoming) {
    if (!event || typeof event.id !== 'string' || !/^[a-f0-9-]{36}$/.test(event.id) ||
        !activityModes.includes(event.mode) || !Number.isSafeInteger(event.finished) || event.finished<=0 ||
        event.finished>now+60000 || !Array.isArray(event.areas) || event.areas.length<11 || event.areas.length>32 ||
        !event.areas.every(pair=>Array.isArray(pair) && pair.length===2 && pair.every(Number.isInteger) &&
          pair[0]>=0 && pair[0]<=pair[1] && pair[1]<=51)) continue;
    const count=event.areas.reduce((sum,pair)=>sum+pair[1],0);
    if (count<1 || count>51) continue;
    const summary={id:event.id,mode:event.mode,finished:event.finished,areas:event.areas};
    if (!isUsage) {
      if (!activity.has(event.id)) activity.set(event.id,summary);
      acknowledged.push(event.id);
      continue;
    }
    if (!Number.isInteger(event.answers) || event.answers<count || event.answers>count*2 ||
        !Number.isInteger(event.seconds) || event.seconds<0 || event.seconds>event.answers*60 ||
        typeof event.completed!=='boolean') continue;
    const previous=activity.get(event.id);
    if (guest && previous?.browser && previous.browser!==browser) continue;
    if (!Number.isInteger(previous?.answers) || (!previous.completed && (
      event.answers>previous.answers || (event.answers===previous.answers && event.completed)))) {
      const missed=Array.isArray(event.missed)?event.missed.slice(0,50).filter(item=>item &&
        Number.isInteger(item.drugId) && item.drugId>=0 && item.drugId<512 &&
        typeof item.prompt==='string' && item.prompt.length<=250 &&
        typeof item.correct==='string' && item.correct.length<=150):[];
      const config=event.mode==='boss' && event.config && Array.isArray(event.config.villages) &&
        event.config.villages.every(id=>Number.isInteger(id)&&(id===0||id>=10&&id<16)) &&
        [10,20,30,50].includes(event.config.count) ?
        {villages:event.config.villages.slice(0,7),count:event.config.count,
          difficulty:String(event.config.difficulty||'standard').slice(0,20),
          selection:String(event.config.selection||'mixed').slice(0,20)}:null;
      activity.set(event.id,{...summary,answers:event.answers,seconds:event.seconds,completed:event.completed,missed,config,
        browser:browser || previous?.browser || '', guest:guest || previous?.guest===true});
    }
    usageAcknowledged.push(event.id);
  }
  const oldExtras=state.extras && typeof state.extras==='object' ? state.extras : {};
  const incomingExtras=input.extras && typeof input.extras==='object' && !guest ? input.extras : {};
  const mergeById=(a,b)=>[...(Array.isArray(a)?a:[]),...(Array.isArray(b)?b:[])]
    .filter(item=>item && typeof item.id==='string' && item.id.length<100)
    .filter((item,index,array)=>array.findIndex(other=>other.id===item.id)===index).slice(-2000);
  const awards=mergeById(oldExtras.awards,incomingExtras.awards)
    .filter(item=>Number.isInteger(item.coins) && item.coins>=0 && item.coins<=30);
  const bossWins=mergeById(oldExtras.bossWins,incomingExtras.bossWins)
    .filter(item=>typeof item.date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
      Array.isArray(item.villages) && item.villages.length>=1 && item.villages.length<=7 &&
      item.villages.every(id=>Number.isInteger(id)&&(id===0||id>=10&&id<16)) &&
      typeof item.score==='number' && item.score>=0 && item.score<=1);
  const validDecorations=['lantern','fountain','cottage','tree','path','greenhouse'];
  const normalized=items=>(Array.isArray(items)?items:[]).map((item,index)=>typeof item==='string'?
    {id:'legacy-'+index+'-'+item,item}:item).filter(item=>{
      if(!item || typeof item.id!=='string' || item.id.length>=100)return false;
      if(item.id.startsWith('gear-'))return ['ember','ward','prism'].includes(item.item) && item.id==='gear-'+item.item;
      return validDecorations.includes(item.item);
    });
  const purchases=mergeById(normalized(oldExtras.purchases),normalized(incomingExtras.purchases)).slice(0,500);
  // A newer empty square is an intentional removal. Legacy uploads can
  // populate empty unversioned slots but cannot undo a later arrangement.
  const slotTimes=Array.from({length:9},(_,i)=>{
    const stamp=incomingExtras.slotTimes?.[i];
    return Math.max(oldExtras.slotTimes?.[i]||0,Number.isSafeInteger(stamp)&&stamp<=now+60000?stamp:0);
  });
  const placed=slotTimes.map((stamp,i)=>{
    const previous=oldExtras.slotTimes?.[i]||0;
    const item=stamp>previous ? incomingExtras.placed?.[i] :
      oldExtras.placed?.[i] || (!previous && incomingExtras.placed?.[i]);
    return validDecorations.includes(item)?item:null;
  });
  const passed=[...new Set([...(Array.isArray(oldExtras.passed)?oldExtras.passed:[]),...(Array.isArray(incomingExtras.passed)?incomingExtras.passed:[])])]
    .filter(id=>Number.isInteger(id)&&id>=10&&id<16);
  const validCostumes=['hat','cloak','staff','satchel','amulet'];
  const costumeChoices={};
  for(const id of passed){
    const choice=oldExtras.costumeChoices?.[id] || incomingExtras.costumeChoices?.[id];
    if(validCostumes.includes(choice))costumeChoices[id]=choice;
  }
  const extras={awards,bossWins,purchases,
    placed,slotTimes,passed,costumeChoices,
    equippedCostume:validCostumes.includes(incomingExtras.equippedCostume)?incomingExtras.equippedCostume:(oldExtras.equippedCostume||''),
    equippedCompanion:['dragon','fox','owl'].includes(incomingExtras.equippedCompanion)?incomingExtras.equippedCompanion:(oldExtras.equippedCompanion||'')};
  extras.companionXp={};
  for(const id of ['dragon','fox','owl'])extras.companionXp[id]=Math.max(
    Number.isInteger(oldExtras.companionXp?.[id])?oldExtras.companionXp[id]:0,
    Number.isInteger(incomingExtras.companionXp?.[id])?incomingExtras.companionXp[id]:0);
  extras.companionDaily={...oldExtras.companionDaily};
  for(const [id,value] of Object.entries(incomingExtras.companionDaily||{}))if(
    /^\d{4}-\d{2}-\d{2}-(dragon|fox|owl)$/.test(id) && Number.isInteger(value) && value>=0 && value<=20)
    extras.companionDaily[id]=Math.max(extras.companionDaily[id]||0,value);
  return {updated:{records,beds,extras,activity:[...activity.values()].sort((a,b)=>a.finished-b.finished).slice(-1000)},acknowledged,usageAcknowledged};
}

function saveProgress(updated,id='anna') {
  const target=studentFile(id);
  writeFileSync(target+'.tmp',JSON.stringify(updated),{mode:0o600});
  renameSync(target+'.tmp',target);
  if(id==='anna')state=updated;
}

// Family data never comes from a progress upload or a client-selected student ID.
const nudgeLifetime=86400000;
// Durable collectibles merge by union. A replay or an older client can never
// spend a material twice or undo a later unlock on another device.
function mergeAdventure(old={},incoming={},now){
  const result={};
  for(const [name,limit] of Object.entries({shop:5,speed:10,daily:Math.floor(now/86400000),pets:63,recipes:7,vaults:7,medals:63,decor:31})){
    const item=incoming?.[name];
    const value=Number.isInteger(item)&&item>=0&&item<=limit?item:0;
    result[name]=['shop','speed','daily'].includes(name)?Math.max(old[name]||0,value):(old[name]||0)|value;
  }
  return result;
}
function masteryCount(state){
  return Object.entries(state.records).filter(([id,r])=>Number(id)<280 && r.stage===3).length;
}
function familyView(state,now,streak,parent=false){
  const {goals=[],nudge}=state.family||{};
  if(!goals.length && !nudge)return {goals:[],nudge:null};
  const mastery=masteryCount(state);
  streak ??= goals.some(g=>g.kind==='streak' && !g.earned)?streakFor(state.activity||[],now).current:0;
  return {goals:goals.map(goal=>({...goal,
    reward:goal.mystery && !goal.opened && !parent?'Mystery chest':goal.reward,
    current:goal.earned ? goal.target :
    goal.kind==='new'?Math.max(0,mastery-goal.baseline):goal.kind==='mastery'?mastery:goal.kind==='streak'?streak:0})),
    nudge:nudge && now-nudge.sent<nudgeLifetime?nudge:null};
}
function awardGoals(state,now,streak){
  if(!state.family?.goals?.length)return;
  const view=familyView(state,now,streak);
  for(const [i,goal] of view.goals.entries()){
    if(!goal.earned && goal.current>=goal.target)state.family.goals[i].earned=now;
  }
}
function familyText(value,limit=100){
  return typeof value==='string' && value.trim().length<=limit && !/[\x00-\x1f\x7f]/.test(value)?value.trim():'';
}
function changeFamily(state,input,now){
  const family=state.family ||= {goals:[]};
  const goals=family.goals;
  const {action,id}=input;
  if(!['create','remove','confirm','give','dismiss','nudge','open'].includes(action))return [400,'Unknown family action.'];
  if(action==='nudge'){
    const message=familyText(input.message);
    if(!message)return [400,'Enter a message of up to 100 characters.'];
    if(family.nudge && now-family.nudge.sent<15*60000)return [429,'Please wait 15 minutes between nudges.'];
    family.nudge={id:randomBytes(12).toString('hex'),message,sent:now};
  }else if(action==='dismiss'){
    if(!family.nudge || family.nudge.id!==id)return [409,'Refresh to see the latest nudge.'];
    family.nudge.seen=true;
  }else if(action==='create'){
    const {kind}=input;
    const target=kind==='custom'?1:input.target;
    const reward=familyText(input.reward,80);
    const baseline=masteryCount(state);
    if(kind==='new' && target>280-baseline)return [400,'Choose a target within the remaining cards.'];
    const title=kind==='new'?'Master '+target+' new cards':kind==='mastery'?'Master '+target+' cards':kind==='streak'?'Reach a '+target+'-day streak':familyText(input.title);
    if(!['mastery','streak','custom','new'].includes(kind) || !Number.isInteger(target) ||
       target<1 || target>(kind==='mastery'?280:365) || !reward || !title)
      return [400,'Check the goal, target and reward.'];
    if(goals.filter(g=>!g.given).length>=5)return [409,'Finish or remove a goal first.'];
    goals.unshift({id:randomBytes(12).toString('hex'),title,kind,target,reward,baseline,mystery:input.mystery===true});
  }else{
    const goal=goals.find(g=>g.id===id);
    if(!goal)return [404,'Refresh to see the current goals.'];
    if(action==='confirm' && goal.kind==='custom' && !goal.earned)goal.earned=now;
    else if(action==='open' && goal.mystery && goal.earned && !goal.opened)goal.opened=now;
    else if(action==='give' && goal.earned && !goal.given && (!goal.mystery || goal.opened))goal.given=now;
    else if(action==='remove' && !goal.earned)goals.splice(goals.indexOf(goal),1);
    else return [409,'That goal has changed. Refresh and try again.'];
  }
  const history=goals.filter(g=>g.given).sort((a,b)=>b.given-a.given).slice(0,10);
  family.goals=goals.filter(g=>!g.given).concat(history);
  awardGoals(state,now);
}

// Private device registry. A token may belong to only one linked student.
const deviceFile=join(directory,'ios-devices.json');
let devices=[];
try{devices=JSON.parse(readFileSync(deviceFile,'utf8'));}
catch(error){if(error.code!=='ENOENT')throw error;}
function saveDevices(next){
  writeFileSync(deviceFile+'.tmp',JSON.stringify(next),{mode:0o600});
  renameSync(deviceFile+'.tmp',deviceFile);
  devices=next;
}
function unregister(session){
  if(session.installation)saveDevices(devices.filter(d=>d.installation!==session.installation || d.studentId!==session.studentId));
}
function registerDevice(session,input,now){
  const {installation,deviceToken,environment}=input;
  if(typeof installation!=='string'||!/^[a-f0-9-]{36}$/.test(installation))return false;
  if(input.action==='subscribe' && (typeof deviceToken!=='string'|| !/^(?:[a-f0-9]{2}){16,128}$/.test(deviceToken) ||
      !['sandbox','production'].includes(environment)))return false;
  session.installation=installation;
  if(input.action==='unsubscribe'){unregister(session);return true;}
  const {studentId}=session;
  const keep=devices.filter(d=>d.expires>now && d.installation!==installation && d.deviceToken!==deviceToken);
  saveDevices([...keep.filter(d=>d.studentId!==studentId),...keep.filter(d=>d.studentId===studentId).slice(-4),
    {studentId,installation,deviceToken,environment,expires:now+30*86400000}]);
  return true;
}
const {APNS_KEY_FILE,APNS_TEAM_ID,APNS_KEY_ID}=process.env;
let provider;
function providerToken(){
  const iat=Math.floor(Date.now()/1000);
  if(provider && iat-provider.iat<3000)return provider.token;
  const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const content=encode({alg:'ES256',kid:APNS_KEY_ID})+'.'+encode({iss:APNS_TEAM_ID,iat});
  const signature=sign('sha256',Buffer.from(content),{key:readFileSync(APNS_KEY_FILE),dsaEncoding:'ieee-p1363'});
  provider={iat,token:content+'.'+signature.toString('base64url')};
  return provider.token;
}
async function sendAlert(device){
  const authorization='bearer '+providerToken();
  const client=connect(device.environment==='sandbox'?'https://api.sandbox.push.apple.com':'https://api.push.apple.com');
  try{
    const status=await new Promise((resolve,reject)=>{
      client.on('error',reject);
      client.setTimeout(7000,()=>{reject(new Error('Push timeout'));client.destroy();});
      const stream=client.request({':method':'POST',':path':'/3/device/'+device.deviceToken,authorization,
        'apns-topic':'com.fireboltservices.apothecaryquest','apns-push-type':'alert','apns-priority':'10',
        'apns-expiration':String(Math.floor(Date.now()/1000)+3600),'apns-collapse-id':'study-nudge'});
      stream.on('error',reject);
      stream.on('response',headers=>resolve(headers[':status']));
      stream.on('close',()=>resolve(0));
      stream.resume();
      stream.end(JSON.stringify({aps:{alert:{title:'Apothecary Quest',body:'You have a study reminder.'},sound:'default'}}));
    });
    if(status===410)saveDevices(devices.filter(d=>d!==device));
    return status===200;
  }finally{client.destroy();}
}
async function sendNudges(studentId){
  if(!APNS_KEY_FILE || !APNS_KEY_ID || !APNS_TEAM_ID)return false;
  const linked=devices.filter(d=>d.studentId===studentId && d.expires>Date.now());
  const results=await Promise.allSettled(linked.map(sendAlert));
  return results.some(r=>r.status==='fulfilled' && r.value);
}

createServer(async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json');
  res.setHeader('Vary','Origin');
  const send = (status,body) => {
    res.statusCode = status;
    res.end(body===undefined ? undefined : JSON.stringify(body));
  };
  if (!origins.has(req.headers.origin)) return send(403,{error:'Origin denied'});
  res.setHeader('Access-Control-Allow-Origin',req.headers.origin);
  res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods','POST, DELETE, OPTIONS');
  if (req.method==='OPTIONS') return send(204);
  const now = Date.now();
  sweep(now);
  try {
    if (req.url==='/request-access' && req.method==='POST') {
      if(!joinCode || !outbound)return send(503,{error:'New account requests are temporarily unavailable.'});
      const ip=clientAddress(req);
      const limit=requests.get(ip)||{tries:0,until:now+windowMs};
      if(limit.tries>=5)return send(429,{error:'Too many requests. Please try again later.'});
      limit.tries++;requests.set(ip,limit);
      const input=await readJson(req);
      const firstName=displayName(input?.studentFirstName);
      const parentFirstName=displayName(input?.parentFirstName);
      const studentEmail=emailAddress(input?.studentEmail);
      const parentEmail=emailAddress(input?.parentEmail);
      const supplied=typeof input?.joinCode==='string'?input.joinCode.trim().toLowerCase():'';
      const codeValid=supplied.length===joinCode.length && timingSafeEqual(Buffer.from(supplied),Buffer.from(joinCode));
      if(!firstName || !parentFirstName || !studentEmail || !parentEmail ||
        !codeValid || input?.agreed!==true)
        return send(400,{error:'Check every field, the agreement, and the class join code.'});
      if(pendingEmails.has(studentEmail) || Object.values(accounts.users).some(user=>user.role==='student' && user.email===studentEmail))
        return send(409,{error:'A student account already uses this email address. Email davidbowmanbyu@gmail.com for help.'});
      pendingEmails.add(studentEmail);
      const id=randomBytes(16).toString('hex');
      const student=createCredentials('student',id,studentEmail);
      const parent=createCredentials('parent',id,parentEmail);
      const link=siteUrl;
      const parentLink=link+'?parent';
      try{
        await outbound.verify?.();
        await outbound.sendMail({from:smtpUser || 'test@example.com',to:studentEmail,subject:'Your Apothecary study login',
          text:`Hi ${firstName},\n\nYour Apothecary study account is ready.\n\nGame: ${link}\nUsername: ${student.username}\nPassword: ${student.secret}\n\nPlease keep this login private. Questions or feature requests: davidbowmanbyu@gmail.com\n`});
        await outbound.sendMail({from:smtpUser || 'test@example.com',to:parentEmail,subject:'Your Apothecary parent login',
          text:`Hi ${parentFirstName},\n\nYour parent dashboard is ready for ${firstName}'s Apothecary study account.\n\nDashboard: ${parentLink}\nUsername: ${parent.username}\nPassword: ${parent.secret}\n\nThis dashboard shows only the linked student's activity. To receive an optional daily study email, sign in, check “Email me a daily report,” choose a Mountain-time delivery time, and save. It starts off and can be turned off any time. Questions or feature requests: davidbowmanbyu@gmail.com\n`});
        accounts.users[student.username]=student.stored;
        accounts.users[parent.username]=parent.stored;
        accounts.students[id]={studentUsername:student.username,parentUsername:parent.username};
        saveAccounts();
        saveProgress({records:{},beds:Array(8).fill(null),extras:{}},id);
        return send(200,{message:'Request received. Watch both email inboxes for the student and parent logins.'});
      }catch(error){
        console.error('AnnaStudy login delivery failed:',error.code || error.name);
        return send(503,{error:'Login emails could not be completed. Please email davidbowmanbyu@gmail.com for help. An earlier email from this attempt may not be active.'});
      }finally{pendingEmails.delete(studentEmail);}
    }
    if (req.url==='/login' && req.method==='POST') {
      const login = await readJson(req);
      const ip = clientAddress(req);
      const limit = failed.get(ip) || {tries:0,until:now+windowMs};
      if (limit.tries>=10) return send(429,{error:'Too many attempts. Try again later.'});
      const supplied = typeof login?.password==='string' ? login.password : '';
      const username=login?.username;
      if(typeof username!=='string')return send(400,{error:'Username required.'});
      const verifier = Object.hasOwn(verifiers,username) ? verifiers[username] : null;
      const registered=Object.hasOwn(accounts.users,username)?accounts.users[username]:null;
      const practice=!registered && practiceLogin(username,supplied);
      const valid=practice || supplied.length>0 && supplied.length<=200 && (verifier ? timingSafeEqual(scryptSync(supplied,salt,32),verifier) :
        registered ? safeEqual(passwordHash(supplied,registered.salt),registered.hash) : false);
      if (!valid) {
        limit.tries++;
        failed.set(ip,limit);
        return send(401,{error:'Username or password is incorrect.'});
      }
      failed.delete(ip);
      const token = randomBytes(32).toString('base64url');
      const role=registered?.role || (username==='parent'?'parent':'student');
      if(login.portal && login.portal!==role)
        return send(403,{error:'Use the '+role+' sign-in page for this account.'});
      const studentId=practice ? 'practice-'+randomBytes(16).toString('hex') : registered?.studentId || 'anna';
      const newSession={expiry:now+expiresIn,lastSeen:now,username,role,studentId};
      if(practice){
        const active=[...sessions].filter(([,s])=>s.practice);
        if(active.length>=8)sessions.delete(active[0][0]);
        newSession.practice={records:{},beds:Array(8).fill(null),extras:{}};
      }
      sessions.set(token,newSession);
      recordUse(newSession,now);
      return send(200,username==='Anna' ? {token,accountId:'anna',browserKey:guestBrowser(login.browserKey) ? login.browserKey : issueGuestToken()} :
        {token,accountId:studentId,role});
    }
    const token = req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
    const session = sessions.get(token);
    if (!session) return send(401,{error:'Sign in to sync progress.'});
    session.lastSeen=now;
    if (req.url==='/login' && req.method==='DELETE') {
      unregister(session);
      sessions.delete(token);
      return send(204);
    }
    if(req.url==='/heartbeat' && req.method==='POST'){
      const elapsed=session.lastPulse?Math.min(60,Math.round((now-session.lastPulse)/1000)):0;
      session.lastPulse=now;
      recordUse(session,now,elapsed);
      return send(204);
    }
    // Only gameplay and read-only empty family data are available in practice.
    if(session.practice && req.url!=='/progress'){
      if(req.method==='POST' && req.url==='/family' && (await readJson(req))?.action==='read')
        return send(200,{family:familyView(session.practice,now)});
      return send(403,{error:'Sharing and notifications are unavailable in practice.'});
    }
    if(req.url==='/family' && req.method==='POST'){
      const input=await readJson(req);
      if(!input || typeof input.action!=='string')return send(400,{error:'Choose an action.'});
      if(sessions.get(token)!==session)return send(401,{error:'Sign in again.'});
      const {role,studentId}=session;
      const studentActions=['read','dismiss','subscribe','unsubscribe','open'];
      if(role!==(studentActions.includes(input.action)?'student':'parent'))
        return send(403,{error:'This account cannot use that action.'});
      if(input.action==='subscribe'||input.action==='unsubscribe'){
        if(!registerDevice(session,input,now))return send(400,{error:'Invalid device registration.'});
        return send(200,{configured:Boolean(APNS_KEY_FILE && APNS_KEY_ID && APNS_TEAM_ID)});
      }
      const owned=studentState(studentId);
      if(input.action==='read')return send(200,{family:familyView(owned,now)});
      const next={...owned,family:structuredClone(owned.family)};
      const failure=changeFamily(next,input,now);
      if(failure)return send(failure[0],{error:failure[1]});
      saveProgress(next,studentId);
      const pushAccepted=input.action==='nudge'?await sendNudges(studentId):false;
      return send(200,{family:familyView(studentState(studentId),Date.now(),undefined,role==='parent'),pushAccepted});
    }
    if (req.url==='/report' && req.method==='POST') {
      if (session.role!=='parent') return send(403,{error:'Parent access required.'});
      const owned=studentState(session.studentId);
      return send(200,{family:familyView(owned,now,undefined,true),adventure:owned.adventure,beds:owned.beds,records:owned.records,activity:owned.activity || [],extras:owned.extras || {},
        streak:streakFor(owned.activity||[],now),dailyEmail:accounts.users[session.username]?.dailyEmail===true,
        dailyEmailTime:accounts.users[session.username]?.dailyEmailTime||'07:10'});
    }
    if (req.url==='/parent-email-preference' && req.method==='POST') {
      if(session.role!=='parent')return send(403,{error:'Parent access required.'});
      const parent=accounts.users[session.username];
      if(!parent?.email)return send(400,{error:'Please contact support to link an email to this parent account.'});
      const input=await readJson(req);
      if(typeof input?.enabled!=='boolean')return send(400,{error:'Choose whether daily emails are on or off.'});
      if(input.time!==undefined && (typeof input.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)))
        return send(400,{error:'Choose a valid delivery time.'});
      const selectedTime=input.time||parent.dailyEmailTime||'07:10';
      if(input.enabled && (!parent.dailyEmail||selectedTime!==parent.dailyEmailTime))parent.dailyEmailConfiguredAt=now;
      parent.dailyEmail=input.enabled;
      parent.dailyEmailTime=selectedTime;
      saveAccounts();
      return send(200,{dailyEmail:parent.dailyEmail,dailyEmailTime:parent.dailyEmailTime});
    }
    if (req.url==='/student-shares' && req.method==='POST') {
      if(session.role!=='student')return send(403,{error:'Student access required.'});
      const rows=Object.entries(accounts.shares).flatMap(([teacher,students])=>students?.[session.studentId] ?
        [{email:accounts.users[teacher]?.email,firstName:students[session.studentId].firstName,
          lastInitial:students[session.studentId].lastInitial}] : []).filter(row=>row.email);
      return send(200,{shares:rows});
    }
    if (req.url==='/share-teacher' && req.method==='POST') {
      if(session.role!=='student')return send(403,{error:'Student access required.'});
      const input=await readJson(req);
      const given=firstName(input?.firstName),initial=lastInitial(input?.lastInitial);
      const email=emailAddress(input?.teacherEmail);
      if(!given || !initial || !email)return send(400,{error:'Enter a first name, one last initial, and a teacher email address.'});
      let teacher=Object.entries(accounts.users).find(([,user])=>user.role==='teacher' && user.email===email)?.[0];
      if(teacher && accounts.shares[teacher]?.[session.studentId])
        return send(200,{message:'This teacher already has ongoing access.'});
      const current=Object.values(accounts.shares).filter(students=>students?.[session.studentId]).length;
      if(current>=5)return send(400,{error:'You can share with up to five teachers. Remove one before adding another.'});
      const inviteLimit=teacherInvites.get(session.username)||{tries:0,until:now+86400000};
      if(inviteLimit.tries>=5)return send(429,{error:'You have reached the daily teacher invitation limit.'});
      if(!outbound)return send(503,{error:'Teacher invitations are temporarily unavailable.'});
      if(pendingEmails.has(email))return send(429,{error:'An invitation to that email is already being sent.'});
      pendingEmails.add(email);
      try{
        const newTeacher=teacher?null:createCredentials('teacher','demo-'+randomBytes(16).toString('hex'),email);
        const link=siteUrl+'?teacher';
        await outbound.sendMail({from:smtpUser || 'test@example.com',to:email,
          subject:'Apothecary Quest teacher progress invitation',
          text:newTeacher ? `A student who identifies as ${given} ${initial}. invited you to see their Apothecary Quest progress.\n\nTeacher dashboard: ${link}\nUsername: ${newTeacher.username}\nPassword: ${newTeacher.secret}\n\nThis login shows only students who choose to share with you. The teacher preview lets you practice without changing their progress. Questions: davidbowmanbyu@gmail.com\n` :
            `A student who identifies as ${given} ${initial}. has shared Apothecary Quest progress with your existing teacher account.\n\nTeacher dashboard: ${link}\n\nUse your existing teacher login. Questions: davidbowmanbyu@gmail.com\n`});
        inviteLimit.tries++;teacherInvites.set(session.username,inviteLimit);
        if(newTeacher){teacher=newTeacher.username;accounts.users[teacher]=newTeacher.stored;}
        accounts.shares[teacher] ||= {};
        accounts.shares[teacher][session.studentId]={firstName:given,lastInitial:initial,sharedAt:now};
        saveAccounts();
        return send(200,{message:'Invitation sent. The teacher will have ongoing access until you remove it.'});
      }catch(error){
        console.error('AnnaStudy teacher invitation failed:',error.code || error.name);
        return send(503,{error:'The invitation could not be sent. Please try again later.'});
      }finally{pendingEmails.delete(email);}
    }
    if (req.url==='/revoke-teacher' && req.method==='POST') {
      if(session.role!=='student')return send(403,{error:'Student access required.'});
      const input=await readJson(req);
      const email=emailAddress(input?.teacherEmail);
      const teacher=Object.entries(accounts.users).find(([,user])=>user.role==='teacher' && user.email===email)?.[0];
      if(!teacher || !accounts.shares[teacher]?.[session.studentId])return send(404,{error:'No sharing with that teacher was found.'});
      delete accounts.shares[teacher][session.studentId];
      saveAccounts();
      return send(200,{message:'Teacher access removed.'});
    }
    if (req.url==='/teacher-students' && req.method==='POST') {
      if(session.role!=='teacher')return send(403,{error:'Teacher access required.'});
      return send(200,{students:Object.entries(accounts.shares[session.username]||{}).map(([studentId,share])=>({
        studentId,firstName:share.firstName,lastInitial:share.lastInitial,sharedAt:share.sharedAt}))});
    }
    if (req.url==='/teacher-report' && req.method==='POST') {
      if(session.role!=='teacher')return send(403,{error:'Teacher access required.'});
      const input=await readJson(req);
      const studentId=input?.studentId;
      if(typeof studentId!=='string' || !Object.hasOwn(accounts.shares[session.username]||{},studentId))
        return send(403,{error:'This student has not shared progress with you.'});
      const owned=studentState(studentId);
      return send(200,{records:owned.records,activity:owned.activity||[],extras:owned.extras||{}});
    }
    if (req.url==='/progress' && req.method==='POST') {
      if (session.role!=='student' && session.role!=='teacher') return send(403,{error:'Student or teacher preview access required.'});
      const input=await readJson(req);
      const studentId=session.studentId;
      const browser=session.role==='student' && studentId==='anna'?guestBrowser(input?.browserKey):'';
      const owned=session.practice || studentState(studentId);
      const {updated,acknowledged,usageAcknowledged}=mergeProgress(input,now,browser,false,owned);
      updated.adventure=mergeAdventure(owned.adventure,input.adventure,now);
      if(owned.family){
        updated.family=structuredClone(owned.family);
      }
      const streak=session.role==='student'?grantStreakAwards(updated,now):streakFor(updated.activity||[],now);
      awardGoals(updated,now,streak.current);
      if(session.practice)session.practice=updated;
      else saveProgress(updated,studentId);
      return send(200,{adventure:updated.adventure,family:session.role==='student'?familyView(updated,now,streak.current):undefined,records:updated.records,beds:updated.beds,extras:updated.extras,streak,acknowledged,usageAcknowledged});
    }
    send(404,{error:'Unknown endpoint.'});
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError || error instanceof RangeError) {
      return send(400,{error:'Invalid request.'});
    }
    console.error('AnnaStudy progress request failed:',error.code || error.name);
    send(500,{error:'Progress could not be saved.'});
  }
}).listen(Number(process.env.PORT || 8791),'127.0.0.1');
