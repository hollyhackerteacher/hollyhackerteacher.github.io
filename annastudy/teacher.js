'use strict';
const suggestedTeacher='sabarker@dsdmail.net';

async function openTeacherSharing(){
  if(!sessionToken || teacherDemoView)return openAccount();
  stopWorld();
  main.innerHTML=`<button id="share-back">← Quest map</button><section class="panel"><h2>Share progress with a teacher</h2>
    <p>Sharing is your choice. A teacher you invite can see your study progress going forward. You can stop sharing at any time. They cannot change your work.</p>
    <form id="share-form" class="answers">
      <label>First name<input name="firstName" maxlength="40" value="${accountId==='anna'?'Anna':''}" required></label>
      <label>Last initial only<input name="lastInitial" maxlength="1" pattern="[A-Za-z]" required></label>
      <label>Teacher email<input name="teacherEmail" type="email" maxlength="254" value="${suggestedTeacher}" required></label>
      <button class="primary">Send teacher invitation</button>
    </form><p id="share-status" role="status"></p>
    <h3>Teachers with ongoing access</h3><div id="share-list">Loading…</div>
    <p>Sarah Barker is suggested because this game was designed for her class. You may enter another teacher’s email instead.</p></section>`;
  document.querySelector('#share-back').onclick=home;
  const list=document.querySelector('#share-list');
  const status=document.querySelector('#share-status');
  async function refresh(){
    const response=await api('/student-shares',{});
    const result=await response.json();
    if(!response.ok)throw Error(result.error||'Could not load teacher sharing.');
    list.innerHTML=result.shares.length?`<ul>${result.shares.map(row=>`<li>${esc(row.firstName)} ${esc(row.lastInitial)}. · ${esc(row.email)} <button data-revoke="${esc(row.email)}">Stop sharing</button></li>`).join('')}</ul>`:'<p>No teachers have access yet.</p>';
    list.querySelectorAll('[data-revoke]').forEach(button=>button.onclick=async()=>{
      button.disabled=true;
      try{
        const response=await api('/revoke-teacher',{teacherEmail:button.dataset.revoke});
        const result=await response.json();
        if(!response.ok)throw Error(result.error||'Could not remove access.');
        status.textContent=result.message;
        await refresh();
      }catch(error){status.textContent=error.message;button.disabled=false;}
    });
  }
  refresh().catch(error=>{list.textContent=error.message;});
  const form=document.querySelector('#share-form');
  form.onsubmit=async event=>{
    event.preventDefault();
    const button=form.querySelector('button');button.disabled=true;status.textContent='Sending invitation…';
    try{
      const payload=Object.fromEntries(new FormData(form));
      const response=await api('/share-teacher',payload);
      const result=await response.json();
      if(!response.ok)throw Error(result.error||'Could not send invitation.');
      status.textContent=result.message;
      await refresh();
    }catch(error){status.textContent=error.message;}
    finally{button.disabled=false;}
  };
  focusTitle();
}

let teacherToken='';
let teacherDemoId='';
try{teacherToken=sessionStorage.getItem('apothecary-teacher-session')||'';
  teacherDemoId=sessionStorage.getItem('apothecary-teacher-demo')||'';}catch{}
async function teacherRequest(path,payload){
  const response=await fetch(syncEndpoint+path,{method:'POST',headers:{Authorization:'Bearer '+teacherToken,'Content-Type':'application/json'},
    body:JSON.stringify(payload||{}),signal:AbortSignal.timeout(12000)});
  const result=await response.json();
  if(!response.ok)throw Error(result.error||'Teacher dashboard unavailable.');
  return result;
}
function teacherLogin(message=''){
  document.querySelector('#rank').textContent='Teacher portal';
  main.innerHTML=`<a href="./">Return to game</a><section class="panel"><h2>Teacher sign-in</h2>
    <p>See progress from students who chose to share it with you, or try the game in your own practice space.</p>
    <form id="teacher-form" class="answers">
      <label>Username<input id="teacher-user" autocomplete="username" autocapitalize="none" required></label>
      <label>Password<input id="teacher-pass" type="password" autocomplete="current-password" required></label>
      <button class="primary">Sign in</button>
    </form><p id="teacher-status" role="status">${esc(message)}</p>
    <p>Questions: <a href="mailto:davidbowmanbyu@gmail.com">davidbowmanbyu@gmail.com</a></p></section>`;
  const form=document.querySelector('#teacher-form');
  form.onsubmit=async event=>{
    event.preventDefault();const button=form.querySelector('button');button.disabled=true;
    const status=document.querySelector('#teacher-status');status.textContent='Signing in…';
    try{
      const response=await fetch(syncEndpoint+'/login',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({portal:'teacher',username:form.querySelector('#teacher-user').value,password:form.querySelector('#teacher-pass').value}),
        signal:AbortSignal.timeout(12000)});
      const result=await response.json();
      if(!response.ok)throw Error(result.error||'Sign-in failed.');
      if(result.role!=='teacher')throw Error('This login does not have teacher access.');
      teacherToken=result.token;teacherDemoId=result.accountId;
      sessionStorage.setItem('apothecary-teacher-session',teacherToken);
      sessionStorage.setItem('apothecary-teacher-demo',teacherDemoId);
      heartbeat(teacherToken);
      await loadTeacherDashboard();
    }catch(error){status.textContent=error.message;}
    finally{button.disabled=false;}
  };
  focusTitle();
}
async function loadTeacherDashboard(){
  const data=await teacherRequest('/teacher-students');
  document.querySelector('#rank').textContent='Teacher portal';
  main.innerHTML=`<section class="panel"><div class="row spread"><h2>Shared student progress</h2><div class="row"><button id="teacher-preview" class="primary">View as student</button><button id="teacher-logout">Log out</button></div></div>
    <p>Only students who invited your email appear here. Your practice mode uses a separate record and cannot change their progress.</p>
    <div id="teacher-students">${data.students.length?`<div class="grid">${data.students.map(row=>`<article class="card"><h3>${esc(row.firstName)} ${esc(row.lastInitial)}.</h3><button data-student="${esc(row.studentId)}">View progress</button></article>`).join('')}</div>`:'<p>No students have shared progress with this teacher account yet.</p>'}</div>
    <div id="teacher-report" aria-live="polite"></div><p id="teacher-status" role="status"></p>
    <footer><a href="privacy.html">Privacy notice</a> · Questions: <a href="mailto:davidbowmanbyu@gmail.com">davidbowmanbyu@gmail.com</a></footer></section>`;
  document.querySelector('#teacher-preview').onclick=()=>{
    if(!teacherDemoId){document.querySelector('#teacher-status').textContent='Sign in again to open practice mode.';return;}
    location.href='?teacher-demo';
  };
  document.querySelector('#teacher-logout').onclick=async()=>{
    const token=teacherToken;
    teacherToken='';teacherDemoId='';
    sessionStorage.removeItem('apothecary-teacher-session');
    sessionStorage.removeItem('apothecary-teacher-demo');
    teacherLogin('Logged out.');
    await fetch(syncEndpoint+'/login',{method:'DELETE',headers:{Authorization:'Bearer '+token}}).catch(()=>{});
  };
  main.querySelectorAll('[data-student]').forEach(button=>button.onclick=async()=>{
    const status=document.querySelector('#teacher-status');status.textContent='Loading progress…';
    try{
      const report=await teacherRequest('/teacher-report',{studentId:button.dataset.student});
      const row=data.students.find(item=>item.studentId===button.dataset.student);
      const events=[...(report.activity||[])].sort((a,b)=>b.finished-a.finished);
      const mastery=drugs.filter(drug=>report.records[drug.id]?.stage===3).length;
      const time=events.reduce((sum,event)=>sum+(Number.isInteger(event.seconds)?event.seconds:0),0);
      const battles=events.filter(event=>event.mode==='boss');
      document.querySelector('#teacher-report').innerHTML=`<section class="panel"><h3>${esc(row.firstName)} ${esc(row.lastInitial)}. — study progress</h3>
        <p>${mastery} of ${drugs.length} medicines mastered · ${events.length} recorded rounds · ${Math.round(time/60)} estimated answering minutes · ${battles.length} boss battles</p>
        <h3>Recent practice</h3>${events.length?`<ul>${events.slice(0,12).map(event=>`<li>${esc(new Date(event.finished).toLocaleString())} · ${esc(event.mode)} · ${event.answers||0} answers</li>`).join('')}</ul>`:'<p>No practice has synced yet.</p>'}</section>`;
      status.textContent='';
    }catch(error){status.textContent=error.message;}
  });
  focusTitle();
}
if(teacherView){
  if(teacherToken)loadTeacherDashboard().catch(()=>{teacherToken='';sessionStorage.removeItem('apothecary-teacher-session');teacherLogin('Please sign in again.');});
  else teacherLogin();
  setInterval(()=>heartbeat(teacherToken),60000);
}
