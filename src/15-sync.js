/* ================= v4: 과제 · 반별 통계 · 리포트 · 모범 풀이 ================= */
let TASKS = [],
  MINE = new Map(),
  SHARED = [],
  LOG = null,
  LOGAT = 0,
  AQT = 0,
  BOOTING = null,
  BOOTED = false;
window.SHARED = SHARED;
// Per-account events. A null value records a removal, including "다시 풀기".
function studyProfile(s) {
  if (!s) return '';
  const parts = [s.g, s.c, s.n].map(Number),
    name = String(s.name || '')
      .normalize('NFC')
      .replace(/\s+/g, '');
  if (
    !name ||
    name.length > 30 ||
    /^[=+@-]/.test(name) ||
    !parts.every((x, i) => Number.isInteger(x) && x >= 1 && x <= [3, 40, 99][i])
  )
    return '';
  return JSON.stringify([...parts, name]);
}
function studyNow() {
  const m = {};
  for (const [i, x] of Object.entries(tries)) m['a' + i] = [String(x.r), !!x.ok];
  for (const [i, x] of Object.entries(store.get('vt', {}))) m['v' + i] = [String(x.r), !!x.ok];
  for (const i of wrong) m['w' + i] = 1;
  mine.forEach((i, k) => (m['s' + i] = k));
  return m;
}
let cloudBase = studyNow(),
  cloudPending = store.get('syncDelta5', {}),
  cloudBusy = false,
  cloudTimer,
  cloudLast = 0,
  cloudVerified = '',
  cloudStatus = '로그인 정보 확인 중',
  cloudError = '',
  cloudReady = false;
function setCloudStatus(label, err = '') {
  cloudStatus = label;
  cloudError = err;
  document.querySelectorAll('[data-cloud-status]').forEach((el) => {
    el.textContent = label;
  });
  document.querySelectorAll('[data-cloud-change]').forEach((el) => (el.hidden = err !== 'profile_mismatch'));
}
function cloudPanel() {
  if (!GMODE || !gLive() || OWNER || !BOOTED) return '';
  return (
    '<section class="box"><div class="row"><b>기기 간 학습 기록</b><span class="area" data-cloud-status>' +
    esc(cloudStatus) +
    '</span><button type="button" id="syncNow" class="lnk">지금 동기화</button></div>' +
    '<p class="area">같은 구글 계정과 학년·반·번호·이름으로 채점, 오답노트, 학습지, 변형문제 기록을 복원합니다. 선생님의 비공개 저장소에 보관되며 미제출 필기는 이 기기에 남아요.</p>' +
    (stuOk(stuGet()) ? '<div>' + stuLine() + '</div>' : '<a href="#home">목차에서 내 정보 등록</a>') +
    '<button type="button" class="lnk" id="changeProfile" data-cloud-change ' +
    (cloudError === 'profile_mismatch' ? '' : 'hidden') +
    '>진급·전학으로 바뀐 정보 연결</button></section>'
  );
}
function recordStudy() {
  if (!GMODE || OWNER || profileKey === accountKey(null)) return;
  const now = studyNow();
  for (const k of new Set([...Object.keys(cloudBase), ...Object.keys(now)])) {
    if (JSON.stringify(cloudBase[k]) === JSON.stringify(now[k])) continue;
    const t = k[0] === 'a' ? tries[k.slice(1)]?.t : k[0] === 'v' ? store.get('vt', {})[k.slice(1)]?.t : 0;
    cloudPending[k] = [Math.max(t || Date.now(), (cloudPending[k]?.[0] || 0) + 1), now[k] ?? null];
  }
  cloudBase = now;
  store.set('syncDelta5', cloudPending);
  if (Object.keys(cloudPending).length) {
    setCloudStatus(gLive() ? '이 기기에 저장 · 동기화 대기' : '다시 로그인하면 동기화됩니다', cloudError);
    scheduleStudy(1800);
  }
}
function scheduleStudy(ms) {
  clearTimeout(cloudTimer);
  cloudTimer = setTimeout(() => syncStudy(), ms);
}
function seedStudy() {
  if (store.get('seed5', false)) return;
  const vt = store.get('vt', {});
  for (const [k, v] of Object.entries(cloudBase)) {
    const time = k[0] === 'a' ? tries[k.slice(1)]?.t : k[0] === 'v' ? vt[k.slice(1)]?.t : 1;
    if (!cloudPending[k]) cloudPending[k] = [time || 1, v];
  }
  if (store.set('syncDelta5', cloudPending)) store.set('seed5', true);
}
function applyStudy(events) {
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
    if (!P[i]) continue;
    if (k[0] === 's') sv.push([i, v]);
    if (k[0] === 'w') wv.push(i);
    if (k[0] === 'a') {
      const r = v[0],
        a = P[i].a;
      next[i] = {
        t,
        r,
        ok: a === '전원정답' ? CIR.includes(r) : isMC(P[i]) ? r === a : Number(r) === Number(a),
      };
    }
  }
  sv.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const differs =
    JSON.stringify(tries) !== JSON.stringify(next) ||
    JSON.stringify([...wrong]) !== JSON.stringify(wv) ||
    JSON.stringify(mine) !== JSON.stringify(sv.map((a) => a[0])) ||
    JSON.stringify(store.get('vt', {})) !== JSON.stringify(vt);
  tries = next;
  wrong = new Set(wv);
  mine = sv.map((x) => x[0]);
  const persisted = [
    store.set('tries', next),
    store.set('wrong', wv),
    store.set('set', mine),
    store.set('vt', vt),
  ].every(Boolean);
  cloudBase = studyNow();
  counts();
  if (
    differs &&
    view !== 'notes' &&
    !F.edit &&
    !$('#pad').classList.contains('on') &&
    !$('#dlg').classList.contains('on') &&
    !document.activeElement?.matches('input,textarea,select')
  )
    route(true);
  return persisted;
}
async function syncRun18(previous) {
  if (!GMODE || OWNER || cloudBusy || !P.length || !cloudReady || profileKey === accountKey(null)) return;
  if (!gLive() || accountKey(GT) !== profileKey) {
    setCloudStatus('다시 로그인하세요');
    return;
  }
  const stu = stuGet(),
    key = studyProfile(stu);
  if (!key) {
    setCloudStatus('목차에서 학년·반·번호·이름을 입력하세요');
    return;
  }
  cloudBusy = true;
  seedStudy();
  const sent = { ...cloudPending },
    identity = GT;
  setCloudStatus('동기화 중…');
  try {
    const read23 = !previous && !Object.keys(sent).length;
    let j = await gcall({ act: 'sync5', stu, previous, delta: sent, read23 });
    if (j.init23 && read23 && identity === GT && can15() && key === studyProfile(stuGet()))
      j = await gcall({ act: 'sync5', stu, delta: sent });
    if (identity !== GT || key !== studyProfile(stuGet())) {
      scheduleStudy(300);
      return;
    }
    if (!j.events || j.v !== 5) throw { code: 'unknown_act' };
    for (const [k, item] of Object.entries(sent)) if (cloudPending[k] === item) delete cloudPending[k];
    const ok = applyStudy({ ...j.events, ...cloudPending });
    store.set('syncDelta5', cloudPending);
    cloudVerified = key;
    cloudLast = Date.now();
    flushAns();
    if (Object.keys(cloudPending).length) scheduleStudy(600);
    setCloudStatus(
      !ok
        ? '서버 저장 완료 · 기기 저장 공간 확인'
        : Object.keys(cloudPending).length
          ? '추가 기록 전송 대기'
          : '동기화 완료 · ' + new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }),
    );
  } catch (e) {
    cloudVerified = '';
    const labels = {
      roster_locked: '수업 명단과 다릅니다. 학반과 이름을 원래대로 수정하세요.',
      profile_mismatch: '기존 정보와 달라 복원을 멈췄어요. 내 정보를 확인하세요.',
      profile_required: '학년·반·번호·이름을 확인하세요.',
      login: '다시 로그인하세요',
      unknown_act: '서버 업데이트 대기 중',
      bad_progress: '기기 시간과 저장 기록을 확인하세요.',
    };
    setCloudStatus(labels[e.code] || '연결 실패 · 기기 기록 유지, 자동 재시도', e.code);
    if (!labels[e.code] && navigator.onLine) scheduleStudy(30000);
  } finally {
    cloudBusy = false;
  }
}
document.addEventListener('click', (e) => {
  if (e.target.id === 'syncNow') {
    if (!cloudReady) gBoot();
    else syncStudy();
  }
  if (e.target.id === 'changeProfile') {
    const v = prompt(
      '이전 학년, 반, 번호, 이름을 쉼표로 구분해 입력하세요. 기존 기록을 현재 정보로 연결합니다.',
    );
    if (!v) return;
    const [g, c, n, name] = v.split(',').map((x) => x.trim());
    if (!studyProfile({ g, c, n, name })) return toast('이전 정보를 모두 입력하세요.');
    syncStudy({ g, c, n, name });
  }
});
addEventListener('online', () => scheduleStudy(300));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && Date.now() - cloudLast > 30000) scheduleStudy(250 + Math.random() * 1300);
});
setInterval(() => {
  if (
    !document.hidden &&
    cloudReady &&
    !OWNER &&
    gLive() &&
    studyProfile(stuGet()) &&
    !cloudError &&
    Date.now() - cloudLast > 120000
  )
    scheduleStudy(500 + Math.random() * 4500);
}, 120000);
