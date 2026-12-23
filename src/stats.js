import { knownStudents, loginGate, requireLog } from './answer-log.js';
import { conceptHtml } from './concepts.js';
import { esc } from './dom.js';
import { problemLabel } from './exam-labels.js';
import { filters, segmented } from './filters.js';
import { state } from './state.js';
import { classKey } from './student-info.js';
import { progressBar } from './tasks.js';

export function statsView() {
  const head = `<div class="run"><span>반별 오답 통계</span><span>처음 푼 답 기준</span></div><h1>반별 오답 통계</h1>`;
  const g0 = loginGate(head);
  if (g0) return g0;
  if (!state.isTeacher) return head + '<div class="empty">선생님 계정에서만 볼 수 있어요.</div>';
  const w = requireLog(head);
  if (w) return w;
  const R = knownStudents(),
    cls = [...new Set(R.map(classKey))].filter((k) => k !== '0-0').sort(),
    gs = [...new Set(cls.map((k) => k.split('-')[0]))];
  const sg = filters.sg || '',
    sp = filters.sp || '';
  const since = sp ? Date.now() - Number(sp) * 864e5 : 0;
  const first = new Map();
  state.answerLog.forEach((r) => {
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
    if (!state.problems[o.p]) return;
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
    state.problems[p].th.forEach((c) => {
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
    .filter(([c, y]) => state.themeByCode[c] && y.n >= 3)
    .sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n || b[1].n - a[1].n)
    .slice(0, 15);
  const filt = `<div class="tools">${segmented('sg', [['', '전체'], ...gs.map((g) => [g, g + '학년']), ...cls.map((k) => [k, k.replace('-', '학년 ') + '반'])])}${segmented(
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
        return `<a class="brow" href="#p-${p}" data-open="${p}"><i>${k + 1}</i><span><b>${esc(problemLabel(state.problems[p]))}</b><br><span class="area">${state.problems[
          p
        ].th
          .slice(0, 2)
          .map((c) => c + ' ' + conceptHtml(state.themeByCode[c]?.n || ''))
          .join(
            ' · ',
          )}${r ? ` · 많이 고른 답 ${esc(r[0])}` : ''}</span></span>${progressBar(x.w, x.n, 1)}<em>${x.w}/${x.n}명</em></a>`;
      })
      .join('') || '<p class="area">틀린 문항이 없어요.</p>'
  }</section>
  <section><div class="dhead"><h2>약한 테마</h2><span class="area">오답률 순 (3회 이상)</span></div>
  ${tt.map(([c, y]) => `<a class="brow" href="#t-${c}"><i>${c}</i><span>${conceptHtml(state.themeByCode[c].n)}</span>${progressBar(y.w, y.n, y.w / y.n >= 0.4)}<em>${Math.round((y.w / y.n) * 100)}%</em></a>`).join('') || '<p class="area">기록이 더 쌓이면 보여요.</p>'}</section></div>`
  );
}
