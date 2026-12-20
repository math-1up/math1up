// 교사는 목록에서 메타데이터만 탐색한다. 풀이 원본과 첨삭은 선택 후 서버에 요청한다.
const desk19 = { scope: '', search: '', filter: 'all', order: 'recent', page: 0, top: 0 };
let visible19 = [],
  position19 = new Map(),
  roster19 = [],
  navigation19 = [];
const filters19 = [
  ['all', '전체', () => true],
  ['new', '새 풀이', (n) => !n.seen],
  ['ask', '답변 대기', pending10],
  ['retry', '다시 풀기 요청', (n) => n.status === 'retry'],
  ['waiting', '첨삭 미열람', (n) => rounds10(n).some((x) => receipt10(x) === '첨삭 미열람')],
  ['read', '첨삭 열람', (n) => rounds10(n).some((x) => receipt10(x) === '첨삭 열람')],
  ['done', '해결 완료', (n) => n.status === 'done'],
];
const name19 = (s) => s.name || s.email || '이름 미입력';
const class19 = (s) => (s.g || 0) + '-' + (s.c || 0);
const classLabel19 = (s) => (s.g && s.c ? s.g + '학년 ' + s.c + '반' : '학반 미입력');
const order19 = (a, b) =>
  (a.g || 0) - (b.g || 0) ||
  (a.c || 0) - (b.c || 0) ||
  (a.n || 999) - (b.n || 999) ||
  name19(a).localeCompare(name19(b), 'ko');
const when19 = (t) =>
  new Date(t).toLocaleString('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
const resetDesk19 = () => {
  Object.assign(desk19, { scope: '', search: '', filter: 'all', order: 'recent', page: 0, top: 0 });
  roster19 = [];
  visible19 = [];
  position19.clear();
  navigation19 = [];
  F.stu = '';
};
function notesFrame19() {
  const students = groupStu().sort(order19);
  const classes = new Map(students.map((s) => [class19(s), classLabel19(s)]));
  if (!classes.has(desk19.scope)) desk19.scope = '';
  const options = [['', '전체 학반'], ...classes]
    .map(([v, l]) => `<option value="${v}"${desk19.scope === v ? ' selected' : ''}>${l}</option>`)
    .join('');
  const time = NLOAD
    ? new Date(NLOAD).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
    : '';
  return `<div class="noteTop19"><div><h1>학생 풀이노트</h1><p>${students.length}명 · ${NOTES.length}문항 · 누적 ${NOTES.reduce((a, n) => a + rounds10(n).length, 0)}회 제출</p></div>
  <div class="noteTime19"><span id="time19" role="status">${time ? '마지막 확인 ' + esc(time) : ''}</span>
  <button class="btn g" type="button" id="grefresh">목록 새로고침</button></div></div>
  <div class="desk19" id="desk19">
  <section class="people19" aria-label="제출 학생"><h2>제출 학생</h2>
   <div class="find19"><select id="cls19" aria-label="학년과 반 선택">${options}</select>
   <input type="search" id="name19" placeholder="이름 또는 번호 검색" aria-label="이름 또는 번호 검색" value="${esc(desk19.search)}" autocomplete="off"></div>
   <div id="students19">${people19(students)}</div>
  </section>
  <section id="items19" tabindex="-1" aria-label="제출 문항">${entries19()}</section></div>`;
}
function people19(students = groupStu().sort(order19)) {
  const term = desk19.search.replace(/\s/g, '').toLowerCase();
  roster19 = students.filter(
    (s) =>
      (!desk19.scope || desk19.scope === class19(s)) &&
      (!term ||
        [name19(s), s.n + '번', stuLab(s), [s.g, s.c, s.n].join('-')].some((v) =>
          v.replace(/\s/g, '').toLowerCase().includes(term),
        )),
  );
  if (!roster19.some((s) => s.email === F.stu)) F.stu = '';
  let last = '',
    html = `<button type="button" class="person19 all19" data-person19="all" aria-pressed="${!F.stu}">전체 학생 <span>${roster19.length}명</span></button>`;
  for (const [idx, s] of roster19.entries()) {
    const c = class19(s);
    if (last !== c) {
      html += `<h3>${classLabel19(s)}</h3>`;
      last = c;
    }
    html += `<button type="button" class="person19" data-person19="${idx}" aria-pressed="${s.email === F.stu}"><span class="seat19">${s.n ? s.n + '번' : '–'}</span><b>${esc(name19(s))}</b>${s.nw ? `<span class="fresh19">새 ${s.nw}</span>` : ''}<span class="num19">${s.items.length}문항</span></button>`;
  }
  return html + (roster19.length ? '' : '<p class="quiet19">조건에 맞는 학생이 없어요.</p>');
}
function entries19() {
  const who = roster19.find((s) => s.email === F.stu);
  const emails = new Set(roster19.map((s) => s.email));
  const rows = who ? who.items : NOTES.filter((n) => emails.has(n.email));
  const count = rows.reduce((a, n) => a + rounds10(n).length, 0);
  position19 = new Map(NOTES.map((r, i) => [r, i]));
  const chips = filters19
    .map(
      ([id, title, fn]) =>
        `<button type="button" data-status19="${id}" aria-pressed="${desk19.filter === id}">${title} <b>${rows.filter(fn).length}</b></button>`,
    )
    .join('');
  visible19 = rows
    .filter(filters19.find((a) => a[0] === desk19.filter)[2])
    .sort((a, b) =>
      desk19.order === 'old'
        ? a.at - b.at
        : desk19.order === 'student'
          ? order19(a, b) || b.at - a.at
          : b.at - a.at,
    );
  const pages = Math.max(1, Math.ceil(visible19.length / 25));
  desk19.page = Math.min(pages - 1, Math.max(0, desk19.page));
  const start = 25 * desk19.page;
  const sort = [
    ['recent', '최신순'],
    ['old', '오래된순'],
    ['student', '학번순'],
  ]
    .map(([v, l]) => `<option value="${v}"${desk19.order === v ? ' selected' : ''}>${l}</option>`)
    .join('');
  const shown = visible19.slice(start, start + 25);
  const fresh = visible19.filter((n) => !n.seen).length;
  const caption = who
    ? stuLab(who)
    : desk19.search
      ? '검색 결과'
      : desk19.scope
        ? classLabel19(roster19[0] || {})
        : '전체 학생';
  return `<div class="noteHead19"><div><h2>${esc(caption)}</h2><p>${who ? esc(who.email) + ' · ' : ''}${rows.length}문항 · 총 ${count}회 제출</p></div>
  ${who ? '<button type="button" class="lnk" id="back19">학생 목록으로</button>' : ''}</div>
  <div class="states19" aria-label="처리 상태">${chips}</div>
  <div class="sort19"><span>${visible19.length ? `${start + 1}–${start + shown.length} / ${visible19.length}문항` : '0문항'}</span>
  ${fresh && (who || desk19.filter === 'new') ? `<button class="lnk" type="button" id="seen19">새 풀이 ${fresh}개 확인 표시</button>` : ''}
  <select id="sort19" aria-label="문항 정렬">${sort}</select></div>
  ${shown.length ? `<div class="rows19">${shown.map((n) => line19(n, !who)).join('')}</div>` : `<div class="empty">${!NOTES.length ? '아직 제출된 풀이가 없어요.' : !rows.length ? '학생 이름이나 반을 확인해 주세요.' : '이 상태에 해당하는 풀이가 없어요.'}</div>`}
  ${pages > 1 ? `<div class="pages19"><button class="btn g" type="button" data-page19="-1" ${start ? '' : 'disabled'}>이전</button><span>${desk19.page + 1} / ${pages}</span><button class="btn g" type="button" data-page19="1" ${desk19.page + 1 < pages ? '' : 'disabled'}>다음</button></div>` : ''}`;
}
function line19(n, many) {
  const k = position19.get(n),
    feedback = receipt10(n),
    last = n.history?.filter((x) => x.ask).map((x) => x.cnt + '차') || [];
  const stamp = n.at ? when19(n.at) : '';
  const meta = [
    n.room && roomName(n.room),
    stamp,
    n.ok === true ? '정답' : n.ok === false ? '오답' : '채점 전',
    n.share ? '공유 중' : '',
  ]
    .filter(Boolean)
    .map(esc)
    .join(' · ');
  const state = [
    !n.seen && '새 풀이',
    pending10(n) && (last.length ? last.join(', ') + ' ' : '') + '답변 대기',
    n.status === 'retry'
      ? '다시 풀기 요청'
      : n.status === 'done'
        ? '해결 완료'
        : n.status === 'review'
          ? '검토 중'
          : n.status === 'reply'
            ? '답변 완료'
            : '',
    feedback,
  ].filter(Boolean);
  return `<article class="note19">
  <button type="button" class="open19" data-gn="${k}" aria-label="${esc(stuLab(n) + ' ' + n.label + ' ' + n.cnt + '차 풀이 열기')}">
    <span class="label19">${many ? `<span class="by19">${esc(stuLab(n))}</span>` : ''}<b>${esc(n.label || '문항 ' + (n.p + 1))}</b><span class="meta19">${meta}</span></span>
    <span class="badges19"><b>${n.cnt}차 제출</b>${state.map((s) => `<span class="${s === '새 풀이' ? 'unseen19' : s.includes('대기') || s.includes('요청') ? 'todo19' : ''}">${esc(s)}</span>`).join('')}</span>
    <span class="go19">풀이 열기 <span aria-hidden="true">›</span></span>
  </button></article>`;
}
function paintDesk19(all, scroll = false) {
  const list = $('#students19'),
    detail = $('#items19');
  if (!list || !detail || !OWNER || !NOTES) return;
  if (all) {
    desk19.top = list.scrollTop;
    list.innerHTML = people19();
    list.scrollTop = desk19.top;
  }
  detail.innerHTML = entries19();
  if (scroll) {
    detail.focus({ preventScroll: true });
    detail.scrollIntoView({ block: 'start' });
  }
}
document.addEventListener('input', (e) => {
  if (e.target.id !== 'name19') return;
  desk19.search = e.target.value;
  desk19.page = 0;
  F.stu = '';
  desk19.filter = 'all';
  $('#students19').scrollTop = 0;
  paintDesk19(true);
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'cls19') {
    desk19.scope = e.target.value;
    desk19.page = 0;
    desk19.filter = 'all';
    F.stu = '';
    $('#students19').scrollTop = 0;
    paintDesk19(true);
  }
  if (e.target.id === 'sort19') {
    desk19.order = e.target.value;
    desk19.page = 0;
    paintDesk19(false);
  }
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('#desk19 button');
  if (!b || !OWNER || !NOTES || !can15()) return;
  const d = b.dataset;
  if (d.person19 !== undefined) {
    F.stu = d.person19 === 'all' ? '' : roster19[+d.person19]?.email || '';
    desk19.page = 0;
    desk19.filter = 'all';
    for (const p of document.querySelectorAll('[data-person19]'))
      p.setAttribute('aria-pressed', String(p === b));
    paintDesk19(false, matchMedia('(max-width:850px)').matches);
  } else if (d.status19) {
    desk19.filter = d.status19;
    desk19.page = 0;
    paintDesk19(false);
  } else if (d.page19) {
    desk19.page += Number(d.page19);
    paintDesk19(false, true);
  } else if (b.id === 'back19') {
    F.stu = '';
    desk19.filter = 'all';
    desk19.page = 0;
    paintDesk19(true);
    $('#name19').focus({ preventScroll: true });
    $('.people19').scrollIntoView({ block: 'start' });
  } else if (b.id === 'seen19') {
    const fresh = visible19.filter((n) => !n.seen);
    if (!fresh.length || !confirm('현재 조건의 새 풀이 ' + fresh.length + '개를 확인한 것으로 표시할까요?'))
      return;
    b.disabled = true;
    const success = await gSeen(fresh);
    toast(success ? '확인으로 표시했어요' : '일부 항목을 확인하지 못했어요. 목록을 새로고침해 주세요.');
    if (!$('#dlg.on')) paintDesk19(true);
  }
});

function shareField19(n, k) {
  return `<div class="share19"><select data-gsh="${k}" aria-label="모범 풀이로 공유">${(n.room
    ? [
        ['', '모범 풀이 공유 안 함'],
        ['room', '이 수업에만 공유'],
      ]
    : [
        ['', '모범 풀이 공유 안 함'],
        ...(n.g && n.c ? [[n.g + '-' + n.c, `${n.g}학년 ${n.c}반에 공유`]] : []),
        ...(n.g ? [[String(n.g), `${n.g}학년 전체에 공유`]] : []),
        ['전체', '모든 학생에게 공유'],
      ]
  )
    .map(([v, l]) => `<option value="${esc(v)}"${n.share === v ? ' selected' : ''}>${l}</option>`)
    .join('')}</select></div>`;
}
function gCard(n, withWho) {
  const k = NOTES.indexOf(n),
    newCm = !OWNER && unread10(n);
  return `<article class="nc ${newCm ? 'new' : ''}"><button class="th" data-gn="${k}" type="button" aria-label="${esc(n.label)} 풀이 크게 보기"><img data-gimg="${k}" alt=""></button>
  <div><b class="serif">${esc(n.label || '')}</b>${newCm ? '<span class="badge">새 소식</span>' : ''}
  <div class="area">${n.room ? esc(roomName(n.room)) + ' · ' : ''}${withWho ? esc(stuLab(n)) + ' · ' : ''}${when(n.at)}${n.cnt > 1 ? ` · 다시 제출 ${n.cnt - 1}회` : ''} · ${n.ok === true ? '<span class="ok">정답</span>' : n.ok === false ? `오답(${esc(n.r)})` : '채점 안 함'}</div></div>
  ${strip10(n, k)}
  ${feedback10(n) ? `<button type="button" class="btn g" data-gn="${k}">선생님 첨삭 보기</button>` : ''}
  <div class="cmv ${n.cm ? '' : 'none'}">${n.cm ? '선생님: ' + esc(n.cm) : n.hasInk ? '풀이 위에 첨삭이 있어요' : '아직 선생님 코멘트가 없어요'}</div>
  <div class="row"><button class="btn g" data-resume10="${k}" type="button">초안 열기</button><button class="btn" data-gre="${k}" type="button">다시 풀기</button></div></article>`;
}

function vNotesG(head) {
  if (OWNER) return (notesError11 ? head : '') + notesFrame19();
  if (!OWNER && SHARED.length) {
    const sh = `<div class="dhead" style="margin-top:28px"><h2>선생님이 고른 모범 풀이</h2><span class="area">이름 없이 공유돼요</span></div><div class="ncards">${SHARED.map((x) => `<article class="nc"><button class="th" data-sopen="${esc(x.id)}" type="button"><img data-simg="${esc(x.id)}" alt=""></button><div><b class="serif">${esc(x.label || '')}</b></div><div class="row"><a class="btn g" style="display:inline-flex;align-items:center;text-decoration:none" href="#p-${x.p}">문항 보기</a></div></article>`).join('')}</div>`;
    head = head;
    const own = NOTES.length
      ? vNotesG2(head)
      : head +
        '<div class="empty">아직 제출한 풀이노트가 없어요. 문항 아래 ‘태블릿으로 풀기’로 풀고 제출해 보세요.</div>';
    return own + sh;
  }
  return vNotesG2(head);
}
function vNotesG2(head) {
  if (!NOTES.length)
    return (
      head +
      `<div class="empty">${OWNER ? '아직 제출된 풀이노트가 없어요. 학생이 문항 아래 ‘태블릿으로 풀기’에서 쓰고 제출하면 여기에 모여요.' : '제출한 풀이노트가 없어요. 문항 아래 ‘태블릿으로 풀기’로 풀고 제출해 보세요.'}</div>`
    );
  const tb = `<button class="btn g" id="grefresh" type="button">새로고침</button>`;
  if (!OWNER) {
    const me = NOTES[0],
      newc = newCm();
    return (
      head +
      `<div class="tools"><span>${esc(stuLab(me))} · 제출 ${NOTES.length}문항${newc ? ` · 새 소식 ${newc}개` : ''}</span><span style="margin-left:auto">${tb}</span></div>
    <p class="area">다시 풀기는 빈 종이를 열어요. 제출한 풀이와 첨삭은 그대로 남습니다. 코칭 기록에서 회차별 질문과 답변을 확인하세요.</p>
    <div class="ncards">${NOTES.map((n) => gCard(n)).join('')}</div>`
    );
  }
  return head;
}

async function gSeen(list) {
  const pending = list.filter((n) => !n.seen);
  for (let i = 0; i < pending.length; i += 500) {
    const group = pending.slice(i, i + 500);
    try {
      await gcall({ act: 'seen', ids: group.map((n) => n.id) });
    } catch {
      return false;
    }
    group.forEach((n) => (n.seen = true));
  }
  if (pending.length) navBadge();
  return true;
}
async function gOpen(k) {
  const n = NOTES?.[k];
  if (!n || !leave9()) return;
  if (OWNER && !DLGN) navigation19 = visible19.slice();
  DLGN = true;
  $('#dlgin').classList.remove('wide10');
  const card = document.querySelector(`[data-gcm="${k}"]`),
    draft = card && card.value !== card.defaultValue ? card.value : null;
  const state = (coach9 = { n, k, dirty: false, busy: false });
  const list =
      OWNER && navigation19.includes(n)
        ? navigation19
        : OWNER
          ? NOTES.filter((r) => r.email === n.email)
          : NOTES,
    pos = list.indexOf(n);
  $('#dlgin').innerHTML =
    `<div class="top"><b class="serif">${esc(stuLab(n))} · ${esc(n.label || '')}</b><span style="display:flex;gap:6px">${pos > 0 ? `<button class="btn g" data-gn="${NOTES.indexOf(list[pos - 1])}" type="button">← 이전</button>` : ''}${pos < list.length - 1 ? `<button class="btn g" data-gn="${NOTES.indexOf(list[pos + 1])}" type="button">다음 →</button>` : ''}<button class="btn g" id="dlgx" type="button">닫기</button></span></div>
  <div class="area">${when(n.at)}${n.cnt > 1 ? ` · 다시 제출 ${n.cnt - 1}회` : ''} · ${n.ok === true ? '정답' : n.ok === false ? `오답(${esc(n.r)})` : '채점 안 함'} · <a href="#p-${n.p}">문항 보기</a></div>
  <div class="row bar10"><strong>${esc(tag10(n))}</strong><button type="button" class="btn g" data-hist10="${k}">${OWNER ? '코칭 기록 · 답변' : '코칭 기록 · 질문하기'}</button>${n.history?.length ? `<button type="button" class="btn g" data-cmp10="${k}">풀이 비교</button>` : ''}</div>${OWNER ? shareField19(n, k) : ''}
  <p class="area" id="dload">풀이와 첨삭을 불러오는 중…</p>`;
  $('#dlg').classList.add('on');
  $('#dlg').scrollTop = 0;

  try {
    const [src, data] = await note18(n.id);
    const im = new Image();
    im.alt = '학생 풀이';
    im.src = src;
    await im.decode();
    if (state !== coach9) return;
    if (draft !== null && data.cmAt !== n.cmAt) throw { code: 'stale' };
    if (OWNER && !n.seen)
      gSeen([n]).then((ok) => {
        if (!ok && can15()) toast('읽음 표시를 저장하지 못했어요.');
        else if (!DLGN && view === 'notes') paintDesk19(true);
      });
    Object.assign(n, { cm: data.cm, cmAt: data.cmAt, hasInk: !!data.ink.length });
    mount9(state, im, data.ink, draft);
    if (!OWNER) {
      await view10(n, data);
      if (coach9 === state) $('#dlgin .bar10 strong').textContent = tag10(n);
    }
  } catch (e) {
    if (state === coach9 && $('#dload'))
      $('#dload').textContent =
        e.code === 'stale'
          ? '다른 곳에서 수정했어요. 작성한 글을 복사하고 새로고침해 주세요.'
          : '풀이를 불러오지 못했어요. 닫고 다시 열어 주세요.';
  }
}
let coach9 = null;
function leave9() {
  if (coach9?.busy) {
    toast('기록을 저장하고 있어요');
    return false;
  }
  if (coach9?.dirty && !confirm('저장하지 않은 글이나 첨삭을 버리고 나갈까요?')) return false;
  coach9 = null;
  return true;
}
addEventListener('beforeunload', (e) => {
  if (coach9?.dirty) {
    e.preventDefault();
    e.returnValue = '';
  }
});
function mount9(state, im, initial, draft, panel = null) {
  const { n } = state,
    tools = {
      red: '🔴 빨강',
      blue: '🔵 파랑',
      mark: '형광펜',
      text: '글쓰기',
      erase: '지우개',
      pan: '스크롤',
    };
  if (!panel)
    $('#dload').outerHTML = `${
      OWNER
        ? `<textarea class="cm" id="dcm" maxlength="2000" placeholder="학생에게 전할 총평">${esc(n.cm)}</textarea>
  <div class="area">글쓰기를 고르고 풀이 위를 눌러 보세요. 지우개는 한 획씩 지워요. 모범 풀이에는 첨삭이 공개되지 않아요.</div>
  <div class="tools9">${Object.entries(tools)
    .map(([key, label]) => `<button type="button" data-tool9="${key}">${label}</button>`)
    .join('')}
  <button type="button" id="undo9">실행 취소</button><button type="button" id="redo9">다시 실행</button>
  <span role="status" id="mark9"></span><button type="button" id="save9">첨삭 저장</button></div>`
        : `${n.cm ? `<p class="cmv" style="white-space:pre-wrap">선생님 · ${esc(n.cm)}</p>` : ''}${initial.length ? '<div class="tools9"><button type="button" id="toggle9">원본만 보기</button></div>' : ''}`
    }
  <div class="paper9"><canvas aria-label="선생님 첨삭"></canvas></div>`;
  const paper = panel || $('.paper9');
  paper.prepend(im);
  const cv = paper.querySelector('canvas'),
    ctx = cv.getContext('2d'),
    W = (cv.width = Math.min(1400, im.naturalWidth)),
    H = (cv.height = Math.round((W * im.naturalHeight) / im.naturalWidth)),
    u = W / 850;
  let ink = initial.slice(),
    undo = [],
    redo = [],
    mode = 'red',
    stroke = null,
    pid = null,
    base = JSON.stringify(initial);
  const boxes = new Map(),
    x = (v) => (v * W) / 10000,
    y = (v) => (v * H) / 10000;
  function draw(r) {
    const [t, a, b] = r;
    ctx.beginPath();
    if (t === 'text') {
      ctx.font = `bold ${19 * u}px sans-serif`;
      const lines = [];
      let line = '';
      for (const ch of r[3]) {
        if (ctx.measureText(line + ch).width > W * 0.72) {
          lines.push(line);
          line = '';
        }
        line += ch;
      }
      lines.push(line);
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 16 * u,
        h = (lines.length * 26 + 8) * u;
      const l = Math.min(W - w, x(a)),
        top = Math.min(H - h, y(b));
      boxes.set(r, [l, top, w, h]);
      ctx.fillStyle = '#fff3d5';
      ctx.fillRect(l, top, w, h);
      ctx.fillStyle = '#a21a1a';
      ctx.fillRect(l, top, 3 * u, h);
      lines.forEach((v, i) => ctx.fillText(v, l + 8 * u, top + (24 + 26 * i) * u));
      return;
    }
    ctx.strokeStyle = { red: '#d42037', blue: '#155ade', mark: 'rgba(255,207,0,.43)' }[t];
    ctx.lineWidth = (t === 'mark' ? 20 : 3) * u;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.moveTo(x(a), y(b));
    ctx.lineTo(x(a) + 0.01, y(b));
    for (let i = 3; i < r.length; i += 2) ctx.lineTo(x(r[i]), y(r[i + 1]));
    ctx.stroke();
  }
  function paint() {
    ctx.clearRect(0, 0, W, H);
    boxes.clear();
    ink.forEach(draw);
    if (stroke) draw(stroke);
  }
  paint();
  if (panel) {
    cv.style.pointerEvents = 'none';
    return;
  }
  if (!OWNER) {
    cv.style.pointerEvents = 'none';
    if ($('#toggle9'))
      $('#toggle9').onclick = (e) => {
        cv.hidden = !cv.hidden;
        e.currentTarget.textContent = cv.hidden ? '첨삭 보기' : '원본만 보기';
      };
    return;
  }
  let writing = false;
  const cm = $('#dcm'),
    save = $('#save9'),
    status = $('#mark9');
  if (draft !== null) cm.value = draft;
  function update() {
    const raw = JSON.stringify(ink),
      full = raw.length > 44000 || ink.length > 800;
    state.dirty = writing || raw !== base || cm.value !== n.cm;
    status.textContent = writing
      ? '입력 후 추가를 누르세요'
      : state.busy
        ? '저장 중…'
        : full
          ? '용량 초과 · 일부 지워 주세요'
          : state.dirty
            ? '미저장'
            : '저장됨';
    save.disabled = writing || full || state.busy || !state.dirty;
    $('#undo9').disabled = !undo.length || state.busy;
    $('#redo9').disabled = !redo.length || state.busy;
    cm.disabled = state.busy;
  }
  function change(next) {
    undo.push(ink);
    if (undo.length > 80) undo.shift();
    redo = [];
    ink = next;
    paint();
    update();
  }
  $('#undo9').onclick = () => {
    if (!stroke && undo.length) {
      redo.push(ink);
      ink = undo.pop();
      paint();
      update();
    }
  };
  $('#redo9').onclick = () => {
    if (!stroke && redo.length) {
      undo.push(ink);
      ink = redo.pop();
      paint();
      update();
    }
  };
  cm.oninput = update;
  const buttons = [...document.querySelectorAll('[data-tool9]')];
  function choose(t) {
    mode = t;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool9 === mode)));
    cv.style.touchAction = t === 'pan' ? 'auto' : 'none';
    cv.style.cursor = t === 'pan' ? 'grab' : 'crosshair';
  }
  buttons.forEach((b) => (b.onclick = () => choose(b.dataset.tool9)));
  choose(mode);
  update();
  function point(e) {
    const r = cv.getBoundingClientRect(),
      limit = (a) => Math.max(0, Math.min(10000, Math.round(a * 10000)));
    return [limit((e.clientX - r.left) / r.width), limit((e.clientY - r.top) / r.height)];
  }
  function hit(r, X, Y) {
    if (boxes.has(r)) {
      const [a, b, w, h] = boxes.get(r);
      return X >= a && X <= a + w && Y >= b && Y <= b + h;
    }
    for (let i = 1; i < r.length; i += 2) {
      const a = x(r[i]),
        b = y(r[i + 1]),
        dx = x(r[i + 2] ?? r[i]) - a,
        dy = y(r[i + 3] ?? r[i + 1]) - b;
      const f = Math.min(1, Math.max(0, ((X - a) * dx + (Y - b) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(X - a - f * dx, Y - b - f * dy) < 14 * u) return true;
    }
    return false;
  }
  cv.onpointerdown = (e) => {
    if (writing || mode === 'pan' || state.busy || pid !== null || e.button !== 0) return;
    e.preventDefault();
    const [a, b] = point(e);
    if (mode === 'erase') {
      const target = ink
        .slice()
        .reverse()
        .find((r) => hit(r, x(a), y(b)));
      if (target) change(ink.filter((r) => r !== target));
      return;
    }
    if (mode === 'text') {
      const box = document.createElement('form');
      box.style.cssText = `position:absolute;z-index:2;left:min(${a / 100}%,max(0px,100% - 350px));top:max(0px,min(${b / 100}%,100% - 54px));width:min(350px,100%);padding:6px;background:#fff3d5;display:flex;gap:4px;box-shadow:0 2px 9px #0003`;
      box.innerHTML =
        '<input aria-label="위치 코멘트" placeholder="코멘트 입력 (100자)" maxlength="100" required style="flex:1;min-width:0;font-size:16px"><button class="btn" type="submit">추가</button><button class="btn g" type="button">취소</button>';
      paper.append(box);
      const input = box.querySelector('input');
      const finish = () => {
        box.remove();
        writing = false;
        update();
      };
      box.onsubmit = (ev) => {
        ev.preventDefault();
        const msg = input.value.trim();
        if (!msg) return;
        finish();
        change([...ink, ['text', a, b, msg]]);
      };
      box.querySelector('[type=button]').onclick = finish;
      box.onkeydown = (ev) => {
        if (ev.key === 'Escape') {
          ev.stopPropagation();
          finish();
        }
      };
      writing = true;
      update();
      input.focus();
      return;
    }
    pid = e.pointerId;
    cv.setPointerCapture(pid);
    stroke = [mode, a, b];
    paint();
  };
  cv.onpointermove = (e) => {
    if (pid !== e.pointerId) return;
    const [a, b] = point(e);
    if (Math.hypot(x(a - stroke.at(-2)), y(b - stroke.at(-1))) >= 2 * u) {
      stroke.push(a, b);
      paint();
    }
  };
  cv.onpointerup = (e) => {
    if (pid === e.pointerId) {
      cv.onpointermove(e);
      const r = stroke;
      pid = stroke = null;
      change([...ink, r]);
    }
  };
  cv.onpointercancel = cv.onlostpointercapture = (e) => {
    if (pid === e.pointerId) {
      pid = stroke = null;
      paint();
    }
  };
  save.onclick = async () => {
    if (state.busy || stroke) return;
    const v = cm.value.trim();
    state.busy = true;
    update();
    try {
      const res = await gcall({ act: 'comment', id: n.id, cm: v, ink, baseAt: n.cmAt });
      Object.assign(n, { cm: v, cmAt: res.cmAt, hasInk: res.hasInk, seen: true });
      base = JSON.stringify(ink);
      updateCm10(n);
      cm.value = cm.defaultValue = v;
      navBadge();
      notice18(
        'ok',
        '첨삭을 저장했어요',
        n.cnt + '차 풀이 · ' + n.label + '\n학생이 풀이노트에서 확인할 수 있어요.',
      );
    } catch (e) {
      alert(
        {
          stale: '다른 곳에서 먼저 수정했습니다. 새로고침 후 확인해 주세요.',
          login: '다시 로그인해 주세요.',
          forbidden: '제출물이 변경되었거나 권한이 없습니다.',
        }[e.code] || '저장하지 못했습니다. 다시 시도해 주세요.',
      );
    } finally {
      state.busy = false;
      update();
    }
  };
}

async function gSaveCm(k, inDlg) {
  const n = NOTES[k],
    el = inDlg ? $('#dcm') : document.querySelector(`[data-gcm="${k}"]`),
    v = el.value.trim();
  try {
    const saved = await gcall({ act: 'comment', id: n.id, cm: v, baseAt: n.cmAt });
    n.cm = v;
    n.cmAt = saved.cmAt;
    updateCm10(n);
    n.seen = true;
    navBadge();
    notice18('ok', '코멘트를 저장했어요', n.cnt + '차 풀이 · ' + n.label);
    if (!inDlg) route(true);
    else el.defaultValue = v;
  } catch (e) {
    toast(
      e?.code === 'login'
        ? '다시 로그인해 주세요'
        : e?.code === 'stale'
          ? '다른 곳에서 수정했어요. 새로고침해 주세요'
          : e?.code === 'gone'
            ? '학생이 삭제한 풀이예요'
            : '저장하지 못했어요',
    );
  }
}
function gRefresh() {
  if (notesFlight11 || BOOTING || view !== 'notes' || !can15() || $('#dlg.on') || $('#pad.on')) return;
  const b = $('#grefresh');
  if (b) {
    b.disabled = true;
    b.textContent = '확인 중…';
  }
  const desk = $('#desk19');
  if (desk) {
    desk.setAttribute('aria-busy', 'true');
    desk.inert = true;
    desk19.top = $('#students19').scrollTop;
  } else document.querySelectorAll('main .ncards').forEach((el) => (el.inert = true));
  notesError11 = false;
  saved11 = NOTES;
  fetchNotes11();
}
