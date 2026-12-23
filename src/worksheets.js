import { canStudy } from './access.js';
import { callServer } from './api.js';
import { roomOptions } from './classes.js';
import { $, esc, toast } from './dom.js';
import { problemLabel } from './exam-labels.js';
import { homeExtras } from './home.js';
import { updateNav } from './nav.js';
import { problemCard, progressOf } from './problems.js';
import { saveRecords } from './records.js';
import { redrawProblem, route } from './router.js';
import { state } from './state.js';
import { studentInfo } from './student-info.js';
import { dueLabel, taskCard } from './tasks.js';

export const encodeSheet = (a) => 's-' + a.map((i) => i.toString(36)).join('-');
export const decodeSheet = (h) => {
  const raw = String(h).trim().toLowerCase().replace(/^#?s-/, '');
  if (!/^[0-9a-z]+(?:-[0-9a-z]+)*$/.test(raw)) return [];
  const ids = raw.split('-').map((x) => parseInt(x, 36));
  return ids.length <= state.problems.length && ids.every((i) => i >= 0 && i < state.problems.length)
    ? ids
    : [];
};
export function worksheetView() {
  const mineTab = location.hash === '#set-my' || (location.hash !== '#set-inbox' && state.isTeacher);
  const tab = (own, txt, n) =>
    `<a href="#set-${own ? 'my' : 'inbox'}" ${mineTab === own ? 'aria-current="page"' : ''}>${txt}<b>${n}</b></a>`;
  const head = `<div class="run"><span>학습지</span><span>${state.isTeacher ? '수업별 배부' : '나의 공부방'}</span></div>
 <h1>학습지</h1><div class="tabs17" aria-label="학습지 구분">${tab(false, state.isTeacher ? '배부한 학습지' : '선생님이 준 학습지', state.tasks.length)}${tab(true, '내가 만든 학습지', state.worksheet.length + '문항')}</div>`;
  if (!mineTab)
    return (
      head +
      `<div class="devices17"><span>${state.isTeacher ? '배부한 과제와 같은 목록입니다. <a href="#tasks">진도 확인 및 관리 →</a>' : '승인된 수업의 과제가 여기에 자동으로 도착해요.'}</span><button type="button" class="lnk" id="refresh17">새로고침</button></div>
 ${state.tasks.length ? '<div class="tasks">' + state.tasks.map((t) => (isBrokenTask(t) ? brokenTaskCard(t) : state.isTeacher ? `<article class="task"><h3><span>${esc(t.title)}</span><small>${dueLabel(t.due)}</small></h3><p class="area">${esc(t.roomTitle || t.target)} · ${t.ps.length}문항</p><a href="#sheet-${encodeURIComponent(t.id)}">학습지 열기 →</a></article>` : taskCard(t))).join('') + '</div>' : '<div class="empty">' + (state.isTeacher ? '아직 배부한 학습지가 없습니다. <a href="#set-my">학습지 만들기 →</a>' : '아직 받은 학습지가 없어요. 선생님이 내 수업에 배부하면 여기에 표시돼요.') + '</div>'}`
    );
  if (!state.worksheet.length)
    return (
      head +
      `<div class="empty">문항 아래 ‘학습지에 담기’를 누르면 여기에 순서대로 모여요.${state.isTeacher ? ' 문항을 담은 뒤 수업을 골라 배부하세요.' : ''}<p><a href="#home">테마에서 문제 고르기 →</a></p></div>`
    );
  const rs = state.rooms.filter((r) => !r.paused);
  const form = !state.isTeacher
    ? ''
    : !rs.length
      ? '<p>배부하려면 먼저 수업을 개설하세요.</p>'
      : state.worksheet.length > 100
        ? '<p>한 번에 100문항까지 배부할 수 있어요. 문항 수를 줄여 주세요.</p>'
        : `<form id="give17" class="box"><h2>수업에 배부하기</h2><p class="area">선택한 수업에서 승인된 학생에게만 과제로 표시됩니다. 배부한 뒤 여기서 문제를 바꿔도 학생에게 보낸 내용은 그대로예요.</p>
 <label>수업<select id="sendRoom17" required><option value="">수업을 선택하세요</option>${roomOptions(rs)}</select></label>
 <label>학습지 제목<input id="title17" maxlength="80" placeholder="예) 이차함수 복습" required></label>
 <label>마감일 (선택)<input id="due17" type="date"></label><label>안내 (선택)<input id="memo17" maxlength="300"></label>
 <button type="submit" class="btn">${state.worksheet.length}문항 배부하기</button></form>`;
  return (
    head +
    `<section class="opener"><div><div class="devices17"><strong>내가 담은 ${state.worksheet.length}문항</strong><button class="lnk" id="clrs" type="button">비우기</button></div>${form}</div>
  <div class="side"><h3>담은 순서</h3><ul class="with">${state.worksheet.map((i, k) => `<li><i>${k + 1}</i>${esc(problemLabel(state.problems[i]))}<em><button data-mv="${k}:-1" type="button" aria-label="앞으로">▲</button> <button data-mv="${k}:1" type="button" aria-label="뒤로">▼</button></em></li>`).join('')}</ul></div></section>
  <div class="sheet">${state.worksheet.map((i, k) => problemCard(i, k + 1)).join('')}</div>`
  );
}
export function isBrokenTask(t) {
  return (
    t.broken || !Array.isArray(t.ps) || !t.ps.length || t.ps.some((i) => !Number.isSafeInteger(i) || i < 0)
  );
}
function taskWarning(t) {
  return state.isTeacher
    ? '저장 오류로 문항이 깨졌어요. 삭제 후 다시 배부하세요'
    : '저장 오류로 문항이 깨졌어요. 선생님께 다시 배부해 달라고 요청하세요.';
}
export function brokenTaskCard(t) {
  return `<article class="task"><h3>${esc(t.title)}</h3><p class="area">${esc(t.roomTitle || t.target || '')} ${esc(t.due || '')} ${esc(t.memo || '')}</p><p role="alert">${taskWarning(t)}</p>${state.isTeacher ? '<button class="lnk" data-tdel="' + esc(t.id) + '" type="button">삭제</button>' : ''}</article>`;
}
export function givenSheetView(id) {
  const t = state.tasks.find((t) => t.id === id);
  const back = `<a href="#set-inbox">← ${state.isTeacher ? '배부한 학습지' : '선생님이 준 학습지'}</a>`;
  if (!t)
    return (
      back + '<div class="empty">배부 목록에 없는 학습지예요. 수업 참여 권한과 배부 대상을 확인하세요.</div>'
    );
  if (isBrokenTask(t)) return back + '<div class="empty">' + taskWarning(t) + '</div>';
  if (t.ps.some((i) => !state.problems[i]))
    return (
      back + '<div class="empty">문항 목록에서 일부 문항을 찾지 못했어요. 문항을 다시 확인해 주세요.</div>'
    );
  return `<div class="run">${back}<span>${t.ps.length}문항</span></div><h1>${esc(t.title)}</h1>
 <div class="devices17"><b>${esc(t.roomTitle || t.target || '수업 과제')}</b><span>${t.due ? '마감 ' + esc(t.due) : '기한 없음'}</span></div>
 ${t.memo ? '<p>' + esc(t.memo) + '</p>' : ''}<div class="sheet">${t.ps.map((i, k) => problemCard(i, k + 1)).join('')}</div>`;
}
let refreshingTasks = false;
export async function refreshTasks() {
  if (refreshingTasks || !canStudy() || state.historyPending || state.booting) return;
  refreshingTasks = true;
  const session = state.session,
    rev = state.accessEpoch;
  try {
    const r = await callServer({ act: 'tasks', stu: studentInfo() });
    if (session !== state.session || state.accessEpoch !== rev || state.booting) return;
    state.tasks = r.tasks || [];
    state.tasksRevision = r.rev17 || '';
    state.serverAnswers = new Map(r.mine || []);
    updateNav();
    if (
      $('#refresh17') ||
      (!state.isTeacher && state.view === 'tasks') ||
      (location.hash.startsWith('#sheet-') && !state.tasks.some((t) => '#sheet-' + t.id === location.hash))
    )
      route(true);
    else if (!state.isTeacher && state.view === 'home' && $('#history16'))
      $('#history16').innerHTML = homeExtras();
  } catch (e) {
    if (session === state.session) toast('학습지 목록을 새로 불러오지 못했어요. 잠시 후 다시 확인해 주세요.');
  } finally {
    refreshingTasks = false;
  }
}
let sendingSheet = false;
export function sharedSheetView(h) {
  const ids = decodeSheet(h);
  if (!ids.length) return `<h1>학습지</h1><div class="empty">학습지 코드가 올바르지 않아요.</div>`;
  const s = progressOf(ids);
  return `<div class="run"><span>학습지</span><span>${ids.length}문항</span></div>
  <section class="score"><div><b>${ids.length}</b>문항</div><div><b>${s.d}</b>푼 문항</div><div><b class="s">${s.o}</b>맞힌 문항</div><div style="margin-left:auto"><button class="btn g" id="takeset" type="button">내 학습지로 가져오기</button></div></section>
  <div class="sheet">${ids.map((i, k) => problemCard(i, k + 1)).join('')}</div>`;
}

export function replaceWorksheet(ids) {
  state.worksheet = ids;
  saveRecords();
  location.hash = 'set-my';
}
export function toggleInWorksheet(i) {
  const k = state.worksheet.indexOf(i);
  k < 0 ? state.worksheet.push(i) : state.worksheet.splice(k, 1);
  saveRecords();
  redrawProblem(i);
  toast(k < 0 ? '학습지에 담았어요' : '학습지에서 뺐어요');
  if (state.view === 'set') route(true);
}
export function moveInWorksheet(k, step) {
  const list = state.worksheet,
    j = k + step;
  if (j < 0 || j >= list.length) return;
  [list[k], list[j]] = [list[j], list[k]];
  saveRecords();
  route(true);
}
export function clearWorksheet() {
  if (!confirm('내가 담은 문항을 비울까요? 배부한 학습지와 받은 학습지는 남습니다.')) return;
  state.worksheet = [];
  saveRecords();
  route();
}

export function initWorksheets() {
  document.addEventListener('click', (e) => {
    if (e.target.id === 'refresh17') {
      e.target.disabled = true;
      refreshTasks().finally(() => (e.target.disabled = false));
    }
  });
  document.addEventListener('submit', async (e) => {
    if (e.target.id !== 'give17') return;
    e.preventDefault();
    if (sendingSheet || !state.isTeacher || !canStudy()) return;
    const room = $('#sendRoom17').value,
      title = $('#title17').value.trim(),
      due = $('#due17').value,
      memo = $('#memo17').value.trim(),
      ps = state.worksheet.slice();
    if (!title || !state.rooms.some((r) => r.id === room && !r.paused) || !ps.length || ps.length > 100)
      return toast('수업과 제목, 문항 수를 확인해 주세요.');
    const btn = e.target.querySelector('button');
    sendingSheet = btn.disabled = true;
    try {
      const { id } = await callServer({ act: 'task_save', room, title, due, memo, ps, target: '전체' });
      if (!state.tasks.some((t) => t.id === id))
        state.tasks.unshift({
          id,
          title,
          due,
          memo,
          ps,
          room,
          roomTitle: state.rooms.find((r) => r.id === room)?.title,
        });
      state.answerLog = null;
      updateNav();
      toast('수업에 배부했어요. 과제에서 진도를 확인하세요.');
      if (state.view === 'set') location.hash = 'set-inbox';
    } catch (e) {
      toast(
        e?.code === 'save_failed'
          ? '배부가 저장되지 않았어요'
          : '배부 결과를 확인하지 못했어요. 다시 보내기 전에 배부 목록을 확인하세요.',
      );
    } finally {
      sendingSheet = btn.disabled = false;
    }
  });
}
