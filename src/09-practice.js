function vTheme(c) {
  const original = TM[c];
  if (!original) return vHome();
  const t = { ...original, all: themeIds20(original.all, c), main: themeIds20(original.main, c) };
  const group = areas20.get(c),
    area = group.name + ' · ' + group.title;
  const col = YEARS.map((y) =>
    t.all.filter((i) => P[i].y === y).sort((i, j) => month(P[i]) - month(P[j]) || P[i].n - P[j].n),
  );
  const co = {};
  t.all.forEach((i) =>
    P[i].th.forEach((x) => {
      if (x !== c && related20(x, P[i])) co[x] = (co[x] || 0) + 1;
    }),
  );
  const cos = Object.entries(co)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const ids = filt(F.main && t.main.length ? t.main : t.all),
    s = stat(t.all);
  return `<div class="run"><span>${esc(area)} · ${c}</span><span>주 테마 ${t.main.length} · 함께 쓰임 ${t.all.length - t.main.length}</span></div>
  <section class="opener"><div><div class="code">${c}</div><h1>${concept(t.n)}</h1><div class="area">${esc(area)}</div>
    <div class="frame"><b>개념 정리</b><ol>${t.k.map((x) => `<li>${concept(x)}</li>`).join('')}</ol></div></div>
    <div class="side"><h3>출제 연표</h3>
      <div class="yrs">${col.map((a) => `<div>${a.map((i) => `<s class="${P[i].th[0] === c ? 'm' : ''}" title="${esc(label(P[i]))}"></s>`).join('')}</div>`).join('')}</div>
      <div class="yl">${YEARS.map((y) => `<span>${String(y).slice(2)}</span>`).join('')}</div>
      <div class="key"><s></s>주 테마로 출제 <s class="k"></s>다른 테마와 함께</div>
      <h3>함께 쓰이는 테마</h3><ul class="with">${cos.map(([x, n]) => `<li><i>${x}</i><a href="#t-${x}">${concept(TM[x].n)}</a><em>${n}</em></li>`).join('') || '<li>없음</li>'}</ul>
      <div class="prog">이 테마 <b>${s.d}</b> / ${t.all.length}문항 풂${s.d ? ` · 정답률 <b>${Math.round((s.o / s.d) * 100)}%</b>` : ''}</div></div>
  </section>
  ${tools(ids.length, `<div class="theme20"><a href="#home">← 테마 목차</a>${t.main.length ? `<label><input type="checkbox" id="f-main"${F.main ? ' checked' : ''}> 주 테마만</label>` : ''}</div>`)}
  ${sheet(ids)}`;
}

const texts21 = new WeakMap();
function match(p, q, normalized = false) {
  let text = texts21.get(p);
  if (text === undefined) {
    text = normalized20(
      `${label(p)} ${p.org === '일반모의고사' ? '학평 교육청' : '평가원'} ${p.e === '수능' ? '수능' : p.org === '평가원' ? '모의평가' : ''} ${p.n}번 ${p.n} ${courseSearch20(p)} ${p.ty} ${p.th.map((c) => c + ' ' + (TM[c]?.n || '')).join(' ')} ${p.tx}`,
    );
    texts21.set(p, text);
  }
  return q.every((w) => text.includes(normalized ? w : normalized20(w)));
}
function vAll() {
  const q = $('#q').value.trim().toLowerCase().split(/\s+/).filter(Boolean),
    terms = q.map(normalized20);
  const ids = filt(terms.length ? home20.filter((i) => match(P[i], terms, true)) : home20);
  const ths = q.length
    ? TH.filter((t) => {
        const txt = normalized20(t.c + ' ' + t.n + ' ' + t.k.join(' '));
        return terms.every((w) => txt.includes(w));
      })
        .map((t) => ({ ...t, all: filt(themeIds20(t.all, t.c)) }))
        .filter((t) => t.all.length)
    : [];

  return `<div class="run"><span>${q.length ? '찾기' : '전체 문항'}</span><span>${ids.length}문항</span></div>
  <h1>${q.length ? `‘${esc(q.join(' '))}’` : '전체 문항'}</h1>
  ${ths.length ? `<ul class="with" style="max-width:560px;margin-bottom:10px">${ths.map((t) => `<li><i>${t.c}</i><a href="#t-${t.c}">${concept(t.n)}</a><em>${t.all.length}</em></li>`).join('')}</ul>` : ''}
  ${tools(ids.length, switch20())}
  ${ids.length ? sheet(ids) : noResults20(q)}`;
}

function vWrong() {
  const ids = [...wrong].sort((a, b) => P[b].y - P[a].y);
  if (!ids.length)
    return `<div class="run"><span>오답노트</span><span></span></div><h1>오답노트</h1><div class="empty">문항을 풀다 틀리면 자동으로 여기에 모이고, 테마가 겹치는 비슷한 기출을 함께 보여 드려요.</div>`;
  const tc = {};
  ids.forEach((i) => P[i].th.forEach((c, k) => (tc[c] = (tc[c] || 0) + (k ? 0.5 : 1))));
  const weak = Object.entries(tc)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const fixed = ids.filter((i) => tries[i]?.ok).length;
  return `<div class="run"><span>오답노트</span><span>이 기기 브라우저에 저장</span></div>
  <section class="opener"><div><h1>틀린 ${ids.length}문항</h1><div class="score" style="border:0"><div><b>${ids.length - fixed}</b>남은 오답</div><div><b class="s">${fixed}</b>다시 풀어 맞힘</div></div>
  <div class="row"><button class="btn" id="recset" type="button">비슷한 기출로 학습지 만들기</button><button class="btn g" id="clrw" type="button">오답노트 비우기</button></div></div>
  <div class="side"><h3>약한 테마</h3><ul class="with">${weak.map(([c, n]) => `<li><i>${c}</i><a href="#t-${c}">${concept(TM[c].n)}</a><em>${n}</em></li>`).join('')}</ul></div></section>
  <div class="sheet">${ids.map((i, k) => block(i, k + 1, { rec: true })).join('')}</div>`;
}

const enc = (a) => 's-' + a.map((i) => i.toString(36)).join('-');
const dec = (h) => {
  const raw = String(h).trim().toLowerCase().replace(/^#?s-/, '');
  if (!/^[0-9a-z]+(?:-[0-9a-z]+)*$/.test(raw)) return [];
  const ids = raw.split('-').map((x) => parseInt(x, 36));
  return ids.length <= P.length && ids.every((i) => i >= 0 && i < P.length) ? ids : [];
};
function vSet() {
  const mineTab = location.hash === '#set-my' || (location.hash !== '#set-inbox' && OWNER);
  const tab = (own, txt, n) =>
    `<a href="#set-${own ? 'my' : 'inbox'}" ${mineTab === own ? 'aria-current="page"' : ''}>${txt}<b>${n}</b></a>`;
  const head = `<div class="run"><span>학습지</span><span>${OWNER ? '수업별 배부' : '나의 공부방'}</span></div>
 <h1>학습지</h1><div class="tabs17" aria-label="학습지 구분">${tab(false, OWNER ? '배부한 학습지' : '선생님이 준 학습지', TASKS.length)}${tab(true, '내가 만든 학습지', mine.length + '문항')}</div>`;
  if (!mineTab)
    return (
      head +
      `<div class="devices17"><span>${OWNER ? '배부한 과제와 같은 목록입니다. <a href="#tasks">진도 확인 및 관리 →</a>' : '승인된 수업의 과제가 여기에 자동으로 도착해요.'}</span><button type="button" class="lnk" id="refresh17">새로고침</button></div>
 ${TASKS.length ? '<div class="tasks">' + TASKS.map((t) => (brokenTask(t) ? brokenCard(t) : OWNER ? `<article class="task"><h3><span>${esc(t.title)}</span><small>${dday(t.due)}</small></h3><p class="area">${esc(t.roomTitle || t.target)} · ${t.ps.length}문항</p><a href="#sheet-${encodeURIComponent(t.id)}">학습지 열기 →</a></article>` : taskCardS(t))).join('') + '</div>' : '<div class="empty">' + (OWNER ? '아직 배부한 학습지가 없습니다. <a href="#set-my">학습지 만들기 →</a>' : '아직 받은 학습지가 없어요. 선생님이 내 수업에 배부하면 여기에 표시돼요.') + '</div>'}`
    );
  if (!mine.length)
    return (
      head +
      `<div class="empty">문항 아래 ‘학습지에 담기’를 누르면 여기에 순서대로 모여요.${OWNER ? ' 문항을 담은 뒤 수업을 골라 배부하세요.' : ''}<p><a href="#home">테마에서 문제 고르기 →</a></p></div>`
    );
  const rs = ROOMS.filter((r) => !r.paused);
  const form = !OWNER
    ? ''
    : !rs.length
      ? '<p>배부하려면 먼저 수업을 개설하세요.</p>'
      : mine.length > 100
        ? '<p>한 번에 100문항까지 배부할 수 있어요. 문항 수를 줄여 주세요.</p>'
        : `<form id="give17" class="box"><h2>수업에 배부하기</h2><p class="area">선택한 수업에서 승인된 학생에게만 과제로 표시됩니다. 배부한 뒤 여기서 문제를 바꿔도 학생에게 보낸 내용은 그대로예요.</p>
 <label>수업<select id="sendRoom17" required><option value="">수업을 선택하세요</option>${roomOptions(rs)}</select></label>
 <label>학습지 제목<input id="title17" maxlength="80" placeholder="예) 이차함수 복습" required></label>
 <label>마감일 (선택)<input id="due17" type="date"></label><label>안내 (선택)<input id="memo17" maxlength="300"></label>
 <button type="submit" class="btn">${mine.length}문항 배부하기</button></form>`;
  return (
    head +
    `<section class="opener"><div><div class="devices17"><strong>내가 담은 ${mine.length}문항</strong><button class="lnk" id="clrs" type="button">비우기</button></div>${form}</div>
  <div class="side"><h3>담은 순서</h3><ul class="with">${mine.map((i, k) => `<li><i>${k + 1}</i>${esc(label(P[i]))}<em><button data-mv="${k}:-1" type="button" aria-label="앞으로">▲</button> <button data-mv="${k}:1" type="button" aria-label="뒤로">▼</button></em></li>`).join('')}</ul></div></section>
  <div class="sheet">${mine.map((i, k) => block(i, k + 1)).join('')}</div>`
  );
}
function brokenTask(t) {
  return (
    t.broken || !Array.isArray(t.ps) || !t.ps.length || t.ps.some((i) => !Number.isSafeInteger(i) || i < 0)
  );
}
function taskWarning(t) {
  return OWNER
    ? '저장 오류로 문항이 깨졌어요. 삭제 후 다시 배부하세요'
    : '저장 오류로 문항이 깨졌어요. 선생님께 다시 배부해 달라고 요청하세요.';
}
function brokenCard(t) {
  return `<article class="task"><h3>${esc(t.title)}</h3><p class="area">${esc(t.roomTitle || t.target || '')} ${esc(t.due || '')} ${esc(t.memo || '')}</p><p role="alert">${taskWarning(t)}</p>${OWNER ? '<button class="lnk" data-tdel="' + esc(t.id) + '" type="button">삭제</button>' : ''}</article>`;
}
function given17(id) {
  const t = TASKS.find((t) => t.id === id);
  const back = `<a href="#set-inbox">← ${OWNER ? '배부한 학습지' : '선생님이 준 학습지'}</a>`;
  if (!t)
    return (
      back + '<div class="empty">배부 목록에 없는 학습지예요. 수업 참여 권한과 배부 대상을 확인하세요.</div>'
    );
  if (brokenTask(t)) return back + '<div class="empty">' + taskWarning(t) + '</div>';
  if (t.ps.some((i) => !P[i]))
    return (
      back + '<div class="empty">문항 목록에서 일부 문항을 찾지 못했어요. 문항을 다시 확인해 주세요.</div>'
    );
  return `<div class="run">${back}<span>${t.ps.length}문항</span></div><h1>${esc(t.title)}</h1>
 <div class="devices17"><b>${esc(t.roomTitle || t.target || '수업 과제')}</b><span>${t.due ? '마감 ' + esc(t.due) : '기한 없음'}</span></div>
 ${t.memo ? '<p>' + esc(t.memo) + '</p>' : ''}<div class="sheet">${t.ps.map((i, k) => block(i, k + 1)).join('')}</div>`;
}
const roomSig17 = (rs) =>
  JSON.stringify(
    rs
      .map((x) => [x.id, !!x.active, !!x.paused, x.title])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  );
let revision17 = '',
  refreshing17 = false;
async function refresh17() {
  if (refreshing17 || !can15() || partial16 || BOOTING) return;
  refreshing17 = true;
  const session = GT,
    rev = epoch15;
  try {
    const r = await gcall({ act: 'tasks', stu: stuGet() });
    if (session !== GT || epoch15 !== rev || BOOTING) return;
    TASKS = r.tasks || [];
    revision17 = r.rev17 || '';
    MINE = new Map(r.mine || []);
    navBadge();
    if (
      $('#refresh17') ||
      (!OWNER && view === 'tasks') ||
      (location.hash.startsWith('#sheet-') && !TASKS.some((t) => '#sheet-' + t.id === location.hash))
    )
      route(true);
    else if (!OWNER && view === 'home' && $('#history16')) $('#history16').innerHTML = extras16();
  } catch (e) {
    if (session === GT) toast('학습지 목록을 새로 불러오지 못했어요. 잠시 후 다시 확인해 주세요.');
  } finally {
    refreshing17 = false;
  }
}
document.addEventListener('click', (e) => {
  if (e.target.id === 'refresh17') {
    e.target.disabled = true;
    refresh17().finally(() => (e.target.disabled = false));
  }
});
let sending17 = false;
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'give17') return;
  e.preventDefault();
  if (sending17 || !OWNER || !can15()) return;
  const room = $('#sendRoom17').value,
    title = $('#title17').value.trim(),
    due = $('#due17').value,
    memo = $('#memo17').value.trim(),
    ps = mine.slice();
  if (!title || !ROOMS.some((r) => r.id === room && !r.paused) || !ps.length || ps.length > 100)
    return toast('수업과 제목, 문항 수를 확인해 주세요.');
  const btn = e.target.querySelector('button');
  sending17 = btn.disabled = true;
  try {
    const { id } = await gcall({ act: 'task_save', room, title, due, memo, ps, target: '전체' });
    if (!TASKS.some((t) => t.id === id))
      TASKS.unshift({ id, title, due, memo, ps, room, roomTitle: ROOMS.find((r) => r.id === room)?.title });
    LOG = null;
    navBadge();
    toast('수업에 배부했어요. 과제에서 진도를 확인하세요.');
    if (view === 'set') location.hash = 'set-inbox';
  } catch (e) {
    toast(
      e?.code === 'save_failed'
        ? '배부가 저장되지 않았어요'
        : '배부 결과를 확인하지 못했어요. 다시 보내기 전에 배부 목록을 확인하세요.',
    );
  } finally {
    sending17 = btn.disabled = false;
  }
});

function vShared(h) {
  const ids = dec(h);
  if (!ids.length) return `<h1>학습지</h1><div class="empty">학습지 코드가 올바르지 않아요.</div>`;
  const s = stat(ids);
  return `<div class="run"><span>학습지</span><span>${ids.length}문항</span></div>
  <section class="score"><div><b>${ids.length}</b>문항</div><div><b>${s.d}</b>푼 문항</div><div><b class="s">${s.o}</b>맞힌 문항</div><div style="margin-left:auto"><button class="btn g" id="takeset" type="button">내 학습지로 가져오기</button></div></section>
  <div class="sheet">${ids.map((i, k) => block(i, k + 1)).join('')}</div>`;
}

function openP(i) {
  if (!can15() || !P[i]) return;
  const p = P[i],
    r = recommend(i, 6);
  $('#dlgin').innerHTML =
    `<div class="top"><span class="src serif" style="font-weight:700">${esc(label(p))} · ${p.pt}점</span><button class="btn g" id="dlgx" type="button">닫기</button></div>
  <div class="tags">${chip20(p)}${p.th.map((c) => `<a href="#t-${c}"><b>${c}</b> ${concept(TM[c]?.n || '')}</a>`).join(' · ')}</div>
  <div style="background:#fff;padding:10px">${sp(i, 1)}</div>
  <h3 class="serif" style="margin:22px 0 0;border-bottom:2px solid var(--ink);padding-bottom:6px">비슷한 기출 ${r.length}문항</h3><div class="sheet">${r.map((j, k) => block(j, k + 1)).join('')}</div>`;
  $('#dlg').classList.add('on');
  $('#dlg').scrollTop = 0;
  const sh = (window.SHARED || []).filter((x) => x.p === i);
  if (sh.length) {
    const d = document.createElement('div');
    d.className = 'rec';
    d.innerHTML = `<b>선생님이 고른 모범 풀이</b>${sh.map((x, k) => `<a href="#" data-sopen="${esc(x.id)}">모범 풀이 ${k + 1} 보기</a>`).join('')}`;
    $('#dlgin .tags').after(d);
  }
}
let DLGN = false;
const closeP = () => {
  if (!leave9()) return;
  $('#dlgin').classList.remove('wide10');
  $('#dlg').classList.remove('on');
  if (DLGN) {
    DLGN = false;
    navigation19 = [];
    if (view === 'notes') {
      if (OWNER && $('#desk19')) paintDesk19(true);
      else route(true);
    }
  }
};
