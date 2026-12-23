import { canStudy } from './access.js';
import { roomName } from './classes.js';
import { $, esc, toast } from './dom.js';
import { filters } from './filters.js';
import { hasQuestion, noteRounds, readReceipt } from './note-status.js';
import { markSeen } from './notes.js';
import { state } from './state.js';
import { studentLabel } from './student-info.js';

function groupByStudent() {
  const m = new Map();
  for (const n of state.notes) {
    let s = m.get(n.email);
    if (!s) {
      s = { email: n.email, name: n.name, g: n.g, c: n.c, n: n.n, items: [], nw: 0 };
      m.set(n.email, s);
    }
    s.items.push(n);
    if (!n.seen) s.nw++;
  }
  return [...m.values()];
}
// 교사는 목록에서 메타데이터만 탐색한다. 풀이 원본과 첨삭은 선택 후 서버에 요청한다.
export const desk = { scope: '', search: '', filter: 'all', order: 'recent', page: 0, top: 0 };
export let visibleNotes = [];
let notePositions = new Map();
let deskStudents = [];
const DESK_FILTERS = [
  ['all', '전체', () => true],
  ['new', '새 풀이', (n) => !n.seen],
  ['ask', '답변 대기', hasQuestion],
  ['retry', '다시 풀기 요청', (n) => n.status === 'retry'],
  ['waiting', '첨삭 미열람', (n) => noteRounds(n).some((x) => readReceipt(x) === '첨삭 미열람')],
  ['read', '첨삭 열람', (n) => noteRounds(n).some((x) => readReceipt(x) === '첨삭 열람')],
  ['done', '해결 완료', (n) => n.status === 'done'],
];
const studentName = (s) => s.name || s.email || '이름 미입력';
const classOf = (s) => (s.g || 0) + '-' + (s.c || 0);
const classLabel = (s) => (s.g && s.c ? s.g + '학년 ' + s.c + '반' : '학반 미입력');
const bySeat = (a, b) =>
  (a.g || 0) - (b.g || 0) ||
  (a.c || 0) - (b.c || 0) ||
  (a.n || 999) - (b.n || 999) ||
  studentName(a).localeCompare(studentName(b), 'ko');
const shortTime = (t) =>
  new Date(t).toLocaleString('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
export const resetDesk = () => {
  Object.assign(desk, { scope: '', search: '', filter: 'all', order: 'recent', page: 0, top: 0 });
  deskStudents = [];
  visibleNotes = [];
  notePositions.clear();
  state.noteOrder = [];
  filters.stu = '';
};
export function deskView() {
  const students = groupByStudent().sort(bySeat);
  const classes = new Map(students.map((s) => [classOf(s), classLabel(s)]));
  if (!classes.has(desk.scope)) desk.scope = '';
  const options = [['', '전체 학반'], ...classes]
    .map(([v, l]) => `<option value="${v}"${desk.scope === v ? ' selected' : ''}>${l}</option>`)
    .join('');
  const time = state.notesLoadedAt
    ? new Date(state.notesLoadedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
    : '';
  return `<div class="noteTop19"><div><h1>학생 풀이노트</h1><p>${students.length}명 · ${state.notes.length}문항 · 누적 ${state.notes.reduce((a, n) => a + noteRounds(n).length, 0)}회 제출</p></div>
  <div class="noteTime19"><span id="time19" role="status">${time ? '마지막 확인 ' + esc(time) : ''}</span>
  <button class="btn g" type="button" id="grefresh">목록 새로고침</button></div></div>
  <div class="desk19" id="desk19">
  <section class="people19" aria-label="제출 학생"><h2>제출 학생</h2>
   <div class="find19"><select id="cls19" aria-label="학년과 반 선택">${options}</select>
   <input type="search" id="name19" placeholder="이름 또는 번호 검색" aria-label="이름 또는 번호 검색" value="${esc(desk.search)}" autocomplete="off"></div>
   <div id="students19">${studentList(students)}</div>
  </section>
  <section id="items19" tabindex="-1" aria-label="제출 문항">${entryList()}</section></div>`;
}
function studentList(students = groupByStudent().sort(bySeat)) {
  const term = desk.search.replace(/\s/g, '').toLowerCase();
  deskStudents = students.filter(
    (s) =>
      (!desk.scope || desk.scope === classOf(s)) &&
      (!term ||
        [studentName(s), s.n + '번', studentLabel(s), [s.g, s.c, s.n].join('-')].some((v) =>
          v.replace(/\s/g, '').toLowerCase().includes(term),
        )),
  );
  if (!deskStudents.some((s) => s.email === filters.stu)) filters.stu = '';
  let last = '',
    html = `<button type="button" class="person19 all19" data-person19="all" aria-pressed="${!filters.stu}">전체 학생 <span>${deskStudents.length}명</span></button>`;
  for (const [idx, s] of deskStudents.entries()) {
    const c = classOf(s);
    if (last !== c) {
      html += `<h3>${classLabel(s)}</h3>`;
      last = c;
    }
    html += `<button type="button" class="person19" data-person19="${idx}" aria-pressed="${s.email === filters.stu}"><span class="seat19">${s.n ? s.n + '번' : '–'}</span><b>${esc(studentName(s))}</b>${s.nw ? `<span class="fresh19">새 ${s.nw}</span>` : ''}<span class="num19">${s.items.length}문항</span></button>`;
  }
  return html + (deskStudents.length ? '' : '<p class="quiet19">조건에 맞는 학생이 없어요.</p>');
}
function entryList() {
  const who = deskStudents.find((s) => s.email === filters.stu);
  const emails = new Set(deskStudents.map((s) => s.email));
  const rows = who ? who.items : state.notes.filter((n) => emails.has(n.email));
  const count = rows.reduce((a, n) => a + noteRounds(n).length, 0);
  notePositions = new Map(state.notes.map((r, i) => [r, i]));
  const chips = DESK_FILTERS.map(
    ([id, title, fn]) =>
      `<button type="button" data-status19="${id}" aria-pressed="${desk.filter === id}">${title} <b>${rows.filter(fn).length}</b></button>`,
  ).join('');
  visibleNotes = rows
    .filter(DESK_FILTERS.find((a) => a[0] === desk.filter)[2])
    .sort((a, b) =>
      desk.order === 'old'
        ? a.at - b.at
        : desk.order === 'student'
          ? bySeat(a, b) || b.at - a.at
          : b.at - a.at,
    );
  const pages = Math.max(1, Math.ceil(visibleNotes.length / 25));
  desk.page = Math.min(pages - 1, Math.max(0, desk.page));
  const start = 25 * desk.page;
  const sort = [
    ['recent', '최신순'],
    ['old', '오래된순'],
    ['student', '학번순'],
  ]
    .map(([v, l]) => `<option value="${v}"${desk.order === v ? ' selected' : ''}>${l}</option>`)
    .join('');
  const shown = visibleNotes.slice(start, start + 25);
  const fresh = visibleNotes.filter((n) => !n.seen).length;
  const caption = who
    ? studentLabel(who)
    : desk.search
      ? '검색 결과'
      : desk.scope
        ? classLabel(deskStudents[0] || {})
        : '전체 학생';
  return `<div class="noteHead19"><div><h2>${esc(caption)}</h2><p>${who ? esc(who.email) + ' · ' : ''}${rows.length}문항 · 총 ${count}회 제출</p></div>
  ${who ? '<button type="button" class="lnk" id="back19">학생 목록으로</button>' : ''}</div>
  <div class="states19" aria-label="처리 상태">${chips}</div>
  <div class="sort19"><span>${visibleNotes.length ? `${start + 1}–${start + shown.length} / ${visibleNotes.length}문항` : '0문항'}</span>
  ${fresh && (who || desk.filter === 'new') ? `<button class="lnk" type="button" id="seen19">새 풀이 ${fresh}개 확인 표시</button>` : ''}
  <select id="sort19" aria-label="문항 정렬">${sort}</select></div>
  ${shown.length ? `<div class="rows19">${shown.map((n) => noteLine(n, !who)).join('')}</div>` : `<div class="empty">${!state.notes.length ? '아직 제출된 풀이가 없어요.' : !rows.length ? '학생 이름이나 반을 확인해 주세요.' : '이 상태에 해당하는 풀이가 없어요.'}</div>`}
  ${pages > 1 ? `<div class="pages19"><button class="btn g" type="button" data-page19="-1" ${start ? '' : 'disabled'}>이전</button><span>${desk.page + 1} / ${pages}</span><button class="btn g" type="button" data-page19="1" ${desk.page + 1 < pages ? '' : 'disabled'}>다음</button></div>` : ''}`;
}
function noteLine(n, many) {
  const k = notePositions.get(n),
    feedback = readReceipt(n),
    last = n.history?.filter((x) => x.ask).map((x) => x.cnt + '차') || [];
  const stamp = n.at ? shortTime(n.at) : '';
  const meta = [
    n.room && roomName(n.room),
    stamp,
    n.ok === true ? '정답' : n.ok === false ? '오답' : '채점 전',
    n.share ? '공유 중' : '',
  ]
    .filter(Boolean)
    .map(esc)
    .join(' · ');
  const badges = [
    !n.seen && '새 풀이',
    hasQuestion(n) && (last.length ? last.join(', ') + ' ' : '') + '답변 대기',
    n.status === 'retry'
      ? '다시 풀기 요청'
      : n.status === 'done'
        ? '해결 완료'
        : n.status === 'review'
          ? '검토 중'
          : n.status === 'reply'
            ? '답변 완료'
            : '',
    feedback,
  ].filter(Boolean);
  return `<article class="note19">
  <button type="button" class="open19" data-gn="${k}" aria-label="${esc(studentLabel(n) + ' ' + n.label + ' ' + n.cnt + '차 풀이 열기')}">
    <span class="label19">${many ? `<span class="by19">${esc(studentLabel(n))}</span>` : ''}<b>${esc(n.label || '문항 ' + (n.p + 1))}</b><span class="meta19">${meta}</span></span>
    <span class="badges19"><b>${n.cnt}차 제출</b>${badges.map((s) => `<span class="${s === '새 풀이' ? 'unseen19' : s.includes('대기') || s.includes('요청') ? 'todo19' : ''}">${esc(s)}</span>`).join('')}</span>
    <span class="go19">풀이 열기 <span aria-hidden="true">›</span></span>
  </button></article>`;
}
export function paintDesk(all, scroll = false) {
  const list = $('#students19'),
    detail = $('#items19');
  if (!list || !detail || !state.isTeacher || !state.notes) return;
  if (all) {
    desk.top = list.scrollTop;
    list.innerHTML = studentList();
    list.scrollTop = desk.top;
  }
  detail.innerHTML = entryList();
  if (scroll) {
    detail.focus({ preventScroll: true });
    detail.scrollIntoView({ block: 'start' });
  }
}

export function initTeacherDesk() {
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'name19') return;
    desk.search = e.target.value;
    desk.page = 0;
    filters.stu = '';
    desk.filter = 'all';
    $('#students19').scrollTop = 0;
    paintDesk(true);
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'cls19') {
      desk.scope = e.target.value;
      desk.page = 0;
      desk.filter = 'all';
      filters.stu = '';
      $('#students19').scrollTop = 0;
      paintDesk(true);
    }
    if (e.target.id === 'sort19') {
      desk.order = e.target.value;
      desk.page = 0;
      paintDesk(false);
    }
  });
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('#desk19 button');
    if (!b || !state.isTeacher || !state.notes || !canStudy()) return;
    const d = b.dataset;
    if (d.person19 !== undefined) {
      filters.stu = d.person19 === 'all' ? '' : deskStudents[+d.person19]?.email || '';
      desk.page = 0;
      desk.filter = 'all';
      for (const p of document.querySelectorAll('[data-person19]'))
        p.setAttribute('aria-pressed', String(p === b));
      paintDesk(false, matchMedia('(max-width:850px)').matches);
    } else if (d.status19) {
      desk.filter = d.status19;
      desk.page = 0;
      paintDesk(false);
    } else if (d.page19) {
      desk.page += Number(d.page19);
      paintDesk(false, true);
    } else if (b.id === 'back19') {
      filters.stu = '';
      desk.filter = 'all';
      desk.page = 0;
      paintDesk(true);
      $('#name19').focus({ preventScroll: true });
      $('.people19').scrollIntoView({ block: 'start' });
    } else if (b.id === 'seen19') {
      const fresh = visibleNotes.filter((n) => !n.seen);
      if (!fresh.length || !confirm('현재 조건의 새 풀이 ' + fresh.length + '개를 확인한 것으로 표시할까요?'))
        return;
      b.disabled = true;
      const success = await markSeen(fresh);
      toast(success ? '확인으로 표시했어요' : '일부 항목을 확인하지 못했어요. 목록을 새로고침해 주세요.');
      if (!$('#dlg.on')) paintDesk(true);
    }
  });
}
