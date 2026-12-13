/**
 * 테마별 수학 기출 · 풀이노트 제출함 (Google Apps Script)  v3
 * 학생이 구글 계정으로 로그인해 제출한 풀이를 선생님 드라이브에 학년·반별 폴더로 저장하고,
 * '풀이노트 목록' 시트에 한 줄씩 기록합니다.
 *
 * 처음 설정: 아래 두 값을 바꾼 뒤 [배포] > [새 배포] > 유형 '웹 앱',
 *            실행 사용자 '나', 액세스 권한 '모든 사용자'로 배포하세요.
 * 코드 업데이트: [배포] > [배포 관리] > 연필(수정) > 버전 '새 버전' > [배포]  (주소가 바뀌지 않아요)
 */
const CLIENT_ID = 'YOUR_CLIENT_ID.apps.googleusercontent.com';
const TEACHER_EMAILS = ['teacher@example.com'];   // 선생님 계정(여러 개 가능)
const ROOT_NAME = '풀이노트';
const HEAD = ['제출시각','이메일','이름','구글이름','문항번호','문항','학생답','채점','파일ID','파일링크','선생님코멘트','코멘트시각','확인','학년','반','번호','제출횟수'];
const C = { at:0, email:1, name:2, gname:3, p:4, label:5, r:6, ok:7, id:8, url:9, cm:10, cmAt:11, seen:12, g:13, c:14, n:15, cnt:16 };

function doGet() {
  return ContentService.createTextOutput('풀이노트 제출함이 동작 중이에요. (v3)');
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, err: 'bad_request' }); }
  const u = verify(req.token);
  if (!u) return out({ ok: false, err: 'login' });
  const teacher = TEACHER_EMAILS.map(s => s.toLowerCase()).indexOf(u.email.toLowerCase()) >= 0;
  const lock = LockService.getScriptLock();
  try {
    if (req.act === 'submit') { lock.waitLock(20000); return out(submit(u, req)); }
    if (req.act === 'notes') return out({ ok: true, teacher: teacher, me: u.email, v: 3, rows: rows(teacher ? null : u.email) });
    if (req.act === 'img') return out(img(u, teacher, String(req.id || '')));
    if (req.act === 'delete') { lock.waitLock(20000); return out(del(u, teacher, String(req.id || ''))); }
    if (req.act === 'comment' || req.act === 'seen') {
      if (!teacher) return out({ ok: false, err: 'forbidden' });
      lock.waitLock(20000);
      return out(req.act === 'comment' ? comment(req) : seen(req.ids || []));
    }
    return out({ ok: false, err: 'unknown_act' });
  } catch (err) {
    return out({ ok: false, err: 'server', msg: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* 구글 로그인 토큰 확인 (토큰 발급 대상이 이 웹앱인지, 메일이 인증됐는지) */
function verify(token) {
  if (!token) return null;
  const key = 'tk' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token)).slice(0, 40);
  const cache = CacheService.getScriptCache(), hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return null;
  const j = JSON.parse(r.getContentText());
  if (j.aud !== CLIENT_ID || String(j.email_verified) !== 'true') return null;
  if (Number(j.exp) * 1000 < Date.now()) return null;
  const u = { email: j.email, name: j.name || j.email };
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
  const id = props().getProperty('SHEET');
  let sh = null;
  if (id) { try { sh = SpreadsheetApp.openById(id).getSheets()[0]; } catch (e) {} }
  if (!sh) {
    const ss = SpreadsheetApp.create('풀이노트 목록');
    DriveApp.getFileById(ss.getId()).moveTo(root());
    sh = ss.getSheets()[0];
    sh.appendRow(HEAD); sh.setFrozenRows(1);
    props().setProperty('SHEET', ss.getId());
  }
  if (sh.getLastColumn() < HEAD.length) sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]);   // 예전 시트에 열 추가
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
  const it = parent.getFolders();
  while (it.hasNext()) { const f = it.next(); if (f.getName().indexOf('(' + email + ')') >= 0) { if (f.getName() !== label) f.setName(label); return f; } }
  return parent.createFolder(label);
}
const num = (v, max) => { const n = parseInt(v, 10); return n > 0 && n <= max ? n : ''; };

function submit(u, q) {
  const p = Number(q.p), name = String(q.name || '').slice(0, 30).trim() || u.name;
  const s = { g: num(q.grade, 9), c: num(q.cls, 40), n: num(q.no, 99), name: name };
  const m = String(q.png || '').match(/^data:image\/png;base64,(.+)$/);
  if (!m || isNaN(p)) return { ok: false, err: 'bad_note' };
  const bytes = Utilities.base64Decode(m[1]);
  if (bytes.length > 8 * 1024 * 1024) return { ok: false, err: 'too_big' };
  const label = String(q.label || ('문항 ' + p)).slice(0, 60);
  const now = new Date();
  const file = studentFolder(u.email, s).createFile(Utilities.newBlob(bytes, 'image/png',
    label.replace(/[\\/:*?"<>|]/g, ' ') + ' ' + Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyyMMdd-HHmm') + '.png'));
  const sh = sheet(), data = sh.getDataRange().getValues();
  const okv = q.ok === true ? '정답' : q.ok === false ? '오답' : '';
  const row = [now, u.email, name, u.name, p, label, String(q.r || ''), okv, file.getId(), file.getUrl(), '', '', '', s.g, s.c, s.n, 1];
  for (let i = 1; i < data.length; i++) {
    if (data[i][C.email] === u.email && Number(data[i][C.p]) === p) {
      try { DriveApp.getFileById(data[i][C.id]).setTrashed(true); } catch (e) {}
      row[C.cm] = data[i][C.cm]; row[C.cmAt] = data[i][C.cmAt]; row[C.cnt] = (Number(data[i][C.cnt]) || 1) + 1;
      sh.getRange(i + 1, 1, 1, row.length).setValues([row]);
      return { ok: true, replaced: true, id: file.getId() };
    }
  }
  sh.appendRow(row);
  return { ok: true, id: file.getId() };
}

function rows(email) {
  const data = sheet().getDataRange().getValues(), outR = [];
  for (let i = 1; i < data.length; i++) {
    const d = data[i];
    if (!d[C.id]) continue;
    if (email && d[C.email] !== email) continue;
    outR.push({ at: new Date(d[C.at]).getTime(), email: d[C.email], name: d[C.name], p: Number(d[C.p]), label: d[C.label], r: d[C.r],
      ok: d[C.ok] === '정답' ? true : d[C.ok] === '오답' ? false : null, id: d[C.id], cm: d[C.cm],
      cmAt: d[C.cmAt] ? new Date(d[C.cmAt]).getTime() : 0, seen: d[C.seen] === '확인',
      g: Number(d[C.g]) || 0, c: Number(d[C.c]) || 0, n: Number(d[C.n]) || 0, cnt: Number(d[C.cnt]) || 1 });
  }
  return outR.sort((a, b) => b.at - a.at);
}
function findRow(data, id) { for (let i = 1; i < data.length; i++) if (data[i][C.id] === id) return i; return -1; }

function img(u, teacher, id) {
  const data = sheet().getDataRange().getValues(), i = findRow(data, id);
  if (i < 0 || !(teacher || data[i][C.email] === u.email)) return { ok: false, err: 'forbidden' };
  const b = DriveApp.getFileById(id).getBlob();
  return { ok: true, src: 'data:image/png;base64,' + Utilities.base64Encode(b.getBytes()) };
}

/* 학생(본인) 또는 선생님이 제출한 풀이 삭제: 드라이브 파일은 휴지통으로, 시트 줄은 삭제 */
function del(u, teacher, id) {
  const sh = sheet(), data = sh.getDataRange().getValues(), i = findRow(data, id);
  if (i < 0) return { ok: true, gone: true };
  if (!(teacher || data[i][C.email] === u.email)) return { ok: false, err: 'forbidden' };
  try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {}
  sh.deleteRow(i + 1);
  return { ok: true };
}

function comment(q) {
  const sh = sheet(), data = sh.getDataRange().getValues(), i = findRow(data, String(q.id || ''));
  if (i < 0) return { ok: false, err: 'gone' };
  sh.getRange(i + 1, C.cm + 1, 1, 3).setValues([[String(q.cm || '').slice(0, 2000), new Date(), '확인']]);
  return { ok: true };
}
function seen(ids) {
  const sh = sheet(), data = sh.getDataRange().getValues(), want = {};
  ids.slice(0, 500).forEach(id => want[String(id)] = 1);
  for (let i = 1; i < data.length; i++) if (want[data[i][C.id]] && data[i][C.seen] !== '확인') sh.getRange(i + 1, C.seen + 1).setValue('확인');
  return { ok: true };
}
