import {readFileSync,writeFileSync,renameSync,statSync,chownSync} from 'node:fs';
import {join} from 'node:path';
import {randomBytes,scryptSync} from 'node:crypto';

const directory=process.env.ANNASTUDY_DATA;
const email=process.env.ANNASTUDY_LEGACY_PARENT_EMAIL?.trim().toLowerCase();
const additional=process.env.ANNASTUDY_ADDITIONAL_PARENT_RECIPIENT?.trim().toLowerCase()||'';
const passwordFile=process.env.ANNASTUDY_PARENT_PASSWORD_FILE;
if(!directory||!email||!passwordFile||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
  throw new Error('Set data directory, valid parent email, and password file.');
if(additional&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(additional))throw new Error('Invalid additional recipient.');
const file=join(directory,'accounts.json');
const accounts=JSON.parse(readFileSync(file,'utf8'));
accounts.users ||= {};
accounts.students ||= {};
const current=accounts.users.parent;
if(current && (current.role!=='parent'||current.studentId!=='anna'||current.email!==email))
  throw new Error('Existing parent account differs; migration stopped.');
const link=accounts.students.anna;
if(link && (link.parentUsername!=='parent'||link.studentUsername!=='Anna'))
  throw new Error('Existing Anna link differs; migration stopped.');
if(Object.entries(accounts.users).some(([username,user])=>username!=='parent'&&user.role==='parent'&&user.email===email))
  throw new Error('Email is already linked to another parent account.');
if(!current){
  const salt=randomBytes(16).toString('hex');
  const password=readFileSync(passwordFile,'utf8').trim();
  if(!password)throw new Error('Legacy parent password is empty.');
  accounts.users.parent={role:'parent',studentId:'anna',email,salt,
    hash:scryptSync(password,Buffer.from(salt,'hex'),32).toString('hex')};
}
accounts.users.parent.dailyEmail=true;
accounts.users.parent.dailyEmailTime='20:30';
accounts.users.parent.dailyEmailConfiguredAt=Date.now();
if(additional)accounts.users.parent.dailyEmailAdditionalRecipients=[...new Set([
  ...(Array.isArray(accounts.users.parent.dailyEmailAdditionalRecipients)?
    accounts.users.parent.dailyEmailAdditionalRecipients:[]),additional])];
accounts.students.anna={studentUsername:'Anna',parentUsername:'parent'};
const owner=statSync(file);
writeFileSync(file+'.tmp',JSON.stringify(accounts),{mode:0o600});
if(process.platform!=='win32')chownSync(file+'.tmp',owner.uid,owner.gid);
renameSync(file+'.tmp',file);
console.log('Anna parent account linked; daily report set to 20:30 Mountain time.');
