import { createServer } from 'node:http';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const password = process.env.ANNASTUDY_PASSWORD;
const directory = process.env.ANNASTUDY_DATA;
if (!password || !directory) throw new Error('Set ANNASTUDY_PASSWORD and ANNASTUDY_DATA before starting the service.');
const salt = randomBytes(16);
const verifier = scryptSync(password, salt, 32);
const origin = 'https://www.fireboltservices.com';
mkdirSync(directory, {recursive:true,mode:0o700});
const file = join(directory,'progress.json');
let state = {records:{},beds:Array(8).fill(null)};
try { state = JSON.parse(readFileSync(file,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }

const sessions = new Map();
const failed = new Map();
const windowMs = 15*60*1000;
const expiresIn = 12*60*60*1000;
function sweep(now) {
  for (const [token,expiry] of sessions) if (expiry<=now) sessions.delete(token);
  for (const [ip,record] of failed) if (record.until<=now) failed.delete(ip);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16384) throw new RangeError('Body too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function mergeProgress(input, now) {
  if (!input || !input.records || !Array.isArray(input.beds)) throw new TypeError('Invalid progress');
  const records = {...state.records};
  for (let i=0; i<36; i++) {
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
  return {records,beds};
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
      if (login?.username!=='Anna' || !timingSafeEqual(scryptSync(supplied,salt,32),verifier)) {
        limit.tries++;
        failed.set(ip,limit);
        return send(401,{error:'Username or password is incorrect.'});
      }
      failed.delete(ip);
      const token = randomBytes(32).toString('base64url');
      sessions.set(token,now+expiresIn);
      return send(200,{token});
    }
    const token = req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
    if (!sessions.has(token)) return send(401,{error:'Sign in to sync progress.'});
    if (req.url==='/login' && req.method==='DELETE') {
      sessions.delete(token);
      return send(204);
    }
    if (req.url==='/progress' && req.method==='POST') {
      const updated = mergeProgress(await readJson(req),now);
      writeFileSync(file+'.tmp',JSON.stringify(updated),{mode:0o600});
      renameSync(file+'.tmp',file);
      state = updated;
      return send(200,state);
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
