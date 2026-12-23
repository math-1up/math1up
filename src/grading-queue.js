import { callServer } from './api.js';
import { online } from './config.js';
import { toast } from './dom.js';
import { updateNav } from './nav.js';
import { isLoggedIn } from './session.js';
import { state } from './state.js';
import { accountKey, profileKey, store } from './store.js';
import { hasStudentInfo, studentInfo, studyProfile } from './student-info.js';

export let answerTimer = 0;
export function queueAnswer(i, r, ok, first) {
  if (!online || !isLoggedIn() || state.isTeacher || accountKey(state.session) !== profileKey) return;
  for (const t of state.tasks)
    if (t.room && t.ps.includes(i)) {
      const m = new Map(t.progress || []);
      m.set(i, ok ? 1 : m.get(i) || 0);
      t.progress = [...m];
    }
  state.serverAnswers.set(i, ok ? 1 : state.serverAnswers.get(i) || 0);
  const q = store.get('aq', []);
  q.push({ p: i, r, ok, first, t: Date.now() });
  store.set('aq', q.slice(-500));
  clearTimeout(answerTimer);
  answerTimer = setTimeout(flushAnswers, 4000);
  updateNav();
}
let flushingAnswers = false;
export async function flushAnswers(keep) {
  if (
    !state.verifiedProfile ||
    state.verifiedProfile !== studyProfile(studentInfo()) ||
    flushingAnswers ||
    !isLoggedIn() ||
    state.isTeacher ||
    accountKey(state.session) !== profileKey
  )
    return;
  const st = studentInfo(),
    all = store.get('aq', []),
    q = all.slice(0, 200);
  if (!q.length || !hasStudentInfo(st)) return;
  flushingAnswers = true;
  // If the reply is lost these go out again; the mark asks the server to skip the ones it already has.
  store.set('aq', [...q.map((x) => ({ ...x, again: 1 })), ...all.slice(200)]);
  try {
    const result = await callServer({ act: 'answer', stu: st, items: q }, keep);
    const sent = new Set(q.slice(0, result.n ?? q.length).map((x) => x.p + '-' + x.t));
    const rest = store.get('aq', []).filter((x) => !sent.has(x.p + '-' + x.t));
    if (store.set('aq', rest) && rest.length && sent.size) setTimeout(flushAnswers, 300);
  } catch {
    if (!keep) toast('채점 기록을 기기에 보관했어요. 연결 후 다시 전송합니다.');
  } finally {
    flushingAnswers = false;
  }
}

export function initGradingQueue() {
  addEventListener('online', () => flushAnswers());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flushAnswers(true);
  });
}
