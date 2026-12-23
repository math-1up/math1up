import { allIds, courseScope, homeThemes, inScope, themeRows, YEARS } from './curriculum.js';
import { $ } from './dom.js';
import { filters } from './filters.js';
import { progressOf } from './problems.js';
import { state } from './state.js';

let tocHasMath = false;
export function renderToc(cur) {
  const root = $('#toc');
  const cacheKey = [courseScope, filters.subj, filters.exam].join('|');
  if (
    state.tocKey === cacheKey &&
    state.tocThemes === state.themes &&
    root.querySelector('a') &&
    tocHasMath === !!window.katex
  ) {
    root.querySelector('a.on')?.classList.remove('on');
    const next = cur && [...root.querySelectorAll('a')].find((a) => a.hash === '#t-' + cur);
    if (next) {
      next.classList.add('on');
      next.scrollIntoView({ block: 'nearest' });
    }
    return;
  }
  state.tocThemes = state.themes;
  tocHasMath = !!window.katex;
  state.tocKey = cacheKey;
  root.innerHTML =
    '<button class="tocbtn tocx" id="closetoc" type="button">닫기</button><a class="allContents20" href="#home">과목과 시행 월 선택 →</a>' +
    themeRows(
      allIds.filter(
        (i) => inScope(state.problems[i]) && (!filters.exam || state.problems[i].e === filters.exam),
      ),
      cur,
      true,
    );

  const on = $('#toc a.on');
  if (on) on.scrollIntoView({ block: 'nearest' });
}
export function homeView() {
  const s = progressOf(allIds);
  return `<div class="run"><span>MATH 1UP　/　테마별 수학 기출</span><span>${YEARS[0]}~${YEARS.at(-1)}학년도</span></div>
  <section class="intro">
  <svg class="orbit" viewBox="0 0 320 250" fill="none" aria-hidden="true"><path d="M10 167H310M138 0V250M20 0Q140 430 262 8" stroke="#b4f1b9" stroke-width="2"/><path d="M10 213L307 45" stroke="#ffe18a" stroke-width="3"/><circle cx="215" cy="98" r="85" stroke="#fff" stroke-width="2"/><circle cx="215" cy="98" r="10" fill="#ffe18a"/></svg>
  <div><div class="eyebrow">2022 개정 교육과정</div><h1 class="big">테마별 수학 기출</h1>
  <p><strong>${state.problems.length.toLocaleString()}문항 · ${state.themes.length}개 테마</strong><br>테마를 골라 개념을 짚고, 같은 풀이가 쓰이는 기출을 연습하세요.</p><a class="jump" href="#all">과목과 시험으로 찾기 →</a></div>
  <div class="summary"><div class="score" style="border:0;padding:0 0 14px"><div><b>${s.d}</b>푼 문항</div><div><b class="s">${s.d ? Math.round((s.o / s.d) * 100) + '%' : '–'}</b>정답률</div><div><b>${state.wrong.size}</b>오답노트</div></div>
  <div class="codebox"><b>학습지</b><p id="explain16">${state.isTeacher ? '문제를 담고 수업을 골라 배부하세요.' : '선생님이 보낸 과제와 내가 담은 문제를 따로 볼 수 있어요.'}</p><a class="btn" style="display:inline-flex;align-items:center;text-decoration:none" href="#set">${state.isTeacher ? '학습지 만들기' : '선생님이 준 학습지'} →</a></div></div></section>
  ${homeThemes()}`;
}
