import { canStudy } from './access.js';
import { callServer } from './api.js';
import { boot } from './boot.js';
import { online } from './config.js';
import { $, esc, toast } from './dom.js';
import { CIRCLED, isMultipleChoice } from './exam-labels.js';
import { filters } from './filters.js';
import { flushAnswers } from './grading-queue.js';
import { updateCounts } from './records.js';
import { route } from './router.js';
import { isLoggedIn } from './session.js';
import { state } from './state.js';
import { accountKey, profileKey, store } from './store.js';
import { hasStudentInfo, studentInfo, studentLine, studyProfile } from './student-info.js';

let syncRequest = null;
export function syncRecords(previous) {
  if (syncRequest) return syncRequest;
  return (syncRequest = runSync(previous).finally(() => {
    syncRequest = null;
  }));
}
function studySnapshot() {
  const m = {};
  for (const [i, x] of Object.entries(state.attempts)) m['a' + i] = [String(x.r), !!x.ok];
  for (const [i, x] of Object.entries(store.get('vt', {}))) m['v' + i] = [String(x.r), !!x.ok];
  for (const i of state.wrong) m['w' + i] = 1;
  state.worksheet.forEach((i, k) => (m['s' + i] = k));
  return m;
}
let syncedSnapshot = studySnapshot();
export const pendingChanges = store.get('syncDelta5', {});
let syncing = false;
export let syncTimer;
let syncedAt = 0;
export let syncStatus = '로그인 정보 확인 중';
let syncError = '';
export function setSyncStatus(label, err = '') {
  syncStatus = label;
  syncError = err;
  document.querySelectorAll('[data-cloud-status]').forEach((el) => {
    el.textContent = label;
  });
  document.querySelectorAll('[data-cloud-change]').forEach((el) => (el.hidden = err !== 'profile_mismatch'));
}
export function syncPanel() {
  if (!online || !isLoggedIn() || state.isTeacher || !state.booted) return '';
  return (
    '<section class="box"><div class="row"><b>기기 간 학습 기록</b><span class="area" data-cloud-status>' +
    esc(syncStatus) +
    '</span><button type="button" id="syncNow" class="lnk">지금 동기화</button></div>' +
    '<p class="area">같은 구글 계정과 학년·반·번호·이름으로 채점, 오답노트, 학습지, 변형문제 기록을 복원합니다. 선생님의 비공개 저장소에 보관되며 미제출 필기는 이 기기에 남아요.</p>' +
    (hasStudentInfo(studentInfo())
      ? '<div>' + studentLine() + '</div>'
      : '<a href="#home">목차에서 내 정보 등록</a>') +
    '<button type="button" class="lnk" id="changeProfile" data-cloud-change ' +
    (syncError === 'profile_mismatch' ? '' : 'hidden') +
    '>진급·전학으로 바뀐 정보 연결</button></section>'
  );
}
export function recordChanges() {
  if (!online || state.isTeacher || profileKey === accountKey(null)) return;
  const now = studySnapshot();
  for (const k of new Set([...Object.keys(syncedSnapshot), ...Object.keys(now)])) {
    if (JSON.stringify(syncedSnapshot[k]) === JSON.stringify(now[k])) continue;
    const t =
      k[0] === 'a' ? state.attempts[k.slice(1)]?.t : k[0] === 'v' ? store.get('vt', {})[k.slice(1)]?.t : 0;
    pendingChanges[k] = [Math.max(t || Date.now(), (pendingChanges[k]?.[0] || 0) + 1), now[k] ?? null];
  }
  syncedSnapshot = now;
  store.set('syncDelta5', pendingChanges);
  if (Object.keys(pendingChanges).length) {
    setSyncStatus(isLoggedIn() ? '이 기기에 저장 · 동기화 대기' : '다시 로그인하면 동기화됩니다', syncError);
    scheduleSync(1800);
  }
}
export function scheduleSync(ms) {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => syncRecords(), ms);
}
function seedChanges() {
  if (store.get('seed5', false)) return;
  const vt = store.get('vt', {});
  for (const [k, v] of Object.entries(syncedSnapshot)) {
    const time = k[0] === 'a' ? state.attempts[k.slice(1)]?.t : k[0] === 'v' ? vt[k.slice(1)]?.t : 1;
    if (!pendingChanges[k]) pendingChanges[k] = [time || 1, v];
  }
  if (store.set('syncDelta5', pendingChanges)) store.set('seed5', true);
}
function applyRecords(events) {
  const next = {},
    wv = [],
    sv = [],
    vt = {};
  for (const [k, [t, v]] of Object.entries(events)) {
    if (v === null) continue;
    const id = k.slice(1),
      i = Number(id);
    if (k[0] === 'v') {
      vt[id] = { t, r: v[0], ok: v[1] };
      continue;
    }
    if (!state.problems[i]) continue;
    if (k[0] === 's') sv.push([i, v]);
    if (k[0] === 'w') wv.push(i);
    if (k[0] === 'a') {
      const r = v[0],
        a = state.problems[i].a;
      next[i] = {
        t,
        r,
        ok:
          a === '전원정답'
            ? CIRCLED.includes(r)
            : isMultipleChoice(state.problems[i])
              ? r === a
              : Number(r) === Number(a),
      };
    }
  }
  sv.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const differs =
    JSON.stringify(state.attempts) !== JSON.stringify(next) ||
    JSON.stringify([...state.wrong]) !== JSON.stringify(wv) ||
    JSON.stringify(state.worksheet) !== JSON.stringify(sv.map((a) => a[0])) ||
    JSON.stringify(store.get('vt', {})) !== JSON.stringify(vt);
  state.attempts = next;
  state.wrong = new Set(wv);
  state.worksheet = sv.map((x) => x[0]);
  const persisted = [
    store.set('tries', next),
    store.set('wrong', wv),
    store.set('set', state.worksheet),
    store.set('vt', vt),
  ].every(Boolean);
  syncedSnapshot = studySnapshot();
  updateCounts();
  if (
    differs &&
    state.view !== 'notes' &&
    !filters.edit &&
    !$('#pad').classList.contains('on') &&
    !$('#dlg').classList.contains('on') &&
    !document.activeElement?.matches('input,textarea,select')
  )
    route(true);
  return persisted;
}
async function runSync(previous) {
  if (
    !online ||
    state.isTeacher ||
    syncing ||
    !state.problems.length ||
    !state.syncReady ||
    profileKey === accountKey(null)
  )
    return;
  if (!isLoggedIn() || accountKey(state.session) !== profileKey) {
    setSyncStatus('다시 로그인하세요');
    return;
  }
  const stu = studentInfo(),
    key = studyProfile(stu);
  if (!key) {
    setSyncStatus('목차에서 학년·반·번호·이름을 입력하세요');
    return;
  }
  syncing = true;
  seedChanges();
  const sent = { ...pendingChanges },
    identity = state.session;
  setSyncStatus('동기화 중…');
  try {
    const read23 = !previous && !Object.keys(sent).length;
    let j = await callServer({ act: 'sync5', stu, previous, delta: sent, read23 });
    if (j.init23 && read23 && identity === state.session && canStudy() && key === studyProfile(studentInfo()))
      j = await callServer({ act: 'sync5', stu, delta: sent });
    if (identity !== state.session || key !== studyProfile(studentInfo())) {
      scheduleSync(300);
      return;
    }
    if (!j.events || j.v !== 5) throw { code: 'unknown_act' };
    for (const [k, item] of Object.entries(sent)) if (pendingChanges[k] === item) delete pendingChanges[k];
    const ok = applyRecords({ ...j.events, ...pendingChanges });
    store.set('syncDelta5', pendingChanges);
    state.verifiedProfile = key;
    syncedAt = Date.now();
    flushAnswers();
    if (Object.keys(pendingChanges).length) scheduleSync(600);
    setSyncStatus(
      !ok
        ? '서버 저장 완료 · 기기 저장 공간 확인'
        : Object.keys(pendingChanges).length
          ? '추가 기록 전송 대기'
          : '동기화 완료 · ' + new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
    );
  } catch (e) {
    state.verifiedProfile = '';
    const labels = {
      roster_locked: '수업 명단과 다릅니다. 학반과 이름을 원래대로 수정하세요.',
      profile_mismatch: '기존 정보와 달라 복원을 멈췄어요. 내 정보를 확인하세요.',
      profile_required: '학년·반·번호·이름을 확인하세요.',
      login: '다시 로그인하세요',
      unknown_act: '서버 업데이트 대기 중',
      bad_progress: '기기 시간과 저장 기록을 확인하세요.',
    };
    setSyncStatus(labels[e.code] || '연결 실패 · 기기 기록 유지, 자동 재시도', e.code);
    if (!labels[e.code] && navigator.onLine) scheduleSync(30000);
  } finally {
    syncing = false;
  }
}

export function initStudySync() {
  document.addEventListener('click', (e) => {
    if (e.target.id === 'syncNow') {
      if (!state.syncReady) boot();
      else syncRecords();
    }
    if (e.target.id === 'changeProfile') {
      const v = prompt(
        '이전 학년, 반, 번호, 이름을 쉼표로 구분해 입력하세요. 기존 기록을 현재 정보로 연결합니다.',
      );
      if (!v) return;
      const [g, c, n, name] = v.split(',').map((x) => x.trim());
      if (!studyProfile({ g, c, n, name })) return toast('이전 정보를 모두 입력하세요.');
      syncRecords({ g, c, n, name });
    }
  });
  addEventListener('online', () => scheduleSync(300));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - syncedAt > 30000) scheduleSync(250 + Math.random() * 1300);
  });
  setInterval(() => {
    if (
      !document.hidden &&
      state.syncReady &&
      !state.isTeacher &&
      isLoggedIn() &&
      studyProfile(studentInfo()) &&
      !syncError &&
      Date.now() - syncedAt > 120000
    )
      scheduleSync(500 + Math.random() * 4500);
  }, 120000);
}
