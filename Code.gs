/**
 * 테마별 수학 기출 · 풀이노트 제출함 (Google Apps Script)  v23 · 과제 저장 검증
 * v4: 채점 기록(반별 오답 통계), 과제, 모범 풀이 공유
 * 학생이 구글 계정으로 로그인해 제출한 풀이를 선생님 드라이브에 학년·반별 폴더로 저장하고,
 * '풀이노트 목록' 시트에 한 줄씩 기록합니다.
 *
 * 처음 설정: 아래 두 값을 바꾼 뒤 [배포] > [새 배포] > 유형 '웹 앱',
 *            실행 사용자 '나', 액세스 권한 '모든 사용자'로 배포하세요.
 * 코드 업데이트: [배포] > [배포 관리] > 연필(수정) > 버전 '새 버전' > [배포]  (주소가 바뀌지 않아요)
 */
const CLIENT_ID = 'YOUR_CLIENT_ID.apps.googleusercontent.com';
const TEACHER_EMAILS = ['teacher@example.com'];   // 전체 관리자 전용. 담당 교사는 앱에서 등록
const ROOT_NAME = '풀이노트';
const HEAD = ['제출시각','이메일','이름','구글이름','문항번호','문항','학생답','채점','파일ID','파일링크','선생님코멘트','코멘트시각','확인','학년','반','번호','제출횟수','공유','수업','계정키','첨삭필기','첫제출ID'];
const C = { at:0, email:1, name:2, gname:3, p:4, label:5, r:6, ok:7, id:8, url:9, cm:10, cmAt:11, seen:12, g:13, c:14, n:15, cnt:16, share:17, ink:20 };
const LOGH = ['시각','이메일','이름','학년','반','번호','문항번호','학생답','정답','첫시도','계정키','서버시각'];
const TASKH = ['ID','만든시각','제목','대상','문항','마감','메모','수업'];

function doGet() {
  return ContentService.createTextOutput('풀이노트 제출함이 동작 중이에요. (v23)');
}

// 수업별 권한은 매 요청마다 운영 저장소에서 다시 계산한다.
const MEMBER_HEAD=['수업','계정키','이메일','학년','반','번호','이름','승인시각','신청ID','계정변경'];
const deny6=()=>({ok:false,err:'forbidden'});
const mail6=v=>String(v||'').trim().toLowerCase();
const sid6=u=>Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,'member:'+u.sub));
const text6=v=>String(v??'').replace(/^\s*=/,"'=");
// 학년도별 명단. 관리자가 확인한 네 열과 승인된 계정 연결만 저장한다.
const PRE8=['학년','반','번호','이름','계정키','이메일'];
const num8=s=>[+s.g,+s.c,+s.n].join('-');
const school8=()=>{const value=props18_().school8;return value?JSON.parse(value):{year:0,members:'수업참여'}};
const member8=()=>tab(school8().members,MEMBER_HEAD);
const preTab8=y=>tab('사전명단_'+y,PRE8);
function preRows8(year){
 if(!year)return [];
 const rows=preTab8(year).getDataRange().getValues().slice(1).map(([g,c,n,name,key,email],i)=>({g,c,n,name,key:key||'',email:email||'',row:i+2}));
 if(!rows.length||rows.some(s=>!schoolKey_(s))||new Set(rows.map(num8)).size!==rows.length)throw Error('roster');
 return rows;
}
function student8(s){
 if(!s||typeof s.name!=='string'||/[\x00-\x1f\x7f]/.test(s.name)||![s.g,s.c,s.n].every(v=>/^\d{1,2}$/.test(String(v))))return null;
 const k=schoolKey_(s);if(!k)return null;
 const [g,c,n,name]=JSON.parse(k);
 return {g,c,n,name};
}
function savePre8(a,q){
 if(!a.admin)return deny6();
 const prev=school8(),year=Number(q.year);
 if(!Number.isInteger(year)||year<2000||year>2100||year<prev.year||q.current!==prev.year)return {ok:false,err:'year'};
 if(!Array.isArray(q.items)||!q.items.length||q.items.length>2000)return {ok:false,err:'invalid_list'};
 const incoming=q.items.map(student8);
 if(incoming.some(x=>!x)||new Set(incoming.map(num8)).size!==incoming.length)return {ok:false,err:'invalid_list'};
 const next=!!prev.year&&year!==prev.year;
 if(next&&q.confirmYear!==year)return deny6();
 const rows=next?[]:preRows8(prev.year),idx=new Map(rows.map(m=>[num8(m),m]));
 let added=0;
 for(const m of incoming){
   const x=idx.get(num8(m));
   if(x&&schoolKey_(x)!==schoolKey_(m))return {ok:false,err:'number_conflict'};
   if(!x){rows.push(m);idx.set(num8(m),m);added++}
 }
 if(!next){
   const byKey=new Map(rows.filter(r=>r.key).map(r=>[r.key,num8(r)]));
   for(const m of a.members){
     const x=idx.get(num8(m));
     if(!x||schoolKey_(x)!==schoolKey_(m))return {ok:false,err:'existing_member'};
     if(!m.at)continue;
     if((x.key&&x.key!==m.key)||(byKey.has(m.key)&&byKey.get(m.key)!==num8(x)))return {ok:false,err:'number_conflict'};
     x.key=m.key;x.email=m.email;byKey.set(m.key,num8(x));
   }
 }
 const sh=preTab8(year);
 if(sh.getMaxRows()<rows.length+1)sh.insertRowsAfter(sh.getMaxRows(),rows.length+1-sh.getMaxRows());
 sh.getRange(2,4,rows.length,3).setNumberFormat('@');
 sh.getRange(2,1,rows.length,6).setValues(rows.map(m=>[m.g,m.c,m.n,m.name,m.key||'',m.email||'']));
 SpreadsheetApp.flush();
 props().setProperty('school8',JSON.stringify({year,members:next?'수업참여_'+year:prev.members}));
 return {ok:true,added,total:rows.length};
}
function match8(a,s,subject,change,approving){
 const year=school8().year;if(!year)return {ok:true};
 const rows=preRows8(year),x=rows.find(t=>num8(t)===num8(s));
 if(!x||schoolKey_(x)!==schoolKey_(s))return {ok:false,err:'not_listed'};
 if(rows.some(t=>t.key===subject&&t!==x))return {ok:false,err:'bound'};
 const others=member8().getDataRange().getValues().slice(1);
 if(others.some(d=>d[1]===subject&&schoolKey_({g:d[3],c:d[4],n:d[5],name:d[6]})!==schoolKey_(s)))return {ok:false,err:'bound'};
 const conflict=x.key&&x.key!==subject;
 if(conflict&&!change)return {ok:false,err:'bound'};
 if(change&&(!conflict||(approving&&!a.admin)))return deny6();
 if(!approving&&others.some(d=>d[1]!==subject&&!d[7]&&num8({g:d[3],c:d[4],n:d[5]})===num8(s)))return {ok:false,err:'pending'};
 if(approving){
   if(conflict&&others.some(d=>d[1]===x.key&&num8({g:d[3],c:d[4],n:d[5]})!==num8(s)))return deny6();
   if(conflict){
     const sh=member8();
     for(let i=others.length-1;i>=0;i--)if(others[i][1]===x.key)sh.deleteRow(i+2);
   }
   preTab8(year).getRange(x.row,5,1,2).setValues([[subject,s.email]]);
 }
 return {ok:true};
}
function approve8(a,m,change){
 const result=match8(a,m,m.key,change,true);
 if(!result.ok)return result;
 const sh=member8(),d=sh.getDataRange().getValues(),i=d.findIndex(row=>row[8]===m.id&&row[1]===m.key);
 if(i<1)return deny6();
 sh.getRange(i+1,8).setValue(Date.now());return {ok:true};
}
function registerList8(a){
 if(!a.admin)return deny6();
 const year=school8().year,rows=preRows8(year),counts=new Map();
 if(rows.length)for(const row of logRows()){
   const key=row[10];if(!key)continue;
   if(!counts.has(key))counts.set(key,new Set());
   counts.get(key).add(row[6]);
 }
 const apps=new Map();
 for(const m of a.members){
   const k=num8(m);if(!apps.has(k))apps.set(k,[]);apps.get(k).push(m);
 }
 return {ok:true,year,rows:rows.map(({g,c,n,name,email,key})=>{
   const ms=apps.get(num8({g,c,n}))||[];
   const status=ms.some(m=>!m.at&&m.change)?'계정 변경 대기':ms.some(m=>m.at)?'승인 완료':ms.length?'승인 대기':key?'수업 미참여':'미가입';
   return {g,c,n,name,status,email:email||ms[0]?.email||'',count:key?(counts.get(key)?.size||0):null};
 })};
}


function rooms6(){
  const all=props18_();
  return Object.keys(all).filter(k=>k.startsWith('room6:')).map(k=>JSON.parse(all[k]));
}
function access6(u,brief=false){
  const all=rooms6(),email=mail6(u.email),sid=sid6(u);
  const admin=!!u.trusted&&TEACHER_EMAILS.some(e=>mail6(e)===email);
  const owned=all.filter(r=>admin||(!r.paused&&r.email===email&&u.trusted));
  const teacher=admin||owned.length>0;
  const can=id=>owned.some(r=>r.id===id);
  const members=[];
  if(all.length&&!(brief&&teacher)){
    const data=brief&&!teacher?members23_(member8(),sid):member8().getDataRange().getValues();
    data.slice(1).forEach(([room,key,email,g,c,n,name,at,id,change],i)=>{
      if(teacher?!can(room):key!==sid)return;
      members.push({room,key,email,g,c,n,name,at:Number(at)||0,id,row:i+2,change:!!change});
    });
  }
  const joined=id=>!teacher&&all.some(r=>r.id===id&&!r.paused)&&members.some(m=>m.room===id&&m.at);
  const visible=teacher?owned:all.filter(r=>members.some(m=>m.room===r.id));
  const list=visible.map(r=>teacher?{...r,members:members.filter(m=>m.room===r.id).map(({id,email,g,c,n,name,at,change})=>({id,email,g,c,n,name,at,change}))}:
    {id:r.id,title:r.title,paused:r.paused,active:joined(r.id)});
  const note=d=>admin||(teacher?can(d[18])&&members.some(m=>m.key===d[19]&&m.room===d[18]&&m.at):d[19]?d[19]===sid:d[1]===u.email);
  return {u,admin,teacher,all,owned,members,sid,can,joined,note,list};
}
function manage6(a,q){
  const r=a.all.find(x=>x.id===q.room),op=q.op;
  const code=()=>Utilities.getUuid().replace(/-/g,'').slice(0,12).toUpperCase();
  const save=x=>{props().setProperty('room6:'+x.id,JSON.stringify(x));return {ok:true}};
  if(op==='create'||op==='transfer'){
    if(!a.admin||(op==='transfer'&&!r))return deny6();
    const email=mail6(q.email),title=String(q.title||'').trim();
    if(!/^[a-z0-9][a-z0-9._+-]*@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)||email.length>160||!title||title.length>50)return {ok:false,err:'invalid_room'};
    if(a.all.some(x=>x!==r&&x.title===title))return {ok:false,err:'duplicate_room'};
    const fresh=op==='create';
    return save({id:fresh?Utilities.getUuid():r.id,title,email,code:fresh||email!==r.email?code():r.code,paused:fresh?false:r.paused});
  }
  if(op==='join'){
    if(a.teacher)return deny6();
    const found=a.all.find(x=>!x.paused&&x.code===String(q.code||'').trim().toUpperCase().replace(/-/g,''));
    if(!found)return {ok:false,err:'bad_code'};
    if(a.members.some(m=>m.room===found.id))return {ok:false,err:'already'};
    const key=schoolKey_(q.stu);
    if(!key)return {ok:false,err:'profile_required'};
    const checkRoster=match8(a,q.stu,a.sid,q.change===true,false);
    if(!checkRoster.ok)return checkRoster;
    const check=syncStudy_(a.u,{stu:q.stu,delta:{}});
    if(!check.ok)return check;
    member8().appendRow([found.id,a.sid,a.u.email,...JSON.parse(key),0,Utilities.getUuid(),school8().year&&q.change===true?1:0]);
    return {ok:true,roomTitle:found.title};
  }
  if(!r)return deny6();
  if(op==='leave'&&!a.teacher){
    const m=a.members.find(m=>m.room===r.id);
    if(!m)return deny6();
    member8().deleteRow(m.row);return {ok:true};
  }
  if(!a.can(r.id))return deny6();
  if(op==='rotate')return save({...r,code:code()});
  if(op==='pause'&&a.admin)return save({...r,paused:!!q.paused,code:code()});
  const m=a.members.find(m=>m.id===q.member&&m.room===r.id);
  if(!m)return deny6();
  if(op==='approve'&&!m.at&&!r.paused&&!m.change)return approve8(a,m,false);
  if(op==='change8'&&a.admin&&m.change&&!m.at&&!r.paused)return approve8(a,m,true);
  else if(op==='remove')member8().deleteRow(m.row);
  else return deny6();
  return {ok:true};
}
function feed17_(){return props18_().tasks17||''}
function change17_(result){
  if(result.ok&&!result.gone)props().setProperty('tasks17',Utilities.getUuid());
  return result
}
function handle6(u,q){
  const together=q.act==='start16'&&q.withBoot18===true;
  const brief=!together&&['start16','access15','catalog15','sprites15','variants15'].includes(q.act);
  const a=access6(u,brief),{teacher,admin}=a,id=String(q.id||''),room=String(q.room||'');
  const allowed=teacher||a.list.some(r=>r.active===true&&!r.paused);
  if(q.act==='start16'&&(!together||!allowed))return entry16_(a,q);
  if(q.act==='access15')return {ok:true,allowed,teacher,admin,tag23:allowed&&q.version23?tag23_(props18_()):'',rev17:feed17_(),rooms:a.list.map(r=>({id:r.id,active:r.active,paused:r.paused,title:r.title}))};
  if(!allowed&&q.act!=='room6'){
    if(q.act==='boot')return {ok:true,allowed:false,v:15,teacher:false,admin:false,year:school8().year,rooms:a.list,me:u.email,rows:[],tasks:[],mine:[],shared:[]};
    return {ok:false,err:'approval_required'};
  }
  if(['catalog15','variants15','sprites15'].includes(q.act))return bankData15_(q);
  let records;
  const grades=()=>records||(records=logRows(teacher?null:a));
  const scopedLogs=()=>{
    const byKey=new Map();
    for(const m of a.members)if(m.at){
      if(!byKey.has(m.key))byKey.set(m.key,[]);
      byKey.get(m.key).push(m);
    }
    const output=[];
    for(const d of grades()){
      const ids=(byKey.get(d[10])||[]).filter(m=>d[11]>=m.at).map(m=>m.room);
      if(admin||ids.length)output.push([...d.slice(0,10),ids]);
    }
    return output;
  };
  const taskList=()=>{
    const list=tasks(null).filter(t=>admin||(t.room?(teacher?a.can(t.room):a.joined(t.room)):!teacher&&hit(t.target,q.stu||{})))
    .map(t=>({...t,roomTitle:a.list.find(r=>r.id===t.room)?.title||''}));
    if(!teacher&&list.some(t=>t.room)){
      const logs=scopedLogs();
      for(const t of list)if(t.room){
        const m=new Map();
        for(const d of logs)if(d[10].includes(t.room)&&t.ps.includes(d[6]))m.set(d[6],Math.max(m.get(d[6])||0,d[8]));
        t.progress=[...m];
      }
    }
    return list;
  };
  const base=()=>({ok:true,previews23:!!props18_().previews23,teacher,admin,year:school8().year,rooms:a.list,me:u.email,v:15,allowed:true,rows:rows(null,a)});
  const shareOK=d=>!teacher&&d[C.share]&&(d[18]?a.joined(d[18]):hit(d[C.share],q.stu||{}));
  switch(q.act){
    case 'thumbs23':return thumbs23_(q,a,shareOK);
    case 'pre8':return registerList8(a);
    case 'pre_save8':return savePre8(a,q);
    case 'room6':return manage6(a,q);
    case 'sync5':{
      if(teacher)return deny6();
      if(school8().year&&a.members.some(m=>schoolKey_(m)!==schoolKey_(q.stu)))return {ok:false,err:'roster_locked'};
      const res=syncStudy_(u,q);
      if(readSync23_(q))return res;
      if(res.ok&&a.members.length){
        const key=schoolKey_(q.stu);
        for(const m of a.members)if(schoolKey_(m)!==key)
          member8().getRange(m.row,4,1,4).setValues([JSON.parse(key)]);
      }
      return res;
    }
    case 'answer':return teacher?{ok:true,skip:true}:answer(u,q);
    case 'submit':
      if(teacher||!room||!a.joined(room))return deny6();
      return submit(u,{...q,room});
    case 'notes':return base();
    case 'start16':
    case 'boot':{
      const catalog=together?entry16_(a,q):{};
      return {...catalog,withBoot18:together,rev17:feed17_(),...base(),tasks:taskList(),...(teacher?{}:{mine:mine(u.email,grades()),shared:shared23_(shareOK)})}
    }
    case 'tasks':return {ok:true,rev17:feed17_(),tasks:taskList(),mine:teacher?[]:mine(u.email,grades())};
    case 'shared':return {ok:true,shared:shared23_(shareOK)};
    case 'log':{
      if(!teacher)return deny6();
      return {ok:true,rooms:a.list,admin,log:scopedLogs(),tasks:taskList()};
    }
    case 'task_save':
      if(!teacher||id||(room?!a.can(room)||a.owned.find(r=>r.id===room).paused:!admin))return deny6();
      return change17_(taskSave({...q,room,target:room?'전체':q.target}));
    case 'task_del':
      if(!teacher||!taskList().some(t=>t.id===id))return deny6();
      return change17_(taskDel(id));
    case 'seen':{
      if(!teacher||!Array.isArray(q.ids))return deny6();
      const permitted=new Set(rows(null,a).map(n=>n.id));
      return q.ids.every(k=>permitted.has(k))?seen(q.ids):deny6();
    }
    case 'conversation10':case 'event10':case 'coach9':case 'img':case 'comment':case 'share':case 'delete':{
      if(q.act==='img'||q.act==='coach9'){
        const d=one23_(id);
        if(!d)return deny6();
        const owned=a.note(d);
        if(q.act==='img')return owned||(shareOK(d)&&shared23_(shareOK).some(r=>r.id===id))?img(u,true,id):deny6();
        if(!owned)return deny6();
        return {ok:true,...(q.image18===true?img(u,true,id):{}),ink:JSON.parse(d[C.ink]||'[]'),cm:d[C.cm]||'',cmAt:stamp9(d)}
      }
      const data=sheet().getDataRange().getValues(),i=findRow(data,id),d=data[i];
      if(!id||i<1)return deny6();
      if(!a.note(d))return deny6();
      if(q.act==='delete')return deny6();
      const latest=!data.slice(i+1).some(r=>r[21]===thread10(d)&&a.note(r));
      if(q.act==='conversation10'||q.act==='event10')return conversation10(q,d,teacher,latest);
      if(!latest&&!(q.act==='share'&&!q.to&&teacher))return {ok:false,err:'stale'};
      if(!teacher)return deny6();
      if(q.act==='comment')return comment(q,d,i);
      const to=String(q.to||'');
      if(to&&(d[18]?to!=='room':!admin||!/^(전체|[1-3](-[0-9]{1,2})?)$/.test(to)))return deny6();
      return share(id,to);
    }
    default:return {ok:false,err:'unknown_act'};
  }
}

// Google 로그인 후 개인 기기에 연결한 앱 세션. 학급·권한은 저장하지 않고 항상 새로 조회한다.
const ID17_=/^[0-9a-f]{32}$/;
function grant17_(u,d,access){
 if(!access.ok||(!access.allowed&&!(access.rooms||[]).length))return false;
 if(!d||!ID17_.test(String(d.id))||typeof d.secret!=='string'||!/^[0-9a-f]{64}$/.test(d.secret))return false;
 const p=props(),key='device17:'+d.id,old=p.getProperty(key);
 if(old){const r=JSON.parse(old);return r.sub===u.sub&&r.key===d.secret}
 const all=p.getProperties(),ks=Object.keys(all).filter(k=>k.startsWith('device17:'));
 if(ks.length>=1000||ks.filter(k=>JSON.parse(all[k]).sub===u.sub).length>=10)return false;
 p.setProperty(key,JSON.stringify({sub:u.sub,email:u.email,trusted:!!u.trusted,key:d.secret}));
 return true;
}
function check17_(msg){
 const id=msg.device17;
 if(typeof id!=='string'||!ID17_.test(id)||typeof msg.content!=='string'||!Number.isSafeInteger(msg.ts)||
   typeof msg.rand!=='string'||!ID17_.test(msg.rand)||typeof msg.mac!=='string'||!/^[0-9a-f]{64}$/.test(msg.mac))return null;
 const raw=props().getProperty('device17:'+id);
 if(!raw)return null;
 const d=JSON.parse(raw);
 const sig=Utilities.computeHmacSha256Signature(['v17',id,msg.ts,msg.rand,msg.content].join('\n'),d.key,Utilities.Charset.UTF_8);
 let diff=0;
 for(let i=0;i<sig.length;i++)diff|=(sig[i]&255)^parseInt(msg.mac.slice(i*2,i*2+2),16);
 if(diff)return null;
 if(Math.abs(msg.ts-Date.now())>300000)return {clock:true};
 const q=JSON.parse(msg.content);
 if(!q||!q.act||q.token||q.enroll17||q.device17||q.owner17!==d.sub)return null;
 return {q,id,raw,rand:msg.rand,u:{sub:d.sub,email:d.email,name:d.email,trusted:d.trusted===true}};
}
function drop17_(user,id,all){
 const p=props();
 if(all){
  const records=p.getProperties();
  for(const k in records)if(k.startsWith('device17:')&&JSON.parse(records[k]).sub===user.sub)p.deleteProperty(k);
 }else if(id)p.deleteProperty('device17:'+id);
 return {ok:true};
}
let request18_=null;
function props18_(){
 if(!request18_)return props().getProperties();
 if(!request18_.props)request18_.props=props().getProperties();
 return request18_.props
}
function data18_(){
 if(!request18_)return sheet().getDataRange().getValues();
 if(!request18_.data)request18_.data=sheet().getDataRange().getValues();
 return request18_.data
}
function doPost(e){
 request18_={};
 let q;
 try{q=JSON.parse(e.postData.contents);if(!q||typeof q!=='object')throw Error('bad')}catch(_){return out({ok:false,err:'bad_request'})}
 const lock=LockService.getScriptLock();
 try{
  const signed=Object.prototype.hasOwnProperty.call(q,'device17');
  const session=signed?check17_(q):null;
  if(session?.clock)return out({ok:false,err:'clock17',now:Date.now()});
  const u=signed?session?.u:verify(q.token);
  if(!u)return out({ok:false,err:'login'});
  if(signed){q=session.q;request18_.device=session.id}
  const enroll=!signed&&q.act==='start16'&&q.enroll17;
  const write=!readSync23_(q)&&!['thumbs23','start16','catalog15','variants15','sprites15','access15','boot','log','tasks','notes','shared','img','coach9','conversation10'].includes(q.act);
  if(write){
   lock.waitLock(20000);
   if(signed&&props().getProperty('device17:'+session.id)!==session.raw)return out({ok:false,err:'login'});
  }
  if(signed&&write){
    const k='once17:'+session.id+':'+session.rand,c=CacheService.getScriptCache();
    if(c.get(k))return out({ok:false,err:'duplicate17'});
    c.put(k,'1',610);
  }
  if(q.act==='end17')return out(drop17_(u,session?.id,q.all===true));
  const res=handle6(u,q);
  if(enroll){
   try{
    if(lock.tryLock(3000))res.linked17=grant17_(u,enroll,res);
   }catch(_){res.linked17=false}
  }
  return out(res);
 }catch(_){return out({ok:false,err:'server'})}
 finally{request18_=null;if(lock.hasLock()){try{SpreadsheetApp.flush()}finally{lock.releaseLock()}}}
}

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* 구글 로그인 토큰 확인 (토큰 발급 대상이 이 웹앱인지, 메일이 인증됐는지) */
function verify(token) {
  if (!token) return null;
  const key = 'tk6' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token)).slice(0, 40);
  const cache = CacheService.getScriptCache(), hit = cache.get(key);
  if (hit) { const cached=JSON.parse(hit); return cached.exp>Date.now()?cached:null; }
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
  if(r.getResponseCode()===429||r.getResponseCode()>=500)throw new Error('verification unavailable');
  if (r.getResponseCode() !== 200) return null;
  const j = JSON.parse(r.getContentText());
  if (j.aud !== CLIENT_ID || String(j.email_verified) !== 'true') return null;
  if (!j.sub || !j.email || !['accounts.google.com','https://accounts.google.com'].includes(j.iss) ||
      !(Number(j.exp)*1000>Date.now())) return null;
  const u = { trusted: !!j.hd || /@gmail\.com$/i.test(j.email), sub: String(j.sub), exp: Number(j.exp)*1000, email: j.email, name: j.name || j.email };
  cache.put(key, JSON.stringify(u), 1800);
  return u;
}

function props() { return PropertiesService.getScriptProperties(); }
function root() {
  const id = props().getProperty('ROOT');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = DriveApp.createFolder(ROOT_NAME);
  props().setProperty('ROOT', f.getId());
  return f;
}
function sheet() {
  if(request18_?.sheet)return request18_.sheet;
  const id = props18_().SHEET;
  let sh = null;
  if (id) sh = SpreadsheetApp.openById(id).getSheets()[0];
  if (!sh) {
    const ss = SpreadsheetApp.create('풀이노트 목록');
    DriveApp.getFileById(ss.getId()).moveTo(root());
    sh = ss.getSheets()[0];
    sh.appendRow(HEAD); sh.setFrozenRows(1);
    props().setProperty('SHEET', ss.getId());
  }
  if (sh.getLastColumn() < HEAD.length) sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]);   // 예전 시트에 열 추가
  if(request18_)request18_.sheet=sh;
  return sh;
}
function tab(name, head, readOnly=false) {
  const tabs=request18_&&(request18_.tabs||(request18_.tabs=new Map()));
  if(tabs?.has(name))return tabs.get(name);
  const ss = sheet().getParent();
  let sh = ss.getSheetByName(name);
  if(!sh && readOnly)return null;
  if(!sh){
    try{sh=ss.insertSheet(name)}
    catch(e){sh=ss.getSheetByName(name);if(!sh)throw e}
    sh.getRange(1,1,1,head.length).setValues([head]);
    sh.setFrozenRows(1);
  }
  if(sh.getLastColumn()<head.length)sh.getRange(1,1,1,head.length).setValues([head]);
  if(tabs)tabs.set(name,sh);
  return sh;
}
function sub(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}
/* 풀이노트 / 1학년 / 3반 / 12번 김철수 (메일) */
function studentFolder(email, s) {
  const r = root();
  const g = s.g ? s.g + '학년' : '학년 미입력', c = s.c ? s.c + '반' : '반 미입력';
  const label = (s.n ? s.n + '번 ' : '') + s.name + ' (' + email + ')';
  const parent = sub(sub(r, g), c);
  const exact=parent.getFoldersByName(label);
  if(exact.hasNext())return exact.next();
  const it = parent.getFolders();
  while (it.hasNext()) { const f = it.next(); if (f.getName().indexOf('(' + email + ')') >= 0) { if (f.getName() !== label) f.setName(label); return f; } }
  return parent.createFolder(label);
}
const num = (v, max) => { const n = parseInt(v, 10); return n > 0 && n <= max ? n : ''; };

function submit(u, q) {
  const p = Number(q.p), name = String(q.name || '').slice(0, 30).trim() || u.name;
  const s = { g: num(q.grade, 9), c: num(q.cls, 40), n: num(q.no, 99), name: name };
  const m = String(q.png || '').match(/^data:image\/(png|webp);base64,(.+)$/);
  if (!m || isNaN(p)) return { ok: false, err: 'bad_note' };
  const bytes = Utilities.base64Decode(m[2]);
  if(m[1]==='webp'&&!webp23_(bytes))return {ok:false,err:'bad_note'};
  if (bytes.length > 8 * 1024 * 1024) return { ok: false, err: 'too_big' };
  const label = String(q.label || ('문항 ' + p)).slice(0, 60);
  const now = new Date();
  const file = studentFolder(u.email, s).createFile(Utilities.newBlob(bytes, 'image/'+m[1],
    label.replace(/[\\/:*?"<>|]/g, ' ') + ' ' + Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyyMMdd-HHmm') + '.'+m[1]));
  const sh = sheet(), data = sh.getDataRange().getValues();
  const okv = q.ok === true ? '정답' : q.ok === false ? '오답' : '';
  const row = [now, u.email, text6(name), text6(u.name), p, text6(label), text6(q.r), okv, file.getId(), file.getUrl(), '', '', '', s.g, s.c, s.n, 1, '', q.room, sid6(u), ''];
  for(let i=data.length-1;i>0;i--){
    const d=data[i];
    if(d[C.id]&&d[C.email]===u.email&&Number(d[C.p])===p&&String(d[18]||'')===q.room&&(!d[19]||d[19]===row[19])){
      row[21]=thread10(d);
      row[C.cnt]=(Number(d[C.cnt])||1)+1;
      break;
    }
  }
  row[21]=row[21]||file.getId();
  sh.appendRow(row);
  // The original row is authoritative. A failed preview never invalidates a submission.
  try{if(preview23_(q.thumb23)){
    small23_().appendRow([file.getId(),q.thumb23]);
    if(!props18_().previews23)props().setProperty('previews23','1')
  }}catch(_){}
  return {ok:true,id:file.getId(),cnt:row[C.cnt]};
}

const thread10=d=>String(d[21]||d[C.id]);
const journal10=(readOnly=false)=>tab('개별코칭',['제출ID','종류','시각','내용','이전필기'],readOnly);
function events10(only){
  const sh=journal10(true),len=sh?sh.getLastRow()-1:0;
  const result=new Map();
  const full=()=>sh.getRange(2,1,len,4).getValues();
  if(len>0)(only?select23_(sh,{1:id=>only.has(id)},4,full):full()).forEach(([id,kind,at,body],idx)=>{
    if(only&&!only.has(id))return;
    if(!id)return;
    const list=result.get(id)||[];
    list.push({kind,at:Number(at),body:JSON.parse(body),row:idx+2});
    result.set(id,list);
  });
  return result;
}
function progress10(d,list){
  let status='submitted',ask=false,readAt=0,ack=0,notice=(d[C.cm]||d[C.ink])?stamp9(d):0;
  for(const e of list){
    if(e.kind==='read'){ack=e.at;if(readAt<stamp9(d))readAt=e.at;continue}
    if(e.kind==='view'){readAt=e.at;continue}
    if(e.kind==='ask'){ask=true;continue}
    if(e.kind==='archive')continue;
    if(e.kind==='reply')ask=false;
    if(['retry','done','review'].includes(e.kind))status=e.kind;
    notice=Math.max(notice,e.at);
  }
  return {status,ask,readAt,notice,unread:notice>Math.max(ack,notice===stamp9(d)?readAt:0)};
}
function conversation10(q,d,teacher,latest){
  const id=d[C.id],list=events10().get(id)||[],state=progress10(d,list);
  if(q.act==='conversation10'){
    if(q.archive){
      const prev=list.find(e=>e.kind==='archive'&&e.row===q.archive);
      if(!prev)return deny6();
      const val=journal10().getRange(prev.row,1,1,5).getValues()[0];
      if(val[0]!==id||val[1]!=='archive')return deny6();
      return {ok:true,cm:prev.body.cm,ink:JSON.parse(val[4]||'[]')};
    }
    return {ok:true,latest,...state,cmAt:stamp9(d),events:list.filter(e=>e.kind!=='read'&&e.kind!=='view').map(e=>e.kind==='archive'?{kind:e.kind,row:e.row,at:e.body.cmAt}:e)};
  }
  const kind=q.kind,body=String(q.body||'').trim();
  if(!(teacher?['retry','done','review','reply']:['ask','read','view']).includes(kind))return deny6();
  if(kind==='view'){
    if(!stamp9(d)||q.cmAt!==stamp9(d))return {ok:false,err:'stale'};
    if(state.readAt>=q.cmAt)return {ok:true,...state};
  }else if(kind==='read'){
    if(!state.unread)return {ok:true,...state};
    if(q.notice!==state.notice)return {ok:false,err:'stale'};
  }else if(kind==='ask'||kind==='reply'){
    if(!body||body.length>1000)return {ok:false,err:'length'};
  }else if(!latest||state.status!==q.status)return {ok:false,err:'stale'};
  const at=Math.max(Date.now(),state.notice+1,(list[list.length-1]?.at||0)+1);
  const msg=['ask','reply'].includes(kind)?body:'';
  journal10().appendRow([id,kind,at,JSON.stringify(msg),'']);
  const event={kind,body:msg,at};
  return {ok:true,...progress10(d,list.concat(event)),event};
}

function rows(email,a) {
  const data = notes23_(a), outR = [], groups=new Map(),ev=events10(a.teacher?null:new Set(data.map(d=>d[C.id])));
  for (let i = 1; i < data.length; i++) {
    const d = data[i];
    if (!d[C.id] || !a.note(d)) continue;
    if (email && d[C.email] !== email) continue;
    const key=thread10(d),group=groups.get(key)||[];
    groups.set(key,group);
    group.push({ ...progress10(d,ev.get(d[C.id])||[]), room:String(d[18]||''), at: new Date(d[C.at]).getTime(), email: d[C.email], name: d[C.name], p: Number(d[C.p]), label: d[C.label], r: d[C.r],
      ok: d[C.ok] === '정답' ? true : d[C.ok] === '오답' ? false : null, id: d[C.id], hasInk: !!d[C.ink], cm: d[C.cm],
      cmAt: d[C.cmAt] ? new Date(d[C.cmAt]).getTime() : 0, seen: d[C.seen] === '확인',
      g: Number(d[C.g]) || 0, c: Number(d[C.c]) || 0, n: Number(d[C.n]) || 0, cnt: Number(d[C.cnt]) || 1, share: String(d[C.share] || '') });
  }
  for(const group of groups.values()){
    const last=group.pop();
    last.history=group;
    outR.push(last);
  }
  return outR.sort((a, b) => b.at - a.at);
}
function findRow(data, id) { for (let i = 1; i < data.length; i++) if (data[i][C.id] === id) return i; return -1; }

function img(u, teacher, id) {
  if(!teacher)return {ok:false,err:'forbidden'};
  const b = DriveApp.getFileById(id).getBlob();
  const type=b.getContentType&&b.getContentType()==='image/webp'?'webp':'png';
  return {ok:true,src:'data:image/'+type+';base64,'+Utilities.base64Encode(b.getBytes())};
}

/* 학생(본인) 또는 선생님이 제출한 풀이 삭제: 드라이브 파일은 휴지통으로, 시트 줄은 삭제 */
function stamp9(d){return d[C.cmAt]?new Date(d[C.cmAt]).getTime():0}
function comment(q,d,i) {
  const prev=stamp9(d);
  if(q.baseAt!==undefined&&q.baseAt!==prev)return {ok:false,err:'stale'};
  let ink=d[C.ink]||'';
  if(q.ink!==undefined){
    if(q.baseAt===undefined||!Array.isArray(q.ink)||q.ink.length>800||
        !q.ink.every(r=>Array.isArray(r)&&r.length>=3&&['red','blue','mark','text'].includes(r[0])&&
        (r[0]==='text'?r.length===4&&typeof r[3]==='string'&&r[3].length<=100:r.length%2===1)&&
        r.slice(1,r[0]==='text'?3:r.length).every(x=>Number.isInteger(x)&&x>=0&&x<=10000)))
      return {ok:false,err:'bad_ink'};
    ink=q.ink.length?JSON.stringify(q.ink):'';
    if(ink.length>44000)return {ok:false,err:'too_big'};
  }
  const log=events10().get(d[C.id])||[];
  const sh=sheet(),now=new Date(Math.max(Date.now(),prev+1,(log[log.length-1]?.at||0)+1));
  const update=[text6(q.cm).slice(0,2000),now,'확인',...d.slice(13,20),ink];
  if(d[C.cm]||d[C.ink]){
    journal10().appendRow([d[C.id],'archive',Date.now(),JSON.stringify({cm:d[C.cm]||'',cmAt:prev}),d[C.ink]||'']);
  }
  sh.getRange(i+1,11,1,11).setValues([update]);
  const at=sh.getRange(i+1,12).getValues()[0][0];
  return {ok:true,cmAt:new Date(at).getTime(),hasInk:!!ink};
}
function seen(ids) {
  const sh = sheet(), data = sh.getDataRange().getValues(), want = Object.create(null);
  ids.slice(0, 500).forEach(id => want[String(id)] = 1);
  for (let i = 1; i < data.length; i++) if (want[data[i][C.id]] && data[i][C.seen] !== '확인') sh.getRange(i + 1, C.seen + 1).setValue('확인');
  return { ok: true };
}

/* 채점 기록: 학생이 답을 고를 때마다(몇 개씩 묶어) 한 줄씩 쌓아요 */
function answer(u, q) {
  const s = q.stu || {}, items = (q.items || []).slice(0, 200);
  if (!items.length) return { ok: true };
  const g = num(s.g, 9), c = num(s.c, 40), n = num(s.n, 99), name = String(s.name || '').slice(0, 30) || u.name;
  const key=sid6(u),stamp=Date.now();
  const vals = items.map(it => [new Date(Number(it.t) || Date.now()), u.email, text6(name), g, c, n, Number(it.p), text6(it.r).slice(0, 10), it.ok ? 1 : 0, it.first ? 1 : 0,key,stamp]);
  const sh = tab('채점기록', LOGH);
  sh.getRange(sh.getLastRow() + 1, 1, vals.length, LOGH.length).setValues(vals);
  return { ok: true, n: vals.length };
}
function logRows(a) {
  const sh = tab('채점기록', LOGH), last = sh.getLastRow();
  if (last < 2) return [];
  const full=()=>sh.getRange(2,1,last-1,LOGH.length).getValues();
  return (a?select23_(sh,{2:e=>e===a.u.email,11:k=>k===a.sid},LOGH.length,full):full()).map(d =>
    [new Date(d[0]).getTime(), d[1], d[2], Number(d[3]) || 0, Number(d[4]) || 0, Number(d[5]) || 0, Number(d[6]), String(d[7]), Number(d[8]) ? 1 : 0, Number(d[9]) ? 1 : 0,d[10],Number(d[11])]);
}
function mine(email,logs){
  const m={};
  for(const d of logs||logRows())if(d[1]===email)m[d[6]]=d[8]?1:(m[d[6]]||0);
  return Object.keys(m).map(p=>[Number(p),m[p]]);
}

function hit(target, s) {
  const g = String(s.g || ''), c = String(s.c || '');
  return String(target).split(',').map(x => x.trim()).some(t => t === '전체' || (g && t === g) || (g && c && t === g + '-' + c));
}
function taskText_(value) {
  return typeof value === 'string' ? value.replace(/^'/, '') : '';
}
function taskQuestions_(value) {
  const csv = taskText_(value);
  if (!/^\d+(,\d+)*$/.test(csv)) return [];
  const ps = csv.split(',').map(Number);
  return ps.every(Number.isSafeInteger) ? ps : [];
}
function tasks(stu) {
  const sh = tab('과제', TASKH), last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, TASKH.length).getValues().filter(d => d[0] && (!stu || hit(taskText_(d[3]), stu))).map(d => {
    const ps = taskQuestions_(d[4]);
    return {
    room:String(d[7]||''), id: String(d[0]), at: new Date(d[1]).getTime(), title: d[2], target: taskText_(d[3]), ps, broken: typeof d[4] === 'number' || !ps.length,
    due: d[5] ? Utilities.formatDate(new Date(d[5]), Session.getScriptTimeZone(), 'yyyy-MM-dd') : '', memo: d[6] }; }).sort((a, b) => b.at - a.at);
}
function taskSave(q) {
  const sh = tab('과제', TASKH), title = String(q.title || '').slice(0, 80).trim(), target = String(q.target || '').slice(0, 200).trim();
  const ps = Array.isArray(q.ps) ? q.ps.filter(x => Number.isSafeInteger(x) && x >= 0) : [];
  const limit=Number(props18_().m15_ready||6418);
  if(ps.length>100||ps.some(x=>x>=limit))return {ok:false,err:'bad_task'};
  if (!title || !target || !ps.length) return { ok: false, err: 'bad_task' };
  const due = /^\d{4}-\d{2}-\d{2}$/.test(String(q.due || '')) ? new Date(q.due + 'T23:59:00') : '';
  const id = Utilities.getUuid();
  const row = [id,new Date(),text6(title),"'"+text6(target),"'"+ps.join(','),due,text6(q.memo).slice(0,300),q.room];
  const r = sh.getLastRow()+1;
  if (r > sh.getMaxRows()) sh.insertRowsAfter(r-1,1);
  const cells = sh.getRange(r,4,1,2);
  cells.setNumberFormat('@');
  sh.getRange(r,1,1,row.length).setValues([row]);
  SpreadsheetApp.flush();
  const [storedTarget,storedQuestions] = cells.getValues()[0];
  const saved = taskQuestions_(storedQuestions);
  if (taskText_(storedTarget) !== text6(target) || saved.length !== ps.length || saved.some((p,i)=>p!==ps[i])) {
    // Never leave a failed assignment visible or remove another writer's row.
    if (sh.getRange(r,1).getValue() === id) sh.getRange(r,1,1,row.length).clearContent();
    return {ok:false,err:'save_failed'};
  }
  return { ok: true, id: id };
}
function taskDel(id) {
  const sh = tab('과제', TASKH), data = sh.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) if (String(data[i][0]) === id) { sh.deleteRow(i + 1); return { ok: true }; }
  return { ok: true, gone: true };
}

/* 모범 풀이 공유: to = '' (공유 안 함) | '전체' | '1' | '1-3' */
function share(id, to) {
  const sh = sheet(), data = sh.getDataRange().getValues(), i = findRow(data, id);
  if (i < 0) return { ok: false, err: 'gone' };
  sh.getRange(i + 1, C.share + 1).setValue(to.slice(0, 40));
  return { ok: true };
}
function shared(shareOK) {
  const data = data18_(), o = [],used=new Set();
  for(let i=data.length-1;i>0;i--){
    const d=data[i],key=thread10(d);
    if(used.has(key))continue;
    used.add(key);
    if (d[C.id] && shareOK(d)) o.push({ id: d[C.id], p: Number(d[C.p]), label: d[C.label], at: new Date(d[C.at]).getTime() });
  }
  return o;
}


// v5: personal learning snapshot. Only a verified Google subject selects a file.
function schoolKey_(s) {
  if (!s) return '';
  const name = String(s.name || '').normalize('NFC').replace(/\s+/g,'');
  const parts = [s.g,s.c,s.n].map(Number);
  if (!name || name.length>30 || /^[=+@-]/.test(name) ||
      !parts.every((x,i)=>Number.isInteger(x) && x>=1 && x<=[3,40,99][i])) return '';
  return JSON.stringify(parts.concat(name));
}

function syncRows_(events) {
  if (!events || typeof events!=='object' || Array.isArray(events) || Object.keys(events).length>24000) return false;
  return Object.keys(events).every(k=>{
    const item=events[k];
    if (!/^(?:[aws](?:0|[1-9]\d{0,5})|v(?:6|16|17|18|27|29)-[12])$/.test(k) ||
        !Array.isArray(item) || item.length!==2 || !Number.isSafeInteger(item[0]) ||
        item[0]<1 || item[0]>Date.now()+300000) return false;
    const v=item[1];
    if (v===null) return true;
    if (k[0]==='w') return v===1;
    if (k[0]==='s') return Number.isInteger(v) && v>=0 && v<100000;
    return Array.isArray(v) && v.length===2 && typeof v[0]==='string' &&
      /^(?:[①-⑤]|\d{1,3})$/.test(v[0]) && typeof v[1]==='boolean';
  });
}

function syncStudy_(u,q) {
  const profile=schoolKey_(q.stu);
  if (!profile || !u.sub) return {ok:false,err:'profile_required'};
  if (!syncRows_(q.delta)) return {ok:false,err:'bad_progress'};
  const hash=Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,'study-v5:'+u.sub));
  const name=hash+'.json';
  const props5=PropertiesService.getScriptProperties();
  const folderId=props5.getProperty('STUDY_V5');
  if(!folderId&&readSync23_(q))return {ok:true,init23:true};
  const folder=folderId?DriveApp.getFolderById(folderId):DriveApp.createFolder('수학 기출 학습기록 v5');
  if (!folderId) props5.setProperty('STUDY_V5',folder.getId());
  const files=folder.getFilesByName(name);
  const file=files.hasNext()?files.next():null;
  if(!file&&readSync23_(q))return {ok:true,init23:true};
  const doc=file?JSON.parse(file.getBlob().getDataAsString('UTF-8')):{profile:profile,events:{},owner:hash};
  if (doc.owner!==hash || files.hasNext()) return {ok:false,err:'storage_error'};
  if (doc.profile!==profile && (!q.previous || schoolKey_(q.previous)!==doc.profile))
    return {ok:false,err:'profile_mismatch'};
  if(readSync23_(q))return {ok:true,v:5,events:doc.events};
  let changed=!file || doc.profile!==profile;
  doc.profile=profile;
  Object.keys(q.delta).forEach(k=>{
    const prev=doc.events[k], item=q.delta[k];
    if (!prev || item[0]>prev[0]) {doc.events[k]=item;changed=true;}
  });
  if (changed) {
    const content=JSON.stringify(doc);
    if (content.length>1800000) return {ok:false,err:'too_big'};
    if (file) file.setContent(content);
    else folder.createFile(name,content,MimeType.PLAIN_TEXT);
  }
  return {ok:true,v:5,events:doc.events};
}

function bankData15_(q){
 const p=props18_();
 if(p.m15_ready!=='6418')return {ok:false,err:'preparing'};
 const read=name=>JSON.parse(DriveApp.getFileById(p['m15_'+name]).getBlob().getDataAsString('UTF-8'));
 if(q.act==='catalog15')return {ok:true,data:read('catalog')};
 if(q.act==='variants15')return {ok:true,data:read('variants')};
 if(!Array.isArray(q.ids)||!q.ids.length||q.ids.length>4||q.ids.some(i=>!Number.isInteger(i)||i<0||i>=687))return deny6();
 const packs={},images={},ids=[...new Set(q.ids)];
 const prefix=id=>'image18:'+p['m15_pack'+Math.floor(id/12)]+':'+id+':';
 let cached={},cache;
 try{
   cache=CacheService.getScriptCache();
   cached=cache.getAll(ids.flatMap(id=>Array.from({length:8},(_,i)=>prefix(id)+i)))||{}
 }catch(_){}
 const fresh={};
 for(const id of ids){
  const tag=prefix(id),first=cached[tag+0];
  if(first){
   const count=Number(first.slice(0,1)),parts=[first.slice(1)];
   for(let k=1;k<count;k++)parts.push(cached[tag+k]);
   if(count>=1&&count<=8&&parts.every(x=>!!x)){images[id]=parts.join('');continue}
  }
  const n=Math.floor(id/12);
  if(!packs[n])packs[n]=read('pack'+n);
  images[id]=packs[n][id%12];
  if(!images[id])throw Error('image');
  const count=Math.ceil(images[id].length/88000);
  if(count<=8)for(let k=0;k<count;k++)fresh[tag+k]=(k?'':String(count))+images[id].slice(k*88000,(k+1)*88000);
 }
 try{if(cache&&Object.keys(fresh).length)cache.putAll(fresh,600)}catch(_){}
 return {ok:true,images};
}

// 서버 편집자 전용. 명단이나 정답 내용은 출력하지 않는다.
function inspectBank15(){
 const p=props().getProperties(),root15=DriveApp.getFolderById(p.m15_root);
 if(root15.getSharingAccess()!==DriveApp.Access.PRIVATE||root15.getEditors().length||root15.getViewers().length)throw Error('폴더 공유 설정');
 const main=bankData15_({act:'catalog15'}).data,v=bankData15_({act:'variants15'}).data;
 const roles=rooms6().filter(r=>!r.paused);
 console.log('비공개 문항 '+main.probs.length+' · 테마 '+main.themes.length+' · 변형 '+v.items.length+' · 원본 '+Object.keys(v.graphics).length+' · 활성 수업 '+roles.length);
 for(const ids of [[0,398,399,686]]){
  const r=bankData15_({act:'sprites15',ids});
  if(!ids.every(id=>r.images[id].startsWith('UklGR')))throw Error('이미지 확인');
 }
 console.log('첫 문항 및 신규 문항 경계, 마지막 문항 읽기 성공');
}


// 과목 공통 문항만 서버에 압축 보관한다. 인증·학생 승인·수업·기록은 캐시에 넣지 않는다.
function packed16_(p){
 if(!p.m16_archive||p.m15_ready!=='6418')return null;
 const meta=JSON.parse(p.m16_archive);
 if(meta.source!==p.m15_catalog||!(meta.n>0&&meta.n<=64))return null;
 const keys=Array.from({length:meta.n},(_,i)=>'c16:'+meta.file+':'+i);
 const cache=CacheService.getScriptCache();
 try{
  const hits=cache.getAll(keys);
  if(keys.every(k=>hits[k])){
   const value=keys.map(k=>hits[k]).join('');
   if(value.length===meta.size)return value;
  }
 }catch(_){}
 const zipped=DriveApp.getFileById(meta.file).getBlob().getDataAsString('UTF-8');
 if(zipped.length!==meta.size)return null;
 try{
  const batch={};
  keys.forEach((k,i)=>batch[k]=zipped.slice(i*88000,(i+1)*88000));
  cache.putAll(batch,21600);
 }catch(_){}
 return zipped;
}
function entry16_(a,q){
 const ok=a.teacher||a.list.some(r=>r.active===true&&!r.paused);
 const result={ok:true,v:16,teacher:a.teacher,admin:a.admin,allowed:ok,year:school8().year,rooms:a.list};
 if(!ok)return result;
 if(q.cache23&&q.zip===true){
  try{
   const meta=issue23_(a,q);
   if(meta){
    result.vault23=meta;
    if(q.known23===meta.tag)return {...result,same23:true}
   }
  }catch(_){}
 }
 if(q.zip===true){
  try{const zip=packed16_(props18_());if(zip)return {...result,zip}}catch(_){}
 }
 return {...result,...bankData15_({act:'catalog15'})};
}
// 문항 원본을 교체할 때 편집기에서 한 번 실행. 공개 주소에는 연결하지 않는다.
function prepareSpeed16(){
 const p=props().getProperties(),folder=DriveApp.getFolderById(p.m15_root);
 const privateFile=file=>{
  if(file.getSharingAccess()!==DriveApp.Access.PRIVATE||file.getEditors().length||file.getViewers().length)throw Error('공유 설정 확인');
 };
 privateFile(folder);
 const source=DriveApp.getFileById(p.m15_catalog);privateFile(source);
 const raw=source.getBlob(),text=raw.getDataAsString('UTF-8'),d=JSON.parse(text);
 if(d.probs.length!==6418||d.themes.length!==146)throw Error('문항 확인');
 const zip=Utilities.gzip(raw,'catalog16.gz');
 const zipped=Utilities.base64Encode(zip.getBytes());
 const existing=p.m16_archive&&JSON.parse(p.m16_archive);
 let file=existing&&existing.source===p.m15_catalog?DriveApp.getFileById(existing.file):null;
 if(!file||file.getBlob().getDataAsString('UTF-8')!==zipped)file=folder.createFile('문항 목록 v16.gz.b64',zipped,MimeType.PLAIN_TEXT);
 privateFile(file);
 const restored=Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(file.getBlob().getDataAsString('UTF-8')),'application/x-gzip','catalog16.gz')).getDataAsString('UTF-8');
 if(restored!==text)throw Error('압축 검증 실패');
 props().setProperty('m16_archive',JSON.stringify({source:p.m15_catalog,file:file.getId(),size:zipped.length,n:Math.ceil(zipped.length/88000)}));
 const current=props().getProperties();
 if(packed16_(current)!==zipped)throw Error('캐시 검증 실패');
 const start=Date.now();
 if(packed16_(current)!==zipped)throw Error('캐시 읽기 실패');
 console.log('6418문항 압축 복원 일치 · '+raw.getBytes().length+' → '+zipped.length+' bytes · 캐시 '+(Date.now()-start)+'ms');
}


// v23: all private reads still pass through access6(). Cache row locations only
// within this request. These helpers never change membership or past notes.
function select23_(sh,where,width,full){
 const n=sh.getLastRow()-1;
 if(n<=0)return [];
 if(n<96)return full();
 const cols=Object.keys(where).map(Number);
 const values=cols.map(c=>sh.getRange(2,c,n,1).getValues());
 const blocks=[];
 for(let i=0;i<n;i++){
  if(!cols.some((c,k)=>where[c](values[k][i][0])))continue;
  const prior=blocks[blocks.length-1];
  if(prior&&i-prior[1]<=12)prior[1]=i;
  else blocks.push([i,i])
 }
 if(blocks.length>12||blocks.reduce((v,b)=>v+b[1]-b[0]+1,0)>n*.65)return full();
 const picked=[];
 for(const [start,end] of blocks)sh.getRange(start+2,1,end-start+1,width).getValues().forEach((r,j)=>{
  if(cols.some(c=>where[c](r[c-1])))picked.push(r)
 });
 return picked
}
function members23_(sh,sid){
 const len=sh.getLastRow()-1;
 if(len>=96){
  const rg=sh.getRange(2,2,len,1);
  if(rg.createTextFinder){
   const hits=rg.createTextFinder(sid).matchEntireCell(true).matchCase(true).useRegularExpression(false).findAll();
   if(hits.length<6)return [MEMBER_HEAD,...hits.map(x=>sh.getRange(x.getRow(),1,1,MEMBER_HEAD.length).getValues()[0])]
  }
 }
 return sh.getDataRange().getValues()
}
function notes23_(a){
 if(a.teacher||sheet().getLastRow()<97)return data18_();
 if(request18_?.subset)return request18_.subset;
 const s=sheet(),out=[HEAD,...select23_(s,{2:e=>e===a.u.email,20:k=>k===a.sid},HEAD.length,()=>data18_().slice(1))];
 if(request18_)request18_.subset=out;
 return out
}
function shared23_(can){
 const sh=sheet(),n=sh.getLastRow()-1;
 if(n<96||request18_?.data)return shared(can);
 const flags=sh.getRange(2,18,n,1).getValues();
 if(!flags.some(r=>r[0]))return [];
 // Only expose shares from the most recent submission in each thread.
 const latest=new Map(),links=sh.getRange(2,22,n,1).getValues();
 const old=links.some(x=>!x[0])?sh.getRange(2,9,n,1).getValues():[];
 for(let i=0;i<n;i++)latest.set(String(links[i][0]||old[i]?.[0]||''),i);
 const ids=Array.from(latest.values()).filter(i=>flags[i][0]).sort((a,b)=>b-a);
 if(ids.length>10)return shared(can);
 const out=[];
 for(const i of ids){
  const d=sh.getRange(2+i,1,1,HEAD.length).getValues()[0];
  if(d[C.id]&&can(d))out.push({id:d[C.id],p:Number(d[C.p]),label:d[C.label],at:new Date(d[C.at]).getTime()})
 }
 return out
}
function one23_(id){
 const sh=sheet(),n=sh.getLastRow()-1;
 if(n<1||!id)return null;
 const cells=sh.getRange(2,9,n,1);
 if(!cells.createTextFinder)return data18_().find(r=>r[C.id]===id)||null;
 const cell=cells.createTextFinder(id).matchEntireCell(true).matchCase(true).useRegularExpression(false).findNext();
 if(!cell)return null;
 const d=sh.getRange(cell.getRow(),1,1,HEAD.length).getValues()[0];
 return d[C.id]===id?d:null
}
function readSync23_(q){
 return q.act==='sync5'&&q.read23===true&&!q.previous&&q.delta&&typeof q.delta==='object'&&!Array.isArray(q.delta)&&!Object.keys(q.delta).length
}
function tag23_(p){
 if(p.m15_ready!=='6418'||!p.m15_catalog)return '';
 const v=[p.m15_catalog,p.m16_archive,p.m23_revision||''];
 for(let k=0;k<58;k++)v.push(p['m15_pack'+k]||'');
 return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(v)))
}
function issue23_(a,q){
 if(!q.cache23||!q.zip||!request18_?.device)return null;
 const p=props18_(),tag=tag23_(p);
 if(!tag)return null;
 let seed=p.bankSeed23;
 if(!seed){
  const l=LockService.getScriptLock();
  if(!l.tryLock(300))return null;
  try{
   seed=props().getProperty('bankSeed23');
   if(!seed){
    seed=Utilities.getUuid()+Utilities.getUuid()+Utilities.getUuid();
    props().setProperty('bankSeed23',seed)
   }
  }finally{l.releaseLock()}
 }
 const context=JSON.stringify(['bank-v23',tag,a.u.sub,request18_.device]);
 const key=Utilities.base64Encode(Utilities.computeHmacSha256Signature(context,seed,Utilities.Charset.UTF_8));
 return {tag,key}
}
function webp23_(b){
 const at=(i,s)=>Array.from(s).every((ch,j)=>(b[i+j]&255)===ch.charCodeAt(0));
 return b.length>=20&&at(0,'RIFF')&&at(8,'WEBP')&&at(12,'VP8')&&[32,76,88].includes(b[15]&255)
}
function preview23_(src){
 if(typeof src!=='string'||src.length>46500||!/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(src))return false;
 try{return webp23_(Utilities.base64Decode(src.split(',')[1]))}catch(_){return false}
}
const small23_=(readOnly=false)=>tab('풀이미리보기23',['제출ID','작은그림'],readOnly);
function thumbs23_(q,a,shareOK){
 if(!Array.isArray(q.ids)||!q.ids.length||q.ids.length>10||!q.ids.every(k=>typeof k==='string'&&k.length<=180))return deny6();
 const want=new Set(q.ids),result={ok:true,thumbs:[]};
 const sh=small23_(true);
 if(!sh||sh.getLastRow()<2)return result;
 const data=notes23_(a),allowed=new Set();
 for(const d of data)if(want.has(d[C.id])&&a.note(d))allowed.add(d[C.id]);
 if(!a.teacher&&allowed.size<want.size)for(const r of shared23_(shareOK))if(want.has(r.id))allowed.add(r.id);
 if(!allowed.size)return result;
 const n=sh.getLastRow()-1,ids=sh.getRange(2,1,n,1).getValues();
 for(let i=0;i<n;){
  if(!allowed.has(ids[i][0])){i++;continue}
  const from=i++;
  while(i<n&&i-from<10&&allowed.has(ids[i][0]))i++;
  for(const [id,src] of sh.getRange(2+from,1,i-from,2).getValues()){
   if(allowed.has(id)&&typeof src==='string'&&src.startsWith('data:image/webp;base64,')){
    result.thumbs.push([id,src]);allowed.delete(id)
   }
  }
  if(!allowed.size)break
 }
 return result
}
