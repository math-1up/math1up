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
  return ContentService.createTextOutput('풀이노트 제출함이 동작 중이에요. (v27)');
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
  if(q.act==='access15')return {...(allowed?alerts27_(a,q):{}),ok:true,allowed,teacher,admin,tag23:allowed&&q.version23?tag23_(props18_()):'',rev17:feed17_(),rooms:a.list.map(r=>({id:r.id,active:r.active,paused:r.paused,title:r.title}))};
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
    case 'read27':return mark27_(a,q);
    case 'push27':return device27_(q);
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
      {const saved=request18_?.note||saveNote_(u,q);
       if(!saved.ok||request18_?.saveOnly)return saved;
       const result=submit(u,{...q,room},saved);return record27_(result,result.cnt>1?'again':'submit',room,result.id,a.sid)}
    case 'notes':return base();
    case 'start16':
    case 'boot':{
      const catalog=together?entry16_(a,q):{};
      return {...catalog,...alerts27_(a,q),withBoot18:together,rev17:feed17_(),...base(),tasks:taskList(),...(teacher?{}:{mine:mine(u.email,grades()),shared:shared23_(shareOK)})}
    }
    case 'tasks':return {ok:true,rev17:feed17_(),tasks:taskList(),mine:teacher?[]:mine(u.email,grades())};
    case 'shared':return {ok:true,shared:shared23_(shareOK)};
    case 'log':{
      if(!teacher)return deny6();
      return {ok:true,rooms:a.list,admin,log:scopedLogs(),tasks:taskList()};
    }
    case 'task_save':
      if(!teacher||id||(room?!a.can(room)||a.owned.find(r=>r.id===room).paused:!admin))return deny6();
      return record27_(change17_(taskSave({...q,room,target:room?'전체':q.target})),'task',room,null,'',room?'전체':String(q.target).trim().slice(0,200));
    case 'task_del':
      if(!teacher||!taskList().some(t=>t.id===id))return deny6();
      return record27_(change17_(taskDel(id)),'remove','',id);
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
      if(q.act==='conversation10'||q.act==='event10'){
        const r=conversation10(q,d,teacher,latest);
        return r.event&&['ask','reply','retry','review','done'].includes(r.event.kind)&&d[19]?record27_(r,r.event.kind,d[18],id,d[19]):r
      }
      if(!latest&&!(q.act==='share'&&!q.to&&teacher))return {ok:false,err:'stale'};
      if(!teacher)return deny6();
      if(q.act==='comment'){const r=comment(q,d,i);return d[19]?record27_(r,'comment',d[18],id,d[19]):r}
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
// Unknown actions keep the lock. Only empty, read-only sync requests may skip it.
function needsWriteLock_(q) {
  const reads = [
    'thumbs23',
    'start16',
    'catalog15',
    'variants15',
    'sprites15',
    'access15',
    'boot',
    'log',
    'tasks',
    'notes',
    'shared',
    'img',
    'coach9',
    'conversation10',
  ];
  return !readSync23_(q) && !reads.includes(q.act);
}
function doPost(e){
 request18_={};
 let q,note=null,early=null;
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
  const write = needsWriteLock_(q);
  const once=signed?'once17:'+session.id+':'+session.rand:'';
  if(q.act==='submit'){
    if(once&&CacheService.getScriptCache().get(once))return out({ok:false,err:'duplicate17'});
    // Slow Drive work happens before the lock. Everything is checked again inside it.
    request18_.saveOnly=true;
    const saved=handle6(u,q);
    if(!saved.ok)return out(saved);
    note=saved;
  }
  if(q.act==='sync5'&&write&&u.sub)early=openStudy_(u);
  if(write){
   lock.waitLock(20000);
   if(note||early){
    SpreadsheetApp.flush(); // forget what was read before the lock
    request18_={device:session?.id,note,study:early};
   }
   if(signed&&props().getProperty('device17:'+session.id)!==session.raw)return out({ok:false,err:'login'});
  }
  if(signed&&write){
    const c=CacheService.getScriptCache();
    if(c.get(once))return out({ok:false,err:'duplicate17'});
    c.put(once,'1',610);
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
 finally{
  request18_=null;
  if(lock.hasLock()){try{SpreadsheetApp.flush()}finally{lock.releaseLock()}}
  // A picture whose row was never written is not a submission.
  if(note&&!note.listed)try{note.file.setTrashed(true)}catch(_){}
 }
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
  if (it.hasNext()) return it.next();
  return inLock_(() => {
    const again = parent.getFoldersByName(name); // another student may have just made it
    return again.hasNext() ? again.next() : parent.createFolder(name);
  });
}
function inLock_(work) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return work(); } finally { lock.releaseLock(); }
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
  return sub(parent, label);
}
const num = (v, max) => { const n = parseInt(v, 10); return n > 0 && n <= max ? n : ''; };

// Checks the picture and saves it to Drive. The submission exists only once submit() adds its row.
function saveNote_(u, q) {
  const p = Number(q.p), name = String(q.name || '').slice(0, 30).trim() || u.name;
  const s = { g: num(q.grade, 9), c: num(q.cls, 40), n: num(q.no, 99), name: name };
  const m = String(q.png || '').match(/^data:image\/(png|webp);base64,(.+)$/);
  if (!m || isNaN(p)) return { ok: false, err: 'bad_note' };
  const bytes = Utilities.base64Decode(m[2]);
  if(m[1]==='webp'&&!webp23_(bytes))return {ok:false,err:'bad_note'};
  if (bytes.length > 8 * 1024 * 1024) return { ok: false, err: 'too_big' };
  const label = String(q.label || ('문항 ' + p)).slice(0, 60), now = new Date();
  const file = studentFolder(u.email, s).createFile(Utilities.newBlob(bytes, 'image/'+m[1],
    label.replace(/[\\/:*?"<>|]/g, ' ') + ' ' + Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyyMMdd-HHmm') + '.'+m[1]));
  return { ok: true, file, p, s, name, label, now };
}
function submit(u, q, note) {
  const { file, p, s, name, label, now } = note;
  // Everything before the ink column: long annotations are not needed here.
  const sh = sheet(), data = sh.getRange(1, 1, sh.getLastRow(), C.ink).getValues();
  const okv = q.ok === true ? '정답' : q.ok === false ? '오답' : '';
  const row = [now, u.email, text6(name), text6(u.name), p, text6(label), text6(q.r), okv, file.getId(), file.getUrl(), '', '', '', s.g, s.c, s.n, 1, '', q.room, sid6(u), ''];
  for(let i=data.length-1;i>0;i--){
    const d=data[i];
    if(d[C.id]&&d[C.email]===u.email&&Number(d[C.p])===p&&String(d[18]||'')===q.room&&(!d[19]||d[19]===row[19])){
      row[21]=String(sh.getRange(i+1,22).getValue()||d[C.id]);
      row[C.cnt]=(Number(d[C.cnt])||1)+1;
      break;
    }
  }
  row[21]=row[21]||file.getId();
  note.listed=true; // from here on the file may belong to a row, so it is never removed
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
  // A resent answer has the same problem and time as the stored one (a cell may round the milliseconds).
  const stored = new Map();
  if (items.some(it => it.again)) logRows({u, sid:key}).forEach(d => d[1] === u.email && d[10] === key && stored.set(d[6], (stored.get(d[6]) || []).concat(d[0])));
  const fresh = items.filter(it => !(it.again && (stored.get(Number(it.p)) || []).some(t => Math.abs(t - it.t) < 5)));
  if (!fresh.length) return { ok: true, n: items.length };
  const vals = fresh.map(it => [new Date(Number(it.t) || Date.now()), u.email, text6(name), g, c, n, Number(it.p), text6(it.r).slice(0, 10), it.ok ? 1 : 0, it.first ? 1 : 0,key,stamp]);
  const sh = tab('채점기록', LOGH);
  sh.getRange(sh.getLastRow() + 1, 1, vals.length, LOGH.length).setValues(vals);
  return { ok: true, n: items.length };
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
  const sh = tab('과제', TASKH),
    last = sh.getLastRow();
  if (last < 2) return [];
  return sh
    .getRange(2, 1, last - 1, TASKH.length)
    .getValues()
    .filter((d) => d[0] && (!stu || hit(taskText_(d[3]), stu)))
    .map((d) => {
      const ps = taskQuestions_(d[4]);
      return {
        room: String(d[7] || ''),
        id: String(d[0]),
        at: new Date(d[1]).getTime(),
        title: d[2],
        target: taskText_(d[3]),
        ps,
        broken: typeof d[4] === 'number' || !ps.length,
        due: d[5] ? Utilities.formatDate(new Date(d[5]), Session.getScriptTimeZone(), 'yyyy-MM-dd') : '',
        memo: d[6],
      };
    })
    .sort((a, b) => b.at - a.at);
}
function taskSave(q) {
  const sh = tab('과제', TASKH),
    title = String(q.title || '')
      .slice(0, 80)
      .trim(),
    target = String(q.target || '')
      .slice(0, 200)
      .trim();
  const ps = Array.isArray(q.ps) ? q.ps.filter((x) => Number.isSafeInteger(x) && x >= 0) : [];
  const limit = Number(props18_().m15_ready || 6418);
  if (ps.length > 100 || ps.some((x) => x >= limit)) return { ok: false, err: 'bad_task' };
  if (!title || !target || !ps.length) return { ok: false, err: 'bad_task' };
  const due = /^\d{4}-\d{2}-\d{2}$/.test(String(q.due || '')) ? new Date(q.due + 'T23:59:00') : '';
  const id = Utilities.getUuid();
  const row = [
    id,
    new Date(),
    text6(title),
    "'" + text6(target),
    "'" + ps.join(','),
    due,
    text6(q.memo).slice(0, 300),
    q.room,
  ];
  const r = sh.getLastRow() + 1;
  if (r > sh.getMaxRows()) sh.insertRowsAfter(r - 1, 1);
  const cells = sh.getRange(r, 4, 1, 2);
  cells.setNumberFormat('@');
  sh.getRange(r, 1, 1, row.length).setValues([row]);
  SpreadsheetApp.flush();
  const [storedTarget, storedQuestions] = cells.getValues()[0];
  const saved = taskQuestions_(storedQuestions);
  if (
    taskText_(storedTarget) !== text6(target) ||
    saved.length !== ps.length ||
    saved.some((p, i) => p !== ps[i])
  ) {
    // Never leave a failed assignment visible or remove another writer's row.
    if (sh.getRange(r, 1).getValue() === id) sh.getRange(r, 1, 1, row.length).clearContent();
    return { ok: false, err: 'save_failed' };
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
  // As text: a plain cell turns 1-3 into a date.
  sh.getRange(i + 1, C.share + 1).setNumberFormat('@').setValue(to.slice(0, 40));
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

// One study file per student. The revision tells whether another device saved after this read.
const studyName_=u=>Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,'study-v5:'+u.sub));
const studyRevision_=hash=>CacheService.getScriptCache().get('study5:'+hash)||'';
function openStudy_(u) {
  const hash=studyName_(u),revision=studyRevision_(hash),folderId=props().getProperty('STUDY_V5');
  if(!folderId)return {hash};
  const folder=DriveApp.getFolderById(folderId),files=folder.getFilesByName(hash+'.json');
  const file=files.hasNext()?files.next():null;
  return {hash,revision,folder,file,extra:files.hasNext(),doc:file?JSON.parse(file.getBlob().getDataAsString('UTF-8')):null};
}
function syncStudy_(u,q) {
  const profile=schoolKey_(q.stu);
  if (!profile || !u.sub) return {ok:false,err:'profile_required'};
  if (!syncRows_(q.delta)) return {ok:false,err:'bad_progress'};
  const early=request18_?.study;
  const study=early?.file&&early.revision===studyRevision_(early.hash)?early:openStudy_(u);
  const {hash,file}=study,readOnly=readSync23_(q);
  if(!file&&readOnly)return {ok:true,init23:true};
  const doc=study.doc||{profile:profile,events:{},owner:hash};
  if (doc.owner!==hash || study.extra) return {ok:false,err:'storage_error'};
  if (doc.profile!==profile && (!q.previous || schoolKey_(q.previous)!==doc.profile))
    return {ok:false,err:'profile_mismatch'};
  if(readOnly)return {ok:true,v:5,events:doc.events};
  let changed=!file || doc.profile!==profile;
  doc.profile=profile;
  Object.keys(q.delta).forEach(k=>{
    const prev=doc.events[k], item=q.delta[k];
    if (!prev || item[0]>prev[0]) {doc.events[k]=item;changed=true;}
  });
  if (changed) {
    const content=JSON.stringify(doc);
    if (content.length>1800000) return {ok:false,err:'too_big'};
    // Marked before and after, so a read that overlaps this write is never taken as current.
    const mark=()=>CacheService.getScriptCache().put('study5:'+hash,Date.now()+'-'+Math.random(),21600);
    mark();
    if (file) file.setContent(content);
    else {
      const folder=study.folder||DriveApp.createFolder('수학 기출 학습기록 v5');
      if (!study.folder) props().setProperty('STUDY_V5',folder.getId());
      folder.createFile(hash+'.json',content,MimeType.PLAIN_TEXT);
    }
    mark();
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

// Alerts contain references only. Content is read through the existing class permissions.
const AH27=['시각','종류','수업','참조','계정키','대상'];
const DH27=['브라우저','알림 주소','야간 보류','받은 위치','마지막 확인'];
function record27_(res,kind,room,id,sid='',target=''){
 if(!res.ok||!kind)return res;
 try{
  const sh=tab('알림',AH27);
  const n=sh.getLastRow()+1;
  if(n>sh.getMaxRows())sh.insertRowsAfter(n-1,100);
  sh.getRange(n,1,1,6).setValues([[Date.now(),kind,room||'',id||res.id,sid,"'"+target]]);
  SpreadsheetApp.flush();
  props().setProperty('bell27',String(n));
 }catch(e){console.warn('alert queue unavailable')}
 return res
}
function tail27_(rev){
 if(!(rev>1))return [];
 const cache=CacheService.getScriptCache(),key='bell27-'+rev;
 const raw=cache.get(key);if(raw)return JSON.parse(raw);
 const sh=tab('알림',AH27,true);if(!sh)return [];
 const first=Math.max(2,rev-399);
 const list=sh.getRange(first,1,rev-first+1,6).getValues().map(([at,kind,room,id,sid,target],i)=>({n:first+i,at,kind,room,id,sid,target:taskText_(target)})).reverse();
 const json=JSON.stringify(list);
 if(json.length<92000)try{cache.put(key,json,1800)}catch(e){}
 return list
}
function visible27_(e,a){
 if(e.kind==='submit'||e.kind==='again'||e.kind==='ask'){
  const room=a.all.find(r=>r.id===e.room);
  if(!a.teacher)return false;
  if(!room)return !e.room&&a.admin;
  if(room.paused||!a.can(e.room)||mail6(room.email)!==mail6(a.u.email))return false;
  return a.members.some(m=>m.room===e.room&&m.key===e.sid&&m.at&&m.at<=e.at)
 }
 if(a.teacher||e.sid&&e.sid!==a.sid)return false;
 const enrolled=a.members.filter(m=>m.at&&m.at<=e.at&&a.joined(m.room));
 return e.room?enrolled.some(m=>m.room===e.room):enrolled.some(m=>e.sid||hit(e.target,m))
}
function alerts27_(a,q){
 try{
  const p=props18_(),rev=Number(p.bell27)||1,read=JSON.parse(p['seen27:'+a.sid]||'[]');
  const tag=rev+'.'+read.join('.')+'.'+(p.ready27||'');
  if(q.bell27===tag)return {};
  const removed=new Set(),items=[];
  if(rev>1&&a.teacher&&q.act==='access15'){
   a={...a,members:member8().getDataRange().getValues().slice(1).map(([room,key,,,,,,at])=>({room,key,at:Number(at)}))}
  }
  for(const e of tail27_(rev)){
   if(e.kind==='remove'){removed.add(e.id);continue}
   if(removed.has(e.id)||!visible27_(e,a))continue;
   items.push({n:e.n,kind:e.kind,id:e.id,room:e.room,at:e.at,read:read.includes(e.n)});
   if(items.length===30)break
  }
  return {alerts27:{tag,items,publicKey:p.ready27&&p.public27||''}}
 }catch(e){return {}}
}
function mark27_(a,q){
 const key='seen27:'+a.sid,p=props18_(),rev=Number(p.bell27)||1;
 if(!Array.isArray(q.ids)||q.ids.length>30)return deny6();
 const ids=[...new Set([...JSON.parse(p[key]||'[]'),...q.ids.filter(n=>Number.isSafeInteger(n)&&n>1&&n<=rev)])].sort((x,y)=>y-x).slice(0,50);
 props().setProperty(key,JSON.stringify(ids));return {ok:true}
}
function pushOrigin27_(url){
 if(typeof url!=='string'||url.length>1800)return '';
 const m=/^(https:\/\/(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)?push\.apple\.com|(?:[a-z0-9-]+\.)+notify\.windows\.com))\/[a-zA-Z0-9_:.~%/?=&+-]+$/.exec(url);
 return m?m[1]:''
}
function device27_(q){
 const d=request18_?.device;
 if(!d||!ID17_.test(d)||!props18_().ready27)return deny6();
 if(q.endpoint!==''&&!pushOrigin27_(q.endpoint))return deny6();
 const sh=tab('기기알림',DH27),rows=sh.getDataRange().getValues();
 const i=rows.findIndex(r=>r[0]===d);
 if(q.endpoint){
  const j=rows.findIndex(r=>r[1]===q.endpoint);
  if(j>0&&j!==i)sh.getRange(j+1,1,1,5).clearContent();
  const row=[d,q.endpoint,q.quiet!==false,i>0?rows[i][3]:Number(props18_().bell27)||1,Date.now()];
  if(i>0)sh.getRange(i+1,1,1,5).setValues([row]);else sh.appendRow(row);
  props().setProperty('pushWork27','1')
 }else if(i>0)sh.getRange(i+1,1,1,5).clearContent();
 return {ok:true}
}
function bytes27_(b){return Array.from(b,x=>x>127?x-256:x)}
function b6427_(b){return Utilities.base64EncodeWebSafe(bytes27_(b)).replace(/=+$/,'')}
function key27_(p){
 if(!p.private27){
  const seed=Array.from({length:6},()=>Utilities.getUuid()).join('');
  const secret=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,seed);
  const pub=b6427_(curve27_().pub(Uint8Array.from(secret)));
  props().setProperties({private27:b6427_(secret),public27:pub});
  p.private27=b6427_(secret);p.public27=pub
 }
 return Uint8Array.from(Utilities.base64DecodeWebSafe(p.private27+'='))
}
function jwt27_(origin,p){
 const enc=s=>b6427_(Array.from(s,c=>c.charCodeAt(0)));
 const s=enc('{"typ":"JWT","alg":"ES256"}')+'.'+enc(JSON.stringify({aud:origin,exp:Math.floor(Date.now()/1000)+3600,sub:'https://math-1up.github.io/math1up/'}));
 return s+'.'+b6427_(curve27_().sign(key27_(p),Uint8Array.from(s,c=>c.charCodeAt(0))))
}
function due27_(now){
 const tomorrow=Utilities.formatDate(new Date(now+86400000),'Asia/Seoul','yyyy-MM-dd');
 if(props18_().due27===tomorrow)return;
 const upcoming=tasks(null).filter(t=>!t.broken&&t.due===tomorrow);
 if(upcoming.length){
  const grades=logRows(),members=member8().getDataRange().getValues().slice(1),rooms=rooms6().filter(r=>!r.paused);
  const events=[];
  for(const t of upcoming){
   const visited=new Set();
   for(const [room,sid,email,g,c,n,name,at] of members){
    if(!at||!sid||visited.has(sid)||!rooms.some(r=>r.id===room)||(t.room?t.room!==room:!hit(t.target,{g,c})))continue;
    visited.add(sid);
    const done=new Set(grades.filter(d=>d[10]===sid&&(!t.room||d[11]>=Number(at))).map(d=>d[6]));
    if(t.ps.some(i=>!done.has(i)))events.push([now,'due',t.room,t.id,sid,''])
   }
  }
  if(events.length){
   const lock=LockService.getScriptLock();if(!lock.tryLock(2000))return;
   try{
    const sh=tab('알림',AH27),r=sh.getLastRow()+1;
    if(r+events.length-1>sh.getMaxRows())sh.insertRowsAfter(sh.getMaxRows(),events.length);
    sh.getRange(r,1,events.length,6).setValues(events);SpreadsheetApp.flush();
    props().setProperty('bell27',String(r+events.length-1))
   }finally{lock.releaseLock()}
  }
 }
 props().setProperty('due27',tomorrow)
}
// Install one time-driven trigger for this function; no student request sends a push.
function deliverAlerts27(){
 const running=LockService.getUserLock();if(!running.tryLock(50))return;
 request18_={};
 try{
  const now=Date.now(),hour=(new Date(now).getUTCHours()+9)%24,pr=props();
  if(hour>=16&&hour<22&&pr.getProperty('due27')!==Utilities.formatDate(new Date(now+86400000),'Asia/Seoul','yyyy-MM-dd'))due27_(now);
  if(!pr.getProperty('ready27')){
   const conf=props18_();jwt27_('https://fcm.googleapis.com',conf);
   pr.setProperty('ready27','1')
  }
  if(!pr.getProperty('pushWork27'))return;
  const rev=Number(pr.getProperty('bell27'))||1;
  if(rev<=Number(pr.getProperty('sent27')||1))return;
  const wait=pr.getProperty('wait27');
  if(wait===String(rev)&&(hour>=22||hour<8))return;
  const sh=tab('기기알림',DH27,true);if(!sh)return;
  const rows=sh.getDataRange().getValues(),list=tail27_(rev),p=props18_();
  const rooms=rooms6(),members=member8().getDataRange().getValues().slice(1).map(([room,key,email,g,c,n,name,at])=>({room,key,g,c,at:Number(at)}));
  const removed=new Set(list.filter(e=>e.kind==='remove').map(e=>e.id));
  const tokens={},requests=[],batch=[],updates=[];
  let pending=false,onlyNight=true;
  for(let i=1;i<rows.length;i++){
   const [device,url,quiet,last]=rows[i];
   if(!device||last>=rev)continue;
   const raw=p['device17:'+device],origin=pushOrigin27_(url);
   if(!raw||!origin){updates.push([i,true]);continue}
   const u=JSON.parse(raw),sid=sid6(u),email=mail6(u.email),admin=u.trusted&&TEACHER_EMAILS.some(x=>mail6(x)===email);
   const can=id=>rooms.some(r=>r.id===id&&!r.paused&&r.email===email&&u.trusted);
   const a={u,sid,admin,teacher:admin||rooms.some(r=>can(r.id)),all:rooms,can,members:admin||rooms.some(r=>can(r.id))?members:members.filter(m=>m.key===sid),joined:id=>rooms.some(r=>r.id===id&&!r.paused)};
   const read=JSON.parse(p['seen27:'+sid]||'[]');
   if(!list.some(e=>e.n>last&&now-e.at<86400000&&e.kind!=='remove'&&!removed.has(e.id)&&!read.includes(e.n)&&visible27_(e,a))){updates.push([i,false]);continue}
   if(quiet&&(hour>=22||hour<8)){pending=true;continue}
   if(batch.length>=80){onlyNight=false;pending=true;continue}
   const token=tokens[origin]||(tokens[origin]=jwt27_(origin,p));
   batch.push(i);requests.push({url,method:'post',followRedirects:false,muteHttpExceptions:true,headers:{TTL:'1800',Urgency:'normal',Authorization:'vapid t='+token+', k='+p.public27}})
  }
  if(batch.length)UrlFetchApp.fetchAll(requests).forEach((res,j)=>{
   const code=res.getResponseCode();
   if(code===404||code===410)updates.push([batch[j],true]);
   else if(code>=200&&code<300)updates.push([batch[j],false]);
   else {pending=true;onlyNight=false;console.warn('Web Push HTTP '+code)}
  });
  const lock=LockService.getScriptLock();if(!lock.tryLock(1000))return;
  try{
   const fresh=sh.getDataRange().getValues();
   for(const [i,clear] of updates){
    if(!fresh[i]||fresh[i][0]!==rows[i][0]||fresh[i][1]!==rows[i][1]||fresh[i][4]!==rows[i][4])continue;
    if(clear)sh.getRange(i+1,1,1,5).clearContent();else sh.getRange(i+1,4).setValue(rev)
   }
   SpreadsheetApp.flush();if(!pending)pr.setProperty('sent27',String(rev));else if(onlyNight)pr.setProperty('wait27',String(rev))
  }finally{lock.releaseLock()}
 }finally{request18_=null;running.releaseLock()}
}

/* @noble/curves 1.9.7 and @noble/hashes, bundled only for VAPID ES256.
The MIT License (MIT)

Copyright (c) 2022 Paul Miller (https://paulmillr.com)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the “Software”), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.*/
function curve27_(){
var Vapid27=(()=>{var te=Object.defineProperty;var yn=Object.getOwnPropertyDescriptor;var Bn=Object.getOwnPropertyNames;var En=Object.prototype.hasOwnProperty;var vn=(t,e)=>{for(var r in e)te(t,r,{get:e[r],enumerable:!0})},Sn=(t,e,r,n)=>{if(e&&typeof e=="object"||typeof e=="function")for(let o of Bn(e))!En.call(t,o)&&o!==r&&te(t,o,{get:()=>e[o],enumerable:!(n=yn(e,o))||n.enumerable});return t};var An=t=>Sn(te({},"__esModule",{value:!0}),t);var er={};vn(er,{pub:()=>Fn,sign:()=>tr});var xt=typeof globalThis=="object"&&"crypto"in globalThis?globalThis.crypto:void 0;function pt(t){return t instanceof Uint8Array||ArrayBuffer.isView(t)&&t.constructor.name==="Uint8Array"}function It(t){if(!Number.isSafeInteger(t)||t<0)throw new Error("positive integer expected, got "+t)}function z(t,...e){if(!pt(t))throw new Error("Uint8Array expected");if(e.length>0&&!e.includes(t.length))throw new Error("Uint8Array expected of length "+e+", got length="+t.length)}function Dt(t){if(typeof t!="function"||typeof t.create!="function")throw new Error("Hash should be wrapped by utils.createHasher");It(t.outputLen),It(t.blockLen)}function vt(t,e=!0){if(t.destroyed)throw new Error("Hash instance has been destroyed");if(e&&t.finished)throw new Error("Hash#digest() has already been called")}function Ae(t,e){z(t);let r=e.outputLen;if(t.length<r)throw new Error("digestInto() expects output buffer of length at least "+r)}function rt(...t){for(let e=0;e<t.length;e++)t[e].fill(0)}function Zt(t){return new DataView(t.buffer,t.byteOffset,t.byteLength)}function P(t,e){return t<<32-e|t>>>e}var _e=typeof Uint8Array.from([]).toHex=="function"&&typeof Uint8Array.fromHex=="function",_n=Array.from({length:256},(t,e)=>e.toString(16).padStart(2,"0"));function ot(t){if(z(t),_e)return t.toHex();let e="";for(let r=0;r<t.length;r++)e+=_n[t[r]];return e}var nt={_0:48,_9:57,A:65,F:70,a:97,f:102};function Se(t){if(t>=nt._0&&t<=nt._9)return t-nt._0;if(t>=nt.A&&t<=nt.F)return t-(nt.A-10);if(t>=nt.a&&t<=nt.f)return t-(nt.a-10)}function gt(t){if(typeof t!="string")throw new Error("hex string expected, got "+typeof t);if(_e)return Uint8Array.fromHex(t);let e=t.length,r=e/2;if(e%2)throw new Error("hex string expected, got unpadded hex of length "+e);let n=new Uint8Array(r);for(let o=0,s=0;o<r;o++,s+=2){let i=Se(t.charCodeAt(s)),f=Se(t.charCodeAt(s+1));if(i===void 0||f===void 0){let a=t[s]+t[s+1];throw new Error('hex string expected, got non-hex character "'+a+'" at index '+s)}n[o]=i*16+f}return n}function He(t){if(typeof t!="string")throw new Error("string expected");return new Uint8Array(new TextEncoder().encode(t))}function Ot(t){return typeof t=="string"&&(t=He(t)),z(t),t}function $(...t){let e=0;for(let n=0;n<t.length;n++){let o=t[n];z(o),e+=o.length}let r=new Uint8Array(e);for(let n=0,o=0;n<t.length;n++){let s=t[n];r.set(s,o),o+=s.length}return r}var Et=class{};function kt(t){let e=n=>t().update(Ot(n)).digest(),r=t();return e.outputLen=r.outputLen,e.blockLen=r.blockLen,e.create=()=>t(),e}function Mt(t=32){if(xt&&typeof xt.getRandomValues=="function")return xt.getRandomValues(new Uint8Array(t));if(xt&&typeof xt.randomBytes=="function")return Uint8Array.from(xt.randomBytes(t));throw new Error("crypto.getRandomValues must be defined")}var re=BigInt(0),ne=BigInt(1);function Ut(t,e=""){if(typeof t!="boolean"){let r=e&&`"${e}"`;throw new Error(r+"expected boolean, got type="+typeof t)}return t}function at(t,e,r=""){let n=pt(t),o=t?.length,s=e!==void 0;if(!n||s&&o!==e){let i=r&&`"${r}" `,f=s?` of length ${e}`:"",a=n?`length=${o}`:`type=${typeof t}`;throw new Error(i+"expected Uint8Array"+f+", got "+a)}return t}function Lt(t){let e=t.toString(16);return e.length&1?"0"+e:e}function Ie(t){if(typeof t!="string")throw new Error("hex string expected, got "+typeof t);return t===""?re:BigInt("0x"+t)}function St(t){return Ie(ot(t))}function oe(t){return z(t),Ie(ot(Uint8Array.from(t).reverse()))}function jt(t,e){return gt(t.toString(16).padStart(e*2,"0"))}function se(t,e){return jt(t,e).reverse()}function M(t,e,r){let n;if(typeof e=="string")try{n=gt(e)}catch(s){throw new Error(t+" must be hex string or Uint8Array, cause: "+s)}else if(pt(e))n=Uint8Array.from(e);else throw new Error(t+" must be hex string or Uint8Array");let o=n.length;if(typeof r=="number"&&o!==r)throw new Error(t+" of length "+r+" expected, got "+o);return n}var ee=t=>typeof t=="bigint"&&re<=t;function Oe(t,e,r){return ee(t)&&ee(e)&&ee(r)&&e<=t&&t<r}function Ue(t,e,r,n){if(!Oe(e,r,n))throw new Error("expected valid "+t+": "+r+" <= n < "+n+", got "+e)}function Gt(t){let e;for(e=0;t>re;t>>=ne,e+=1);return e}var ut=t=>(ne<<BigInt(t))-ne;function Le(t,e,r){if(typeof t!="number"||t<2)throw new Error("hashLen must be a number");if(typeof e!="number"||e<2)throw new Error("qByteLen must be a number");if(typeof r!="function")throw new Error("hmacFn must be a function");let n=l=>new Uint8Array(l),o=l=>Uint8Array.of(l),s=n(t),i=n(t),f=0,a=()=>{s.fill(1),i.fill(0),f=0},b=(...l)=>r(i,s,...l),g=(l=n(0))=>{i=b(o(0),l),s=b(),l.length!==0&&(i=b(o(1),l),s=b())},x=()=>{if(f++>=1e3)throw new Error("drbg: tried 1000 values");let l=0,m=[];for(;l<e;){s=b();let y=s.slice();m.push(y),l+=s.length}return $(...m)};return(l,m)=>{a(),g(l);let y;for(;!(y=m(x()));)g();return a(),y}}function Rt(t,e,r={}){if(!t||typeof t!="object")throw new Error("expected valid options object");function n(o,s,i){let f=t[o];if(i&&f===void 0)return;let a=typeof f;if(a!==s||f===null)throw new Error(`param "${o}" is invalid: expected ${s}, got ${a}`)}Object.entries(e).forEach(([o,s])=>n(o,s,!1)),Object.entries(r).forEach(([o,s])=>n(o,s,!0))}function ie(t){let e=new WeakMap;return(r,...n)=>{let o=e.get(r);if(o!==void 0)return o;let s=t(r,...n);return e.set(r,s),s}}var W=BigInt(0),j=BigInt(1),mt=BigInt(2),qe=BigInt(3),Ne=BigInt(4),Ce=BigInt(5),Hn=BigInt(7),Ve=BigInt(8),In=BigInt(9),De=BigInt(16);function Q(t,e){let r=t%e;return r>=W?r:e+r}function Re(t,e){if(t===W)throw new Error("invert: expected non-zero number");if(e<=W)throw new Error("invert: expected positive modulus, got "+e);let r=Q(t,e),n=e,o=W,s=j,i=j,f=W;for(;r!==W;){let b=n/r,g=n%r,x=o-i*b,c=s-f*b;n=r,r=g,o=i,s=f,i=x,f=c}if(n!==j)throw new Error("invert: does not exist");return Q(o,e)}function fe(t,e,r){if(!t.eql(t.sqr(e),r))throw new Error("Cannot find square root")}function Ze(t,e){let r=(t.ORDER+j)/Ne,n=t.pow(e,r);return fe(t,n,e),n}function On(t,e){let r=(t.ORDER-Ce)/Ve,n=t.mul(e,mt),o=t.pow(n,r),s=t.mul(e,o),i=t.mul(t.mul(s,mt),o),f=t.mul(s,t.sub(i,t.ONE));return fe(t,f,e),f}function Un(t){let e=J(t),r=ke(t),n=r(e,e.neg(e.ONE)),o=r(e,n),s=r(e,e.neg(n)),i=(t+Hn)/De;return(f,a)=>{let b=f.pow(a,i),g=f.mul(b,n),x=f.mul(b,o),c=f.mul(b,s),l=f.eql(f.sqr(g),a),m=f.eql(f.sqr(x),a);b=f.cmov(b,g,l),g=f.cmov(c,x,m);let y=f.eql(f.sqr(g),a),I=f.cmov(b,g,y);return fe(f,I,a),I}}function ke(t){if(t<qe)throw new Error("sqrt is not defined for small field");let e=t-j,r=0;for(;e%mt===W;)e/=mt,r++;let n=mt,o=J(t);for(;Te(o,n)===1;)if(n++>1e3)throw new Error("Cannot find square root: probably non-prime P");if(r===1)return Ze;let s=o.pow(n,e),i=(e+j)/mt;return function(a,b){if(a.is0(b))return b;if(Te(a,b)!==1)throw new Error("Cannot find square root");let g=r,x=a.mul(a.ONE,s),c=a.pow(b,e),l=a.pow(b,i);for(;!a.eql(c,a.ONE);){if(a.is0(c))return a.ZERO;let m=1,y=a.sqr(c);for(;!a.eql(y,a.ONE);)if(m++,y=a.sqr(y),m===g)throw new Error("Cannot find square root");let I=j<<BigInt(g-m-1),R=a.pow(x,I);g=m,x=a.sqr(R),c=a.mul(c,x),l=a.mul(l,R)}return l}}function Ln(t){return t%Ne===qe?Ze:t%Ve===Ce?On:t%De===In?Un(t):ke(t)}var Rn=["create","isValid","is0","neg","inv","sqrt","sqr","eql","add","sub","mul","pow","div","addN","subN","mulN","sqrN"];function ce(t){let e={ORDER:"bigint",MASK:"bigint",BYTES:"number",BITS:"number"},r=Rn.reduce((n,o)=>(n[o]="function",n),e);return Rt(t,r),t}function Tn(t,e,r){if(r<W)throw new Error("invalid exponent, negatives unsupported");if(r===W)return t.ONE;if(r===j)return e;let n=t.ONE,o=e;for(;r>W;)r&j&&(n=t.mul(n,o)),o=t.sqr(o),r>>=j;return n}function Kt(t,e,r=!1){let n=new Array(e.length).fill(r?t.ZERO:void 0),o=e.reduce((i,f,a)=>t.is0(f)?i:(n[a]=i,t.mul(i,f)),t.ONE),s=t.inv(o);return e.reduceRight((i,f,a)=>t.is0(f)?i:(n[a]=t.mul(i,n[a]),t.mul(i,f)),s),n}function Te(t,e){let r=(t.ORDER-j)/mt,n=t.pow(e,r),o=t.eql(n,t.ONE),s=t.eql(n,t.ZERO),i=t.eql(n,t.neg(t.ONE));if(!o&&!s&&!i)throw new Error("invalid Legendre symbol result");return o?1:s?0:-1}function Yt(t,e){e!==void 0&&It(e);let r=e!==void 0?e:t.toString(2).length,n=Math.ceil(r/8);return{nBitLength:r,nByteLength:n}}function J(t,e,r=!1,n={}){if(t<=W)throw new Error("invalid field: expected ORDER > 0, got "+t);let o,s,i=!1,f;if(typeof e=="object"&&e!=null){if(n.sqrt||r)throw new Error("cannot specify opts in two arguments");let c=e;c.BITS&&(o=c.BITS),c.sqrt&&(s=c.sqrt),typeof c.isLE=="boolean"&&(r=c.isLE),typeof c.modFromBytes=="boolean"&&(i=c.modFromBytes),f=c.allowedLengths}else typeof e=="number"&&(o=e),n.sqrt&&(s=n.sqrt);let{nBitLength:a,nByteLength:b}=Yt(t,o);if(b>2048)throw new Error("invalid field: expected ORDER of <= 2048 bytes");let g,x=Object.freeze({ORDER:t,isLE:r,BITS:a,BYTES:b,MASK:ut(a),ZERO:W,ONE:j,allowedLengths:f,create:c=>Q(c,t),isValid:c=>{if(typeof c!="bigint")throw new Error("invalid field element: expected bigint, got "+typeof c);return W<=c&&c<t},is0:c=>c===W,isValidNot0:c=>!x.is0(c)&&x.isValid(c),isOdd:c=>(c&j)===j,neg:c=>Q(-c,t),eql:(c,l)=>c===l,sqr:c=>Q(c*c,t),add:(c,l)=>Q(c+l,t),sub:(c,l)=>Q(c-l,t),mul:(c,l)=>Q(c*l,t),pow:(c,l)=>Tn(x,c,l),div:(c,l)=>Q(c*Re(l,t),t),sqrN:c=>c*c,addN:(c,l)=>c+l,subN:(c,l)=>c-l,mulN:(c,l)=>c*l,inv:c=>Re(c,t),sqrt:s||(c=>(g||(g=Ln(t)),g(x,c))),toBytes:c=>r?se(c,b):jt(c,b),fromBytes:(c,l=!0)=>{if(f){if(!f.includes(c.length)||c.length>b)throw new Error("Field.fromBytes: expected "+f+" bytes, got "+c.length);let y=new Uint8Array(b);y.set(c,r?0:y.length-c.length),c=y}if(c.length!==b)throw new Error("Field.fromBytes: expected "+b+" bytes, got "+c.length);let m=r?oe(c):St(c);if(i&&(m=Q(m,t)),!l&&!x.isValid(m))throw new Error("invalid field element: outside of range 0..ORDER");return m},invertBatch:c=>Kt(x,c),cmov:(c,l,m)=>m?l:c});return Object.freeze(x)}function Me(t){if(typeof t!="bigint")throw new Error("field order must be bigint");let e=t.toString(2).length;return Math.ceil(e/8)}function ae(t){let e=Me(t);return e+Math.ceil(e/2)}function je(t,e,r=!1){let n=t.length,o=Me(e),s=ae(e);if(n<16||n<s||n>1024)throw new Error("expected "+s+"-1024 bytes of input, got "+n);let i=r?oe(t):St(t),f=Q(i,e-j)+j;return r?se(f,o):jt(f,o)}function qn(t,e,r,n){if(typeof t.setBigUint64=="function")return t.setBigUint64(e,r,n);let o=BigInt(32),s=BigInt(4294967295),i=Number(r>>o&s),f=Number(r&s),a=n?4:0,b=n?0:4;t.setUint32(e+a,i,n),t.setUint32(e+b,f,n)}function Ge(t,e,r){return t&e^~t&r}function Ke(t,e,r){return t&e^t&r^e&r}var Tt=class extends Et{constructor(e,r,n,o){super(),this.finished=!1,this.length=0,this.pos=0,this.destroyed=!1,this.blockLen=e,this.outputLen=r,this.padOffset=n,this.isLE=o,this.buffer=new Uint8Array(e),this.view=Zt(this.buffer)}update(e){vt(this),e=Ot(e),z(e);let{view:r,buffer:n,blockLen:o}=this,s=e.length;for(let i=0;i<s;){let f=Math.min(o-this.pos,s-i);if(f===o){let a=Zt(e);for(;o<=s-i;i+=o)this.process(a,i);continue}n.set(e.subarray(i,i+f),this.pos),this.pos+=f,i+=f,this.pos===o&&(this.process(r,0),this.pos=0)}return this.length+=e.length,this.roundClean(),this}digestInto(e){vt(this),Ae(e,this),this.finished=!0;let{buffer:r,view:n,blockLen:o,isLE:s}=this,{pos:i}=this;r[i++]=128,rt(this.buffer.subarray(i)),this.padOffset>o-i&&(this.process(n,0),i=0);for(let x=i;x<o;x++)r[x]=0;qn(n,o-8,BigInt(this.length*8),s),this.process(n,0);let f=Zt(e),a=this.outputLen;if(a%4)throw new Error("_sha2: outputLen should be aligned to 32bit");let b=a/4,g=this.get();if(b>g.length)throw new Error("_sha2: outputLen bigger than state");for(let x=0;x<b;x++)f.setUint32(4*x,g[x],s)}digest(){let{buffer:e,outputLen:r}=this;this.digestInto(e);let n=e.slice(0,r);return this.destroy(),n}_cloneInto(e){e||(e=new this.constructor),e.set(...this.get());let{blockLen:r,buffer:n,length:o,finished:s,destroyed:i,pos:f}=this;return e.destroyed=i,e.finished=s,e.length=o,e.pos=f,o%r&&e.buffer.set(n),e}clone(){return this._cloneInto()}},st=Uint32Array.from([1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225]);var V=Uint32Array.from([3418070365,3238371032,1654270250,914150663,2438529370,812702999,355462360,4144912697,1731405415,4290775857,2394180231,1750603025,3675008525,1694076839,1203062813,3204075428]),D=Uint32Array.from([1779033703,4089235720,3144134277,2227873595,1013904242,4271175723,2773480762,1595750129,1359893119,2917565137,2600822924,725511199,528734635,4215389547,1541459225,327033209]);var Wt=BigInt(4294967295),Ye=BigInt(32);function Nn(t,e=!1){return e?{h:Number(t&Wt),l:Number(t>>Ye&Wt)}:{h:Number(t>>Ye&Wt)|0,l:Number(t&Wt)|0}}function We(t,e=!1){let r=t.length,n=new Uint32Array(r),o=new Uint32Array(r);for(let s=0;s<r;s++){let{h:i,l:f}=Nn(t[s],e);[n[s],o[s]]=[i,f]}return[n,o]}var ue=(t,e,r)=>t>>>r,le=(t,e,r)=>t<<32-r|e>>>r,wt=(t,e,r)=>t>>>r|e<<32-r,yt=(t,e,r)=>t<<32-r|e>>>r,qt=(t,e,r)=>t<<64-r|e>>>r-32,Nt=(t,e,r)=>t>>>r-32|e<<64-r;function F(t,e,r,n){let o=(e>>>0)+(n>>>0);return{h:t+r+(o/2**32|0)|0,l:o|0}}var Xe=(t,e,r)=>(t>>>0)+(e>>>0)+(r>>>0),ze=(t,e,r,n)=>e+r+n+(t/2**32|0)|0,Pe=(t,e,r,n)=>(t>>>0)+(e>>>0)+(r>>>0)+(n>>>0),$e=(t,e,r,n,o)=>e+r+n+o+(t/2**32|0)|0,Qe=(t,e,r,n,o)=>(t>>>0)+(e>>>0)+(r>>>0)+(n>>>0)+(o>>>0),Je=(t,e,r,n,o,s)=>e+r+n+o+s+(t/2**32|0)|0;var Vn=Uint32Array.from([1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298]),lt=new Uint32Array(64),de=class extends Tt{constructor(e=32){super(64,e,8,!1),this.A=st[0]|0,this.B=st[1]|0,this.C=st[2]|0,this.D=st[3]|0,this.E=st[4]|0,this.F=st[5]|0,this.G=st[6]|0,this.H=st[7]|0}get(){let{A:e,B:r,C:n,D:o,E:s,F:i,G:f,H:a}=this;return[e,r,n,o,s,i,f,a]}set(e,r,n,o,s,i,f,a){this.A=e|0,this.B=r|0,this.C=n|0,this.D=o|0,this.E=s|0,this.F=i|0,this.G=f|0,this.H=a|0}process(e,r){for(let x=0;x<16;x++,r+=4)lt[x]=e.getUint32(r,!1);for(let x=16;x<64;x++){let c=lt[x-15],l=lt[x-2],m=P(c,7)^P(c,18)^c>>>3,y=P(l,17)^P(l,19)^l>>>10;lt[x]=y+lt[x-7]+m+lt[x-16]|0}let{A:n,B:o,C:s,D:i,E:f,F:a,G:b,H:g}=this;for(let x=0;x<64;x++){let c=P(f,6)^P(f,11)^P(f,25),l=g+c+Ge(f,a,b)+Vn[x]+lt[x]|0,y=(P(n,2)^P(n,13)^P(n,22))+Ke(n,o,s)|0;g=b,b=a,a=f,f=i+l|0,i=s,s=o,o=n,n=l+y|0}n=n+this.A|0,o=o+this.B|0,s=s+this.C|0,i=i+this.D|0,f=f+this.E|0,a=a+this.F|0,b=b+this.G|0,g=g+this.H|0,this.set(n,o,s,i,f,a,b,g)}roundClean(){rt(lt)}destroy(){this.set(0,0,0,0,0,0,0,0),rt(this.buffer)}};var Fe=We(["0x428a2f98d728ae22","0x7137449123ef65cd","0xb5c0fbcfec4d3b2f","0xe9b5dba58189dbbc","0x3956c25bf348b538","0x59f111f1b605d019","0x923f82a4af194f9b","0xab1c5ed5da6d8118","0xd807aa98a3030242","0x12835b0145706fbe","0x243185be4ee4b28c","0x550c7dc3d5ffb4e2","0x72be5d74f27b896f","0x80deb1fe3b1696b1","0x9bdc06a725c71235","0xc19bf174cf692694","0xe49b69c19ef14ad2","0xefbe4786384f25e3","0x0fc19dc68b8cd5b5","0x240ca1cc77ac9c65","0x2de92c6f592b0275","0x4a7484aa6ea6e483","0x5cb0a9dcbd41fbd4","0x76f988da831153b5","0x983e5152ee66dfab","0xa831c66d2db43210","0xb00327c898fb213f","0xbf597fc7beef0ee4","0xc6e00bf33da88fc2","0xd5a79147930aa725","0x06ca6351e003826f","0x142929670a0e6e70","0x27b70a8546d22ffc","0x2e1b21385c26c926","0x4d2c6dfc5ac42aed","0x53380d139d95b3df","0x650a73548baf63de","0x766a0abb3c77b2a8","0x81c2c92e47edaee6","0x92722c851482353b","0xa2bfe8a14cf10364","0xa81a664bbc423001","0xc24b8b70d0f89791","0xc76c51a30654be30","0xd192e819d6ef5218","0xd69906245565a910","0xf40e35855771202a","0x106aa07032bbd1b8","0x19a4c116b8d2d0c8","0x1e376c085141ab53","0x2748774cdf8eeb99","0x34b0bcb5e19b48a8","0x391c0cb3c5c95a63","0x4ed8aa4ae3418acb","0x5b9cca4f7763e373","0x682e6ff3d6b2b8a3","0x748f82ee5defb2fc","0x78a5636f43172f60","0x84c87814a1f0ab72","0x8cc702081a6439ec","0x90befffa23631e28","0xa4506cebde82bde9","0xbef9a3f7b2c67915","0xc67178f2e372532b","0xca273eceea26619c","0xd186b8c721c0c207","0xeada7dd6cde0eb1e","0xf57d4f7fee6ed178","0x06f067aa72176fba","0x0a637dc5a2c898a6","0x113f9804bef90dae","0x1b710b35131c471b","0x28db77f523047d84","0x32caab7b40c72493","0x3c9ebe0a15c9bebc","0x431d67c49c100d4c","0x4cc5d4becb3e42b6","0x597f299cfc657e2a","0x5fcb6fab3ad6faec","0x6c44198c4a475817"].map(t=>BigInt(t))),Dn=Fe[0],Zn=Fe[1],dt=new Uint32Array(80),ht=new Uint32Array(80),Xt=class extends Tt{constructor(e=64){super(128,e,16,!1),this.Ah=D[0]|0,this.Al=D[1]|0,this.Bh=D[2]|0,this.Bl=D[3]|0,this.Ch=D[4]|0,this.Cl=D[5]|0,this.Dh=D[6]|0,this.Dl=D[7]|0,this.Eh=D[8]|0,this.El=D[9]|0,this.Fh=D[10]|0,this.Fl=D[11]|0,this.Gh=D[12]|0,this.Gl=D[13]|0,this.Hh=D[14]|0,this.Hl=D[15]|0}get(){let{Ah:e,Al:r,Bh:n,Bl:o,Ch:s,Cl:i,Dh:f,Dl:a,Eh:b,El:g,Fh:x,Fl:c,Gh:l,Gl:m,Hh:y,Hl:I}=this;return[e,r,n,o,s,i,f,a,b,g,x,c,l,m,y,I]}set(e,r,n,o,s,i,f,a,b,g,x,c,l,m,y,I){this.Ah=e|0,this.Al=r|0,this.Bh=n|0,this.Bl=o|0,this.Ch=s|0,this.Cl=i|0,this.Dh=f|0,this.Dl=a|0,this.Eh=b|0,this.El=g|0,this.Fh=x|0,this.Fl=c|0,this.Gh=l|0,this.Gl=m|0,this.Hh=y|0,this.Hl=I|0}process(e,r){for(let A=0;A<16;A++,r+=4)dt[A]=e.getUint32(r),ht[A]=e.getUint32(r+=4);for(let A=16;A<80;A++){let K=dt[A-15]|0,G=ht[A-15]|0,bt=wt(K,G,1)^wt(K,G,8)^ue(K,G,7),ct=yt(K,G,1)^yt(K,G,8)^le(K,G,7),Z=dt[A-2]|0,_=ht[A-2]|0,et=wt(Z,_,19)^qt(Z,_,61)^ue(Z,_,6),X=yt(Z,_,19)^Nt(Z,_,61)^le(Z,_,6),O=Pe(ct,X,ht[A-7],ht[A-16]),h=$e(O,bt,et,dt[A-7],dt[A-16]);dt[A]=h|0,ht[A]=O|0}let{Ah:n,Al:o,Bh:s,Bl:i,Ch:f,Cl:a,Dh:b,Dl:g,Eh:x,El:c,Fh:l,Fl:m,Gh:y,Gl:I,Hh:R,Hl:tt}=this;for(let A=0;A<80;A++){let K=wt(x,c,14)^wt(x,c,18)^qt(x,c,41),G=yt(x,c,14)^yt(x,c,18)^Nt(x,c,41),bt=x&l^~x&y,ct=c&m^~c&I,Z=Qe(tt,G,ct,Zn[A],ht[A]),_=Je(Z,R,K,bt,Dn[A],dt[A]),et=Z|0,X=wt(n,o,28)^qt(n,o,34)^qt(n,o,39),O=yt(n,o,28)^Nt(n,o,34)^Nt(n,o,39),h=n&s^n&f^s&f,d=o&i^o&a^i&a;R=y|0,tt=I|0,y=l|0,I=m|0,l=x|0,m=c|0,{h:x,l:c}=F(b|0,g|0,_|0,et|0),b=f|0,g=a|0,f=s|0,a=i|0,s=n|0,i=o|0;let u=Xe(et,O,d);n=ze(u,_,X,h),o=u|0}({h:n,l:o}=F(this.Ah|0,this.Al|0,n|0,o|0)),{h:s,l:i}=F(this.Bh|0,this.Bl|0,s|0,i|0),{h:f,l:a}=F(this.Ch|0,this.Cl|0,f|0,a|0),{h:b,l:g}=F(this.Dh|0,this.Dl|0,b|0,g|0),{h:x,l:c}=F(this.Eh|0,this.El|0,x|0,c|0),{h:l,l:m}=F(this.Fh|0,this.Fl|0,l|0,m|0),{h:y,l:I}=F(this.Gh|0,this.Gl|0,y|0,I|0),{h:R,l:tt}=F(this.Hh|0,this.Hl|0,R|0,tt|0),this.set(n,o,s,i,f,a,b,g,x,c,l,m,y,I,R,tt)}roundClean(){rt(dt,ht)}destroy(){rt(this.buffer),this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0)}},he=class extends Xt{constructor(){super(48),this.Ah=V[0]|0,this.Al=V[1]|0,this.Bh=V[2]|0,this.Bl=V[3]|0,this.Ch=V[4]|0,this.Cl=V[5]|0,this.Dh=V[6]|0,this.Dl=V[7]|0,this.Eh=V[8]|0,this.El=V[9]|0,this.Fh=V[10]|0,this.Fl=V[11]|0,this.Gh=V[12]|0,this.Gl=V[13]|0,this.Hh=V[14]|0,this.Hl=V[15]|0}};var zt=kt(()=>new de);var tn=kt(()=>new Xt),en=kt(()=>new he);var Pt=class extends Et{constructor(e,r){super(),this.finished=!1,this.destroyed=!1,Dt(e);let n=Ot(r);if(this.iHash=e.create(),typeof this.iHash.update!="function")throw new Error("Expected instance of class which extends utils.Hash");this.blockLen=this.iHash.blockLen,this.outputLen=this.iHash.outputLen;let o=this.blockLen,s=new Uint8Array(o);s.set(n.length>o?e.create().update(n).digest():n);for(let i=0;i<s.length;i++)s[i]^=54;this.iHash.update(s),this.oHash=e.create();for(let i=0;i<s.length;i++)s[i]^=106;this.oHash.update(s),rt(s)}update(e){return vt(this),this.iHash.update(e),this}digestInto(e){vt(this),z(e,this.outputLen),this.finished=!0,this.iHash.digestInto(e),this.oHash.update(e),this.oHash.digestInto(e),this.destroy()}digest(){let e=new Uint8Array(this.oHash.outputLen);return this.digestInto(e),e}_cloneInto(e){e||(e=Object.create(Object.getPrototypeOf(this),{}));let{oHash:r,iHash:n,finished:o,destroyed:s,blockLen:i,outputLen:f}=this;return e=e,e.finished=o,e.destroyed=s,e.blockLen=i,e.outputLen=f,e.oHash=r._cloneInto(e.oHash),e.iHash=n._cloneInto(e.iHash),e}clone(){return this._cloneInto()}destroy(){this.destroyed=!0,this.oHash.destroy(),this.iHash.destroy()}},be=(t,e,r)=>new Pt(t,e).update(r).digest();be.create=(t,e)=>new Pt(t,e);var At=BigInt(0),Bt=BigInt(1);function Ct(t,e){let r=e.negate();return t?r:e}function Qt(t,e){let r=Kt(t.Fp,e.map(n=>n.Z));return e.map((n,o)=>t.fromAffine(n.toAffine(r[o])))}function sn(t,e){if(!Number.isSafeInteger(t)||t<=0||t>e)throw new Error("invalid window size, expected [1.."+e+"], got W="+t)}function xe(t,e){sn(t,e);let r=Math.ceil(e/t)+1,n=2**(t-1),o=2**t,s=ut(t),i=BigInt(t);return{windows:r,windowSize:n,mask:s,maxNumber:o,shiftBy:i}}function nn(t,e,r){let{windowSize:n,mask:o,maxNumber:s,shiftBy:i}=r,f=Number(t&o),a=t>>i;f>n&&(f-=s,a+=Bt);let b=e*n,g=b+Math.abs(f)-1,x=f===0,c=f<0,l=e%2!==0;return{nextN:a,offset:g,isZero:x,isNeg:c,isNegF:l,offsetF:b}}function kn(t,e){if(!Array.isArray(t))throw new Error("array expected");t.forEach((r,n)=>{if(!(r instanceof e))throw new Error("invalid point at index "+n)})}function Mn(t,e){if(!Array.isArray(t))throw new Error("array of scalars expected");t.forEach((r,n)=>{if(!e.isValid(r))throw new Error("invalid scalar at index "+n)})}var pe=new WeakMap,fn=new WeakMap;function ge(t){return fn.get(t)||1}function rn(t){if(t!==At)throw new Error("invalid wNAF")}var $t=class{constructor(e,r){this.BASE=e.BASE,this.ZERO=e.ZERO,this.Fn=e.Fn,this.bits=r}_unsafeLadder(e,r,n=this.ZERO){let o=e;for(;r>At;)r&Bt&&(n=n.add(o)),o=o.double(),r>>=Bt;return n}precomputeWindow(e,r){let{windows:n,windowSize:o}=xe(r,this.bits),s=[],i=e,f=i;for(let a=0;a<n;a++){f=i,s.push(f);for(let b=1;b<o;b++)f=f.add(i),s.push(f);i=f.double()}return s}wNAF(e,r,n){if(!this.Fn.isValid(n))throw new Error("invalid scalar");let o=this.ZERO,s=this.BASE,i=xe(e,this.bits);for(let f=0;f<i.windows;f++){let{nextN:a,offset:b,isZero:g,isNeg:x,isNegF:c,offsetF:l}=nn(n,f,i);n=a,g?s=s.add(Ct(c,r[l])):o=o.add(Ct(x,r[b]))}return rn(n),{p:o,f:s}}wNAFUnsafe(e,r,n,o=this.ZERO){let s=xe(e,this.bits);for(let i=0;i<s.windows&&n!==At;i++){let{nextN:f,offset:a,isZero:b,isNeg:g}=nn(n,i,s);if(n=f,!b){let x=r[a];o=o.add(g?x.negate():x)}}return rn(n),o}getPrecomputes(e,r,n){let o=pe.get(r);return o||(o=this.precomputeWindow(r,e),e!==1&&(typeof n=="function"&&(o=n(o)),pe.set(r,o))),o}cached(e,r,n){let o=ge(e);return this.wNAF(o,this.getPrecomputes(o,e,n),r)}unsafe(e,r,n,o){let s=ge(e);return s===1?this._unsafeLadder(e,r,o):this.wNAFUnsafe(s,this.getPrecomputes(s,e,n),r,o)}createCache(e,r){sn(r,this.bits),fn.set(e,r),pe.delete(e)}hasCache(e){return ge(e)!==1}};function cn(t,e,r,n){let o=e,s=t.ZERO,i=t.ZERO;for(;r>At||n>At;)r&Bt&&(s=s.add(o)),n&Bt&&(i=i.add(o)),o=o.double(),r>>=Bt,n>>=Bt;return{p1:s,p2:i}}function an(t,e,r,n){kn(r,t),Mn(n,e);let o=r.length,s=n.length;if(o!==s)throw new Error("arrays of points and scalars must have equal length");let i=t.ZERO,f=Gt(BigInt(o)),a=1;f>12?a=f-3:f>4?a=f-2:f>0&&(a=2);let b=ut(a),g=new Array(Number(b)+1).fill(i),x=Math.floor((e.BITS-1)/a)*a,c=i;for(let l=x;l>=0;l-=a){g.fill(i);for(let y=0;y<s;y++){let I=n[y],R=Number(I>>BigInt(l)&b);g[R]=g[R].add(r[y])}let m=i;for(let y=g.length-1,I=i;y>0;y--)I=I.add(g[y]),m=m.add(I);if(c=c.add(m),l!==0)for(let y=0;y<a;y++)c=c.double()}return c}function on(t,e,r){if(e){if(e.ORDER!==t)throw new Error("Field.ORDER must match order: Fp == p, Fn == n");return ce(e),e}else return J(t,{isLE:r})}function un(t,e,r={},n){if(n===void 0&&(n=t==="edwards"),!e||typeof e!="object")throw new Error(`expected valid ${t} CURVE object`);for(let a of["p","n","h"]){let b=e[a];if(!(typeof b=="bigint"&&b>At))throw new Error(`CURVE.${a} must be positive bigint`)}let o=on(e.p,r.Fp,n),s=on(e.n,r.Fn,n),f=["Gx","Gy","a",t==="weierstrass"?"b":"d"];for(let a of f)if(!o.isValid(e[a]))throw new Error(`CURVE.${a} must be valid field element of CURVE.Fp`);return e=Object.freeze(Object.assign({},e)),{CURVE:e,Fp:o,Fn:s}}var ln=(t,e)=>(t+(t>=0?e:-e)/dn)/e;function jn(t,e,r){let[[n,o],[s,i]]=e,f=ln(i*t,r),a=ln(-o*t,r),b=t-f*n-a*s,g=-f*o-a*i,x=b<ft,c=g<ft;x&&(b=-b),c&&(g=-g);let l=ut(Math.ceil(Gt(r)/2))+Ht;if(b<ft||b>=l||g<ft||g>=l)throw new Error("splitScalar (endomorphism): failed, k="+t);return{k1neg:x,k1:b,k2neg:c,k2:g}}function we(t){if(!["compact","recovered","der"].includes(t))throw new Error('Signature format must be "compact", "recovered", or "der"');return t}function me(t,e){let r={};for(let n of Object.keys(e))r[n]=t[n]===void 0?e[n]:t[n];return Ut(r.lowS,"lowS"),Ut(r.prehash,"prehash"),r.format!==void 0&&we(r.format),r}var ye=class extends Error{constructor(e=""){super(e)}},it={Err:ye,_tlv:{encode:(t,e)=>{let{Err:r}=it;if(t<0||t>256)throw new r("tlv.encode: wrong tag");if(e.length&1)throw new r("tlv.encode: unpadded data");let n=e.length/2,o=Lt(n);if(o.length/2&128)throw new r("tlv.encode: long form length too big");let s=n>127?Lt(o.length/2|128):"";return Lt(t)+s+o+e},decode(t,e){let{Err:r}=it,n=0;if(t<0||t>256)throw new r("tlv.encode: wrong tag");if(e.length<2||e[n++]!==t)throw new r("tlv.decode: wrong tlv");let o=e[n++],s=!!(o&128),i=0;if(!s)i=o;else{let a=o&127;if(!a)throw new r("tlv.decode(long): indefinite length not supported");if(a>4)throw new r("tlv.decode(long): byte length is too big");let b=e.subarray(n,n+a);if(b.length!==a)throw new r("tlv.decode: length bytes not complete");if(b[0]===0)throw new r("tlv.decode(long): zero leftmost byte");for(let g of b)i=i<<8|g;if(n+=a,i<128)throw new r("tlv.decode(long): not minimal encoding")}let f=e.subarray(n,n+i);if(f.length!==i)throw new r("tlv.decode: wrong value length");return{v:f,l:e.subarray(n+i)}}},_int:{encode(t){let{Err:e}=it;if(t<ft)throw new e("integer: negative integers are not allowed");let r=Lt(t);if(Number.parseInt(r[0],16)&8&&(r="00"+r),r.length&1)throw new e("unexpected DER parsing assertion: unpadded hex");return r},decode(t){let{Err:e}=it;if(t[0]&128)throw new e("invalid signature integer: negative");if(t[0]===0&&!(t[1]&128))throw new e("invalid signature integer: unnecessary leading zero");return St(t)}},toSig(t){let{Err:e,_int:r,_tlv:n}=it,o=M("signature",t),{v:s,l:i}=n.decode(48,o);if(i.length)throw new e("invalid signature: left bytes after parsing");let{v:f,l:a}=n.decode(2,s),{v:b,l:g}=n.decode(2,a);if(g.length)throw new e("invalid signature: left bytes after parsing");return{r:r.decode(f),s:r.decode(b)}},hexFromSig(t){let{_tlv:e,_int:r}=it,n=e.encode(2,r.encode(t.r)),o=e.encode(2,r.encode(t.s)),s=n+o;return e.encode(48,s)}},ft=BigInt(0),Ht=BigInt(1),dn=BigInt(2),Jt=BigInt(3),Gn=BigInt(4);function _t(t,e){let{BYTES:r}=t,n;if(typeof e=="bigint")n=e;else{let o=M("private key",e);try{n=t.fromBytes(o)}catch{throw new Error(`invalid private key: expected ui8a of size ${r}, got ${typeof e}`)}}if(!t.isValidNot0(n))throw new Error("invalid private key: out of range [1..N-1]");return n}function Kn(t,e={}){let r=un("weierstrass",t,e),{Fp:n,Fn:o}=r,s=r.CURVE,{h:i,n:f}=s;Rt(e,{},{allowInfinityPoint:"boolean",clearCofactor:"function",isTorsionFree:"function",fromBytes:"function",toBytes:"function",endo:"object",wrapPrivateKey:"boolean"});let{endo:a}=e;if(a&&(!n.is0(s.a)||typeof a.beta!="bigint"||!Array.isArray(a.basises)))throw new Error('invalid endo: expected "beta": bigint and "basises": array');let b=bn(n,o);function g(){if(!n.isOdd)throw new Error("compression is not supported: Field does not have .isOdd()")}function x(O,h,d){let{x:u,y:p}=h.toAffine(),w=n.toBytes(u);if(Ut(d,"isCompressed"),d){g();let v=!n.isOdd(p);return $(hn(v),w)}else return $(Uint8Array.of(4),w,n.toBytes(p))}function c(O){at(O,void 0,"Point");let{publicKey:h,publicKeyUncompressed:d}=b,u=O.length,p=O[0],w=O.subarray(1);if(u===h&&(p===2||p===3)){let v=n.fromBytes(w);if(!n.isValid(v))throw new Error("bad point: is not on curve, wrong x");let E=y(v),B;try{B=n.sqrt(E)}catch(N){let L=N instanceof Error?": "+N.message:"";throw new Error("bad point: is not on curve, sqrt error"+L)}g();let S=n.isOdd(B);return(p&1)===1!==S&&(B=n.neg(B)),{x:v,y:B}}else if(u===d&&p===4){let v=n.BYTES,E=n.fromBytes(w.subarray(0,v)),B=n.fromBytes(w.subarray(v,v*2));if(!I(E,B))throw new Error("bad point: is not on curve");return{x:E,y:B}}else throw new Error(`bad point: got length ${u}, expected compressed=${h} or uncompressed=${d}`)}let l=e.toBytes||x,m=e.fromBytes||c;function y(O){let h=n.sqr(O),d=n.mul(h,O);return n.add(n.add(d,n.mul(O,s.a)),s.b)}function I(O,h){let d=n.sqr(h),u=y(O);return n.eql(d,u)}if(!I(s.Gx,s.Gy))throw new Error("bad curve params: generator point");let R=n.mul(n.pow(s.a,Jt),Gn),tt=n.mul(n.sqr(s.b),BigInt(27));if(n.is0(n.add(R,tt)))throw new Error("bad curve params: a or b");function A(O,h,d=!1){if(!n.isValid(h)||d&&n.is0(h))throw new Error(`bad point coordinate ${O}`);return h}function K(O){if(!(O instanceof _))throw new Error("ProjectivePoint expected")}function G(O){if(!a||!a.basises)throw new Error("no endo");return jn(O,a.basises,o.ORDER)}let bt=ie((O,h)=>{let{X:d,Y:u,Z:p}=O;if(n.eql(p,n.ONE))return{x:d,y:u};let w=O.is0();h==null&&(h=w?n.ONE:n.inv(p));let v=n.mul(d,h),E=n.mul(u,h),B=n.mul(p,h);if(w)return{x:n.ZERO,y:n.ZERO};if(!n.eql(B,n.ONE))throw new Error("invZ was invalid");return{x:v,y:E}}),ct=ie(O=>{if(O.is0()){if(e.allowInfinityPoint&&!n.is0(O.Y))return;throw new Error("bad point: ZERO")}let{x:h,y:d}=O.toAffine();if(!n.isValid(h)||!n.isValid(d))throw new Error("bad point: x or y not field elements");if(!I(h,d))throw new Error("bad point: equation left != right");if(!O.isTorsionFree())throw new Error("bad point: not in prime-order subgroup");return!0});function Z(O,h,d,u,p){return d=new _(n.mul(d.X,O),d.Y,d.Z),h=Ct(u,h),d=Ct(p,d),h.add(d)}class _{constructor(h,d,u){this.X=A("x",h),this.Y=A("y",d,!0),this.Z=A("z",u),Object.freeze(this)}static CURVE(){return s}static fromAffine(h){let{x:d,y:u}=h||{};if(!h||!n.isValid(d)||!n.isValid(u))throw new Error("invalid affine point");if(h instanceof _)throw new Error("projective point not allowed");return n.is0(d)&&n.is0(u)?_.ZERO:new _(d,u,n.ONE)}static fromBytes(h){let d=_.fromAffine(m(at(h,void 0,"point")));return d.assertValidity(),d}static fromHex(h){return _.fromBytes(M("pointHex",h))}get x(){return this.toAffine().x}get y(){return this.toAffine().y}precompute(h=8,d=!0){return X.createCache(this,h),d||this.multiply(Jt),this}assertValidity(){ct(this)}hasEvenY(){let{y:h}=this.toAffine();if(!n.isOdd)throw new Error("Field doesn't support isOdd");return!n.isOdd(h)}equals(h){K(h);let{X:d,Y:u,Z:p}=this,{X:w,Y:v,Z:E}=h,B=n.eql(n.mul(d,E),n.mul(w,p)),S=n.eql(n.mul(u,E),n.mul(v,p));return B&&S}negate(){return new _(this.X,n.neg(this.Y),this.Z)}double(){let{a:h,b:d}=s,u=n.mul(d,Jt),{X:p,Y:w,Z:v}=this,E=n.ZERO,B=n.ZERO,S=n.ZERO,H=n.mul(p,p),N=n.mul(w,w),L=n.mul(v,v),U=n.mul(p,w);return U=n.add(U,U),S=n.mul(p,v),S=n.add(S,S),E=n.mul(h,S),B=n.mul(u,L),B=n.add(E,B),E=n.sub(N,B),B=n.add(N,B),B=n.mul(E,B),E=n.mul(U,E),S=n.mul(u,S),L=n.mul(h,L),U=n.sub(H,L),U=n.mul(h,U),U=n.add(U,S),S=n.add(H,H),H=n.add(S,H),H=n.add(H,L),H=n.mul(H,U),B=n.add(B,H),L=n.mul(w,v),L=n.add(L,L),H=n.mul(L,U),E=n.sub(E,H),S=n.mul(L,N),S=n.add(S,S),S=n.add(S,S),new _(E,B,S)}add(h){K(h);let{X:d,Y:u,Z:p}=this,{X:w,Y:v,Z:E}=h,B=n.ZERO,S=n.ZERO,H=n.ZERO,N=s.a,L=n.mul(s.b,Jt),U=n.mul(d,w),T=n.mul(u,v),C=n.mul(p,E),Y=n.add(d,u),q=n.add(w,v);Y=n.mul(Y,q),q=n.add(U,T),Y=n.sub(Y,q),q=n.add(d,p);let k=n.add(w,E);return q=n.mul(q,k),k=n.add(U,C),q=n.sub(q,k),k=n.add(u,p),B=n.add(v,E),k=n.mul(k,B),B=n.add(T,C),k=n.sub(k,B),H=n.mul(N,q),B=n.mul(L,C),H=n.add(B,H),B=n.sub(T,H),H=n.add(T,H),S=n.mul(B,H),T=n.add(U,U),T=n.add(T,U),C=n.mul(N,C),q=n.mul(L,q),T=n.add(T,C),C=n.sub(U,C),C=n.mul(N,C),q=n.add(q,C),U=n.mul(T,q),S=n.add(S,U),U=n.mul(k,q),B=n.mul(Y,B),B=n.sub(B,U),U=n.mul(Y,T),H=n.mul(k,H),H=n.add(H,U),new _(B,S,H)}subtract(h){return this.add(h.negate())}is0(){return this.equals(_.ZERO)}multiply(h){let{endo:d}=e;if(!o.isValidNot0(h))throw new Error("invalid scalar: out of range");let u,p,w=v=>X.cached(this,v,E=>Qt(_,E));if(d){let{k1neg:v,k1:E,k2neg:B,k2:S}=G(h),{p:H,f:N}=w(E),{p:L,f:U}=w(S);p=N.add(U),u=Z(d.beta,H,L,v,B)}else{let{p:v,f:E}=w(h);u=v,p=E}return Qt(_,[u,p])[0]}multiplyUnsafe(h){let{endo:d}=e,u=this;if(!o.isValid(h))throw new Error("invalid scalar: out of range");if(h===ft||u.is0())return _.ZERO;if(h===Ht)return u;if(X.hasCache(this))return this.multiply(h);if(d){let{k1neg:p,k1:w,k2neg:v,k2:E}=G(h),{p1:B,p2:S}=cn(_,u,w,E);return Z(d.beta,B,S,p,v)}else return X.unsafe(u,h)}multiplyAndAddUnsafe(h,d,u){let p=this.multiplyUnsafe(d).add(h.multiplyUnsafe(u));return p.is0()?void 0:p}toAffine(h){return bt(this,h)}isTorsionFree(){let{isTorsionFree:h}=e;return i===Ht?!0:h?h(_,this):X.unsafe(this,f).is0()}clearCofactor(){let{clearCofactor:h}=e;return i===Ht?this:h?h(_,this):this.multiplyUnsafe(i)}isSmallOrder(){return this.multiplyUnsafe(i).is0()}toBytes(h=!0){return Ut(h,"isCompressed"),this.assertValidity(),l(_,this,h)}toHex(h=!0){return ot(this.toBytes(h))}toString(){return`<Point ${this.is0()?"ZERO":this.toHex()}>`}get px(){return this.X}get py(){return this.X}get pz(){return this.Z}toRawBytes(h=!0){return this.toBytes(h)}_setWindowSize(h){this.precompute(h)}static normalizeZ(h){return Qt(_,h)}static msm(h,d){return an(_,o,h,d)}static fromPrivateKey(h){return _.BASE.multiply(_t(o,h))}}_.BASE=new _(s.Gx,s.Gy,n.ONE),_.ZERO=new _(n.ZERO,n.ONE,n.ZERO),_.Fp=n,_.Fn=o;let et=o.BITS,X=new $t(_,e.endo?Math.ceil(et/2):et);return _.BASE.precompute(8),_}function hn(t){return Uint8Array.of(t?2:3)}function bn(t,e){return{secretKey:e.BYTES,publicKey:1+t.BYTES,publicKeyUncompressed:1+2*t.BYTES,publicKeyHasPrefix:!0,signature:2*e.BYTES}}function Yn(t,e={}){let{Fn:r}=t,n=e.randomBytes||Mt,o=Object.assign(bn(t.Fp,r),{seed:ae(r.ORDER)});function s(l){try{return!!_t(r,l)}catch{return!1}}function i(l,m){let{publicKey:y,publicKeyUncompressed:I}=o;try{let R=l.length;return m===!0&&R!==y||m===!1&&R!==I?!1:!!t.fromBytes(l)}catch{return!1}}function f(l=n(o.seed)){return je(at(l,o.seed,"seed"),r.ORDER)}function a(l,m=!0){return t.BASE.multiply(_t(r,l)).toBytes(m)}function b(l){let m=f(l);return{secretKey:m,publicKey:a(m)}}function g(l){if(typeof l=="bigint")return!1;if(l instanceof t)return!0;let{secretKey:m,publicKey:y,publicKeyUncompressed:I}=o;if(r.allowedLengths||m===y)return;let R=M("key",l).length;return R===y||R===I}function x(l,m,y=!0){if(g(l)===!0)throw new Error("first arg must be private key");if(g(m)===!1)throw new Error("second arg must be public key");let I=_t(r,l);return t.fromHex(m).multiply(I).toBytes(y)}return Object.freeze({getPublicKey:a,getSharedSecret:x,keygen:b,Point:t,utils:{isValidSecretKey:s,isValidPublicKey:i,randomSecretKey:f,isValidPrivateKey:s,randomPrivateKey:f,normPrivateKeyToScalar:l=>_t(r,l),precompute(l=8,m=t.BASE){return m.precompute(l,!1)}},lengths:o})}function Wn(t,e,r={}){Dt(e),Rt(r,{},{hmac:"function",lowS:"boolean",randomBytes:"function",bits2int:"function",bits2int_modN:"function"});let n=r.randomBytes||Mt,o=r.hmac||((d,...u)=>be(e,d,$(...u))),{Fp:s,Fn:i}=t,{ORDER:f,BITS:a}=i,{keygen:b,getPublicKey:g,getSharedSecret:x,utils:c,lengths:l}=Yn(t,r),m={prehash:!1,lowS:typeof r.lowS=="boolean"?r.lowS:!1,format:void 0,extraEntropy:!1},y="compact";function I(d){let u=f>>Ht;return d>u}function R(d,u){if(!i.isValidNot0(u))throw new Error(`invalid signature ${d}: out of range 1..Point.Fn.ORDER`);return u}function tt(d,u){we(u);let p=l.signature,w=u==="compact"?p:u==="recovered"?p+1:void 0;return at(d,w,`${u} signature`)}class A{constructor(u,p,w){this.r=R("r",u),this.s=R("s",p),w!=null&&(this.recovery=w),Object.freeze(this)}static fromBytes(u,p=y){tt(u,p);let w;if(p==="der"){let{r:S,s:H}=it.toSig(at(u));return new A(S,H)}p==="recovered"&&(w=u[0],p="compact",u=u.subarray(1));let v=i.BYTES,E=u.subarray(0,v),B=u.subarray(v,v*2);return new A(i.fromBytes(E),i.fromBytes(B),w)}static fromHex(u,p){return this.fromBytes(gt(u),p)}addRecoveryBit(u){return new A(this.r,this.s,u)}recoverPublicKey(u){let p=s.ORDER,{r:w,s:v,recovery:E}=this;if(E==null||![0,1,2,3].includes(E))throw new Error("recovery id invalid");if(f*dn<p&&E>1)throw new Error("recovery id is ambiguous for h>1 curve");let S=E===2||E===3?w+f:w;if(!s.isValid(S))throw new Error("recovery id 2 or 3 invalid");let H=s.toBytes(S),N=t.fromBytes($(hn((E&1)===0),H)),L=i.inv(S),U=G(M("msgHash",u)),T=i.create(-U*L),C=i.create(v*L),Y=t.BASE.multiplyUnsafe(T).add(N.multiplyUnsafe(C));if(Y.is0())throw new Error("point at infinify");return Y.assertValidity(),Y}hasHighS(){return I(this.s)}toBytes(u=y){if(we(u),u==="der")return gt(it.hexFromSig(this));let p=i.toBytes(this.r),w=i.toBytes(this.s);if(u==="recovered"){if(this.recovery==null)throw new Error("recovery bit must be present");return $(Uint8Array.of(this.recovery),p,w)}return $(p,w)}toHex(u){return ot(this.toBytes(u))}assertValidity(){}static fromCompact(u){return A.fromBytes(M("sig",u),"compact")}static fromDER(u){return A.fromBytes(M("sig",u),"der")}normalizeS(){return this.hasHighS()?new A(this.r,i.neg(this.s),this.recovery):this}toDERRawBytes(){return this.toBytes("der")}toDERHex(){return ot(this.toBytes("der"))}toCompactRawBytes(){return this.toBytes("compact")}toCompactHex(){return ot(this.toBytes("compact"))}}let K=r.bits2int||function(u){if(u.length>8192)throw new Error("input is too large");let p=St(u),w=u.length*8-a;return w>0?p>>BigInt(w):p},G=r.bits2int_modN||function(u){return i.create(K(u))},bt=ut(a);function ct(d){return Ue("num < 2^"+a,d,ft,bt),i.toBytes(d)}function Z(d,u){return at(d,void 0,"message"),u?at(e(d),void 0,"prehashed message"):d}function _(d,u,p){if(["recovered","canonical"].some(T=>T in p))throw new Error("sign() legacy options not supported");let{lowS:w,prehash:v,extraEntropy:E}=me(p,m);d=Z(d,v);let B=G(d),S=_t(i,u),H=[ct(S),ct(B)];if(E!=null&&E!==!1){let T=E===!0?n(l.secretKey):E;H.push(M("extraEntropy",T))}let N=$(...H),L=B;function U(T){let C=K(T);if(!i.isValidNot0(C))return;let Y=i.inv(C),q=t.BASE.multiply(C).toAffine(),k=i.create(q.x);if(k===ft)return;let Vt=i.create(Y*i.create(L+k*S));if(Vt===ft)return;let Ee=(q.x===k?0:2)|Number(q.y&Ht),ve=Vt;return w&&I(Vt)&&(ve=i.neg(Vt),Ee^=1),new A(k,ve,Ee)}return{seed:N,k2sig:U}}function et(d,u,p={}){d=M("message",d);let{seed:w,k2sig:v}=_(d,u,p);return Le(e.outputLen,i.BYTES,o)(w,v)}function X(d){let u,p=typeof d=="string"||pt(d),w=!p&&d!==null&&typeof d=="object"&&typeof d.r=="bigint"&&typeof d.s=="bigint";if(!p&&!w)throw new Error("invalid signature, expected Uint8Array, hex string or Signature instance");if(w)u=new A(d.r,d.s);else if(p){try{u=A.fromBytes(M("sig",d),"der")}catch(v){if(!(v instanceof it.Err))throw v}if(!u)try{u=A.fromBytes(M("sig",d),"compact")}catch{return!1}}return u||!1}function O(d,u,p,w={}){let{lowS:v,prehash:E,format:B}=me(w,m);if(p=M("publicKey",p),u=Z(M("message",u),E),"strict"in w)throw new Error("options.strict was renamed to lowS");let S=B===void 0?X(d):A.fromBytes(M("sig",d),B);if(S===!1)return!1;try{let H=t.fromBytes(p);if(v&&S.hasHighS())return!1;let{r:N,s:L}=S,U=G(u),T=i.inv(L),C=i.create(U*T),Y=i.create(N*T),q=t.BASE.multiplyUnsafe(C).add(H.multiplyUnsafe(Y));return q.is0()?!1:i.create(q.x)===N}catch{return!1}}function h(d,u,p={}){let{prehash:w}=me(p,m);return u=Z(u,w),A.fromBytes(d,"recovered").recoverPublicKey(u).toBytes()}return Object.freeze({keygen:b,getPublicKey:g,getSharedSecret:x,utils:c,lengths:l,Point:t,sign:et,verify:O,recoverPublicKey:h,Signature:A,hash:e})}function Xn(t){let e={a:t.a,b:t.b,p:t.Fp.ORDER,n:t.n,h:t.h,Gx:t.Gx,Gy:t.Gy},r=t.Fp,n=t.allowedPrivateKeyLengths?Array.from(new Set(t.allowedPrivateKeyLengths.map(i=>Math.ceil(i/2)))):void 0,o=J(e.n,{BITS:t.nBitLength,allowedLengths:n,modFromBytes:t.wrapPrivateKey}),s={Fp:r,Fn:o,allowInfinityPoint:t.allowInfinityPoint,endo:t.endo,isTorsionFree:t.isTorsionFree,clearCofactor:t.clearCofactor,fromBytes:t.fromBytes,toBytes:t.toBytes};return{CURVE:e,curveOpts:s}}function zn(t){let{CURVE:e,curveOpts:r}=Xn(t),n={hmac:t.hmac,randomBytes:t.randomBytes,lowS:t.lowS,bits2int:t.bits2int,bits2int_modN:t.bits2int_modN};return{CURVE:e,curveOpts:r,hash:t.hash,ecdsaOpts:n}}function Pn(t,e){let r=e.Point;return Object.assign({},e,{ProjectivePoint:r,CURVE:Object.assign({},t,Yt(r.Fn.ORDER,r.Fn.BITS))})}function xn(t){let{CURVE:e,curveOpts:r,hash:n,ecdsaOpts:o}=zn(t),s=Kn(e,r),i=Wn(s,n,o);return Pn(t,i)}function Ft(t,e){let r=n=>xn({...t,hash:n});return{...r(e),create:r}}var pn={p:BigInt("0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff"),n:BigInt("0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551"),h:BigInt(1),a:BigInt("0xffffffff00000001000000000000000000000000fffffffffffffffffffffffc"),b:BigInt("0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b"),Gx:BigInt("0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296"),Gy:BigInt("0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5")},gn={p:BigInt("0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffeffffffff0000000000000000ffffffff"),n:BigInt("0xffffffffffffffffffffffffffffffffffffffffffffffffc7634d81f4372ddf581a0db248b0a77aecec196accc52973"),h:BigInt(1),a:BigInt("0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffeffffffff0000000000000000fffffffc"),b:BigInt("0xb3312fa7e23ee7e4988e056be3f82d19181d9c6efe8141120314088f5013875ac656398d8a2ed19d2a85c8edd3ec2aef"),Gx:BigInt("0xaa87ca22be8b05378eb1c71ef320ad746e1d3b628ba79b9859f741e082542a385502f25dbf55296c3a545e3872760ab7"),Gy:BigInt("0x3617de4a96262c6f5d9e98bf9292dc29f8f41dbd289a147ce9da3113b5f0b8c00a60b1ce1d7e819d7a431d7c90ea0e5f")},mn={p:BigInt("0x1ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff"),n:BigInt("0x01fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffa51868783bf2f966b7fcc0148f709a5d03bb5c9b8899c47aebb6fb71e91386409"),h:BigInt(1),a:BigInt("0x1fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffc"),b:BigInt("0x0051953eb9618e1c9a1f929a21a0b68540eea2da725b99b315f3b8b489918ef109e156193951ec7e937b1652c0bd3bb1bf073573df883d2c34f1ef451fd46b503f00"),Gx:BigInt("0x00c6858e06b70404e9cd9e3ecb662395b4429c648139053fb521f828af606b4d3dbaa14b5e77efe75928fe1dc127a2ffa8de3348b3c1856a429bf97e7e31c2e5bd66"),Gy:BigInt("0x011839296a789a3bc0045c8a5fb42c7d1bd998f54449579b446817afbd17273e662c97ee72995ef42640c550b9013fad0761353c7086a272c24088be94769fd16650")},$n=J(pn.p),Qn=J(gn.p),Jn=J(mn.p);var wn=Ft({...pn,Fp:$n,lowS:!1},zt);var Nr=Ft({...gn,Fp:Qn,lowS:!1},en);var Cr=Ft({...mn,Fp:Jn,lowS:!1,allowedPrivateKeyLengths:[130,131,132]},tn);var Be=wn;function Fn(t){return Be.getPublicKey(t,!1)}function tr(t,e){return Be.sign(zt(e),t,{lowS:!0}).toCompactRawBytes()}return An(er);})();
/*! Bundled license information:

@noble/hashes/esm/utils.js:
  (*! noble-hashes - MIT License (c) 2022 Paul Miller (paulmillr.com) *)

@noble/curves/esm/utils.js:
@noble/curves/esm/abstract/modular.js:
@noble/curves/esm/abstract/curve.js:
@noble/curves/esm/abstract/weierstrass.js:
@noble/curves/esm/_shortw_utils.js:
@noble/curves/esm/nist.js:
@noble/curves/esm/p256.js:
  (*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) *)
*/

return Vapid27;
}
