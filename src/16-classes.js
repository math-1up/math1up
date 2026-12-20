let ADMIN6 = false,
  ROOMS = [],
  roomBusy = false,
  roomReady = false;
const roomName = (id) => ROOMS.find((r) => r.id === id)?.title || '이전 수업';
const roomHeading = () => (OWNER ? (ADMIN6 ? '교사·수업 관리' : '담당 수업') : '내 수업');
const roomOptions = (rs) => rs.map((r) => `<option value="${esc(r.id)}">${esc(r.title)}</option>`).join('');
function roomState(j) {
  if (!Array.isArray(j.rooms)) return;
  if (j.year !== undefined) year8 = j.year;
  ADMIN6 = !!j.admin;
  ROOMS = j.rooms;
  roomReady = true;
  accountBar();
}
function accountBar() {
  const bar = $('#accountBar');
  if (!GMODE) return;
  bar.hidden = false;
  const live = gLive(),
    staff = live && roomReady && OWNER;
  const role = !live
    ? '로그인 전'
    : !roomReady
      ? BOOTED
        ? '권한 확인 실패'
        : '권한 확인 중'
      : ADMIN6
        ? '관리자'
        : OWNER
          ? '담당 교사'
          : '학생';
  $('#accountRole').textContent = role;
  $('#accountMail').textContent = live ? GT.email + (GT.id17 ? ' · 로그인 유지 중' : '') : '';
  $('#accountMail').hidden = !live;
  $('#accountLogin').hidden = !!live;
  $('#accountLogout').hidden = !live && profileKey === accountKey(null);
  $('#accountRetry').hidden = !(live && BOOTED && !roomReady);
  $('#accountStudents').hidden = !staff;
  $('#accountRooms').hidden = !(live && roomReady);
  $('#accountRooms').textContent = staff ? (ADMIN6 ? '교사 관리' : '담당 수업') : '내 수업';
  for (const a of bar.querySelectorAll('a')) a.classList.toggle('here', a.hash === location.hash);
}
$('#accountLogout').addEventListener('click', gOut);
$('#accountRetry').addEventListener('click', () => gBoot());
if (GMODE) {
  accountBar();
  const expire = () => {
    if (!gLive() && GT) {
      lock15();
      sessionStorage.removeItem('gb.gt');
      GT = null;
      roomReady = false;
      ADMIN6 = false;
      OWNER = false;
      pre8 = null;
      ROOMS = [];
      LOG = null;
      NOTES = null;
      TASKS = [];
      SHARED = [];
      window.SHARED = SHARED;
      $('#dlg').classList.remove('on');
      $('#dlgin').textContent = '';
      navBadge();
      accountBar();
      entrance15();
      gBtns();
      toast('로그인이 만료됐어요. 다시 로그인하세요.');
    }
  };
  setInterval(expire, 15000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) expire();
  });
}
function staffMenu() {
  if (!OWNER || !roomReady || !gLive()) return '';
  const pending = ROOMS.reduce((n, r) => n + r.members.filter((m) => !m.at).length, 0);
  return `<div class="staffMenu"><a href="#rooms"><b>${ADMIN6 ? '교사 관리' : '담당 수업'}</b><span>${ADMIN6 ? '교사 등록 · 수업 만들기 · 담당 변경' : '참여 코드 · 수업 목록'} →</span></a><a href="#students"><b>학생 관리${pending ? ' · 승인 대기 ' + pending + '명' : ''}</b><span>참여 승인 · 학생 명단 · 수업에서 제외 →</span></a></div>`;
}
function memberLine(m, r) {
  return `<div class="row member6"><span>${esc(stuLab(m))}<br><small class="area">${esc(m.email)}</small></span>${year8 && !m.at ? '<small>명단 일치</small>' : ''}${m.change && !m.at ? (ADMIN6 && !r.paused ? `<button class="btn" type="button" data-member="${esc(m.id)}" data-room-op="change8">계정 변경 승인</button>` : '<small>관리자 확인 필요</small>') : !m.at && !r.paused ? `<button type="button" class="btn" data-room-op="approve" data-member="${esc(m.id)}">승인</button>` : ''}<button type="button" class="lnk" data-room-op="remove" data-member="${esc(m.id)}">${m.at ? '수업에서 제외' : '거절'}</button></div>`;
}
let year8 = 0,
  pre8 = null,
  load8 = false;

const id8 = (x) => String(+x.g) + String(+x.c).padStart(2, '0') + String(+x.n).padStart(2, '0');
async function readRoster8(file) {
  if (!file || file.size > 5000000 || !file.name.toLowerCase().endsWith('.xlsx'))
    throw Error('5MB 이하의 .xlsx 파일을 선택하세요.');
  const bytes = new Uint8Array(await file.arrayBuffer()),
    view8 = new DataView(bytes.buffer),
    u = (i) => view8.getUint32(i, true),
    v = (i) => view8.getUint16(i, true);
  const decoder = new TextDecoder(),
    files = new Map();
  let end = bytes.length - 22;
  while (end >= 0 && u(end) !== 0x06054b50) end--;
  if (end < 0 || v(end + 10) > 500) throw Error('암호가 없는 엑셀 양식을 사용하세요.');
  let p = u(end + 16);
  for (let i = 0; i < v(end + 10); i++) {
    if (u(p) !== 0x02014b50) throw Error('손상된 엑셀 파일입니다.');
    const path = decoder.decode(bytes.slice(p + 46, p + 46 + v(p + 28)));
    files.set(path, { off: u(p + 42), method: v(p + 10), size: u(p + 20), raw: u(p + 24) });
    p += 46 + v(p + 28) + v(p + 30) + v(p + 32);
  }
  const xml = async (path) => {
    const item = files.get(path);
    if (!item || item.raw > 12000000) throw Error('학생명단 양식의 첫 번째 시트를 확인하세요.');
    const { off, method, size } = item,
      start = off + 30 + v(off + 26) + v(off + 28);
    let stream = new Blob([bytes.slice(start, start + size)]).stream();
    if (method === 8) stream = stream.pipeThrough(new DecompressionStream('deflate-raw'));
    else if (method !== 0) throw Error('다른 이름으로 .xlsx 파일을 다시 저장하세요.');
    const reader = stream.getReader();
    let text = '',
      len = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((len += value.length) > 12000000) {
        await reader.cancel();
        throw Error('시트 용량이 너무 큽니다.');
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    if (/<!DOCTYPE/i.test(text)) throw Error('지원하지 않는 파일입니다.');
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.querySelector('parsererror')) throw Error('시트를 읽을 수 없습니다.');
    return doc;
  };
  const all = (x, k) => Array.from(x.getElementsByTagNameNS('*', k)),
    str = (x) =>
      all(x, 't')
        .map((z) => z.textContent)
        .join('');
  const ss = files.has('xl/sharedStrings.xml') ? all(await xml('xl/sharedStrings.xml'), 'si').map(str) : [];
  const data = await xml('xl/worksheets/sheet1.xml'),
    lines = new Map();
  for (const cell of all(data, 'c')) {
    const hit = /^([B-E])(\d+)$/.exec(cell.getAttribute('r'));
    if (!hit || +hit[2] < 5) continue;
    const row = +hit[2],
      col = 'BCDE'.indexOf(hit[1]),
      type = cell.getAttribute('t'),
      value = all(cell, 'v')[0]?.textContent ?? '';
    if (all(cell, 'f').length || type === 'e' || type === 'b')
      throw Error(row + '행에 수식이나 오류가 있습니다. 값만 붙여넣으세요.');
    const x = String(type === 's' ? (ss[+value] ?? '') : type === 'inlineStr' ? str(cell) : value).trim();
    if (!x) continue;
    if (!lines.has(row)) lines.set(row, ['', '', '', '']);
    lines.get(row)[col] = x;
  }
  if (lines.get(5)?.join('|') !== '학년|반|번호|이름')
    throw Error('첫 시트 B5~E5에 학년, 반, 번호, 이름이 있어야 합니다.');
  lines.delete(5);
  if (!lines.size || lines.size > 2000) throw Error('B6부터 학생 1~2,000명을 입력하세요.');
  const items = [],
    seen = new Map(),
    errors = [];
  for (const [row, [g, c, n, name]] of lines) {
    const m = { g, c, n, name };
    if (![g, c, n].every((t) => /^\d{1,2}$/.test(t)) || !studyProfile(m) || /[\x00-\x1f\x7f]/.test(name)) {
      errors.push(row + '행 입력 오류');
      continue;
    }
    const id = id8(m);
    if (seen.has(id)) errors.push(row + '행 학번 중복 (' + seen.get(id) + '행과 동일)');
    seen.set(id, row);
    items.push(m);
  }
  if (errors.length)
    throw Error(errors.slice(0, 8).join(' / ') + ' — 학년 1~3, 반 1~40, 번호 1~99와 이름을 확인하세요.');
  return items;
}
function prePanel8() {
  if (!ADMIN6) return '';
  if (!pre8) {
    if (!load8) {
      load8 = true;
      const session = GT;
      gcall({ act: 'pre8' })
        .then((j) => {
          if (ADMIN6 && session === GT) pre8 = j;
        })
        .catch(() => {
          if (session === GT) pre8 = { failed: true };
        })
        .finally(() => {
          load8 = false;
          if (view === 'students' && gLive() && ADMIN6) route(true);
        });
    }
    return '<p>사전 명단을 확인하고 있습니다.</p>';
  }
  if (pre8.failed) return '<p>명단을 가져오지 못했습니다. 새로고침해 주세요.</p>';
  const { year, rows } = pre8,
    now = new Date(),
    y = year || now.getFullYear() - (now.getMonth() < 2 ? 1 : 0);
  return `<section class="box room6"><h2>학생 명단 사전 등록</h2>
 <p>엑셀의 B6부터 학년, 반, 번호, 이름을 입력하세요. 처음 등록하면 명단과 일치하는 학생만 수업을 신청할 수 있습니다.</p>
 <a class="lnk" download="학생명단_등록양식.xlsx" href="roster-template.xlsx">엑셀 양식 다운로드</a>
 <div class="row"><label>학년도<input type="number" id="year8" min="${year || 2000}" max="2100" value="${y}"></label><label>학생 명단 파일<input type="file" id="file8" accept=".xlsx"></label></div>
 <p class="area">같은 학년도에는 새 학생만 추가됩니다. 같은 학번의 이름이 다르면 등록을 멈춥니다. 다음 학년도에는 기존 명단과 수업 참여 기록을 보관하고 새로 신청받습니다.</p>
 <div id="message8" role="status"></div><button class="btn" id="save8" type="button" disabled>확인 후 등록</button></section>
 ${
   year
     ? `<section class="box room6"><h2>${year}학년도 사전 명단 · ${rows.length}명</h2>
 <div class="row"><label>가입 상태<select id="status8"><option value="">전체</option>${['미가입', '승인 대기', '승인 완료', '계정 변경 대기', '수업 미참여'].map((k) => `<option value="${k}">${k} (${rows.filter((r) => r.status === k).length}명)</option>`).join('')}</select></label>
 <label>학번 또는 이름<input id="find8" type="search" autocomplete="off"></label></div>
 <div id="rows8" style="max-height:390px;overflow:auto"></div></section>`
     : ''
 }`;
}
function rows8() {
  const box = $('#rows8');
  if (!box || !ADMIN6 || !pre8?.rows) return;
  const q = $('#find8').value.trim().replace(/\s/g, ''),
    status = $('#status8').value;
  const filtered = pre8.rows
    .filter((m) => (!status || m.status === status) && (!q || id8(m).includes(q) || m.name.includes(q)))
    .sort((a, b) => id8(a) - id8(b));
  box.innerHTML = `<table class="ttbl" style="width:100%"><caption>${filtered.length}명 · 학습량은 계정별 누적 채점 문항 수</caption><thead><tr><th>학번</th><th>이름</th><th>상태</th><th>계정</th><th>학습량</th></tr></thead><tbody>${filtered.map((m) => `<tr><td>${id8(m)}</td><td>${esc(m.name)}</td><td>${m.status}</td><td>${esc(m.email || '–')}</td><td>${m.count === null ? '–' : m.count + '문항'}</td></tr>`).join('')}</tbody></table>`;
}
document.addEventListener('input', (e) => {
  if (e.target.id === 'find8') rows8();
});
document.addEventListener('change', async (e) => {
  if (e.target.id === 'status8') rows8();
  if (e.target.id !== 'file8' || !ADMIN6) return;
  const msg = $('#message8'),
    btn = $('#save8'),
    file = e.target.files[0];
  btn.disabled = true;
  btn.onclick = null;
  if (!file) {
    msg.textContent = '';
    return;
  }
  msg.textContent = '엑셀 확인 중…';
  try {
    const items = await readRoster8(file);
    if (e.target.files[0] !== file) return;
    const old = new Map(pre8.rows.map((m) => [id8(m), m]));
    const conflicts = items.filter(
      (m) => old.has(id8(m)) && studyProfile(m) !== studyProfile(old.get(id8(m))),
    );
    const preview = () => {
      const year = Number($('#year8').value),
        same = year === pre8.year;
      btn.disabled = !!(same && conflicts.length) || !$('#year8').checkValidity() || !year;
      msg.textContent =
        same && conflicts.length
          ? '이름이 다른 학번을 확인하세요. ' + conflicts.slice(0, 8).map(id8).join(', ')
          : '총 ' +
            items.length +
            '명 중 신규 ' +
            items.filter((m) => !same || !old.has(id8(m))).length +
            '명 · 미리보기 ' +
            items
              .slice(0, 3)
              .map((m) => id8(m) + ' ' + m.name)
              .join(', ');
    };
    $('#year8').oninput = preview;
    preview();
    btn.onclick = async () => {
      if (!ADMIN6 || !gLive() || !pre8 || btn.disabled || e.target.files[0] !== file) return;
      const year = Number($('#year8').value),
        current = pre8.year;
      const question =
        current && current !== year
          ? '기존 수업 참여를 종료하고 ' +
            year +
            '학년도로 전환합니다. 학생은 다시 신청해야 합니다. 계속할까요?'
          : year + '학년도 명단에 등록할까요? 학생 정보 네 항목만 학교 저장소에 전송합니다.';
      if (!confirm(question)) return;
      btn.disabled = true;
      e.target.disabled = true;
      $('#year8').disabled = true;
      try {
        const j = await gcall({ act: 'pre_save8', year, current, items, confirmYear: year });
        alert(j.added + '명 추가 · 전체 ' + j.total + '명');
        location.reload();
      } catch (error) {
        msg.textContent =
          {
            year: '학년도와 기존 명단을 확인하고 새로고침하세요.',
            existing_member:
              '현재 신청자와 참여 학생을 빠짐없이 포함하세요. 명단과 다른 신청은 먼저 확인하세요.',
            number_conflict: '이미 등록된 학번과 이름 또는 계정이 다릅니다.',
          }[error.code] || '등록 결과를 새로고침해서 확인하세요.';
        btn.disabled = false;
        e.target.disabled = false;
        $('#year8').disabled = false;
      }
    };
  } catch (err) {
    if (e.target.files[0] === file) msg.textContent = err.message;
  }
});

function vStudents() {
  const head = `<div class="run"><span>학생 관리</span><button class="lnk" type="button" data-room-op="refresh">새로고침</button></div><h1>학생 관리</h1>`;
  const gate = gateT(head);
  if (gate) return gate;
  if (!roomReady)
    return head + '<p>계정 권한을 확인하고 있습니다. 확인에 실패하면 위의 다시 시도 버튼을 눌러 주세요.</p>';
  if (!OWNER) return head + '<p>교사 전용 화면입니다. <a href="#rooms">내 수업으로 이동</a></p>';
  const loading = ADMIN6 ? needLog(head) : '';
  if (loading) return loading;
  const active = new Set(),
    wait = [];
  for (const r of ROOMS)
    for (const m of r.members)
      if (m.at) active.add(m.email);
      else wait.push([r, m]);
  const old =
    ADMIN6 && !year8
      ? roster().filter((s) => !active.has(s.email) && !wait.some(([, m]) => m.email === s.email))
      : [];
  const heading = `<p class="area">${ADMIN6 ? '전체 수업' : '담당 수업'} · 참여 학생 ${active.size}명 · 승인 대기 ${wait.length}건</p>`;
  const pending = wait
    .map(
      ([r, m]) =>
        `<div class="room6" data-rid="${esc(r.id)}"><b>${esc(r.title)}${r.paused ? ' (운영 중지)' : ''}</b>${memberLine(m, r)}</div>`,
    )
    .join('');
  const groups = ROOMS.map((r) => {
    const ms = r.members.filter((m) => m.at).sort((a, b) => a.g - b.g || a.c - b.c || a.n - b.n);
    return `<section class="box room6" data-rid="${esc(r.id)}"><h2>${esc(r.title)} · ${ms.length}명</h2><p class="area">담당 교사 ${esc(r.email)}${r.paused ? ' · 운영 중지' : ''}</p>${ms.map((m) => memberLine(m, r)).join('') || '<p>아직 승인된 학생이 없습니다.</p>'}</section>`;
  }).join('');
  return (
    head +
    heading +
    prePanel8() +
    `<section class="box"><h2>참여 승인</h2>${pending || '<p>대기 중인 신청이 없습니다.</p>'}<p class="area"><a href="#rooms">수업 관리</a>에서 참여 코드를 복사해 학생에게 전달하세요. 학생이 ‘내 수업’에서 신청하면 여기에 표시됩니다.</p></section><h2>수업별 학생 명단</h2>` +
    (groups || '<p>아직 수업이 없습니다. <a href="#rooms">교사 등록 및 첫 수업 만들기 →</a></p>') +
    (old.length
      ? `<section class="box room6"><h2>수업 미등록 학생 · ${old.length}명</h2><p class="area">채점 또는 제출 기록이 있는 계정입니다. 참여 승인 전에는 담당 교사에게 기존 기록이 공개되지 않습니다.</p>${old.map((s) => `<div class="row member6"><span>${esc(stuLab(s))} · ${esc(s.email)}</span></div>`).join('')}</section>`
      : '') +
    '<p><a href="#notes">학생 풀이노트</a> · <a href="#stats">반별 통계</a></p>'
  );
}

function roomPanel() {
  if (OWNER) return staffMenu();
  if (!roomReady || !gLive()) return '';

  return `<section class="box"><div class="row"><b>${roomHeading()}</b><span class="area">${ROOMS.length ? '참여 중 ' + ROOMS.filter((x) => x.active).length + '개' : '선생님에게 받은 코드로 수업에 참여하세요.'}</span><a href="#rooms">${OWNER ? '관리하기' : '수업 참여 및 확인'} →</a></div></section>`;
}
function roomForm(r) {
  return `<div class="row"><label>수업명<input data-title maxlength="50" value="${esc(r?.title || '')}" placeholder="예) 2학년 미적분 A"></label><label>담당 교사 구글 이메일<input data-mail type="email" maxlength="160" value="${esc(r?.email || '')}" placeholder="학교 구글 계정"></label><button type="button" class="btn" data-room-op="${r ? 'transfer' : 'create'}">${r ? '변경 저장' : '수업 만들기'}</button></div>`;
}
function roomCard(r) {
  const members = r.members || [],
    pending = members.filter((m) => !m.at),
    active = members.filter((m) => m.at);
  const line = (m) => memberLine(m, r);
  return `<section class="box room6" data-rid="${esc(r.id)}"><h2>${esc(r.title)} ${r.paused ? '<small>운영 중지</small>' : ''}</h2>${
    OWNER
      ? `
 <p class="area">담당 교사 · ${esc(r.email)}</p>
 ${r.paused ? '' : `<div class="row"><span>참여 코드</span><strong style="letter-spacing:.08em">${esc(r.code)}</strong><button type="button" class="lnk" data-room-op="copy">복사</button><button type="button" class="lnk" data-room-op="rotate">코드 재발급</button></div>`}
 <h3>승인 대기 · ${pending.length}명</h3>${pending.map(line).join('')}
 <details><summary>참여 학생 · ${active.length}명</summary>${active.map(line).join('')}</details>
 ${ADMIN6 ? `<details><summary>수업명·담당 교사 변경 및 운영 권한</summary>${roomForm(r)}<button type="button" class="lnk" data-room-op="pause">${r.paused ? '수업 재개' : '수업 중지 및 교사 접근 차단'}</button></details>` : ''}`
      : `<div class="row"><b>${r.paused ? '수업 중지' : r.active ? '참여 중' : '교사 승인 대기'}</b>${r.active ? '<a href="#tasks">내 과제 보기</a>' : ''}<button type="button" class="lnk" data-room-op="leave">${r.active || r.paused ? '수업 나가기' : '신청 취소'}</button></div>`
  }</section>`;
}
function vRooms() {
  const head = `<div class="run"><span>수업</span><button class="lnk" type="button" data-room-op="refresh">새로고침</button></div><h1>${roomHeading()}</h1>`;
  const gate = gateT(head);
  if (gate) return gate;
  if (!roomReady) return head + '<p>수업 정보를 확인하고 있어요.</p>';
  return (
    head +
    devicePanel17() +
    (OWNER
      ? `<p><a href="#students">학생 관리 · 참여 승인과 명단 보기 →</a></p><p class="area">참여 코드를 학생에게 전달하고 이름과 계정을 확인한 뒤 승인하세요. 승인 이후의 채점 기록과 이 수업으로 제출한 풀이만 담당 교사에게 보입니다.</p>
 ${ADMIN6 ? `<section class="box room6"><h2>교사 등록 및 수업 만들기</h2><p class="area">수업마다 담당 교사 한 명을 지정합니다. 같은 교사에게 여러 수업을 맡기거나 본인 계정으로 수업을 만들 수 있습니다. 학교 Google Workspace 또는 Gmail 계정을 입력하세요.</p>${roomForm(null)}</section>` : '<p><a href="#tasks">과제 내기</a> · <a href="#notes">첨삭하기</a> · <a href="#stats">학습 통계</a></p>'}`
      : `<section class="box room6"><h2>수업 참여 신청</h2><p>승인되면 이름·학반·번호·이메일과 승인 이후 채점 기록, 이 수업에 제출한 풀이를 담당 교사가 볼 수 있어요. 개인 오답노트와 학습지는 그대로 유지돼요.</p>
 ${studyProfile(stuGet()) ? `<div class="row"><label>참여 코드<input id="join6" maxlength="18" placeholder="12자리 코드" autocomplete="off"></label><button type="button" class="btn" data-room-op="join">참여 신청</button></div>${year8 ? `<p class="area">${year8}학년도 명단과 학년, 반, 번호, 이름이 일치해야 신청됩니다.</p><label style="display:block"><input style="width:auto" type="checkbox" id="change8"> 이미 연결된 구글 계정을 이 계정으로 변경 요청 (관리자 확인 필요)</label>` : ''}` : '<a href="#home">목차에서 먼저 내 정보를 등록하세요.</a>'}</section>`) +
    `<div class="dhead"><h2>수업 목록 · ${ROOMS.length}개</h2></div>` +
    ROOMS.map(roomCard).join('')
  );
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-room-op]');
  if (!b || roomBusy) return;
  const op = b.dataset.roomOp,
    box = b.closest('.room6'),
    room = box?.dataset.rid,
    r = ROOMS.find((x) => x.id === room);
  if (op === 'refresh') {
    gBoot();
    return;
  }
  if (op === 'copy') {
    try {
      await navigator.clipboard.writeText(r.code);
      toast('참여 코드를 복사했어요');
    } catch {
      toast('표시된 참여 코드를 직접 복사하세요');
    }
    return;
  }
  const q = { act: 'room6', op, room, member: b.dataset.member };
  if (op === 'create' || op === 'transfer') {
    q.email = box.querySelector('[data-mail]').value.trim().toLowerCase();
    q.title = box.querySelector('[data-title]').value.trim();
    if (!q.title || !q.email || !box.querySelector('[data-mail]').checkValidity())
      return toast('수업명과 이메일을 확인하세요');
    if (
      !confirm(
        q.title +
          ' · ' +
          q.email +
          '\n이 계정에 수업 관리 권한을 부여합니다.' +
          (r && r.email !== q.email
            ? '\n기존 학생 명단, 채점 내역 및 제출물을 인계하고 참여 코드를 변경합니다.'
            : ''),
      )
    )
      return;
  }
  if (op === 'join') {
    q.change = !!$('#change8')?.checked;
    q.code = $('#join6').value.trim();
    q.stu = stuGet();
    if (!q.code) return toast('참여 코드를 입력하세요');
    if (!studyProfile(q.stu)) return toast('학년, 반, 번호, 이름을 먼저 저장하세요');
  }
  const ask = {
    change8:
      '학생 본인과 새 이메일을 직접 확인하셨나요? 이전 계정의 모든 수업 연결을 해제하고 새 계정으로 이 수업만 승인합니다. 개인 기록은 이전되지 않습니다.',
    remove:
      b.textContent === '거절'
        ? '참여 신청을 거절할까요?'
        : '명단에서 제외할까요? 학생의 개인 학습 기록은 유지됩니다.',
    pause: r?.paused
      ? '새 코드로 수업을 재개할까요?'
      : '담당 교사의 수업 접근을 차단하고 기존 코드를 중지할까요?',
    leave: '이 수업 참여를 취소할까요? 개인 학습 기록은 유지됩니다.',
    rotate: '새 코드를 발급할까요? 기존 코드는 더 이상 사용할 수 없습니다.',
  };
  if (ask[op] && !confirm(ask[op])) return;
  roomBusy = true;
  b.disabled = true;
  const applying = op === 'join',
    approving = op === 'approve' || op === 'change8';
  if (applying || approving)
    notice18(
      'wait',
      applying ? '참여 신청을 보내고 있어요' : '수업 참여를 승인하고 있어요',
      '결과가 나올 때까지 잠시 기다려 주세요.',
    );
  try {
    const result = await gcall(q);
    if (applying)
      notice18(
        'ok',
        '수업 참여를 신청했어요',
        (result.roomTitle ? result.roomTitle + '\n' : '') +
          '선생님이 승인하면 문제를 풀 수 있어요. 다시 신청하지 않아도 됩니다.',
      );
    else if (approving) notice18('ok', '수업 참여를 승인했어요', r?.title || '수업에 참여할 수 있습니다.');
    else toast('저장했어요');
    pre8 = null;
    LOG = null;
    NOTES = null;
    TASKS = [];
    roomReady = false;
    ROOMS = [];
    await gBoot();
    if (!roomReady) entrance15();
  } catch (err) {
    const message =
      {
        forbidden: '수업 권한이 변경됐어요. 새로고침하세요.',
        not_listed: '학교 명단과 일치하지 않습니다. 학년·반·번호·이름을 확인하세요.',
        bound: '다른 계정이나 학번이 연결되어 있습니다. 관리자에게 문의하세요.',
        pending: '이 학번은 이미 신청 중입니다. 관리자에게 문의하세요.',
        profile_mismatch: '기존 학습 기록과 학생 정보가 다릅니다. 이전에 등록한 정보를 확인해 주세요.',
        bad_code: '코드를 확인하거나 새 코드를 요청하세요.',
        already: '이미 신청한 수업입니다.',
        invalid_room: '이메일과 수업명을 확인하세요.',
        duplicate_room: '같은 수업명이 있어요.',
        login: '다시 로그인하세요.',
      }[err.code] || '서버 응답을 받지 못했어요. 수업 목록을 확인한 뒤 다시 시도하세요.';
    if (applying || approving)
      notice18(
        'error',
        err.code === 'already'
          ? '이미 신청한 수업이에요'
          : applying
            ? '신청 결과를 확인해 주세요'
            : '승인 결과를 확인해 주세요',
        message,
      );
    else toast(message);
  } finally {
    roomBusy = false;
    b.disabled = false;
  }
});
function roomPad() {
  const sel = $('#roomPad'),
    rs = ROOMS.filter((r) => r.active);
  sel.hidden = !GMODE || OWNER || !rs.length;
  const fromTask = TASKS.filter(
    (t) =>
      t.room && ('#sheet-' + encodeURIComponent(t.id) === location.hash || '#' + enc(t.ps) === location.hash),
  );
  sel.innerHTML = (rs.length > 1 ? '<option value="">제출 수업 선택</option>' : '') + roomOptions(rs);
  if (fromTask.length === 1) sel.value = fromTask[0].room;
}

let ready11 = false,
  bootError11 = '',
  notesFlight11 = null,
  notesError11 = false,
  saved11 = null;
