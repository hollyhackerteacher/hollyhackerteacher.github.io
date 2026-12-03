import { createServer } from 'node:http';
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const password = process.env.ANNASTUDY_PASSWORD;
const directory = process.env.ANNASTUDY_DATA;
if (!password || !directory) throw new Error('Set ANNASTUDY_PASSWORD and ANNASTUDY_DATA before starting the service.');
const salt = randomBytes(16);
const verifiers = {Anna:scryptSync(password, salt, 32)};
if (process.env.ANNASTUDY_PARENT_PASSWORD) verifiers.parent=scryptSync(process.env.ANNASTUDY_PARENT_PASSWORD,salt,32);
const activityModes = ['names','review','facts','clues','cases','definitions','boss','flashcards','garden'];
const origin = 'https://www.fireboltservices.com';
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

const sessions = new Map();
const failed = new Map();
const windowMs = 15*60*1000;
const expiresIn = 12*60*60*1000;
function sweep(now) {
  for (const [token,session] of sessions) if (session.expiry<=now) sessions.delete(token);
  for (const [ip,record] of failed) if (record.until<=now) failed.delete(ip);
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

function mergeProgress(input, now, browser='', guest=false) {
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
    {id:'legacy-'+index+'-'+item,item}:item).filter(item=>item && typeof item.id==='string' &&
      item.id.length<100 && validDecorations.includes(item.item));
  const purchases=mergeById(normalized(oldExtras.purchases),normalized(incomingExtras.purchases)).slice(0,500);
  const placed=Array.from({length:9},(_,i)=>oldExtras.placed?.[i] || incomingExtras.placed?.[i] || null)
    .map(id=>validDecorations.includes(id)?id:null);
  const passed=[...new Set([...(Array.isArray(oldExtras.passed)?oldExtras.passed:[]),...(Array.isArray(incomingExtras.passed)?incomingExtras.passed:[])])]
    .filter(id=>Number.isInteger(id)&&id>=10&&id<16);
  const validCostumes=['hat','cloak','staff','satchel','amulet'];
  const costumeChoices={};
  for(const id of passed){
    const choice=oldExtras.costumeChoices?.[id] || incomingExtras.costumeChoices?.[id];
    if(validCostumes.includes(choice))costumeChoices[id]=choice;
  }
  const extras={awards,bossWins,purchases,
    placed,passed,costumeChoices,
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

function saveProgress(updated) {
  writeFileSync(file+'.tmp',JSON.stringify(updated),{mode:0o600});
  renameSync(file+'.tmp',file);
  state=updated;
}

createServer(async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json');
  res.setHeader('Vary','Origin');
  const send = (status,body) => {
    res.statusCode = status;
    res.end(body===undefined ? undefined : JSON.stringify(body));
  };
  if (req.headers.origin !== origin) return send(403,{error:'Origin denied'});
  res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods','POST, DELETE, OPTIONS');
  if (req.method==='OPTIONS') return send(204);
  const now = Date.now();
  sweep(now);
  try {
    if (req.url==='/login' && req.method==='POST') {
      const login = await readJson(req);
      const ip = req.socket.remoteAddress;
      const limit = failed.get(ip) || {tries:0,until:now+windowMs};
      if (limit.tries>=10) return send(429,{error:'Too many attempts. Try again later.'});
      const supplied = typeof login?.password==='string' ? login.password : '';
      const username=login?.username;
      const verifier = Object.hasOwn(verifiers,username) ? verifiers[username] : null;
      if (!verifier || !timingSafeEqual(scryptSync(supplied,salt,32),verifier)) {
        limit.tries++;
        failed.set(ip,limit);
        return send(401,{error:'Username or password is incorrect.'});
      }
      failed.delete(ip);
      const token = randomBytes(32).toString('base64url');
      sessions.set(token,{expiry:now+expiresIn,username});
      return send(200,username==='Anna' ? {token,browserKey:guestBrowser(login.browserKey) ? login.browserKey : issueGuestToken()} : {token});
    }
    const token = req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
    const session = sessions.get(token);
    if (req.url==='/guest-progress' && req.method==='POST') {
      const input=await readJson(req);
      const browser=guestBrowser(input?.browserKey);
      if (!browser) return send(401,{error:'Sign in once to enable guest sync on this browser.'});
      const {updated,usageAcknowledged}=mergeProgress({records:{},beds:[],usage:input.usage},now,browser,true);
      saveProgress(updated);
      return send(200,{usageAcknowledged});
    }
    if (!session) return send(401,{error:'Sign in to sync progress.'});
    if (req.url==='/login' && req.method==='DELETE') {
      sessions.delete(token);
      return send(204);
    }
    if (req.url==='/report' && req.method==='POST') {
      if (session.username!=='parent') return send(403,{error:'Parent access required.'});
      return send(200,{records:state.records,activity:state.activity || [],extras:state.extras || {}});
    }
    if (req.url==='/progress' && req.method==='POST') {
      if (session.username!=='Anna') return send(403,{error:'Student access required.'});
      const input=await readJson(req);
      const {updated,acknowledged,usageAcknowledged}=mergeProgress(input,now,guestBrowser(input?.browserKey));
      saveProgress(updated);
      return send(200,{records:state.records,beds:state.beds,extras:state.extras,acknowledged,usageAcknowledged});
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
