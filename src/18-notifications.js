const bell27 = $('#bell27'),
  tray27 = $('#tray27');
let feed27 = [],
  tag27 = '',
  pub27 = '',
  owner27 = null,
  reg27 = null,
  open27 = false,
  seen27 = new Set(),
  showOnBoot27 = location.hash === '#alerts';
const names27 = {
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
function reset27() {
  owner27 = null;
  feed27 = [];
  tag27 = pub27 = '';
  seen27.clear();
  bell27.hidden = true;
  if (tray27.open) tray27.close();
  $('#list27').replaceChildren();
  $('#pop27').hidden = true;
}
function alertText27(e) {
  const t = TASKS.find((t) => t.id === e.id),
    n = NOTES?.find((n) => rounds10(n).some((x) => x.id === e.id));
  const who = OWNER && n ? n.name + ' · ' : '';
  return t?.title || who + (n?.label || ROOMS.find((r) => r.id === e.room)?.title || '') || '';
}
function render27() {
  const unread = feed27.filter((e) => !e.read);
  $('#count27').textContent = unread.length || '';
  $('#count27').hidden = !unread.length;
  $('#all27').disabled = !unread.length;
  $('#list27').innerHTML =
    feed27
      .map(
        (e) =>
          `<button type="button" data-alert27="${e.n}" class="${e.read ? '' : 'fresh27'}"><b>${esc(names27[e.kind] || '새 알림')}</b><small>${esc(when(e.at))}</small><span>${esc(alertText27(e))}</span></button>`,
      )
      .join('') || '<p class="area">아직 도착한 알림이 없어요.</p>';
}
function receive27(j) {
  if (!can15()) return;
  bell27.hidden = false;
  if (!j.alerts27) return;
  const first = owner27 !== GT,
    prev = first ? 0 : Math.max(0, ...feed27.map((e) => e.n));
  if (first) reset27();
  owner27 = GT;
  const r = j.alerts27;
  tag27 = r.tag;
  pub27 = r.publicKey;
  feed27 = r.items.map((e) => ({ ...e, read: e.read || seen27.has(e.n) }));
  bell27.hidden = false;
  render27();
  if (tray27.open && pub27 && $('#hint27').textContent.includes('준비 중')) deviceSettings27();
  const fresh = feed27.filter((e) => !e.read && e.n > prev);
  if (fresh.length && !tray27.open && !document.hidden && !showOnBoot27) {
    const pop = $('#pop27');
    pop.hidden = false;
    pop.textContent =
      (names27[fresh[0].kind] || '새 알림') +
      (fresh.length > 1 ? ' 외 ' + (fresh.length - 1) + '건' : '') +
      '  ›';
    clearTimeout(receive27.timer);
    receive27.timer = setTimeout(() => (pop.hidden = true), 5500);
  }
  if (showOnBoot27) {
    showOnBoot27 = false;
    show27();
  }
}
async function mark27(items) {
  const ids = items.filter((e) => !e.read).map((e) => e.n);
  if (!ids.length) return;
  const s = GT;
  for (const e of items) {
    seen27.add(e.n);
    e.read = true;
  }
  render27();
  try {
    await gcall({ act: 'read27', ids });
  } catch {
    if (s !== GT) return;
    for (const n of ids) {
      seen27.delete(n);
      const e = feed27.find((e) => e.n === n);
      if (e) e.read = false;
    }
    tag27 = '';
    render27();
    toast('읽음 저장에 실패했어요. 다시 시도하세요.');
  }
}
async function visit27(e) {
  if (!can15() || !e || open27) return;
  if ($('#pad').classList.contains('on') || $('#dlg').classList.contains('on')) {
    $('#msg27').textContent = '필기나 첨삭을 마치고 창을 닫은 뒤 열어 주세요.';
    return;
  }
  const s = GT;
  open27 = true;
  $('#msg27').textContent = '불러오는 중…';
  try {
    const task = ['task', 'due'].includes(e.kind);
    const j = await gcall(task ? { act: 'tasks', stu: stuGet() } : { act: 'notes' });
    if (s !== GT || !can15() || !tray27.open) return;
    if (task) {
      TASKS = j.tasks || [];
      MINE = new Map(j.mine || []);
      revision17 = j.rev17 || '';
      if (!TASKS.some((t) => t.id === e.id)) throw Error();
      tray27.close();
      const hash = '#sheet-' + encodeURIComponent(e.id);
      if (location.hash === hash) route(true);
      else location.hash = hash;
    } else {
      const rows = mapRows(j.rows),
        k = rows.findIndex((n) => rounds10(n).some((x) => x.id === e.id));
      if (k < 0) throw Error();
      notesFlight11 = null;
      NOTES = rows;
      NLOAD = Date.now();
      saved11 = null;
      notesError11 = false;
      const i = rounds10(rows[k]).findIndex((x) => x.id === e.id);
      tray27.close();
      if (view === 'notes') route(true);
      if (i < rows[k].history.length || ['ask', 'reply', 'retry', 'done', 'review'].includes(e.kind))
        history10(k, false, i);
      else gOpen(k);
    }
    navBadge();
    mark27([e]);
  } catch {
    if (s === GT) $('#msg27').textContent = '열 수 없어요. 수업과 배부 상태를 확인하고 다시 시도하세요.';
  } finally {
    open27 = false;
  }
}
function deviceSettings27() {
  const b = $('#push27'),
    hint = $('#hint27'),
    q = $('#quiet27');
  const on = !!GT?.id17 && localStorage.getItem('push27') === GT.id17;
  b.textContent = on ? '이 기기 알림 끄기' : '이 기기 알림 켜기';
  q.checked = localStorage.getItem('quiet27') !== 'off';
  const reason = !('PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator)
    ? '이 브라우저에서는 푸시를 사용할 수 없어요. iPhone·iPad는 홈 화면에 추가한 뒤 열어 주세요.'
    : !GT?.id17
      ? '로그인 유지가 켜진 개인 기기에서 사용할 수 있어요.'
      : !pub27
        ? '서버 알림 준비 중입니다. 잠시 후 다시 열어 주세요.'
        : Notification.permission === 'denied' && !on
          ? '브라우저 사이트 설정에서 알림을 허용해 주세요.'
          : '';
  b.disabled = !!reason;
  q.disabled = !!reason || !on;
  hint.textContent = reason || '잠금 화면에는 새 알림이 있다는 안내만 표시합니다.';
}
function show27() {
  if (!can15()) return;
  $('#msg27').textContent = '';
  $('#pop27').hidden = true;
  render27();
  deviceSettings27();
  if (!tray27.open) tray27.showModal();
  if (!checking15 && Date.now() - last15 > 15000) poll15(true);
}
async function configure27(changeQuiet) {
  const s = GT,
    b = $('#push27'),
    q = $('#quiet27'),
    hint = $('#hint27');
  if (!s?.id17 || !can15() || b.disabled) return;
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
      const key = Uint8Array.from(atob(pub27.replace(/-/g, '+').replace(/_/g, '/').padEnd(88, '=')), (c) =>
        c.charCodeAt(0),
      );
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      created = true;
    }
    if (GT !== s) throw Error();
    await gcall({ act: 'push27', endpoint: enable ? sub.endpoint : '', quiet: q.checked });
    if (GT !== s) return;
    if (enable) {
      localStorage.setItem('push27', s.id17);
      localStorage.setItem('quiet27', q.checked ? 'on' : 'off');
    } else {
      localStorage.removeItem('push27');
      await sub?.unsubscribe();
    }
    deviceSettings27();
    hint.textContent = changeQuiet
      ? '야간 설정을 저장했어요.'
      : enable
        ? '이 기기에서 새 알림을 받습니다.'
        : '이 기기 알림을 껐어요.';
  } catch {
    if (created) await sub?.unsubscribe().catch(() => {});
    if (GT === s) {
      deviceSettings27();
      if (!b.disabled) hint.textContent = '기기 설정을 저장하지 못했어요. 알림 권한과 연결을 확인하세요.';
    }
  }
}
bell27.onclick = $('#pop27').onclick = show27;
$('#all27').onclick = () => mark27(feed27);
$('#close27').onclick = () => tray27.close();
$('#list27').onclick = (e) =>
  visit27(feed27.find((x) => x.n === Number(e.target.closest('[data-alert27]')?.dataset.alert27)));
$('#push27').onclick = () => configure27(false);
$('#quiet27').onchange = () => configure27(true);
if (
  'serviceWorker' in navigator &&
  location.protocol === 'https:' &&
  location.hostname === 'math-1up.github.io'
) {
  const install = () =>
    navigator.serviceWorker
      .register('./sw27.js', { scope: './' })
      .then((r) => (reg27 = r))
      .catch(() => {});
  if (document.readyState === 'complete') install();
  else addEventListener('load', install, { once: true });
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data === 'open27') {
      if (can15()) show27();
      else showOnBoot27 = true;
    }
    if ((e.data === 'open27' || e.data === 'push27') && !document.hidden) poll15(true);
  });
}
