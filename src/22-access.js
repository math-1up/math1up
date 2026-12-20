function can15() {
  return !!(
    GMODE &&
    allowed15 &&
    gLive() &&
    roomReady &&
    (OWNER || ROOMS.some((r) => r.active === true && !r.paused))
  );
}
function lock15() {
  reset27();
  concepts21.clear();
  resetDesk19();
  notesFlight11 = null;
  saved11 = null;
  tocThemes19 = null;
  allowed15 = false;
  partial16 = false;
  historyError16 = false;
  epoch15++;
  cloudReady = false;
  cloudVerified = '';
  loadError15 = false;
  if (ready11) {
    saveDraft();
    clearTimeout(AQT);
    clearTimeout(cloudTimer);
  }
  reset20();
  ready11 = false;
  dataFlight11 = null;
  P = [];
  TH = [];
  TM = {};
  V28 = null;
  V28L = false;
  NOTES = null;
  LOG = null;
  SHARED = [];
  window.SHARED = [];
  TASKS = [];
  MINE = new Map();
  pre8 = null;
  N.img = null;
  N.i = -1;
  N.strokes = [];
  N.dirty = false;
  document.querySelectorAll('#pad canvas').forEach((c) => (c.width = c.width));
  $('#dlg').classList.remove('on');
  $('#dlgin').textContent = '';
  $('#pad').classList.remove('on');
  $('#toc').textContent = '';
  $('#q').value = '';
  document.body.style.overflow = '';
  io.disconnect();
  clearSprites15();
  clearBank23();
  clearImages18();
  openPaper18++;
  done18();
  document.body.classList.add('gate15');
  $('#main').textContent = '';
  navBadge();
}
function entrance15() {
  document.body.classList.add('gate15');
  view = 'entry';
  accountBar();
  let html = '';
  if (!GMODE)
    html =
      '<p>로그인 설정을 불러올 수 없어요. 기존 QR 주소에서 다시 접속해 주세요.</p><button class="btn" id="reload15">다시 연결</button>';
  else if (!gLive())
    html =
      '<h1>수업에 참여하기</h1><p>선생님께 승인받은 Google 계정으로 로그인하면 문제와 풀이노트가 열려요.</p><label class="keep17"><input type="checkbox" id="remember17" checked> 이 브라우저에서 로그인 유지</label><p class="hint17">개인 기기에서만 사용하세요. 공용 기기는 체크를 해제하고 사용 후 로그아웃하세요.</p><span class="gbtn"></span><div class="help15">처음이라면 로그인 후 학년·반·번호·이름을 등록하고 선생님이 알려 주신 참여 코드를 입력하세요.</div>';
  else if (bootError11)
    html =
      '<h1>수업 확인이 필요해요</h1><p>' +
      esc(bootError11) +
      '</p><button id="retryBoot11" class="btn">다시 확인</button>';
  else if (!BOOTED || !roomReady) html = '<h1>수업을 확인하고 있어요</h1><p>잠시만 기다려 주세요.</p>';
  else if (can15())
    html = loadError15
      ? '<h1>문제를 불러오지 못했어요</h1><button id="retryData11" class="btn">다시 시도</button>'
      : '<h1>문제를 준비하고 있어요</h1><p>승인을 확인했어요. 잠시만 기다려 주세요.</p>';
  else {
    const waiting = ROOMS.some((r) => !r.paused && !r.active);
    html =
      '<h1>' +
      (waiting
        ? '선생님의 승인을 기다리고 있어요'
        : ROOMS.length
          ? '이용 중인 수업이 없어요'
          : '수업에 참여하기') +
      '</h1>' +
      '<p>' +
      (waiting
        ? '승인되면 자동으로 열려요.'
        : '학생 정보를 저장하고 참여 코드를 입력하세요. 선생님이 승인하면 문제를 풀 수 있어요.') +
      '</p>' +
      '<button id="retryBoot11" class="btn g">승인 상태 확인</button> ' +
      stuLine() +
      stuBox() +
      (studyProfile(stuGet()) && !F.edit ? vRooms() : '');
  }
  $('#main').innerHTML =
    '<section class="entry15" aria-live="polite"><div class="mark15">MATH 1UP</div>' + html + '</section>';
  if (!gLive() && GMODE) gBtns();
}
async function poll15(force = false) {
  if (
    checking15 ||
    !gLive() ||
    !roomReady ||
    document.hidden ||
    BOOTING ||
    (!force && Date.now() - last15 < 60000)
  )
    return;
  const session = GT;
  checking15 = true;
  try {
    const j = await gcall({ act: 'access15', version23: !!vault23, bell27: tag27 });
    if (session !== GT) return;
    last15 = Date.now();
    scan24();
    if (
      (j.tag23 && vault23 && j.tag23 !== vault23.tag) ||
      j.allowed !== allowed15 ||
      j.teacher !== OWNER ||
      j.admin !== ADMIN6 ||
      (j.rooms && roomSig17(j.rooms) !== roomSig17(ROOMS))
    ) {
      lock15();
      roomReady = false;
      OWNER = ADMIN6 = false;
      ROOMS = [];
      gBoot();
      entrance15();
    } else if (allowed15) {
      receive27(j);
      if ((j.rev17 || '') !== revision17) await refresh17();
    }
  } catch (e) {
    if (session === GT && (!gLive() || e?.code === 'login' || Date.now() - last15 > 150000)) {
      lock15();
      roomReady = false;
      OWNER = ADMIN6 = false;
      ROOMS = [];
      gBoot();
      entrance15();
    }
  } finally {
    checking15 = false;
  }
}
setInterval(() => poll15(), 30000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) poll15();
});
// Restore back/forward cache via a permission check, without reloading an active tab.
addEventListener('pageshow', (e) => {
  if (!GMODE || !e.persisted) return;
  if (GT?.id17 && resident17()?.id17 !== GT.id17) {
    lock15();
    GT = null;
    roomReady = false;
    OWNER = ADMIN6 = false;
    ROOMS = [];
    entrance15();
    return;
  }
  if (gLive()) {
    lock15();
    roomReady = false;
    OWNER = ADMIN6 = false;
    ROOMS = [];
    gBoot();
    entrance15();
  } else {
    lock15();
    GT = null;
    roomReady = false;
    OWNER = ADMIN6 = false;
    ROOMS = [];
    entrance15();
  }
});
document.addEventListener('click', (e) => {
  if (e.target.id === 'reload15') location.reload();
});
function loadData11(immediate) {
  if (!can15()) {
    entrance15();
    return;
  }
  if (dataFlight11 || ready11) return;
  loadError15 = false;
  entrance15();
  const epoch = epoch15;
  return (dataFlight11 = (immediate ? Promise.resolve({ data: immediate }) : catalog21())
    .then(({ data: d }) => {
      if (epoch !== epoch15 || !can15()) return;
      if (!d?.themes?.length || !d?.probs?.length) throw Error('catalog');
      P = d.probs;
      TH = d.themes;
      for (const p of P) {
        p.grade ??= p.s.startsWith('고') ? p.s.slice(0, 2) : '고3';
        p.org ??= p.s.startsWith('고') ? '일반모의고사' : '평가원';
      }
      YEARS.splice(0, YEARS.length, ...Array.from(new Set(P.map((p) => p.y))).sort((a, b) => a - b));
      document.documentElement.style.setProperty('--year-count', YEARS.length);
      TH.forEach((t) => {
        t.main = [];
        t.all = [];
        TM[t.c] = t;
      });
      index20();
      P.forEach((p, i) =>
        p.th.forEach((c, k) => {
          if (!TM[c]) return;
          TM[c].all.push(i);
          if (!k) TM[c].main.push(i);
        }),
      );
      wrong = new Set([...wrong].filter((i) => i < P.length));
      counts();
      ready11 = true;
      document.body.classList.remove('gate15');
      route();
      if (cloudReady && !OWNER) {
        if (studyProfile(stuGet()) && !Object.keys(cloudPending).length)
          scheduleStudy(300 + Math.random() * 1700);
        else syncStudy();
      }
    })
    .catch(() => {
      if (epoch === epoch15) {
        ready11 = false;
        loadError15 = true;
        entrance15();
      }
    })
    .finally(() => {
      if (epoch === epoch15) dataFlight11 = null;
    }));
}
entrance15();
