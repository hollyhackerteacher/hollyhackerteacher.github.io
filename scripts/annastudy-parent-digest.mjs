import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import nodemailer from 'nodemailer';
import {streakFor} from './annastudy-streak.mjs';
import {dueReport,denverParts} from './annastudy-digest-time.mjs';

const directory=process.env.ANNASTUDY_DATA;
if(!directory)throw new Error('Set ANNASTUDY_DATA.');
const day=stamp=>{const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Denver',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(stamp);const part=type=>parts.find(item=>item.type===type).value;return `${part('year')}-${part('month')}-${part('day')}`;};
const forcedDate=process.argv[2]||'';
if(forcedDate&&!/^\d{4}-\d{2}-\d{2}$/.test(forcedDate))throw new Error('Use a YYYY-MM-DD date.');
const accounts=JSON.parse(readFileSync(join(directory,'accounts.json'),'utf8'));
let usage={days:{}};
try{usage=JSON.parse(readFileSync(join(directory,'usage.json'),'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
const ledgerFile=join(directory,'parent-digest-sent.json');
let sent={};
try{sent=JSON.parse(readFileSync(ledgerFile,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
const save=()=>{writeFileSync(ledgerFile+'.tmp',JSON.stringify(sent),{mode:0o600});renameSync(ledgerFile+'.tmp',ledgerFile);};
const password=process.env.ANNASTUDY_SMTP_PASSWORD||
  (process.env.ANNASTUDY_SMTP_PASSWORD_FILE||process.env.CREDENTIALS_DIRECTORY?
    readFileSync(process.env.ANNASTUDY_SMTP_PASSWORD_FILE||join(process.env.CREDENTIALS_DIRECTORY,'smtp-password'),'utf8').trim():'');
const testMailFile=process.env.NODE_ENV==='test'?process.env.ANNASTUDY_TEST_MAIL_FILE:'';
const smtpUser=process.env.ANNASTUDY_SMTP_USER;
if(!testMailFile&&(!smtpUser||!password))throw new Error('SMTP settings are missing.');
const port=Number(process.env.ANNASTUDY_SMTP_PORT||587);
const mailer=testMailFile?{sendMail:async message=>writeFileSync(testMailFile,JSON.stringify(message)+'\n',{flag:'a',mode:0o600})}:
  nodemailer.createTransport({host:process.env.ANNASTUDY_SMTP_HOST||'smtp.gmail.com',port,secure:port===465,
    requireTLS:port!==465,auth:{user:smtpUser,pass:password}});
let delivered=0;
for(const [username,parent] of Object.entries(accounts.users||{})){
  if(parent.role!=='parent'||parent.dailyEmail!==true||!parent.email)continue;
  const date=forcedDate||dueReport(parent.dailyEmailTime||'07:10',Date.now(),parent.dailyEmailConfiguredAt||0);
  if(!date||sent[date]?.[username]===true)continue;
  const link=accounts.students?.[parent.studentId];
  if(link?.parentUsername!==username)continue;
  const student=accounts.users[link.studentUsername];
  if(parent.studentId==='anna' && link.studentUsername!=='Anna' ||
    parent.studentId!=='anna' && (student?.role!=='student'||student.studentId!==parent.studentId))continue;
  const progress=JSON.parse(readFileSync(parent.studentId==='anna'?join(directory,'progress.json'):
    join(directory,'students',parent.studentId+'.json'),'utf8'));
  const events=(progress.activity||[]).filter(event=>Number.isSafeInteger(event.finished)&&day(event.finished)===date);
  const answers=events.reduce((sum,event)=>sum+(Number.isInteger(event.answers)?event.answers:0),0);
  const seconds=events.reduce((sum,event)=>sum+(Number.isInteger(event.seconds)?event.seconds:0),0);
  const appMinutes=((usage.days?.[date]?.student?.[link.studentUsername]||0)/60).toFixed(1);
  const body=`Apothecary Quest study report for ${date} (Mountain time)\n\n`+
    `Completed study rounds: ${events.filter(event=>event.completed!==false).length}\n`+
    `Recorded answer attempts: ${answers}\n`+
    `Estimated answering time: ${(seconds/60).toFixed(1)} minutes\n`+
    `Estimated app time: ${appMinutes} minutes\n`+
    `Current study streak: ${streakFor(progress.activity||[]).current} days\n\n`+
    `This report includes only activity that reached the server. A zero can mean unsynced or offline play.\n`+
    `The parent account holder can view the full report or change email settings: https://apothecaryquest.fireboltservices.com/?parent\n`+
    `Questions: davidbowmanbyu@gmail.com\n`;
  const validAddress=value=>typeof value==='string'&&value.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  const recipients=[...new Set([parent.email,...(Array.isArray(parent.dailyEmailAdditionalRecipients)?
    parent.dailyEmailAdditionalRecipients.slice(0,3):[])].filter(validAddress).map(value=>value.toLowerCase()))];
  const completed=new Set(Array.isArray(sent[date]?.[username])?sent[date][username]:[]);
  for(const recipient of recipients){
    if(completed.has(recipient))continue;
    await mailer.sendMail({from:smtpUser||'test@example.com',to:recipient,
      subject:`Apothecary Quest student report — ${date}`,text:body});
    completed.add(recipient);
    sent[date] ||= {};
    sent[date][username]=[...completed];
    save();
    delivered++;
  }
}
console.log(`Daily parent reports sent: ${delivered} (Mountain time ${denverParts(Date.now()).date})`);
