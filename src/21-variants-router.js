/* ================= 2028 예시문항 평가목표 변형문제 ================= */
let V28 = null,
  V28L = false;
function v28Load() {
  if (V28L) return;
  V28L = true;
  const js = Promise.all([gcall({ act: 'variants15' }), loadMath23()]).then(([j]) => j.data);
  js.then((d) => {
    if (!can15()) return;
    if (!window.katex) throw Error();
    V28 = d;
    if (view === 'v28') route(true);
  }).catch(() => {
    V28L = false;
    if (view === 'v28') $('#main').innerHTML = '<p>변형문제를 불러오지 못했어요. 새로고침해 주세요.</p>';
  });
}
const tex = (t) =>
  String(t)
    .replaceAll('p(1-p)/n', '\\dfrac{p(1-p)}{n}')
    .replace(/\$([^$]+)\$/g, (m, x) => {
      try {
        return katex.renderToString(x, { throwOnError: false });
      } catch (e) {
        return esc(x);
      }
    });
const VCIR = ['①', '②', '③', '④', '⑤'];
function vV28() {
  const head = `<div class="run"><span>2028 수능 예시문항 · 평가목표 변형문제</span><span>대수 · 미적분Ⅰ · 확률과 통계</span></div><h1>2028 예시문항 변형문제</h1>`;
  if (!V28 || !window.katex) {
    v28Load();
    return head + '<div class="empty">불러오는 중…</div>';
  }
  const vt = store.get('vt', {});
  const B = [6, 16, 17, 18, 27, 29];
  const done = V28.items.filter((v) => vt[v.id]).length,
    ok = V28.items.filter((v) => vt[v.id]?.ok).length;
  return (
    head +
    `<p class="area">평가원 2028 예시문항 6개의 평가목표(성취기준·행동영역)는 그대로 두고 숫자·함수·상황만 바꾼 문항이에요. 모두 2028 출제 범위(대수·미적분Ⅰ·확률과 통계) 안이에요.</p>
  <section class="score"><div><b>${V28.items.length}</b>변형문항</div><div><b>${done}</b>푼 문항</div><div><b class="s">${ok}</b>맞힘</div></section>
  <div class="v28">${B.map((n) => {
    const o = V28.orig[n],
      g = o.goal,
      its = V28.items.filter((v) => v.base === n);
    return `<section class="vb"><h2>${n}번 · ${esc(o.heading)}</h2>
    <div class="goal"><b>평가목표</b> ${esc(g.std)} · 행동영역 <b>${esc(g.beh)}</b><br><span class="area">출제 의도: ${esc(g.intent)} · 유지한 핵심: ${tex(esc(g.keep).replace('p̂', ' $\\hat p$ ').replace('E(p̂)=p, V(p̂)=p(1−p)/n', '$\\mathrm{E}(\\hat p)=p$, $\\mathrm{V}(\\hat p)=\\dfrac{p(1-p)}{n}$').replace('x→0에서 /x³ 극한이 존재', '$x\\to0$ 에서 $x^3$ 으로 나눈 식의 극한이 존재').replace('0/0 꼴', '$\\dfrac{0}{0}$ 꼴').replace('8^{aₙ}', '$8^{a_n}$'))}</span></div>
    <details><summary>원래 예시문항 보기 (정답 ${esc(o.a)})</summary><img src="data:image/webp;base64,${V28.graphics['q' + String(n).padStart(2, '0')]}"  alt="2028 예시문항 ${n}번" style="width:100%;max-width:522px;background:#fff;margin-top:6px"></details>
    ${its
      .map((v) => {
        const t = vt[v.id];
        return `<article class="vq" data-vid="${v.id}"><div class="ph"><span class="no">${esc(v.id)}</span><span class="src">변형문제 · ${v.pt}점</span></div>
      <div class="goal" style="margin-top:4px">평가목표: ${esc(v.goal.code)} ${esc(v.goal.subj)}, 행동영역 ${esc(v.goal.beh)}</div>
      <div class="qt">${tex(v.q)}</div>${v.fig ? `<div class="vfig">${v.fig}</div>` : ''}
      ${
        v.mc
          ? `<div class="mc">${v.mc.map((c, k) => `<button type="button" data-vpick="${v.id}" data-v="${VCIR[k]}" class="${t?.r === VCIR[k] ? 'on' : ''}">${VCIR[k]} ${tex(c)}</button>`).join('')}</div>`
          : `<div class="row" style="max-width:320px"><input id="vin-${v.id}" inputmode="numeric" placeholder="답" value="${esc(t?.r || '')}"><button class="btn g" data-vchk="${v.id}" type="button">채점</button></div>`
      }
      ${t ? `<span class="res ${t.ok ? '' : 'no'}">${t.ok ? '○ 정답' : '／ 다시 생각해 보세요'}</span>` : ''}
      <details><summary>바꾼 점</summary>${tex(v.change)}</details>
      <details><summary>풀이 보기</summary><div>${tex(v.sol)}</div><div class="area">정답 ${esc(v.a)}</div></details></article>`;
      })
      .join('')}</section>`;
  }).join('')}</div>`
  );
}
function vGrade(id, r) {
  if (!can15() || !V28) return;
  const v = V28.items.find((x) => x.id === id);
  if (!v || !String(r).trim()) return;
  r = String(r).trim();
  if (!v.mc && !/^[0-9]{1,3}$/.test(r)) return toast('0~999 사이 정수를 입력하세요');
  const ok = v.mc ? r === v.a : String(Number(r)) === String(Number(v.a));
  const vt = store.get('vt', {});
  vt[id] = { r, ok, t: Date.now() };
  store.set('vt', vt);
  recordStudy();
  toast(ok ? '정답이에요' : '틀렸어요');
  route(true);
}

let view = '';
function deskOnly21() {
  return !ready11 && can15() && OWNER && BOOTED && !partial16 && Array.isArray(NOTES);
}
async function catalog21() {
  if (deskOnly21() && typeof DecompressionStream === 'function') {
    const epoch = epoch15;
    const j = await start23({ act: 'start16', zip: true, stu: stuGet() });
    if (epoch !== epoch15 || !can15()) throw Error('session');
    if (
      !j.allowed ||
      j.teacher !== OWNER ||
      j.admin !== ADMIN6 ||
      !j.rooms ||
      roomSig17(j.rooms) !== roomSig17(ROOMS)
    ) {
      lock15();
      roomReady = false;
      OWNER = ADMIN6 = false;
      ROOMS = [];
      gBoot();
      entrance15();
      throw Error('changed');
    }
    const data = await unpack16(j);
    if (data) return { data };
    if (epoch !== epoch15 || !can15()) throw Error('session');
  }
  return gcall({ act: 'catalog15' });
}
function route(keep) {
  if (!ready11 || !can15()) {
    if (!deskOnly21()) {
      entrance15();
      return;
    }
    if (location.hash !== '#notes') {
      loadData11();
      return;
    }
    document.body.classList.remove('gate15');
  }
  if (wantMath23() && !window.katex && !math23) {
    const epoch = epoch15,
      hash = location.hash;
    loadMath23().then((ok) => {
      if (ok && epoch === epoch15 && hash === location.hash && can15() && !$('#dlg.on') && !$('#pad.on'))
        route(true);
    });
  }
  let h = '';
  try {
    h = decodeURIComponent(location.hash.slice(1));
  } catch {
    history.replaceState(null, '', '#home');
  }
  if (!keep) page = 20;
  let v = 'home',
    html;
  if (
    GMODE &&
    gLive() &&
    (h.startsWith('sheet-') ||
      ['set', 'set-my', 'set-inbox', 'notes', 'tasks', 'students', 'rooms', 'stats', 'login'].includes(h)) &&
    (!BOOTED || !roomReady || partial16)
  ) {
    v = h.startsWith('sheet-') ? 'shared' : h.startsWith('set') ? 'set' : h;
    if (!BOOTED && !BOOTING && !historyError16) gBoot();
    html =
      '<div class="empty" role="status">' +
      (bootError11 || historyError16
        ? esc(bootError11 || '학습 기록을 불러오지 못했어요.') +
          ' <button class="btn g" type="button" id="retryBoot11">다시 시도</button>'
        : '계정과 학습 기록을 불러오는 중…') +
      '</div>';
  } else if (h.startsWith('t-')) {
    v = 'theme';
    openTheme20(h.slice(2));
    html = vTheme(h.slice(2));
  } else if (h === 'all') {
    v = 'all';
    html = vAll();
  } else if (h === 'wrong') {
    v = 'wrong';
    html = vWrong();
  } else if (['set', 'set-inbox', 'set-my'].includes(h)) {
    v = 'set';
    html = vSet();
  } else if (h.startsWith('sheet-')) {
    v = 'shared';
    html = given17(h.slice(6));
  } else if (h.startsWith('s-')) {
    v = 'shared';
    html = vShared(h);
  } else if (h === 'notes') {
    v = 'notes';
    html = vNotes();
  } else if (h === 'tasks') {
    v = 'tasks';
    html = vTasks();
  } else if (h === 'students') {
    v = 'students';
    html = vStudents();
  } else if (h === 'login') {
    v = 'login';
    html = !GMODE
      ? '<p>학생용 주소에서 로그인하세요.</p>'
      : gLive()
        ? '<h1>로그인 완료</h1>' + roomPanel() + '<a href="#home">목차로 이동</a>'
        : stuBox();
  } else if (h === 'rooms') {
    v = 'rooms';
    html = vRooms();
  } else if (h === 'stats') {
    v = 'stats';
    html = vStats();
  } else if (h === 'report') {
    v = 'report';
    html = vReport() + transferPanel();
  } else if (h === 'v28') {
    v = 'v28';
    html = vV28();
  } else if (/^p-\d+$/.test(h) && P[+h.slice(2)]) {
    if (view === 'entry') {
      view = 'home';
      $('#main').innerHTML = homeTop() + vHome();
      $('.book').classList.add('wide');
    }
    openP(+h.slice(2));
    return;
  } else {
    F.grade = F.org = F.sys = F.pt = '';
    F.left = F.main = false;
    html = vHome();
    html = homeTop() + html;
  }
  accountBar();
  const y = scrollY;
  $('#main').innerHTML = (v === 'home' || v === 'report' ? cloudPanel() : '') + html;
  view = v;
  document
    .querySelectorAll('#nav a')
    .forEach((a) => a.classList.toggle('on', a.dataset.v === (v === 'shared' ? 'set' : v)));
  $('.book').classList.toggle(
    'wide',
    [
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
      'v28',
    ].includes(v),
  );
  $('#toc').classList.remove('on');
  if (ready11 && !$('.book').classList.contains('wide')) toc(h.startsWith('t-') ? h.slice(2) : null);
  scrollTo(0, keep ? y : 0);
  if (v === 'students' && roomReady && BOOTED) rows8();
  if (v === 'notes' && NOTES) {
    if (GMODE) {
      if (OWNER) {
        imageObs18?.disconnect();
        if ($('#students19')) $('#students19').scrollTop = desk19.top;
      } else gPaint();
    } else paintThumbs();
  }
  if (v === 'all' && !store.get('usesAll21', false)) store.set('usesAll21', true);
  idleAll21();
  if (GMODE && document.querySelector('main .gbtn')) setTimeout(gBtns, 0);
}
function refreshProgress() {
  const t = TM[location.hash.slice(3)],
    el = document.querySelector('.prog');
  if (!t || !el) return;
  const s = stat(themeIds20(t.all, t.c));
  el.innerHTML =
    '이 테마 <b>' +
    s.d +
    '</b> / ' +
    themeIds20(t.all, t.c).length +
    '문항 풂' +
    (s.d ? ' · 정답률 <b>' + Math.round((s.o / s.d) * 100) + '%</b>' : '');
}
function redraw(i) {
  refreshProgress();
  document.querySelectorAll(`.pb[data-i="${i}"]`).forEach((el) => {
    const k = el.querySelector('.no').textContent,
      d = document.createElement('div');
    d.innerHTML = block(i, k, { rec: !!el.querySelector('.rec') });
    el.replaceWith(d.firstElementChild);
  });
  counts();
}

document.addEventListener('click', (e) => {
  const t = e.target.closest(
    '[data-vpick],[data-vchk],#hsave,#hedit,[data-tadd],#tsave,[data-tdel],[data-tset],#lrefresh,#topset,#weakset,[data-sopen],[data-gn],[data-gcs],[data-resume10],[data-hist10],[data-cmp10],[data-gre],[data-gall],#grefresh,[data-pad],[data-note],[data-cms],[data-pick],[data-chk],[data-reset],[data-x],[data-s],[data-open],[data-mv],[data-f],#more,#clrs,#clrw,#recset,#takeset,#dlgx,#opentoc,#closetoc',
  );
  if (!t) {
    if (e.target.id === 'dlg' || e.target.closest('#dlg a[href^="#t-"]')) closeP();
    return;
  }
  if (t.dataset.vpick) {
    vGrade(t.dataset.vpick, t.dataset.v);
  } else if (t.dataset.vchk) {
    vGrade(t.dataset.vchk, $('#vin-' + t.dataset.vchk).value);
  } else if (window.v4Click && v4Click(t, e)) {
  } else if (t.dataset.gn) {
    gOpen(+t.dataset.gn);
  } else if (t.dataset.gcs) {
    gSaveCm(+t.dataset.gcs, !!t.dataset.dlg);
  } else if (t.dataset.hist10) history10(+t.dataset.hist10);
  else if (t.dataset.cmp10) history10(+t.dataset.cmp10, true);
  else if (t.dataset.resume10) retry10(NOTES[+t.dataset.resume10], false);
  else if (t.dataset.gre) retry10(NOTES[+t.dataset.gre], true);
  else if (t.id === 'grefresh') gRefresh();
  else if (t.dataset.pad) {
    closeP();
    openPad(+t.dataset.pad);
  } else if (t.dataset.note) {
    openNote(+t.dataset.note);
  } else if (t.dataset.cms) {
    saveCm(+t.dataset.cms);
  } else if (t.dataset.pick) {
    grade(+t.dataset.pick, t.dataset.v);
  } else if (t.dataset.chk) {
    const i = +t.dataset.chk;
    grade(i, $('#in-' + i).value);
  } else if (t.dataset.reset) {
    delete tries[+t.dataset.reset];
    save();
    redraw(+t.dataset.reset);
  } else if (t.dataset.x) {
    const i = +t.dataset.x;
    wrong.has(i) ? wrong.delete(i) : wrong.add(i);
    save();
    redraw(i);
    toast(wrong.has(i) ? '오답노트에 넣었어요' : '오답노트에서 뺐어요');
    if (view === 'wrong') route(true);
  } else if (t.dataset.s) {
    const i = +t.dataset.s,
      k = mine.indexOf(i);
    k < 0 ? mine.push(i) : mine.splice(k, 1);
    save();
    redraw(i);
    toast(k < 0 ? '학습지에 담았어요' : '학습지에서 뺐어요');
    if (view === 'set') route(true);
  } else if (t.dataset.open) {
    e.preventDefault();
    openP(+t.dataset.open);
  } else if (t.dataset.f) {
    if (view === 'all' || view === 'theme' || view === 'home') changeFilter21();
    F[t.dataset.f] = t.dataset.v;
    if (view === 'home' && ['exam', 'subj'].includes(t.dataset.f)) {
      F.grade = F.org = F.sys = F.pt = '';
      F.main = F.left = false;
    }
    if (t.dataset.f === 'gg') F.stu = '';
    if (t.dataset.f === 'stu' || t.dataset.f === 'gg') {
      route(true);
      if (t.dataset.f === 'stu') document.querySelector('.detail')?.scrollIntoView({ block: 'start' });
    } else {
      page = 20;
      route(true);
    }
  } else if (t.dataset.mv) {
    const [k, d] = t.dataset.mv.split(':').map(Number),
      j = k + d;
    if (j >= 0 && j < mine.length) {
      [mine[k], mine[j]] = [mine[j], mine[k]];
      save();
      route(true);
    }
  } else if (t.id === 'more') {
    page += 20;
    route(true);
  } else if (t.id === 'clrs') {
    if (!confirm('내가 담은 문항을 비울까요? 배부한 학습지와 받은 학습지는 남습니다.')) return;
    mine = [];
    save();
    route();
  } else if (t.id === 'clrw') {
    if (t.dataset.ok) {
      wrong.clear();
      save();
      route();
    } else {
      t.dataset.ok = 1;
      t.textContent = '한 번 더 누르면 비워져요';
    }
  } else if (t.id === 'recset') {
    const s = new Set();
    [...wrong].forEach((i) =>
      recommend(i, 3).forEach((j) => {
        if (!wrong.has(j)) s.add(j);
      }),
    );
    mine = [...s];
    save();
    location.hash = 'set-my';
  } else if (t.id === 'takeset') {
    mine = [...new Set([...mine, ...dec(location.hash.slice(1))])];
    save();
    location.hash = 'set-my';
  } else if (t.id === 'dlgx') {
    closeP();
    $('#dlg').style.zIndex = '';
  } else if (t.id === 'opentoc') {
    if (ready11) {
      if ($('.book').classList.contains('wide')) toc(null);
      $('#toc').classList.add('on');
    } else location.hash = 'home';
  } else if (t.id === 'closetoc') $('#toc').classList.remove('on');
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'f-main') {
    changeFilter21();
    F.main = e.target.checked;
    route();
  } else if (e.target.id === 'f-left') {
    changeFilter21();
    F.left = e.target.checked;
    route();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if ($('#dlg').classList.contains('on')) closeP();
    else if ($('#pad').classList.contains('on')) closePad();
  }
  if (e.key === 'Enter' && e.target.id?.startsWith('in-')) grade(+e.target.id.slice(3), e.target.value);
});
let qt;
$('#q').addEventListener('input', () => {
  clearTimeout(qt);
  clearTimeout(warmTimer21);
  qt = setTimeout(() => {
    if (location.hash !== '#all') location.hash = 'all';
    else route();
  }, 250);
});
addEventListener('hashchange', () => {
  openPaper18++;
  clearTimeout(qt);
  if ($('#dlg.on')) {
    closeP();
    if ($('#dlg.on')) {
      if (view === 'notes') history.replaceState(null, '', '#notes');
      return;
    }
  }
  route();
});

let dataFlight11 = null;
document.addEventListener('click', (e) => {
  if (e.target.id === 'retryData11') loadData11();
  if (e.target.id === 'retryBoot11') gBoot();
  if (e.target.id === 'retryNotes11') gRefresh();
});

let allowed15 = false,
  checking15 = false,
  last15 = 0,
  epoch15 = 0,
  loadError15 = false;
