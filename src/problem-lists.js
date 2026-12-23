import { conceptHtml } from './concepts.js';
import { homeView } from './contents.js';
import { themeAreas } from './curriculum-data.js';
import {
  allIds,
  courseSearchText,
  isRelated,
  noResults,
  normalizeSearch,
  scopeFilter,
  themeIds,
  YEARS,
} from './curriculum.js';
import { $, esc, toast } from './dom.js';
import { examMonth, problemLabel } from './exam-labels.js';
import { filterBar, filterProblems, filters } from './filters.js';
import { problemCard, problemSheet, progressOf } from './problems.js';
import { saveRecords } from './records.js';
import { redrawProblem, route } from './router.js';
import { similarProblems } from './similar-problems.js';
import { state } from './state.js';
import { replaceWorksheet } from './worksheets.js';

export function themeView(c) {
  const original = state.themeByCode[c];
  if (!original) return homeView();
  const t = { ...original, all: themeIds(original.all, c), main: themeIds(original.main, c) };
  const group = themeAreas.get(c),
    area = group.name + ' · ' + group.title;
  const col = YEARS.map((y) =>
    t.all
      .filter((i) => state.problems[i].y === y)
      .sort(
        (i, j) =>
          examMonth(state.problems[i]) - examMonth(state.problems[j]) ||
          state.problems[i].n - state.problems[j].n,
      ),
  );
  const co = {};
  t.all.forEach((i) =>
    state.problems[i].th.forEach((x) => {
      if (x !== c && isRelated(x, state.problems[i])) co[x] = (co[x] || 0) + 1;
    }),
  );
  const cos = Object.entries(co)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const ids = filterProblems(filters.main && t.main.length ? t.main : t.all),
    s = progressOf(t.all);
  return `<div class="run"><span>${esc(area)} · ${c}</span><span>주 테마 ${t.main.length} · 함께 쓰임 ${t.all.length - t.main.length}</span></div>
  <section class="opener"><div><div class="code">${c}</div><h1>${conceptHtml(t.n)}</h1><div class="area">${esc(area)}</div>
    <div class="frame"><b>개념 정리</b><ol>${t.k.map((x) => `<li>${conceptHtml(x)}</li>`).join('')}</ol></div></div>
    <div class="side"><h3>출제 연표</h3>
      <div class="yrs">${col.map((a) => `<div>${a.map((i) => `<s class="${state.problems[i].th[0] === c ? 'm' : ''}" title="${esc(problemLabel(state.problems[i]))}"></s>`).join('')}</div>`).join('')}</div>
      <div class="yl">${YEARS.map((y) => `<span>${String(y).slice(2)}</span>`).join('')}</div>
      <div class="key"><s></s>주 테마로 출제 <s class="k"></s>다른 테마와 함께</div>
      <h3>함께 쓰이는 테마</h3><ul class="with">${cos.map(([x, n]) => `<li><i>${x}</i><a href="#t-${x}">${conceptHtml(state.themeByCode[x].n)}</a><em>${n}</em></li>`).join('') || '<li>없음</li>'}</ul>
      <div class="prog">이 테마 <b>${s.d}</b> / ${t.all.length}문항 풂${s.d ? ` · 정답률 <b>${Math.round((s.o / s.d) * 100)}%</b>` : ''}</div></div>
  </section>
  ${filterBar(ids.length, `<div class="theme20"><a href="#home">← 테마 목차</a>${t.main.length ? `<label><input type="checkbox" id="f-main"${filters.main ? ' checked' : ''}> 주 테마만</label>` : ''}</div>`)}
  ${problemSheet(ids)}`;
}
const searchTexts = new WeakMap();
function matchesSearch(p, q, normalized = false) {
  let text = searchTexts.get(p);
  if (text === undefined) {
    text = normalizeSearch(
      `${problemLabel(p)} ${p.org === '일반모의고사' ? '학평 교육청' : '평가원'} ${p.e === '수능' ? '수능' : p.org === '평가원' ? '모의평가' : ''} ${p.n}번 ${p.n} ${courseSearchText(p)} ${p.ty} ${p.th.map((c) => c + ' ' + (state.themeByCode[c]?.n || '')).join(' ')} ${p.tx}`,
    );
    searchTexts.set(p, text);
  }
  return q.every((w) => text.includes(normalized ? w : normalizeSearch(w)));
}
export function allView() {
  const q = $('#q').value.trim().toLowerCase().split(/\s+/).filter(Boolean),
    terms = q.map(normalizeSearch);
  const ids = filterProblems(
    terms.length ? allIds.filter((i) => matchesSearch(state.problems[i], terms, true)) : allIds,
  );
  const ths = q.length
    ? state.themes
        .filter((t) => {
          const txt = normalizeSearch(t.c + ' ' + t.n + ' ' + t.k.join(' '));
          return terms.every((w) => txt.includes(w));
        })
        .map((t) => ({ ...t, all: filterProblems(themeIds(t.all, t.c)) }))
        .filter((t) => t.all.length)
    : [];

  return `<div class="run"><span>${q.length ? '찾기' : '전체 문항'}</span><span>${ids.length}문항</span></div>
  <h1>${q.length ? `‘${esc(q.join(' '))}’` : '전체 문항'}</h1>
  ${ths.length ? `<ul class="with" style="max-width:560px;margin-bottom:10px">${ths.map((t) => `<li><i>${t.c}</i><a href="#t-${t.c}">${conceptHtml(t.n)}</a><em>${t.all.length}</em></li>`).join('')}</ul>` : ''}
  ${filterBar(ids.length, scopeFilter())}
  ${ids.length ? problemSheet(ids) : noResults(q)}`;
}
export function wrongView() {
  const ids = [...state.wrong].sort((a, b) => state.problems[b].y - state.problems[a].y);
  if (!ids.length)
    return `<div class="run"><span>오답노트</span><span></span></div><h1>오답노트</h1><div class="empty">문항을 풀다 틀리면 자동으로 여기에 모이고, 테마가 겹치는 비슷한 기출을 함께 보여 드려요.</div>`;
  const tc = {};
  ids.forEach((i) => state.problems[i].th.forEach((c, k) => (tc[c] = (tc[c] || 0) + (k ? 0.5 : 1))));
  const weak = Object.entries(tc)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const fixed = ids.filter((i) => state.attempts[i]?.ok).length;
  return `<div class="run"><span>오답노트</span><span>이 기기 브라우저에 저장</span></div>
  <section class="opener"><div><h1>틀린 ${ids.length}문항</h1><div class="score" style="border:0"><div><b>${ids.length - fixed}</b>남은 오답</div><div><b class="s">${fixed}</b>다시 풀어 맞힘</div></div>
  <div class="row"><button class="btn" id="recset" type="button">비슷한 기출로 학습지 만들기</button><button class="btn g" id="clrw" type="button">오답노트 비우기</button></div></div>
  <div class="side"><h3>약한 테마</h3><ul class="with">${weak.map(([c, n]) => `<li><i>${c}</i><a href="#t-${c}">${conceptHtml(state.themeByCode[c].n)}</a><em>${n}</em></li>`).join('')}</ul></div></section>
  <div class="sheet">${ids.map((i, k) => problemCard(i, k + 1, { rec: true })).join('')}</div>`;
}
export function toggleWrong(i) {
  if (!state.wrong.delete(i)) state.wrong.add(i);
  saveRecords();
  redrawProblem(i);
  toast(state.wrong.has(i) ? '오답노트에 넣었어요' : '오답노트에서 뺐어요');
  if (state.view === 'wrong') route(true);
}
export function clearWrong(button) {
  if (!button.dataset.ok) {
    button.dataset.ok = 1;
    button.textContent = '한 번 더 누르면 비워져요';
    return;
  }
  state.wrong.clear();
  saveRecords();
  route();
}
export function wrongSheet() {
  const picked = [...state.wrong].flatMap((i) => similarProblems(i, 3)).filter((j) => !state.wrong.has(j));
  replaceWorksheet([...new Set(picked)]);
}
