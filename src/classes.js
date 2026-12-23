import { showEntrance } from './access.js';
import { knownStudents, loginGate, requireLog } from './answer-log.js';
import { callServer } from './api.js';
import { boot } from './boot.js';
import { online } from './config.js';
import { $, esc, toast } from './dom.js';
import { updateAccountBar } from './nav.js';
import { showReceipt } from './receipt.js';
import { rosterPanel } from './roster.js';
import { devicePanel, isLoggedIn } from './session.js';
import { state } from './state.js';
import { studentInfo, studentLabel, studyProfile } from './student-info.js';
import { encodeSheet } from './worksheets.js';

export const roomSignature = (rs) =>
  JSON.stringify(
    rs
      .map((x) => [x.id, !!x.active, !!x.paused, x.title])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  );
let roomBusy = false;
export const roomName = (id) => state.rooms.find((r) => r.id === id)?.title || '이전 수업';
const roomHeading = () => (state.isTeacher ? (state.isAdmin ? '교사·수업 관리' : '담당 수업') : '내 수업');
export const roomOptions = (rs) =>
  rs.map((r) => `<option value="${esc(r.id)}">${esc(r.title)}</option>`).join('');
export function applyRooms(j) {
  if (!Array.isArray(j.rooms)) return;
  if (j.year !== undefined) schoolYear = j.year;
  state.isAdmin = !!j.admin;
  state.rooms = j.rooms;
  state.roomsLoaded = true;
  updateAccountBar();
}
function staffMenu() {
  if (!state.isTeacher || !state.roomsLoaded || !isLoggedIn()) return '';
  const pending = state.rooms.reduce((n, r) => n + r.members.filter((m) => !m.at).length, 0);
  return `<div class="staffMenu"><a href="#rooms"><b>${state.isAdmin ? '교사 관리' : '담당 수업'}</b><span>${state.isAdmin ? '교사 등록 · 수업 만들기 · 담당 변경' : '참여 코드 · 수업 목록'} →</span></a><a href="#students"><b>학생 관리${pending ? ' · 승인 대기 ' + pending + '명' : ''}</b><span>참여 승인 · 학생 명단 · 수업에서 제외 →</span></a></div>`;
}
function memberLine(m, r) {
  return `<div class="row member6"><span>${esc(studentLabel(m))}<br><small class="area">${esc(m.email)}</small></span>${schoolYear && !m.at ? '<small>명단 일치</small>' : ''}${m.change && !m.at ? (state.isAdmin && !r.paused ? `<button class="btn" type="button" data-member="${esc(m.id)}" data-room-op="change8">계정 변경 승인</button>` : '<small>관리자 확인 필요</small>') : !m.at && !r.paused ? `<button type="button" class="btn" data-room-op="approve" data-member="${esc(m.id)}">승인</button>` : ''}<button type="button" class="lnk" data-room-op="remove" data-member="${esc(m.id)}">${m.at ? '수업에서 제외' : '거절'}</button></div>`;
}
let schoolYear = 0;
export function studentsView() {
  const head = `<div class="run"><span>학생 관리</span><button class="lnk" type="button" data-room-op="refresh">새로고침</button></div><h1>학생 관리</h1>`;
  const gate = loginGate(head);
  if (gate) return gate;
  if (!state.roomsLoaded)
    return head + '<p>계정 권한을 확인하고 있습니다. 확인에 실패하면 위의 다시 시도 버튼을 눌러 주세요.</p>';
  if (!state.isTeacher) return head + '<p>교사 전용 화면입니다. <a href="#rooms">내 수업으로 이동</a></p>';
  const loading = state.isAdmin ? requireLog(head) : '';
  if (loading) return loading;
  const active = new Set(),
    wait = [];
  for (const r of state.rooms)
    for (const m of r.members)
      if (m.at) active.add(m.email);
      else wait.push([r, m]);
  const old =
    state.isAdmin && !schoolYear
      ? knownStudents().filter((s) => !active.has(s.email) && !wait.some(([, m]) => m.email === s.email))
      : [];
  const heading = `<p class="area">${state.isAdmin ? '전체 수업' : '담당 수업'} · 참여 학생 ${active.size}명 · 승인 대기 ${wait.length}건</p>`;
  const pending = wait
    .map(
      ([r, m]) =>
        `<div class="room6" data-rid="${esc(r.id)}"><b>${esc(r.title)}${r.paused ? ' (운영 중지)' : ''}</b>${memberLine(m, r)}</div>`,
    )
    .join('');
  const groups = state.rooms
    .map((r) => {
      const ms = r.members.filter((m) => m.at).sort((a, b) => a.g - b.g || a.c - b.c || a.n - b.n);
      return `<section class="box room6" data-rid="${esc(r.id)}"><h2>${esc(r.title)} · ${ms.length}명</h2><p class="area">담당 교사 ${esc(r.email)}${r.paused ? ' · 운영 중지' : ''}</p>${ms.map((m) => memberLine(m, r)).join('') || '<p>아직 승인된 학생이 없습니다.</p>'}</section>`;
    })
    .join('');
  return (
    head +
    heading +
    rosterPanel() +
    `<section class="box"><h2>참여 승인</h2>${pending || '<p>대기 중인 신청이 없습니다.</p>'}<p class="area"><a href="#rooms">수업 관리</a>에서 참여 코드를 복사해 학생에게 전달하세요. 학생이 ‘내 수업’에서 신청하면 여기에 표시됩니다.</p></section><h2>수업별 학생 명단</h2>` +
    (groups || '<p>아직 수업이 없습니다. <a href="#rooms">교사 등록 및 첫 수업 만들기 →</a></p>') +
    (old.length
      ? `<section class="box room6"><h2>수업 미등록 학생 · ${old.length}명</h2><p class="area">채점 또는 제출 기록이 있는 계정입니다. 참여 승인 전에는 담당 교사에게 기존 기록이 공개되지 않습니다.</p>${old.map((s) => `<div class="row member6"><span>${esc(studentLabel(s))} · ${esc(s.email)}</span></div>`).join('')}</section>`
      : '') +
    '<p><a href="#notes">학생 풀이노트</a> · <a href="#stats">반별 통계</a></p>'
  );
}
export function roomPanel() {
  if (state.isTeacher) return staffMenu();
  if (!state.roomsLoaded || !isLoggedIn()) return '';

  return `<section class="box"><div class="row"><b>${roomHeading()}</b><span class="area">${state.rooms.length ? '참여 중 ' + state.rooms.filter((x) => x.active).length + '개' : '선생님에게 받은 코드로 수업에 참여하세요.'}</span><a href="#rooms">${state.isTeacher ? '관리하기' : '수업 참여 및 확인'} →</a></div></section>`;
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
    state.isTeacher
      ? `
 <p class="area">담당 교사 · ${esc(r.email)}</p>
 ${r.paused ? '' : `<div class="row"><span>참여 코드</span><strong style="letter-spacing:.08em">${esc(r.code)}</strong><button type="button" class="lnk" data-room-op="copy">복사</button><button type="button" class="lnk" data-room-op="rotate">코드 재발급</button></div>`}
 <h3>승인 대기 · ${pending.length}명</h3>${pending.map(line).join('')}
 <details><summary>참여 학생 · ${active.length}명</summary>${active.map(line).join('')}</details>
 ${state.isAdmin ? `<details><summary>수업명·담당 교사 변경 및 운영 권한</summary>${roomForm(r)}<button type="button" class="lnk" data-room-op="pause">${r.paused ? '수업 재개' : '수업 중지 및 교사 접근 차단'}</button></details>` : ''}`
      : `<div class="row"><b>${r.paused ? '수업 중지' : r.active ? '참여 중' : '교사 승인 대기'}</b>${r.active ? '<a href="#tasks">내 과제 보기</a>' : ''}<button type="button" class="lnk" data-room-op="leave">${r.active || r.paused ? '수업 나가기' : '신청 취소'}</button></div>`
  }</section>`;
}
export function classesView() {
  const head = `<div class="run"><span>수업</span><button class="lnk" type="button" data-room-op="refresh">새로고침</button></div><h1>${roomHeading()}</h1>`;
  const gate = loginGate(head);
  if (gate) return gate;
  if (!state.roomsLoaded) return head + '<p>수업 정보를 확인하고 있어요.</p>';
  return (
    head +
    devicePanel() +
    (state.isTeacher
      ? `<p><a href="#students">학생 관리 · 참여 승인과 명단 보기 →</a></p><p class="area">참여 코드를 학생에게 전달하고 이름과 계정을 확인한 뒤 승인하세요. 승인 이후의 채점 기록과 이 수업으로 제출한 풀이만 담당 교사에게 보입니다.</p>
 ${state.isAdmin ? `<section class="box room6"><h2>교사 등록 및 수업 만들기</h2><p class="area">수업마다 담당 교사 한 명을 지정합니다. 같은 교사에게 여러 수업을 맡기거나 본인 계정으로 수업을 만들 수 있습니다. 학교 Google Workspace 또는 Gmail 계정을 입력하세요.</p>${roomForm(null)}</section>` : '<p><a href="#tasks">과제 내기</a> · <a href="#notes">첨삭하기</a> · <a href="#stats">학습 통계</a></p>'}`
      : `<section class="box room6"><h2>수업 참여 신청</h2><p>승인되면 이름·학반·번호·이메일과 승인 이후 채점 기록, 이 수업에 제출한 풀이를 담당 교사가 볼 수 있어요. 개인 오답노트와 학습지는 그대로 유지돼요.</p>
 ${studyProfile(studentInfo()) ? `<div class="row"><label>참여 코드<input id="join6" maxlength="18" placeholder="12자리 코드" autocomplete="off"></label><button type="button" class="btn" data-room-op="join">참여 신청</button></div>${schoolYear ? `<p class="area">${schoolYear}학년도 명단과 학년, 반, 번호, 이름이 일치해야 신청됩니다.</p><label style="display:block"><input style="width:auto" type="checkbox" id="change8"> 이미 연결된 구글 계정을 이 계정으로 변경 요청 (관리자 확인 필요)</label>` : ''}` : '<a href="#home">목차에서 먼저 내 정보를 등록하세요.</a>'}</section>`) +
    `<div class="dhead"><h2>수업 목록 · ${state.rooms.length}개</h2></div>` +
    state.rooms.map(roomCard).join('')
  );
}
export function fillPadRooms() {
  const sel = $('#roomPad'),
    rs = state.rooms.filter((r) => r.active);
  sel.hidden = !online || state.isTeacher || !rs.length;
  const fromTask = state.tasks.filter(
    (t) =>
      t.room &&
      ('#sheet-' + encodeURIComponent(t.id) === location.hash || '#' + encodeSheet(t.ps) === location.hash),
  );
  sel.innerHTML = (rs.length > 1 ? '<option value="">제출 수업 선택</option>' : '') + roomOptions(rs);
  if (fromTask.length === 1) sel.value = fromTask[0].room;
}

export function initClasses() {
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-room-op]');
    if (!b || roomBusy) return;
    const op = b.dataset.roomOp,
      box = b.closest('.room6'),
      room = box?.dataset.rid,
      r = state.rooms.find((x) => x.id === room);
    if (op === 'refresh') {
      boot();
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
      q.stu = studentInfo();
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
      showReceipt(
        'wait',
        applying ? '참여 신청을 보내고 있어요' : '수업 참여를 승인하고 있어요',
        '결과가 나올 때까지 잠시 기다려 주세요.',
      );
    try {
      const result = await callServer(q);
      if (applying)
        showReceipt(
          'ok',
          '수업 참여를 신청했어요',
          (result.roomTitle ? result.roomTitle + '\n' : '') +
            '선생님이 승인하면 문제를 풀 수 있어요. 다시 신청하지 않아도 됩니다.',
        );
      else if (approving)
        showReceipt('ok', '수업 참여를 승인했어요', r?.title || '수업에 참여할 수 있습니다.');
      else toast('저장했어요');
      state.roster = null;
      state.answerLog = null;
      state.notes = null;
      state.tasks = [];
      state.roomsLoaded = false;
      state.rooms = [];
      await boot();
      if (!state.roomsLoaded) showEntrance();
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
        showReceipt(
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
}
