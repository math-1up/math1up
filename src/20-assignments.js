/* 학생 정보·로그인 상자 */
function stuBox() {
  if (!GMODE) return '';
  if (!gLive())
    return `<div class="box"><h2>구글 계정으로 로그인하세요</h2><p>과제는 로그인 후 시작하세요. 같은 계정과 학년·반·번호·이름으로 다른 기기에서도 이어서 풀 수 있어요.</p><details><summary class="area">학습 기록과 교사 관리 안내</summary><p class="area">선생님이 수업 참여를 승인하면 문제를 풀 수 있어요. 로그인하고 내 정보를 등록하면 채점·오답노트·학습지가 선생님의 비공개 저장소에 자동 백업돼요. 관리자는 학교 계정으로 로그인한 뒤 상단에서 교사와 학생을 관리할 수 있어요.</p></details><span class="gbtn"></span></div>`;
  if (OWNER || !BOOTED) return '';
  const s = stuGet();
  if (stuOk(s) && !F.edit) return '';
  return `<div class="box"><h2>내 정보</h2><p class="area" style="margin:0 0 6px">학년·반·번호를 적어야 선생님이 반별로 내 기록을 볼 수 있어요. 기기마다 같은 정보를 한 번 입력하세요.</p>
  <div class="row"><label>학년<select id="hg"><option value="">선택</option>${[1, 2, 3].map((g) => `<option value="${g}"${String(s.g) === String(g) ? ' selected' : ''}>${g}학년</option>`).join('')}</select></label>
  <label>반<input id="hc" inputmode="numeric" maxlength="2" value="${esc(s.c || '')}" style="width:60px"></label><label>번호<input id="hn" inputmode="numeric" maxlength="2" value="${esc(s.n || '')}" style="width:60px"></label>
  <label>이름<input id="hname" value="${esc(s.name || GT?.name || '')}" style="width:120px"></label><button class="btn" id="hsave" type="button">저장</button></div></div>`;
}
function stuLine() {
  if (!GMODE || !gLive() || OWNER) return '';
  const s = stuGet();
  if (!stuOk(s)) return '';
  return `<span class="area">${esc(stuLab(s))} · <button class="lnk" id="hedit" type="button" style="min-height:0;padding:0">정보 고치기</button></span>`;
}

/* 학생: 과제 카드 */
function taskCardS(t) {
  if (brokenTask(t)) return brokenCard(t);
  const g = taskProg(t),
    late = t.due && dleft(t.due) < 0;
  return `<article class="task${late ? ' late' : ''}"><h3><span>${t.room ? esc(t.roomTitle) + ' · ' : ''}${esc(t.title)}</span><small>${dday(t.due)}</small></h3>
  ${t.memo ? `<div class="area">${esc(t.memo)}</div>` : ''}<div class="row" style="flex-wrap:nowrap">${pbar(g.done, g.n)}<span class="area" style="white-space:nowrap">${g.done}/${g.n} · 맞힘 ${g.ok}</span></div>
  <div class="row"><a class="btn${g.done < g.n ? '' : ' g'}" style="display:inline-flex;align-items:center;text-decoration:none" href="#sheet-${encodeURIComponent(t.id)}">${g.done ? (g.done < g.n ? '이어 풀기' : '다시 보기') : '풀기'}</a>${t.due ? `<span class="area">마감 ${t.due.slice(5).replace('-', '/')}</span>` : ''}</div></article>`;
}
function homeTop() {
  if (GSITEBAD)
    return `<div class="box"><b>이 사이트는 아직 구글 제출 설정 전이에요.</b> <span class="area">관리하는 선생님은 저장소의 config.js를 자기 OAuth 클라이언트 ID·Apps Script 주소·사이트 주소로 바꿔 주세요 (README 참고). 그 전까지는 문제 풀이와 채점만 이 기기에 저장돼요.</span></div>`;
  if (!GMODE) return '';
  return stuBox() + '<div id="history16">' + extras16() + '</div>';
}
function extras16() {
  let h = roomPanel();
  if (partial16 && historyError16)
    return (
      h +
      '<p class="area">과제와 풀이 기록을 가져오지 못했어요. <button id="retryBoot11" type="button" class="lnk">다시 시도</button></p>'
    );
  if (partial16)
    return (
      h +
      '<p class="area busy16" role="status">과제와 풀이 기록을 불러오는 중입니다. 지금 바로 문제를 풀 수 있어요.</p>'
    );
  if (gLive() && !OWNER) {
    const nc = newCm();
    if (nc)
      h += `<div class="box" style="border-color:var(--spot)"><b>선생님이 내 풀이에 코멘트를 남겼어요 <span class="nb">${nc}</span></b> <a href="#notes" style="margin-left:8px">풀이노트에서 보기</a></div>`;
    const open = TASKS.filter((t) => !(t.due && dleft(t.due) < -7));
    if (open.length)
      h += `<div class="dhead" style="margin-top:18px"><h2>내 과제</h2></div><div class="tasks">${open.map(taskCardS).join('')}</div>`;
  }
  if (gLive() && OWNER)
    h += `<div class="box"><b>${ADMIN6 ? '관리자' : '담당 교사'} 바로가기</b> <span class="area">· <a href="#tasks">과제 내기</a> · <a href="#stats">반별 오답 통계</a> · <a href="#notes">학생 풀이노트</a></span></div>`;
  return h;
}

/* 선생님: 학생 명단(기록·풀이노트에서 모음) */
function roster() {
  const m = new Map();
  (LOG || []).forEach((r) => {
    const [t, e, name, g, c, n] = r;
    const o = m.get(e);
    if (!o || t > o.t) m.set(e, { t, email: e, name, g, c, n });
  });
  (NOTES || []).forEach((r) => {
    const o = m.get(r.email);
    if (!o || r.at > o.t) m.set(r.email, { t: r.at, email: r.email, name: r.name, g: r.g, c: r.c, n: r.n });
  });
  return [...m.values()];
}
const clsKey = (s) => `${s.g || 0}-${s.c || 0}`;
function loadLog(force) {
  if (LOG && !force && Date.now() - LOGAT < 60000) return Promise.resolve(LOG);
  return gcall({ act: 'log' }).then((j) => {
    roomState(j);
    LOG = j.log || [];
    LOGAT = Date.now();
    TASKS = j.tasks || TASKS;
    navBadge();
    return LOG;
  });
}
function needLog(head) {
  if (LOG) return '';
  loadLog()
    .then(() => {
      if (['tasks', 'stats', 'students'].includes(view)) route(true);
    })
    .catch((e) => {
      LOG = [];
      toast(e?.code === 'unknown_act' ? 'Apps Script를 v4로 다시 배포해야 해요' : '기록을 불러오지 못했어요');
      route(true);
    });
  return head + '<div class="empty">학생 기록을 불러오는 중…</div>';
}
function gateT(head) {
  if (!GMODE) return head + '<div class="empty">이 기능은 학생용 주소(구글 로그인)에서 쓸 수 있어요.</div>';
  if (!gLive()) return head + stuBox();
  return '';
}

function vTasks() {
  const head = `<div class="run"><span>과제</span><span>${TASKS.length}개</span></div><h1>과제</h1>`;
  const g0 = gateT(head);
  if (g0) return g0;
  if (!OWNER) {
    const box = stuBox();
    return (
      head +
      box +
      (stuLine() ? `<p>${stuLine()}</p>` : '') +
      (TASKS.length
        ? `<div class="tasks">${TASKS.map(taskCardS).join('')}</div>`
        : '<div class="empty">아직 받은 과제가 없어요.</div>')
    );
  }
  const w = needLog(head);
  if (w) return w;
  const R = roster(),
    cls = [...new Set(R.map(clsKey))]
      .filter((k) => k !== '0-0')
      .sort((a, b) => {
        const [x, y] = a.split('-').map(Number),
          [u, v] = b.split('-').map(Number);
        return x - u || y - v;
      });
  const done = new Map();
  LOG.forEach((r) => {
    const e = r[1],
      p = r[6];
    if (!done.has(e)) done.set(e, new Map());
    const m = done.get(e);
    m.set(p, Math.max(m.get(p) || 0, r[8]));
  });
  const form = `<section class="box"><h2>새 과제 내기</h2>
  <div class="row"><label>배정 수업<select id="troom">${ADMIN6 ? '<option value="">기존 학년·반 지정</option>' : ''}${roomOptions(ROOMS.filter((r) => !r.paused))}</select></label><span class="area">수업을 선택하면 승인한 학생에게만 배정됩니다.</span></div>
  <div class="row"><label style="flex:1 1 240px">제목<input id="tt" placeholder="예: E08 접선 4문항"></label><label>마감<input id="tdue" type="date"></label></div>
  <div id="targets6" ${ADMIN6 ? '' : 'hidden'}><div class="row"><label style="flex:1 1 240px">대상<input id="ttarget" placeholder="1-3, 1-4 처럼 학년-반 / 1 (1학년 전체) / 전체"></label></div>
  ${cls.length ? `<div class="row" style="gap:4px"><span class="area">눌러서 추가:</span>${[...new Set(cls.map((k) => k.split('-')[0]))].map((g) => `<button class="lnk" data-tadd="${g}" type="button">${g}학년 전체</button>`).join('')}${cls.map((k) => `<button class="lnk" data-tadd="${k}" type="button">${k.replace('-', '학년 ')}반</button>`).join('')}<button class="lnk" data-tadd="전체" type="button">전체</button></div>` : ''}
  </div><div class="row"><label class="r"><input type="radio" name="tsrc" value="set"${mine.length ? ' checked' : ''}> 지금 학습지 ${mine.length}문항</label>
  <label class="r"><input type="radio" name="tsrc" value="theme"${mine.length ? '' : ' checked'}> 테마에서 고르기</label>
  <label>테마 코드<input id="tcode" placeholder="E08" style="width:80px"></label><label>문항 수<input id="tcount" inputmode="numeric" value="5" style="width:60px"></label>
  <label>배점<select id="tpt"><option value="">전체</option><option value="3">3점</option><option value="4">4점</option></select></label></div>
  <div class="row"><label style="flex:1 1 240px">안내 메모 (선택)<input id="tmemo" placeholder="예: 풀이노트도 꼭 제출하기"></label><button class="btn" id="tsave" type="button">과제 내기</button></div></section>`;
  const list = TASKS.map((t) => {
    if (brokenTask(t)) return brokenCard(t);
    const students = t.room ? (ROOMS.find((r) => r.id === t.room)?.members || []).filter((m) => m.at) : R;
    const progress = t.room ? new Map() : done;
    if (t.room)
      LOG.forEach((r) => {
        if (!r[10]?.includes(t.room)) return;
        const e = r[1],
          p = r[6];
        if (!progress.has(e)) progress.set(e, new Map());
        const m = progress.get(e);
        m.set(p, Math.max(m.get(p) || 0, r[8]));
      });
    const targets = t.target.split(',').map((x) => x.trim());
    const ks = [...new Set(students.map(clsKey))]
      .sort()
      .filter((k) => targets.includes('전체') || targets.includes(k) || targets.includes(k.split('-')[0]));
    let all = 0,
      fin = 0;
    const parts = ks
      .map((k) => {
        const ss = students.filter((s) => clsKey(s) === k).sort((a, b) => (a.n || 99) - (b.n || 99));
        const rows = ss
          .map((s) => {
            const m = progress.get(s.email) || new Map();
            const d = t.ps.filter((p) => m.has(p)).length,
              o = t.ps.filter((p) => m.get(p) === 1).length;
            all++;
            if (d >= t.ps.length) fin++;
            return `<tr><td>${s.n || '–'}</td><td>${esc(s.name || '')}</td><td class="${d >= t.ps.length ? 'done' : d ? '' : 'none'}">${d}/${t.ps.length}${d >= t.ps.length ? ' 완료' : ''}</td><td>${o}</td></tr>`;
          })
          .join('');
        const kd = ss.filter((s) => {
          const m = progress.get(s.email) || new Map();
          return t.ps.every((p) => m.has(p));
        }).length;
        return `<details class="cl"><summary>${k.replace('-', '학년 ')}반 <span class="area">완료 ${kd}/${ss.length}명</span>${pbar(kd, ss.length)}</summary><table class="ttbl"><thead><tr><th>번호</th><th>이름</th><th>푼 문항</th><th>맞힘</th></tr></thead><tbody>${rows}</tbody></table></details>`;
      })
      .join('');
    return `<article class="task"><h3><span>${t.room ? esc(t.roomTitle) + ' · ' : ''}${esc(t.title)}</span><small>${dday(t.due)}</small></h3>
    <div class="area">대상 ${t.room ? esc(t.roomTitle) : esc(t.target)} · ${t.ps.length}문항${t.due ? ` · 마감 ${t.due}` : ''}${t.memo ? ` · ${esc(t.memo)}` : ''}</div>
    <div class="row"><b>완료 ${fin}/${all}명</b>${pbar(fin, all)}</div>
    <div class="row"><a class="btn g" style="display:inline-flex;align-items:center;text-decoration:none" href="#sheet-${encodeURIComponent(t.id)}">문항 보기</a><button class="btn g" data-tset="${esc(t.id)}" type="button">학습지로 가져오기</button><button class="lnk" data-tdel="${esc(t.id)}" type="button">삭제</button></div>
    ${parts || '<p class="area">아직 이 대상 반에서 기록을 남긴 학생이 없어요.</p>'}</article>`;
  }).join('');
  return (
    head +
    `<p class="area">학생은 구글 로그인 후 학년·반·번호를 적으면 첫 화면과 ‘과제’ 메뉴에서 과제를 봐요. 수업 과제는 승인된 학생을 기준으로 집계합니다. 이전에 푼 문제도 참여 후 다시 채점하면 반영됩니다.</p>` +
    form +
    `<div class="dhead"><h2>낸 과제</h2><button class="btn g" id="lrefresh" type="button">새로고침</button></div>${TASKS.length ? `<div class="tasks" style="grid-template-columns:repeat(auto-fill,minmax(340px,1fr))">${list}</div>` : '<div class="empty">아직 낸 과제가 없어요.</div>'}`
  );
}

function vStats() {
  const head = `<div class="run"><span>반별 오답 통계</span><span>처음 푼 답 기준</span></div><h1>반별 오답 통계</h1>`;
  const g0 = gateT(head);
  if (g0) return g0;
  if (!OWNER) return head + '<div class="empty">선생님 계정에서만 볼 수 있어요.</div>';
  const w = needLog(head);
  if (w) return w;
  const R = roster(),
    cls = [...new Set(R.map(clsKey))].filter((k) => k !== '0-0').sort(),
    gs = [...new Set(cls.map((k) => k.split('-')[0]))];
  const sg = F.sg || '',
    sp = F.sp || '';
  const since = sp ? Date.now() - Number(sp) * 864e5 : 0;
  const first = new Map();
  LOG.forEach((r) => {
    const [t, e, , g, c, , p, ans, ok] = r;
    if (t < since) return;
    const k = `${g}-${c}`;
    if (sg && !(k === sg || String(g) === sg)) return;
    const key = e + '|' + p;
    const o = first.get(key);
    if (!o || t < o.t) first.set(key, { t, e, p, ans, ok });
  });
  const PS = new Map();
  first.forEach((o) => {
    if (!P[o.p]) return;
    const x = PS.get(o.p) || { n: 0, w: 0, rs: {} };
    x.n++;
    if (!o.ok) {
      x.w++;
      x.rs[o.ans] = (x.rs[o.ans] || 0) + 1;
    }
    PS.set(o.p, x);
  });
  const TS = new Map();
  PS.forEach((x, p) =>
    P[p].th.forEach((c) => {
      const y = TS.get(c) || { n: 0, w: 0 };
      y.n += x.n;
      y.w += x.w;
      TS.set(c, y);
    }),
  );
  const stus = new Set([...first.values()].map((o) => o.e)).size;
  const top = [...PS.entries()]
    .filter(([, x]) => x.w > 0)
    .sort((a, b) => b[1].w - a[1].w || b[1].w / b[1].n - a[1].w / a[1].n)
    .slice(0, 20);
  const tt = [...TS.entries()]
    .filter(([c, y]) => TM[c] && y.n >= 3)
    .sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n || b[1].n - a[1].n)
    .slice(0, 15);
  const filt = `<div class="tools">${seg('sg', [['', '전체'], ...gs.map((g) => [g, g + '학년']), ...cls.map((k) => [k, k.replace('-', '학년 ') + '반'])])}${seg(
    'sp',
    [
      ['', '전체 기간'],
      ['7', '최근 7일'],
      ['30', '최근 30일'],
    ],
  )}<span class="n">학생 ${stus}명 · 푼 문항 ${first.size}개</span><button class="btn g" id="lrefresh" type="button">새로고침</button></div>`;
  if (!first.size)
    return (
      head +
      filt +
      '<div class="empty">이 조건에 맞는 채점 기록이 아직 없어요. 학생이 로그인한 상태로 답을 고르면 쌓여요.</div>'
    );
  return (
    head +
    filt +
    `<div class="cols2"><section><div class="dhead"><h2>많이 틀린 문항</h2><span class="area">틀린 학생 수 순</span>${
      top.length
        ? `<button class="lnk" id="topset" type="button" data-ids="${top
            .slice(0, 10)
            .map((x) => x[0])
            .join(',')}">상위 10문항으로 학습지 만들기</button>`
        : ''
    }</div>
  ${
    top
      .map(([p, x], k) => {
        const r = Object.entries(x.rs).sort((a, b) => b[1] - a[1])[0];
        return `<a class="brow" href="#p-${p}" data-open="${p}"><i>${k + 1}</i><span><b>${esc(label(P[p]))}</b><br><span class="area">${P[
          p
        ].th
          .slice(0, 2)
          .map((c) => c + ' ' + concept(TM[c]?.n || ''))
          .join(
            ' · ',
          )}${r ? ` · 많이 고른 답 ${esc(r[0])}` : ''}</span></span>${pbar(x.w, x.n, 1)}<em>${x.w}/${x.n}명</em></a>`;
      })
      .join('') || '<p class="area">틀린 문항이 없어요.</p>'
  }</section>
  <section><div class="dhead"><h2>약한 테마</h2><span class="area">오답률 순 (3회 이상)</span></div>
  ${tt.map(([c, y]) => `<a class="brow" href="#t-${c}"><i>${c}</i><span>${concept(TM[c].n)}</span>${pbar(y.w, y.n, y.w / y.n >= 0.4)}<em>${Math.round((y.w / y.n) * 100)}%</em></a>`).join('') || '<p class="area">기록이 더 쌓이면 보여요.</p>'}</section></div>`
  );
}

function vReport() {
  const ids = Object.keys(tries)
    .map(Number)
    .filter((i) => P[i]);
  const head = `<div class="run"><span>내 학습 리포트</span><span>내 채점 기록</span></div><h1>내 학습 리포트</h1>`;
  if (!ids.length)
    return (
      head +
      '<div class="empty">아직 푼 문항이 없어요. 문항에서 답을 고르면 여기에 테마별 정답률이 쌓여요.</div>'
    );
  const ok = ids.filter((i) => tries[i].ok).length,
    wk = ids.filter((i) => tries[i].t > Date.now() - 7 * 864e5).length;
  const TS = new Map();
  ids.forEach((i) =>
    P[i].th.forEach((c) => {
      const y = TS.get(c) || { n: 0, o: 0 };
      y.n++;
      if (tries[i].ok) y.o++;
      TS.set(c, y);
    }),
  );
  const weak = [...TS.entries()]
    .filter(([c, y]) => TM[c] && y.n >= 2 && y.o / y.n < 0.7)
    .sort((a, b) => a[1].o / a[1].n - b[1].o / b[1].n || b[1].n - a[1].n)
    .slice(0, 5);
  const areas = groups20
    .map(([a, nm]) => {
      const ts = [...TS.entries()].filter(([c]) => areas20.get(c)?.key === a && TM[c]).sort();
      if (!ts.length) return '';
      const n = ts.reduce((s, [, y]) => s + y.n, 0),
        o = ts.reduce((s, [, y]) => s + y.o, 0);
      return `<details class="cl"${a === areas20.get(weak[0]?.[0])?.key ? ' open' : ''}><summary>${esc(nm)} <span class="area">${o}/${n} 맞힘</span>${pbar(o, n, o / n < 0.6)}</summary>${ts.map(([c, y]) => `<a class="brow" href="#t-${c}"><i>${c}</i><span>${concept(TM[c].n)}</span>${pbar(y.o, y.n, y.o / y.n < 0.6)}<em>${y.o}/${y.n}</em></a>`).join('')}</details>`;
    })
    .join('');
  return (
    head +
    `<section class="score"><div><b>${ids.length}</b>푼 문항</div><div><b class="s">${Math.round((ok / ids.length) * 100)}%</b>정답률</div><div><b>${wk}</b>최근 7일</div><div><b>${wrong.size}</b>오답노트</div></section>
  <div class="cols2"><section><div class="dhead"><h2>영역·테마별 정답률</h2></div>${areas}</section>
  <section><div class="dhead"><h2>더 연습할 테마</h2></div>${weak.length ? weak.map(([c, y]) => `<a class="brow" href="#t-${c}"><i>${c}</i><span><b>${concept(TM[c].n)}</b></span>${pbar(y.o, y.n, 1)}<em>${y.o}/${y.n}</em></a>`).join('') + `<button class="btn" id="weakset" type="button" style="margin-top:12px">이 테마들로 학습지 만들기</button>` : '<p class="area">2문항 이상 푼 테마 중 정답률이 70%보다 낮은 테마가 여기에 떠요. 지금은 없어요.</p>'}
  <p class="area" style="margin-top:16px">기기를 바꾸기 전 동기화 완료를 확인하거나 아래에서 파일로 백업하세요.</p></section></div>`
  );
}
async function sOpen(id) {
  const x = SHARED.find((s) => s.id === id);
  $('#dlgin').innerHTML =
    `<div class="top"><b class="serif">모범 풀이 · ${esc(x?.label || '')}</b><button class="btn g" id="dlgx" type="button">닫기</button></div><p class="area" id="dload">불러오는 중…</p>`;
  $('#dlg').classList.add('on');
  try {
    const src = await gImg(id, true);
    $('#dload')?.remove();
    const im = document.createElement('img');
    im.src = src;
    im.alt = '모범 풀이';
    im.style.cssText = 'width:100%;border:1px solid var(--rule);background:#fff';
    $('#dlgin').appendChild(im);
  } catch (e) {
    if ($('#dload')) $('#dload').textContent = '불러오지 못했어요.';
  }
}
window.v4Click = function (t, e) {
  if (t.id === 'hsave') {
    const s = {
      g: $('#hg').value,
      c: $('#hc').value.replace(/\D/g, ''),
      n: $('#hn').value.replace(/\D/g, ''),
      name: $('#hname').value.trim(),
    };
    if (!studyProfile(s)) return toast('학년 1~3, 반 1~40, 번호 1~99와 이름을 확인하세요');
    store.set('stu', s);
    store.set('name', s.name);
    F.edit = false;
    toast('저장했어요');
    cloudVerified = '';
    TASKS = [];
    SHARED = [];
    window.SHARED = SHARED;
    route(true);
    gBoot();
    return true;
  }
  if (t.id === 'hedit') {
    F.edit = true;
    if (view === 'report') location.hash = 'home';
    else route(true);
    return true;
  }
  if (t.dataset.tadd) {
    const el = $('#ttarget'),
      v = el.value
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
    if (!v.includes(t.dataset.tadd)) v.push(t.dataset.tadd);
    el.value = v.join(', ');
    return true;
  }
  if (t.id === 'tsave') {
    const title = $('#tt').value.trim(),
      room = $('#troom').value,
      target = room ? '전체' : $('#ttarget').value.trim(),
      src = document.querySelector('input[name=tsrc]:checked')?.value;
    let ps = [];
    if (src === 'set') ps = mine.slice();
    else {
      const c = $('#tcode').value.trim().toUpperCase(),
        n = Math.max(1, Math.min(30, +$('#tcount').value || 5)),
        pt = $('#tpt').value;
      if (!TM[c]) return toast('테마 코드를 확인해 주세요 (예: E08)');
      const primary = new Set(TM[c].main);
      ps = TM[c].main
        .concat(TM[c].all.filter((i) => !primary.has(i)))
        .filter(
          (i) =>
            related20(c, P[i]) && (c[0] !== 'X' || isNow20(P[i].course20)) && (!pt || String(P[i].pt) === pt),
        )
        .sort((a, b) => P[b].y - P[a].y)
        .slice(0, n);
    }
    if (!title || !target) return toast('제목과 대상을 적어 주세요');
    if (!ps.length) return toast('과제에 넣을 문항이 없어요');
    if (ps.length > 100) return toast('한 번에 100문항까지 배부할 수 있어요.');
    t.disabled = true;
    gcall({
      act: 'task_save',
      room,
      title,
      target,
      ps,
      due: $('#tdue').value,
      memo: $('#tmemo').value.trim(),
    })
      .then(() => {
        toast('과제를 냈어요');
        return loadLog(true);
      })
      .then(() => route(true))
      .catch((e) => {
        t.disabled = false;
        toast(
          e?.code === 'save_failed'
            ? '배부가 저장되지 않았어요'
            : e?.code === 'unknown_act'
              ? 'Apps Script를 v4로 다시 배포해야 해요'
              : '과제를 저장하지 못했어요',
        );
      });
    return true;
  }
  if (t.dataset.tdel) {
    if (!t.dataset.ok) {
      t.dataset.ok = 1;
      t.textContent = '한 번 더 누르면 삭제';
      t.classList.add('warn');
      return true;
    }
    gcall({ act: 'task_del', id: t.dataset.tdel })
      .then(() => {
        TASKS = TASKS.filter((x) => x.id !== t.dataset.tdel);
        toast('삭제했어요');
        route(true);
      })
      .catch(() => toast('삭제하지 못했어요'));
    return true;
  }
  if (t.dataset.tset) {
    const x = TASKS.find((y) => y.id === t.dataset.tset);
    if (x) {
      mine = x.ps.slice();
      save();
      location.hash = 'set-my';
    }
    return true;
  }
  if (t.id === 'lrefresh') {
    LOG = null;
    route(true);
    return true;
  }
  if (t.id === 'topset') {
    mine = t.dataset.ids.split(',').map(Number);
    save();
    toast('학습지에 담았어요. 과제로 낼 수도 있어요');
    location.hash = 'set-my';
    return true;
  }
  if (t.id === 'weakset') {
    const ids = Object.keys(tries)
      .map(Number)
      .filter((i) => P[i]);
    const TS = new Map();
    ids.forEach((i) =>
      P[i].th.forEach((c) => {
        const y = TS.get(c) || { n: 0, o: 0 };
        y.n++;
        if (tries[i].ok) y.o++;
        TS.set(c, y);
      }),
    );
    const weak = [...TS.entries()]
      .filter(([c, y]) => TM[c] && y.n >= 2 && y.o / y.n < 0.7)
      .sort((a, b) => a[1].o / a[1].n - b[1].o / b[1].n)
      .slice(0, 5)
      .map((x) => x[0]);
    const out = [];
    weak.forEach((c) =>
      TM[c].main
        .filter((i) => !tries[i] && !out.includes(i))
        .sort((a, b) => P[b].y - P[a].y)
        .slice(0, 3)
        .forEach((i) => out.push(i)),
    );
    if (!out.length) return toast('새로 풀 문항이 없어요'), true;
    mine = out;
    save();
    location.hash = 'set-my';
    return true;
  }
  if (t.dataset.sopen) {
    e.preventDefault();
    sOpen(t.dataset.sopen);
    return true;
  }
  return false;
};
document.addEventListener('change', (e) => {
  const t = e.target;
  if (!t.dataset?.gsh) return;
  const n = NOTES[+t.dataset.gsh];
  if (!n) return;
  gcall({ act: 'share', id: n.id, to: t.value })
    .then(() => {
      n.share = t.value;
      toast(t.value ? '모범 풀이로 공유했어요 (이름은 보이지 않아요)' : '공유를 껐어요');
    })
    .catch((e) =>
      toast(e?.code === 'unknown_act' ? 'Apps Script를 v4로 다시 배포해야 해요' : '바꾸지 못했어요'),
    );
});
