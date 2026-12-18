import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import nodemailer from 'nodemailer';

const directory=process.env.ANNASTUDY_DATA;
if(!directory)throw new Error('Set ANNASTUDY_DATA.');
const accounts=JSON.parse(readFileSync(join(directory,'accounts.json'),'utf8'));
const ledgerFile=join(directory,'parent-announcement-sent.json');
let sent={};
try{sent=JSON.parse(readFileSync(ledgerFile,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
const save=()=>{writeFileSync(ledgerFile+'.tmp',JSON.stringify(sent),{mode:0o600});renameSync(ledgerFile+'.tmp',ledgerFile);};
const smtpUser=process.env.ANNASTUDY_SMTP_USER;
const password=process.env.ANNASTUDY_SMTP_PASSWORD||
  (process.env.ANNASTUDY_SMTP_PASSWORD_FILE||process.env.CREDENTIALS_DIRECTORY?
    readFileSync(process.env.ANNASTUDY_SMTP_PASSWORD_FILE||join(process.env.CREDENTIALS_DIRECTORY,'smtp-password'),'utf8').trim():'');
if(!smtpUser||!password)throw new Error('SMTP settings are missing.');
const port=Number(process.env.ANNASTUDY_SMTP_PORT||587);
const mailer=nodemailer.createTransport({host:process.env.ANNASTUDY_SMTP_HOST||'smtp.gmail.com',port,
  secure:port===465,requireTLS:port!==465,auth:{user:smtpUser,pass:password}});
let delivered=0;
for(const [username,parent] of Object.entries(accounts.users||{})){
  if(parent.role!=='parent'||!parent.email||sent[username])continue;
  const link=accounts.students?.[parent.studentId];
  if(link?.parentUsername!==username)continue;
  await mailer.sendMail({from:smtpUser,to:parent.email,subject:'Optional daily Apothecary Quest study reports',
    text:`Hello,\n\nApothecary Quest now offers an optional daily email about your linked student's study activity. It includes completed rounds, answer attempts, estimated study time, and their current study streak. The message arrives the following morning and includes only activity that synced to the game server.\n\nTo turn it on:\n1. Open https://apothecaryquest.fireboltservices.com/?parent\n2. Sign in with your parent login.\n3. Check “Email me a daily report” on the student study report.\n\nThe setting is off until you choose it. You can uncheck it in the same place any time. The dashboard remains available even if you do not subscribe.\n\nStudents can also earn garden coins by recording at least three answers or flashcards each day. Streak bonuses arrive at 3, 7, 14, and 30 days.\n\nQuestions or feature requests: davidbowmanbyu@gmail.com\n`});
  sent[username]=true;save();delivered++;
}
console.log(`Parent announcements sent: ${delivered}`);
