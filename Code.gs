/**
 * 테마별 수학 기출 · 풀이노트 제출함 (Google Apps Script)
 * 학생이 구글 계정으로 로그인해 제출한 풀이를 선생님 드라이브에 학생별 폴더로 저장하고,
 * '풀이노트 목록' 시트에 한 줄씩 기록합니다.
 *
 * 설정: 아래 두 값을 바꾼 뒤 [배포] > [새 배포] > 유형 '웹 앱',
 *       실행 사용자 '나', 액세스 권한 '모든 사용자'로 배포하세요.
 */
const CLIENT_ID = '여기에_OAuth_클라이언트_ID.apps.googleusercontent.com';
const TEACHER_EMAILS = ['선생님구글메일@gmail.com'];   // 선생님 계정(여러 개 가능)
const ROOT_NAME = '풀이노트';
const HEAD = ['제출시각','이메일','이름','구글이름','문항번호','문항','학생답','채점','파일ID','파일링크','선생님코멘트','코멘트시각','확인'];

function doGet() {
  return ContentService.createTextOutput('풀이노트 제출함이 동작 중이에요.');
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
    if (req.act === 'notes') return out({ ok: true, teacher: teacher, me: u.email, rows: rows(teacher ? null : u.email) });
    if (req.act === 'img') return out(img(u, teacher, String(req.id || '')));
    if (req.act === 'comment') {
      if (!teacher) return out({ ok: false, err: 'forbidden' });
      lock.waitLock(20000); return out(comment(req));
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
  if (id) { try { return SpreadsheetApp.openById(id).getSheets()[0]; } catch (e) {} }
  const ss = SpreadsheetApp.create('풀이노트 목록');
  DriveApp.getFileById(ss.getId()).moveTo(root());
  const sh = ss.getSheets()[0];
  sh.appendRow(HEAD); sh.setFrozenRows(1);
  props().setProperty('SHEET', ss.getId());
  return sh;
}
function studentFolder(email, name) {
  const r = root(), label = (name ? name + ' ' : '') + '(' + email + ')';
  const it = r.getFolders();
  while (it.hasNext()) { const f = it.next(); if (f.getName().indexOf('(' + email + ')') >= 0) { if (f.getName() !== label) f.setName(label); return f; } }
  return r.createFolder(label);
}

function submit(u, q) {
  const p = Number(q.p), name = String(q.name || '').slice(0, 30).trim() || u.name;
  const m = String(q.png || '').match(/^data:image\/png;base64,(.+)$/);
  if (!m || isNaN(p)) return { ok: false, err: 'bad_note' };
  const bytes = Utilities.base64Decode(m[1]);
  if (bytes.length > 8 * 1024 * 1024) return { ok: false, err: 'too_big' };
  const label = String(q.label || ('문항 ' + p)).slice(0, 60);
  const now = new Date();
  const file = studentFolder(u.email, name).createFile(Utilities.newBlob(bytes, 'image/png',
    label.replace(/[\\/:*?"<>|]/g, ' ') + ' ' + Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyyMMdd-HHmm') + '.png'));
  const sh = sheet(), data = sh.getDataRange().getValues();
  const okv = q.ok === true ? '정답' : q.ok === false ? '오답' : '';
  const row = [now, u.email, name, u.name, p, label, String(q.r || ''), okv, file.getId(), file.getUrl(), '', '', ''];
  for (let i = 1; i < data.length; i++) {
    if (data[i][1] === u.email && Number(data[i][4]) === p) {
      try { DriveApp.getFileById(data[i][8]).setTrashed(true); } catch (e) {}
      row[10] = data[i][10]; row[11] = data[i][11];
      sh.getRange(i + 1, 1, 1, row.length).setValues([row]);
      return { ok: true, replaced: true };
    }
  }
  sh.appendRow(row);
  return { ok: true };
}

function rows(email) {
  const data = sheet().getDataRange().getValues(), outR = [];
  for (let i = 1; i < data.length; i++) {
    const d = data[i];
    if (email && d[1] !== email) continue;
    outR.push({ row: i + 1, at: new Date(d[0]).getTime(), email: d[1], name: d[2], p: Number(d[4]), label: d[5], r: d[6],
      ok: d[7] === '정답' ? true : d[7] === '오답' ? false : null, id: d[8], url: d[9], cm: d[10], seen: d[12] === '확인' });
  }
  return outR.sort((a, b) => b.at - a.at);
}

function img(u, teacher, id) {
  const data = sheet().getDataRange().getValues();
  const own = data.some((d, i) => i > 0 && d[8] === id && (teacher || d[1] === u.email));
  if (!own) return { ok: false, err: 'forbidden' };
  const b = DriveApp.getFileById(id).getBlob();
  return { ok: true, src: 'data:image/png;base64,' + Utilities.base64Encode(b.getBytes()) };
}

function comment(q) {
  const sh = sheet(), r = Number(q.row);
  if (!(r > 1) || r > sh.getLastRow()) return { ok: false, err: 'bad_row' };
  if (sh.getRange(r, 9).getValue() !== q.id) return { ok: false, err: 'moved' };
  sh.getRange(r, 11, 1, 3).setValues([[String(q.cm || '').slice(0, 2000), new Date(), '확인']]);
  return { ok: true };
}
