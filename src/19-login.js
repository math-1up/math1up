function gBoot() {
  if (!GMODE || !gLive()) return;
  const session = GT;
  if (BOOTING?.session === session) return BOOTING.promise;
  BOOTED = false;
  bootError11 = '';
  accountBar();
  if (wantMath23())
    loadMath23().then((ok) => {
      if (ok && ready11 && can15() && wantMath23() && view === 'home' && !$('#dlg.on') && !$('#pad.on'))
        route(true);
    });
  const job = (BOOTING = { session });
  job.promise = (async () => {
    try {
      let j;
      if (
        !ready11 &&
        location.hash === '#notes' &&
        (GT.id17 || !GT.remember17) &&
        store.get('staff21', false) === true
      ) {
        j = await gcall({ act: 'boot', stu: stuGet() });
        j.withBoot18 = true;
      } else if (!ready11) {
        try {
          j = await start23({
            act: 'start16',
            withBoot18: /^#(notes|rooms|students|set(?:-my|-inbox)?|sheet-.+|tasks|stats|report)$/.test(
              location.hash,
            ),
            stu: stuGet(),
            zip: typeof DecompressionStream === 'function',
          });
        } catch (e) {
          if (!['unknown_act', 'server'].includes(e?.code) && !(e instanceof TypeError)) throw e;
        }
        if (session !== GT || BOOTING !== job) return;
        if (j?.allowed === true) {
          const d = await unpack16(j);
          if (session !== GT || BOOTING !== job || !gLive()) return;
          if (d) {
            allowed15 = true;
            OWNER = GTEACH = j.teacher;
            roomState(j);
            last15 = Date.now();
            partial16 = true;
            historyError16 = false;
            BOOTED = true;
            cloudReady = true;
            await loadData11(d);
            if (session !== GT || !can15() || BOOTING !== job) return;
            job.fast = ready11;
          }
        }
      }
      if (j?.allowed !== false && !j?.withBoot18) j = await gcall({ act: 'boot', stu: stuGet() });
      if (session !== GT || BOOTING !== job) return;
      partial16 = false;
      historyError16 = false;
      if (typeof j.allowed !== 'boolean') throw Error('version');
      if (!j.allowed && (ready11 || allowed15)) lock15();
      allowed15 = j.allowed;
      last15 = Date.now();
      const rows = mapRows(j.rows || []),
        mine = new Map(j.mine || []);
      OWNER = GTEACH = j.teacher;
      roomState(j);
      if (store.get('staff21', false) !== !!(j.allowed && j.teacher))
        store.set('staff21', !!(j.allowed && j.teacher));
      LOG = null;
      NOTES = rows;
      NLOAD = Date.now();
      notesError11 = false;
      notesFlight11 = null;
      saved11 = null;
      revision17 = j.rev17 || '';
      TASKS = j.tasks || [];
      MINE = mine;
      SHARED = j.shared || [];
      window.SHARED = SHARED;
      cloudReady = allowed15;
      navBadge();
      if ($('#pad').classList.contains('on')) roomPad();
      if (j.allowed) receive27(j);
    } catch (e) {
      if (session !== GT) return;
      if (ready11 && partial16 && can15() && !['login', 'approval_required', 'session'].includes(e?.code)) {
        historyError16 = true;
        return;
      }
      lock15();
      roomReady = false;
      OWNER = ADMIN6 = false;
      ROOMS = [];
      bootError11 =
        e?.code === 'login'
          ? '로그인 시간이 만료됐어요. 다시 로그인해 주세요.'
          : '서버에 연결하지 못했어요. 연결을 확인해 주세요.';
      if (e?.code === 'login') {
        GT = null;
        sessionStorage.removeItem('gb.gt');
        roomReady = false;
        ADMIN6 = false;
        OWNER = false;
        ROOMS = [];
        NOTES = null;
        TASKS = [];
        LOG = null;
        pre8 = null;
        SHARED = [];
        window.SHARED = SHARED;
        gBtns();
      }
      setCloudStatus(bootError11);
    } finally {
      if (BOOTING === job) {
        BOOTING = null;
        BOOTED = true;
        accountBar();
        if (!ready11) {
          if (deskOnly21() && location.hash === '#notes') route(true);
          else if (can15()) loadData11();
          else entrance15();
        } else if (job.fast && view === 'home' && $('#history16')) {
          $('#history16').innerHTML = extras16();
        } else if (
          ready11 &&
          [
            'entry',
            'set',
            'shared',
            'home',
            'notes',
            'tasks',
            'stats',
            'rooms',
            'students',
            'login',
            'report',
          ].includes(view)
        )
          route(true);
        if (!job.fast && ready11 && cloudReady && !OWNER && session === GT) syncStudy();
      }
    }
  })();
  return job.promise;
}
function fetchNotes11() {
  if (notesFlight11) return;
  const job = (notesFlight11 = { session: GT });
  loadNotes()
    .then((n) => {
      if (notesFlight11 !== job || job.session !== GT) return;
      NOTES = n || [];
      saved11 = null;
      notesError11 = false;
    })
    .catch((e) => {
      if (notesFlight11 !== job || job.session !== GT) return;
      NOTES = saved11;
      notesError11 = true;
      if (e?.code === 'login') gBoot();
    })
    .finally(() => {
      if (notesFlight11 !== job) return;
      notesFlight11 = null;
      if (job.session === GT && location.hash === '#notes' && can15()) route(true);
    });
}
addEventListener('online', () => {
  if (!ready11 && !deskOnly21()) {
    if (gLive()) gBoot();
    return;
  }
  if (!gLive()) return;
  if (bootError11) gBoot();
  else if (view === 'notes' && notesError11) gRefresh();
});
const stuOk = (s) => s && s.g && s.c && s.n && s.name;
window.qAns = function (i, r, ok, first) {
  if (!GMODE || !gLive() || OWNER || accountKey(GT) !== profileKey) return;
  for (const t of TASKS)
    if (t.room && t.ps.includes(i)) {
      const m = new Map(t.progress || []);
      m.set(i, ok ? 1 : m.get(i) || 0);
      t.progress = [...m];
    }
  MINE.set(i, ok ? 1 : MINE.get(i) || 0);
  const q = store.get('aq', []);
  q.push({ p: i, r, ok, first, t: Date.now() });
  store.set('aq', q.slice(-500));
  clearTimeout(AQT);
  AQT = setTimeout(flushAns, 4000);
  navBadge();
};
let flushing = false;
async function flushAns(keep) {
  if (
    !cloudVerified ||
    cloudVerified !== studyProfile(stuGet()) ||
    flushing ||
    !gLive() ||
    OWNER ||
    accountKey(GT) !== profileKey
  )
    return;
  const st = stuGet(),
    q = store.get('aq', []).slice(0, 200);
  if (!q.length || !stuOk(st)) return;
  flushing = true;
  try {
    const result = await gcall({ act: 'answer', stu: st, items: q }, keep);
    const sent = new Set(q.slice(0, result.n ?? q.length).map((x) => x.p + '-' + x.t));
    const rest = store.get('aq', []).filter((x) => !sent.has(x.p + '-' + x.t));
    if (store.set('aq', rest) && rest.length && sent.size) setTimeout(flushAns, 300);
  } catch {
    if (!keep) toast('채점 기록을 기기에 보관했어요. 연결 후 다시 전송합니다.');
  } finally {
    flushing = false;
  }
}
addEventListener('online', () => flushAns());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flushAns(true);
});
const dleft = (d) => Math.floor((new Date(d + 'T23:59:00') - Date.now()) / 864e5);
const dday = (d) => {
  if (!d) return '';
  const x = dleft(d);
  return x < 0 ? '마감 지남' : x === 0 ? '오늘 마감' : `D-${x}`;
};
document.addEventListener('change', (e) => {
  if (e.target.id === 'troom') $('#targets6').hidden = !!e.target.value;
});
function taskProg(t) {
  let done = 0,
    ok = 0;
  if (t.room) {
    const m = new Map(t.progress || []);
    t.ps.forEach((p) => {
      if (m.has(p)) done++;
      if (m.get(p)) ok++;
    });
    return { done, ok, n: t.ps.length };
  }
  t.ps.forEach((p) => {
    const a = tries[p],
      m = MINE.get(p);
    if (a || m !== undefined) done++;
    if (a?.ok || m === 1) ok++;
  });
  return { done, ok, n: t.ps.length };
}
const pbar = (a, b, weak) =>
  `<span class="bar${weak ? ' weak' : ''}"><i style="width:${b ? Math.round((a / b) * 100) : 0}%"></i></span>`;
