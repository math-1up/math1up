import { lock, showEntrance } from './access.js';
import { boot } from './boot.js';
import { online } from './config.js';
import { $, toast } from './dom.js';
import { hasQuestion, unreadNoteCount } from './note-status.js';
import { updateCounts } from './records.js';
import { isLoggedIn, logout, renderLoginButtons } from './session.js';
import { state } from './state.js';
import { accountKey, profileKey } from './store.js';
import { daysLeft, taskProgress } from './tasks.js';
import { isBrokenTask } from './worksheets.js';

export function updateNav() {
  updateCounts();
  const nw = state.notes
    ? state.isTeacher
      ? state.notes.filter((n) => !n.seen || hasQuestion(n)).length
      : unreadNoteCount()
    : 0;
  document
    .querySelectorAll('[data-notes-nav]')
    .forEach((a) => (a.innerHTML = '풀이노트' + (nw ? `<span class="nb">${nw}</span>` : '')));
  if (!online) return;
  updateAccountBar();
  const nt = $('#navtask'),
    ns = $('#navstat');
  nt.hidden = !(isLoggedIn() && (state.isTeacher || state.tasks.length));
  ns.hidden = !(isLoggedIn() && state.isTeacher);
  const left = state.isTeacher
    ? 0
    : state.tasks.filter((t) => {
        if (isBrokenTask(t)) return false;
        const g = taskProgress(t);
        return g.done < g.n && !(t.due && daysLeft(t.due) < 0);
      }).length;
  nt.innerHTML = '과제' + (left ? `<span class="nb">${left}</span>` : '');
}
export function updateAccountBar() {
  const bar = $('#accountBar');
  if (!online) return;
  bar.hidden = false;
  const live = isLoggedIn(),
    staff = live && state.roomsLoaded && state.isTeacher;
  const role = !live
    ? '로그인 전'
    : !state.roomsLoaded
      ? state.booted
        ? '권한 확인 실패'
        : '권한 확인 중'
      : state.isAdmin
        ? '관리자'
        : state.isTeacher
          ? '담당 교사'
          : '학생';
  $('#accountRole').textContent = role;
  $('#accountMail').textContent = live
    ? state.session.email + (state.session.id17 ? ' · 로그인 유지 중' : '')
    : '';
  $('#accountMail').hidden = !live;
  $('#accountLogin').hidden = !!live;
  $('#accountLogout').hidden = !live && profileKey === accountKey(null);
  $('#accountRetry').hidden = !(live && state.booted && !state.roomsLoaded);
  $('#accountStudents').hidden = !staff;
  $('#accountRooms').hidden = !(live && state.roomsLoaded);
  $('#accountRooms').textContent = staff ? (state.isAdmin ? '교사 관리' : '담당 수업') : '내 수업';
  for (const a of bar.querySelectorAll('a')) a.classList.toggle('here', a.hash === location.hash);
}

export function initNav() {
  $('#accountLogout').addEventListener('click', logout);
  $('#accountRetry').addEventListener('click', () => boot());
  if (online) {
    updateAccountBar();
    const expire = () => {
      if (!isLoggedIn() && state.session) {
        lock();
        sessionStorage.removeItem('gb.gt');
        state.session = null;
        state.roomsLoaded = false;
        state.isAdmin = false;
        state.isTeacher = false;
        state.roster = null;
        state.rooms = [];
        state.answerLog = null;
        state.notes = null;
        state.tasks = [];
        state.sharedSolutions = [];

        $('#dlg').classList.remove('on');
        $('#dlgin').textContent = '';
        updateNav();
        updateAccountBar();
        showEntrance();
        renderLoginButtons();
        toast('로그인이 만료됐어요. 다시 로그인하세요.');
      }
    };
    setInterval(expire, 15000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) expire();
    });
  }
}
