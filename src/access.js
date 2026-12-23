import { alertTag, receiveAlerts, resetAlerts } from './alerts.js';
import { callServer } from './api.js';
import { scanBank } from './bank-cache.js';
import { boot } from './boot.js';
import { classesView, roomSignature } from './classes.js';
import { conceptCache } from './concepts.js';
import { online } from './config.js';
import { resetCurriculum } from './curriculum.js';
import { $, esc, toast } from './dom.js';
import { filters } from './filters.js';
import { answerTimer } from './grading-queue.js';
import { updateAccountBar, updateNav } from './nav.js';
import { clearNoteImages } from './note-images.js';
import { saveDraft } from './paper-edit.js';
import { paper } from './paper.js';
import { closeReceipt } from './receipt.js';
import { isLoggedIn, renderLoginButtons } from './session.js';
import { state } from './state.js';
import { savedDevice } from './store.js';
import { clearStrips, clearVault, stripObserver } from './strips.js';
import { studentForm, studentInfo, studentLine, studyProfile } from './student-info.js';
import { syncTimer } from './study-sync.js';
import { resetDesk } from './teacher-desk.js';
import { refreshTasks } from './worksheets.js';

export function canStudy() {
  return !!(
    online &&
    state.allowed &&
    isLoggedIn() &&
    state.roomsLoaded &&
    (state.isTeacher || state.rooms.some((r) => r.active === true && !r.paused))
  );
}
// Clears the questions and the role this browser was given. The next boot asks the server again.
export function closeAccess(signOut = false) {
  lock();
  state.roomsLoaded = false;
  state.isTeacher = state.isAdmin = false;
  state.rooms = [];
  if (signOut) state.session = null;
}
export function reopenAccess() {
  closeAccess();
  if (!state.booting) boot();
  showEntrance();
}
export function lock() {
  resetAlerts();
  conceptCache.clear();
  resetDesk();
  state.notesRequest = null;
  state.previousNotes = null;
  state.tocThemes = null;
  state.allowed = false;
  state.historyPending = false;
  state.historyFailed = false;
  state.accessEpoch++;
  state.syncReady = false;
  state.verifiedProfile = '';
  state.catalogFailed = false;
  if (state.catalogReady) {
    saveDraft();
    clearTimeout(answerTimer);
    clearTimeout(syncTimer);
  }
  resetCurriculum();
  state.catalogReady = false;
  state.catalogRequest = null;
  state.problems = [];
  state.themes = [];
  state.themeByCode = {};
  state.variants = null;
  state.variantsRequested = false;
  state.notes = null;
  state.answerLog = null;
  state.sharedSolutions = [];

  state.tasks = [];
  state.serverAnswers = new Map();
  state.roster = null;
  paper.img = null;
  paper.i = -1;
  paper.strokes = [];
  paper.dirty = false;
  document.querySelectorAll('#pad canvas').forEach((c) => (c.width = c.width));
  $('#dlg').classList.remove('on');
  $('#dlgin').textContent = '';
  $('#pad').classList.remove('on');
  $('#toc').textContent = '';
  $('#q').value = '';
  document.body.style.overflow = '';
  stripObserver.disconnect();
  clearStrips();
  clearVault();
  clearNoteImages();
  state.padRequest++;
  closeReceipt();
  document.body.classList.add('gate15');
  $('#main').textContent = '';
  updateNav();
}
export function showEntrance() {
  document.body.classList.add('gate15');
  state.view = 'entry';
  updateAccountBar();
  let html = '';
  if (!online)
    html =
      '<p>로그인 설정을 불러올 수 없어요. 기존 QR 주소에서 다시 접속해 주세요.</p><button class="btn" id="reload15">다시 연결</button>';
  else if (!isLoggedIn())
    html =
      '<h1>수업에 참여하기</h1><p>선생님께 승인받은 Google 계정으로 로그인하면 문제와 풀이노트가 열려요.</p><label class="keep17"><input type="checkbox" id="remember17" checked> 이 브라우저에서 로그인 유지</label><p class="hint17">개인 기기에서만 사용하세요. 공용 기기는 체크를 해제하고 사용 후 로그아웃하세요.</p><span class="gbtn"></span><div class="help15">처음이라면 로그인 후 학년·반·번호·이름을 등록하고 선생님이 알려 주신 참여 코드를 입력하세요.</div>';
  else if (state.bootError)
    html =
      '<h1>수업 확인이 필요해요</h1><p>' +
      esc(state.bootError) +
      '</p><button id="retryBoot11" class="btn">다시 확인</button>';
  else if (!state.booted || !state.roomsLoaded)
    html = '<h1>수업을 확인하고 있어요</h1><p>잠시만 기다려 주세요.</p>';
  else if (canStudy())
    html = state.catalogFailed
      ? '<h1>문제를 불러오지 못했어요</h1><button id="retryData11" class="btn">다시 시도</button>'
      : '<h1>문제를 준비하고 있어요</h1><p>승인을 확인했어요. 잠시만 기다려 주세요.</p>';
  else {
    const waiting = state.rooms.some((r) => !r.paused && !r.active);
    html =
      '<h1>' +
      (waiting
        ? '선생님의 승인을 기다리고 있어요'
        : state.rooms.length
          ? '이용 중인 수업이 없어요'
          : '수업에 참여하기') +
      '</h1>' +
      '<p>' +
      (waiting
        ? '승인되면 자동으로 열려요.'
        : '학생 정보를 저장하고 참여 코드를 입력하세요. 선생님이 승인하면 문제를 풀 수 있어요.') +
      '</p>' +
      '<button id="retryBoot11" class="btn g">승인 상태 확인</button> ' +
      studentLine() +
      studentForm() +
      (studyProfile(studentInfo()) && !filters.edit ? classesView() : '');
  }
  $('#main').innerHTML =
    '<section class="entry15" aria-live="polite"><div class="mark15">MATH 1UP</div>' + html + '</section>';
  if (!isLoggedIn() && online) renderLoginButtons();
}
// Writing that a lost connection must not close: the pad, or marks and answers not saved yet.
const isWriting = () => $('#pad').classList.contains('on') || !!state.openNote?.dirty;
let offlineNoticeShown = false;
export async function checkAccess(force = false) {
  if (
    state.checkingAccess ||
    !isLoggedIn() ||
    !state.roomsLoaded ||
    document.hidden ||
    state.booting ||
    (!force && Date.now() - state.accessCheckedAt < 60000)
  )
    return;
  const session = state.session;
  state.checkingAccess = true;
  try {
    const j = await callServer({ act: 'access15', version23: !!state.vault, bell27: alertTag });
    if (session !== state.session) return;
    state.accessCheckedAt = Date.now();
    offlineNoticeShown = false;
    scanBank();
    if (
      (j.tag23 && state.vault && j.tag23 !== state.vault.tag) ||
      j.allowed !== state.allowed ||
      j.teacher !== state.isTeacher ||
      j.admin !== state.isAdmin ||
      (j.rooms && roomSignature(j.rooms) !== roomSignature(state.rooms))
    ) {
      reopenAccess();
    } else if (state.allowed) {
      receiveAlerts(j);
      if ((j.rev17 || '') !== state.tasksRevision) await refreshTasks();
    }
  } catch (e) {
    if (session !== state.session) return;
    if (!isLoggedIn() || e?.code === 'login') reopenAccess();
    else if (Date.now() - state.accessCheckedAt > 150000) {
      // Only the server's answer ends access here; a lost connection alone keeps the writing open.
      if (!isWriting()) reopenAccess();
      else if (!offlineNoticeShown) {
        offlineNoticeShown = true;
        toast('연결이 끊겼어요. 쓰던 내용은 그대로 둘게요. 연결되면 이어서 저장하거나 제출하세요.');
      }
    }
  } finally {
    state.checkingAccess = false;
  }
}

export function initAccess() {
  setInterval(() => checkAccess(), 30000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkAccess();
  });
  // Restore back/forward cache via a permission check, without reloading an active tab.
  addEventListener('pageshow', (e) => {
    if (!online || !e.persisted) return;
    if (state.session?.id17 && savedDevice()?.id17 !== state.session.id17) {
      closeAccess(true);
      showEntrance();
      return;
    }
    if (isLoggedIn()) {
      reopenAccess();
    } else {
      closeAccess(true);
      showEntrance();
    }
  });
  document.addEventListener('click', (e) => {
    if (e.target.id === 'reload15') location.reload();
  });
}
