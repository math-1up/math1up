function answerRow(i) {
  const p = P[i],
    t = tries[i];
  if (!p.a) return '<p>정답 미등록 · 채점 제외</p>';
  let res = '';
  if (t) {
    res = t.ok ? `<span class="res o">정답</span>` : `<span class="res x">오답 · 정답 ${esc(p.a)}</span>`;
  }
  if (isMC(p)) {
    return `${p.a === '전원정답' ? '<small>출제 기관에서 전원 정답으로 처리한 문항입니다.</small>' : ''}<div class="ans">${[...CIR].map((c) => `<button class="c${t && t.r === c ? ' pick' : ''}${t && !t.ok && c === p.a ? ' right' : ''}" data-pick="${i}" data-v="${c}" type="button" aria-label="${c}번 고르기">${c}</button>`).join('')}${res}${t ? `<button class="acts" data-reset="${i}" type="button" style="font-size:13px;color:var(--mute);text-decoration:underline">다시 풀기</button>` : ''}</div>`;
  }
  return `<div class="ans"><input id="in-${i}" inputmode="numeric" placeholder="답" value="${t ? esc(t.r) : ''}" aria-label="단답 입력"><button class="go" data-chk="${i}" type="button">채점</button>${res}${t ? `<button data-reset="${i}" type="button" style="font-size:13px;color:var(--mute);text-decoration:underline">다시 풀기</button>` : ''}</div>`;
}
function block(i, k, opt = {}) {
  const p = P[i],
    t = tries[i],
    w = wrong.has(i),
    s = mine.includes(i);
  const tags = p.th
    .map((c) => `<a href="#t-${esc(c)}"><b>${esc(c)}</b> ${concept(TM[c]?.n || '')}</a>`)
    .join(' · ');
  let rec = '';
  if (opt.rec || (t && !t.ok)) {
    const r = recommend(i, opt.rec ? 4 : 3);
    rec = `<div class="rec"><b>${t && !t.ok ? '틀렸어요. 같은 생각을 쓰는 기출로 다시 연습해 보세요' : '비슷한 기출'}</b>${r.map((j) => `<a href="#p-${j}" data-open="${j}">${esc(label(P[j]))} <span class="area">· ${concept(P[j].ty)}</span></a>`).join('')}</div>`;
  }
  return `<article class="pb" data-i="${i}">
  <div class="ph"><span class="no">${k}</span><span class="src">${esc(label(p))}</span><span class="pt">${p.pt}점 · 난도 ${LVN[lvl(p)]}</span></div>
  <div class="tags">${chip20(p)}${tags}</div>
  <div class="pic" data-open="${i}">${sp(i)}${t ? `<span class="mark">${t.ok ? '○' : '／'}</span>` : ''}</div>
  ${answerRow(i)}
  <div class="acts"><button class="${w ? 'on' : ''}" data-x="${i}" type="button">${w ? '오답노트에 있음' : '오답노트에 넣기'}</button><button class="${s ? 'on' : ''}" data-s="${i}" type="button">${s ? '학습지에 담김' : '학습지에 담기'}</button><button data-open="${i}" type="button">유사 기출 보기</button><button data-pad="${i}" type="button">${store.get('note.' + i, null) ? '풀이노트 이어 쓰기' : '태블릿으로 풀기'}</button></div>${rec}</article>`;
}
function grade(i, v) {
  if (!can15() || !P[i]) return;
  const p = P[i];
  v = String(v).trim();
  if (!v || !p.a) return;
  if (!isMC(p) && !/^[0-9]{1,3}$/.test(v)) return toast('0~999 사이 정수를 입력하세요');
  const ok = p.a === '전원정답' ? CIR.includes(v) : isMC(p) ? v === p.a : Number(v) === Number(p.a),
    first = !tries[i];
  tries[i] = { r: v, ok, t: Date.now() };
  if (window.qAns) qAns(i, v, ok, first);
  if (!ok) wrong.add(i);
  save();
  redraw(i);
  toast(ok ? '정답이에요' : '틀렸어요. 오답노트에 넣었어요');
}
function recommend(i, k = 6) {
  const p = P[i],
    sim = new Set(p.sim),
    out = [];
  // Candidates must share a theme or be an explicit similarity link.
  // Use the existing catalog index and preserve the old catalog-order tie break.
  const candidates = new Set();
  for (const j of sim) if (Number.isInteger(j) && P[j]) candidates.add(j);
  for (const c of p.th) {
    if (!TM[c]?.all) {
      P.forEach((_, j) => candidates.add(j));
      break;
    }
    for (const j of TM[c].all) candidates.add(j);
  }
  candidates.forEach((j) => {
    const q = P[j];
    if (j === i || p.course20 !== q.course20) return;
    const sh = q.th.filter((c) => p.th.includes(c)).length;
    if (!sh && !sim.has(j)) return;
    out.push([
      sh * 2 +
        (q.th[0] === p.th[0] ? 2 : 0) +
        (sim.has(j) ? 3 : 0) +
        (q.ty === p.ty ? 1 : 0) -
        Math.abs(lvl(q) - lvl(p)) * 0.8 +
        (q.y - 2018) * 0.05 -
        (tries[j]?.ok ? 1.5 : 0),
      j,
    ]);
  });
  return out
    .sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .slice(0, k)
    .map((x) => x[1]);
}

let F = {
  grade: '',
  org: '',
  who: '',
  sys: '',
  pt: '',
  main: false,
  sort: 'new',
  left: false,
  subj: '',
  exam: '',
};
function filt(list) {
  const r = list.filter((i) => {
    const p = P[i];
    if ((F.grade && p.grade !== F.grade) || (F.org && examGroup(p) !== F.org)) return false;
    if (F.sys === 'new' && p.t !== '통합') return false;
    if (F.sys === 'old' && !p.s.endsWith('형')) return false;
    if (F.pt && String(p.pt) !== F.pt) return false;
    if (F.left && tries[i]?.ok) return false;
    if (!inScope20(p)) return false;
    if (F.exam && p.e !== F.exam) return false;
    return true;
  });
  const S = {
    new: (a, b) => P[b].y - P[a].y || month(P[b]) - month(P[a]) || P[a].n - P[b].n,
    old: (a, b) => P[a].y - P[b].y || month(P[a]) - month(P[b]) || P[a].n - P[b].n,
    easy: (a, b) => lvl(P[a]) - lvl(P[b]) || P[b].y - P[a].y,
    hard: (a, b) => lvl(P[b]) - lvl(P[a]) || P[b].y - P[a].y,
  };
  return r.sort(S[F.sort]);
}
const seg = (key, arr) =>
  `<span class="seg">${arr.map(([v, l]) => `<button aria-pressed="${F[key] === v}" class="${F[key] === v ? 'on' : ''}" data-f="${key}" data-v="${v}" type="button">${l}</button>`).join('')}</span>`;
function tools(n, extra = '') {
  return `<div class="tools select20">${extra}${monthRow20()}<div class="line20"><b>출제 학년</b>${seg(
    'grade',
    [
      ['', '전 학년'],
      ['고1', '고1'],
      ['고2', '고2'],
      ['고3', '고3'],
    ],
  )}</div><div class="line20"><b>시험 구분</b>${seg('org', [
    ['', '전체 시험군'],
    ['평가원', '평가원'],
    ['일반모의고사', '일반모의고사'],
  ])}</div><small>평가원 필터에는 전 학년 3·6·9월이 포함돼요. 실제 출처는 각 문항에 표시됩니다.</small>${seg(
    'sys',
    [
      ['', '전 유형'],
      ['new', '통합'],
      ['old', '가·나형'],
    ],
  )}${seg('pt', [
    ['', '전 배점'],
    ['2', '2점'],
    ['3', '3점'],
    ['4', '4점'],
  ])}${seg('sort', [
    ['new', '최신'],
    ['old', '과거'],
    ['easy', '쉬운'],
    ['hard', '어려운'],
  ])}<label><input type="checkbox" id="f-left"${F.left ? ' checked' : ''}> 맞힌 문항 빼기</label><span class="n">${n}문항</span></div>`;
}
function sheet(ids) {
  if (!ids.length) return '<div class="empty">조건에 맞는 문항이 없어요.</div>';
  return `<div class="sheet">${ids
    .slice(0, page)
    .map((i, k) => block(i, k + 1))
    .join(
      '',
    )}</div>${ids.length > page ? `<button class="more" id="more" type="button">다음 ${Math.min(20, ids.length - page)}문항 (${page} / ${ids.length})</button>` : ''}`;
}
function stat(ids) {
  let d = 0, o = 0;
  for (const i of ids) {
    if (!tries[i]) continue;
    d++;
    if (tries[i].ok) o++;
  }
  return { d, o };
}
