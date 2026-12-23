import { conceptHtml } from './concepts.js';
import { COURSES, themeAreas } from './curriculum-data.js';
import { esc, toast } from './dom.js';
import { state } from './state.js';
import { progressBar } from './tasks.js';
import { replaceWorksheet } from './worksheets.js';

const solvedProblems = () =>
  Object.keys(state.attempts)
    .map(Number)
    .filter((i) => state.problems[i]);
function themeTotals(ids) {
  const totals = new Map();
  for (const i of ids)
    for (const c of state.problems[i].th) {
      const y = totals.get(c) || { n: 0, o: 0 };
      y.n++;
      if (state.attempts[i].ok) y.o++;
      totals.set(c, y);
    }
  return totals;
}
const weakThemes = (totals) =>
  [...totals.entries()]
    .filter(([c, y]) => state.themeByCode[c] && y.n >= 2 && y.o / y.n < 0.7)
    .sort((a, b) => a[1].o / a[1].n - b[1].o / b[1].n || b[1].n - a[1].n)
    .slice(0, 5);
export function weakThemeSheet() {
  const picked = [];
  for (const [c] of weakThemes(themeTotals(solvedProblems())))
    picked.push(
      ...state.themeByCode[c].main
        .filter((i) => !state.attempts[i] && !picked.includes(i))
        .sort((a, b) => state.problems[b].y - state.problems[a].y)
        .slice(0, 3),
    );
  if (!picked.length) return toast('새로 풀 문항이 없어요');
  replaceWorksheet(picked);
}
export function reportView() {
  const ids = solvedProblems();
  const head = `<div class="run"><span>내 학습 리포트</span><span>내 채점 기록</span></div><h1>내 학습 리포트</h1>`;
  if (!ids.length)
    return (
      head +
      '<div class="empty">아직 푼 문항이 없어요. 문항에서 답을 고르면 여기에 테마별 정답률이 쌓여요.</div>'
    );
  const ok = ids.filter((i) => state.attempts[i].ok).length,
    wk = ids.filter((i) => state.attempts[i].t > Date.now() - 7 * 864e5).length;
  const totals = themeTotals(ids),
    weak = weakThemes(totals);
  const areas = COURSES.map(([a, nm]) => {
    const ts = [...totals.entries()]
      .filter(([c]) => themeAreas.get(c)?.key === a && state.themeByCode[c])
      .sort();
    if (!ts.length) return '';
    const n = ts.reduce((s, [, y]) => s + y.n, 0),
      o = ts.reduce((s, [, y]) => s + y.o, 0);
    return `<details class="cl"${a === themeAreas.get(weak[0]?.[0])?.key ? ' open' : ''}><summary>${esc(nm)} <span class="area">${o}/${n} 맞힘</span>${progressBar(o, n, o / n < 0.6)}</summary>${ts.map(([c, y]) => `<a class="brow" href="#t-${c}"><i>${c}</i><span>${conceptHtml(state.themeByCode[c].n)}</span>${progressBar(y.o, y.n, y.o / y.n < 0.6)}<em>${y.o}/${y.n}</em></a>`).join('')}</details>`;
  }).join('');
  return (
    head +
    `<section class="score"><div><b>${ids.length}</b>푼 문항</div><div><b class="s">${Math.round((ok / ids.length) * 100)}%</b>정답률</div><div><b>${wk}</b>최근 7일</div><div><b>${state.wrong.size}</b>오답노트</div></section>
  <div class="cols2"><section><div class="dhead"><h2>영역·테마별 정답률</h2></div>${areas}</section>
  <section><div class="dhead"><h2>더 연습할 테마</h2></div>${weak.length ? weak.map(([c, y]) => `<a class="brow" href="#t-${c}"><i>${c}</i><span><b>${conceptHtml(state.themeByCode[c].n)}</b></span>${progressBar(y.o, y.n, 1)}<em>${y.o}/${y.n}</em></a>`).join('') + `<button class="btn" id="weakset" type="button" style="margin-top:12px">이 테마들로 학습지 만들기</button>` : '<p class="area">2문항 이상 푼 테마 중 정답률이 70%보다 낮은 테마가 여기에 떠요. 지금은 없어요.</p>'}
  <p class="area" style="margin-top:16px">기기를 바꾸기 전 동기화 완료를 확인하거나 아래에서 파일로 백업하세요.</p></section></div>`
  );
}
