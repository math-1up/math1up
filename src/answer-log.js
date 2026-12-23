import { callServer } from './api.js';
import { applyRooms } from './classes.js';
import { online } from './config.js';
import { toast } from './dom.js';
import { updateNav } from './nav.js';
import { route } from './router.js';
import { isLoggedIn } from './session.js';
import { state } from './state.js';
import { studentForm } from './student-info.js';

let logLoadedAt = 0;
/* 선생님: 학생 명단(기록·풀이노트에서 모음) */
export function knownStudents() {
  const m = new Map();
  (state.answerLog || []).forEach((r) => {
    const [t, e, name, g, c, n] = r;
    const o = m.get(e);
    if (!o || t > o.t) m.set(e, { t, email: e, name, g, c, n });
  });
  (state.notes || []).forEach((r) => {
    const o = m.get(r.email);
    if (!o || r.at > o.t) m.set(r.email, { t: r.at, email: r.email, name: r.name, g: r.g, c: r.c, n: r.n });
  });
  return [...m.values()];
}
export const classKey = (s) => `${s.g || 0}-${s.c || 0}`;
export function loadLog(force) {
  if (state.answerLog && !force && Date.now() - logLoadedAt < 60000) return Promise.resolve(state.answerLog);
  return callServer({ act: 'log' }).then((j) => {
    applyRooms(j);
    state.answerLog = j.log || [];
    logLoadedAt = Date.now();
    state.tasks = j.tasks || state.tasks;
    updateNav();
    return state.answerLog;
  });
}
export function requireLog(head) {
  if (state.answerLog) return '';
  loadLog()
    .then(() => {
      if (['tasks', 'stats', 'students'].includes(state.view)) route(true);
    })
    .catch((e) => {
      state.answerLog = [];
      toast(e?.code === 'unknown_act' ? 'Apps Script를 v4로 다시 배포해야 해요' : '기록을 불러오지 못했어요');
      route(true);
    });
  return head + '<div class="empty">학생 기록을 불러오는 중…</div>';
}
export function loginGate(head) {
  if (!online) return head + '<div class="empty">이 기능은 학생용 주소(구글 로그인)에서 쓸 수 있어요.</div>';
  if (!isLoggedIn()) return head + studentForm();
  return '';
}
