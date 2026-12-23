import { examFilter, inScope } from './curriculum.js';
import { examGroup, examMonth, problemLevel } from './exam-labels.js';
import { route } from './router.js';
import { state } from './state.js';
import { filterChanged } from './strips.js';

export const filters = {
  grade: '',
  org: '',
  sys: '',
  pt: '',
  main: false,
  sort: 'new',
  left: false,
  subj: '',
  exam: '',
};
export function filterProblems(list) {
  const r = list.filter((i) => {
    const p = state.problems[i];
    if ((filters.grade && p.grade !== filters.grade) || (filters.org && examGroup(p) !== filters.org))
      return false;
    if (filters.sys === 'new' && p.t !== '통합') return false;
    if (filters.sys === 'old' && !p.s.endsWith('형')) return false;
    if (filters.pt && String(p.pt) !== filters.pt) return false;
    if (filters.left && state.attempts[i]?.ok) return false;
    if (!inScope(p)) return false;
    if (filters.exam && p.e !== filters.exam) return false;
    return true;
  });
  const S = {
    new: (a, b) =>
      state.problems[b].y - state.problems[a].y ||
      examMonth(state.problems[b]) - examMonth(state.problems[a]) ||
      state.problems[a].n - state.problems[b].n,
    old: (a, b) =>
      state.problems[a].y - state.problems[b].y ||
      examMonth(state.problems[a]) - examMonth(state.problems[b]) ||
      state.problems[a].n - state.problems[b].n,
    easy: (a, b) =>
      problemLevel(state.problems[a]) - problemLevel(state.problems[b]) ||
      state.problems[b].y - state.problems[a].y,
    hard: (a, b) =>
      problemLevel(state.problems[b]) - problemLevel(state.problems[a]) ||
      state.problems[b].y - state.problems[a].y,
  };
  return r.sort(S[filters.sort]);
}
export const segmented = (key, arr) =>
  `<span class="seg">${arr.map(([v, l]) => `<button aria-pressed="${filters[key] === v}" class="${filters[key] === v ? 'on' : ''}" data-f="${key}" data-v="${v}" type="button">${l}</button>`).join('')}</span>`;
export function filterBar(n, extra = '') {
  return `<div class="tools select20">${extra}${examFilter()}<div class="line20"><b>출제 학년</b>${segmented(
    'grade',
    [
      ['', '전 학년'],
      ['고1', '고1'],
      ['고2', '고2'],
      ['고3', '고3'],
    ],
  )}</div><div class="line20"><b>시험 구분</b>${segmented('org', [
    ['', '전체 시험군'],
    ['평가원', '평가원'],
    ['일반모의고사', '일반모의고사'],
  ])}</div><small>평가원 필터에는 전 학년 3·6·9월이 포함돼요. 실제 출처는 각 문항에 표시됩니다.</small>${segmented(
    'sys',
    [
      ['', '전 유형'],
      ['new', '통합'],
      ['old', '가·나형'],
    ],
  )}${segmented('pt', [
    ['', '전 배점'],
    ['2', '2점'],
    ['3', '3점'],
    ['4', '4점'],
  ])}${segmented('sort', [
    ['new', '최신'],
    ['old', '과거'],
    ['easy', '쉬운'],
    ['hard', '어려운'],
  ])}<label><input type="checkbox" id="f-left"${filters.left ? ' checked' : ''}> 맞힌 문항 빼기</label><span class="n">${n}문항</span></div>`;
}
export function chooseFilter(key, value) {
  if (['all', 'theme', 'home'].includes(state.view)) filterChanged();
  filters[key] = value;
  if (state.view === 'home' && ['exam', 'subj'].includes(key)) {
    filters.grade = filters.org = filters.sys = filters.pt = '';
    filters.main = filters.left = false;
  }
  state.shownCount = 20;
  route(true);
}
