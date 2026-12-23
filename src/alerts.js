import { canStudy, checkAccess } from './access.js';
import { callServer } from './api.js';
import { openCoaching } from './coaching.js';
import { $, esc, toast } from './dom.js';
import { updateNav } from './nav.js';
import { normalizeNotes, noteRounds } from './note-status.js';
import { openNote } from './notes.js';
import { route } from './router.js';
import { state } from './state.js';
import { formatTime, studentInfo } from './student-info.js';

const bell = $('#bell27');
const alertTray = $('#tray27');
let alerts = [];
export let alertTag = '';
let pushKey = '';
let alertOwner = null;
export let workerRegistration = null;
let openingAlert = false;
const readAlerts = new Set();
let showOnBoot = location.hash === '#alerts';
const ALERT_TITLES = {
  task: '새 과제가 도착했어요',
  due: '내일 마감하는 과제가 있어요',
  submit: '풀이가 제출됐어요',
  again: '풀이를 다시 제출했어요',
  ask: '학생이 질문을 보냈어요',
  reply: '선생님이 답변하셨어요',
  comment: '선생님의 첨삭이 도착했어요',
  retry: '다시 풀어 보세요',
  done: '코칭이 완료됐어요',
  review: '선생님이 풀이를 확인하셨어요',
};
export function resetAlerts() {
  alertOwner = null;
  alerts = [];
  alertTag = pushKey = '';
  readAlerts.clear();
  bell.hidden = true;
  if (alertTray.open) alertTray.close();
  $('#list27').replaceChildren();
  $('#pop27').hidden = true;
}
function alertText(e) {
  const t = state.tasks.find((t) => t.id === e.id),
    n = state.notes?.find((n) => noteRounds(n).some((x) => x.id === e.id));
  const who = state.isTeacher && n ? n.name + ' · ' : '';
  return t?.title || who + (n?.label || state.rooms.find((r) => r.id === e.room)?.title || '') || '';
}
function renderAlerts() {
  const unread = alerts.filter((e) => !e.read);
  $('#count27').textContent = unread.length || '';
  $('#count27').hidden = !unread.length;
  $('#all27').disabled = !unread.length;
  $('#list27').innerHTML =
    alerts
      .map(
        (e) =>
          `<button type="button" data-alert27="${e.n}" class="${e.read ? '' : 'fresh27'}"><b>${esc(ALERT_TITLES[e.kind] || '새 알림')}</b><small>${esc(formatTime(e.at))}</small><span>${esc(alertText(e))}</span></button>`,
      )
      .join('') || '<p class="area">아직 도착한 알림이 없어요.</p>';
}
export function receiveAlerts(j) {
  if (!canStudy()) return;
  bell.hidden = false;
  if (!j.alerts27) return;
  const first = alertOwner !== state.session,
    prev = first ? 0 : Math.max(0, ...alerts.map((e) => e.n));
  if (first) resetAlerts();
  alertOwner = state.session;
  const r = j.alerts27;
  alertTag = r.tag;
  pushKey = r.publicKey;
  alerts = r.items.map((e) => ({ ...e, read: e.read || readAlerts.has(e.n) }));
  bell.hidden = false;
  renderAlerts();
  if (alertTray.open && pushKey && $('#hint27').textContent.includes('준비 중')) showPushSettings();
  const fresh = alerts.filter((e) => !e.read && e.n > prev);
  if (fresh.length && !alertTray.open && !document.hidden && !showOnBoot) {
    const pop = $('#pop27');
    pop.hidden = false;
    pop.textContent =
      (ALERT_TITLES[fresh[0].kind] || '새 알림') +
      (fresh.length > 1 ? ' 외 ' + (fresh.length - 1) + '건' : '') +
      '  ›';
    clearTimeout(receiveAlerts.timer);
    receiveAlerts.timer = setTimeout(() => (pop.hidden = true), 5500);
  }
  if (showOnBoot) {
    showOnBoot = false;
    showAlerts();
  }
}
async function markAlertsRead(items) {
  const ids = items.filter((e) => !e.read).map((e) => e.n);
  if (!ids.length) return;
  const s = state.session;
  for (const e of items) {
    readAlerts.add(e.n);
    e.read = true;
  }
  renderAlerts();
  try {
    await callServer({ act: 'read27', ids });
  } catch {
    if (s !== state.session) return;
    for (const n of ids) {
      readAlerts.delete(n);
      const e = alerts.find((e) => e.n === n);
      if (e) e.read = false;
    }
    alertTag = '';
    renderAlerts();
    toast('읽음 저장에 실패했어요. 다시 시도하세요.');
  }
}
async function visitAlert(e) {
  if (!canStudy() || !e || openingAlert) return;
  if ($('#pad').classList.contains('on') || $('#dlg').classList.contains('on')) {
    $('#msg27').textContent = '필기나 첨삭을 마치고 창을 닫은 뒤 열어 주세요.';
    return;
  }
  const s = state.session;
  openingAlert = true;
  $('#msg27').textContent = '불러오는 중…';
  try {
    const task = ['task', 'due'].includes(e.kind);
    const j = await callServer(task ? { act: 'tasks', stu: studentInfo() } : { act: 'notes' });
    if (s !== state.session || !canStudy() || !alertTray.open) return;
    if (task) {
      state.tasks = j.tasks || [];
      state.serverAnswers = new Map(j.mine || []);
      state.tasksRevision = j.rev17 || '';
      if (!state.tasks.some((t) => t.id === e.id)) throw Error();
      alertTray.close();
      const hash = '#sheet-' + encodeURIComponent(e.id);
      if (location.hash === hash) route(true);
      else location.hash = hash;
    } else {
      const rows = normalizeNotes(j.rows),
        k = rows.findIndex((n) => noteRounds(n).some((x) => x.id === e.id));
      if (k < 0) throw Error();
      state.notesRequest = null;
      state.notes = rows;
      state.notesLoadedAt = Date.now();
      state.previousNotes = null;
      state.notesFailed = false;
      const i = noteRounds(rows[k]).findIndex((x) => x.id === e.id);
      alertTray.close();
      if (state.view === 'notes') route(true);
      if (i < rows[k].history.length || ['ask', 'reply', 'retry', 'done', 'review'].includes(e.kind))
        openCoaching(k, false, i);
      else openNote(k);
    }
    updateNav();
    markAlertsRead([e]);
  } catch {
    if (s === state.session)
      $('#msg27').textContent = '열 수 없어요. 수업과 배부 상태를 확인하고 다시 시도하세요.';
  } finally {
    openingAlert = false;
  }
}
function showPushSettings() {
  const b = $('#push27'),
    hint = $('#hint27'),
    q = $('#quiet27');
  const on = !!state.session?.id17 && localStorage.getItem('push27') === state.session.id17;
  b.textContent = on ? '이 기기 알림 끄기' : '이 기기 알림 켜기';
  q.checked = localStorage.getItem('quiet27') !== 'off';
  const reason = !('PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator)
    ? '이 브라우저에서는 푸시를 사용할 수 없어요. iPhone·iPad는 홈 화면에 추가한 뒤 열어 주세요.'
    : !state.session?.id17
      ? '로그인 유지가 켜진 개인 기기에서 사용할 수 있어요.'
      : !pushKey
        ? '서버 알림 준비 중입니다. 잠시 후 다시 열어 주세요.'
        : Notification.permission === 'denied' && !on
          ? '브라우저 사이트 설정에서 알림을 허용해 주세요.'
          : '';
  b.disabled = !!reason;
  q.disabled = !!reason || !on;
  hint.textContent = reason || '잠금 화면에는 새 알림이 있다는 안내만 표시합니다.';
}
function showAlerts() {
  if (!canStudy()) return;
  $('#msg27').textContent = '';
  $('#pop27').hidden = true;
  renderAlerts();
  showPushSettings();
  if (!alertTray.open) alertTray.showModal();
  if (!state.checkingAccess && Date.now() - state.accessCheckedAt > 15000) checkAccess(true);
}
async function configurePush(changeQuiet) {
  const s = state.session,
    b = $('#push27'),
    q = $('#quiet27'),
    hint = $('#hint27');
  if (!s?.id17 || !canStudy() || b.disabled) return;
  b.disabled = q.disabled = true;
  const on = localStorage.getItem('push27') === s.id17,
    enable = !on || changeQuiet;
  let sub,
    created = false;
  try {
    if (
      enable &&
      Notification.permission !== 'granted' &&
      (await Notification.requestPermission()) !== 'granted'
    )
      throw Error();
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, reject) => setTimeout(reject, 10000)),
    ]);
    sub = await reg.pushManager.getSubscription();
    if (enable && !sub) {
      const key = Uint8Array.from(atob(pushKey.replace(/-/g, '+').replace(/_/g, '/').padEnd(88, '=')), (c) =>
        c.charCodeAt(0),
      );
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      created = true;
    }
    if (state.session !== s) throw Error();
    await callServer({ act: 'push27', endpoint: enable ? sub.endpoint : '', quiet: q.checked });
    if (state.session !== s) return;
    if (enable) {
      localStorage.setItem('push27', s.id17);
      localStorage.setItem('quiet27', q.checked ? 'on' : 'off');
    } else {
      localStorage.removeItem('push27');
      await sub?.unsubscribe();
    }
    showPushSettings();
    hint.textContent = changeQuiet
      ? '야간 설정을 저장했어요.'
      : enable
        ? '이 기기에서 새 알림을 받습니다.'
        : '이 기기 알림을 껐어요.';
  } catch {
    if (created) await sub?.unsubscribe().catch(() => {});
    if (state.session === s) {
      showPushSettings();
      if (!b.disabled) hint.textContent = '기기 설정을 저장하지 못했어요. 알림 권한과 연결을 확인하세요.';
    }
  }
}

export function initAlerts() {
  bell.onclick = $('#pop27').onclick = showAlerts;
  $('#all27').onclick = () => markAlertsRead(alerts);
  $('#close27').onclick = () => alertTray.close();
  $('#list27').onclick = (e) =>
    visitAlert(alerts.find((x) => x.n === Number(e.target.closest('[data-alert27]')?.dataset.alert27)));
  $('#push27').onclick = () => configurePush(false);
  $('#quiet27').onchange = () => configurePush(true);
  if (
    'serviceWorker' in navigator &&
    location.protocol === 'https:' &&
    location.hostname === 'math-1up.github.io'
  ) {
    const install = () =>
      navigator.serviceWorker
        .register('./sw27.js', { scope: './' })
        .then((r) => (workerRegistration = r))
        .catch(() => {});
    if (document.readyState === 'complete') install();
    else addEventListener('load', install, { once: true });
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data === 'open27') {
        if (canStudy()) showAlerts();
        else showOnBoot = true;
      }
      if ((e.data === 'open27' || e.data === 'push27') && !document.hidden) checkAccess(true);
    });
  }
}
