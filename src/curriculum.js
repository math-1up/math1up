import { conceptHtml } from './concepts.js';
import { COURSES, EXTRA_THEMES, THEME_FIXES, themeAreas } from './curriculum-data.js';
import { esc } from './dom.js';
import { examMonth } from './exam-labels.js';
import { filters, segmented } from './filters.js';
import { route } from './router.js';
import { state } from './state.js';
import { filterChanged } from './strips.js';

function classifyProblem(p, i) {
  const first = p.th[0],
    x = p.tx || '',
    edit = THEME_FIXES[i];
  let c = first;
  if (p.grade === '고1' && p.e === '3월') {
    if (first[0] !== 'L')
      c =
        first[0] === 'H'
          ? 'L17'
          : first === 'A01'
            ? 'L01'
            : /^K0[123]$/.test(first)
              ? 'L14'
              : /^K0[5789]$/.test(first)
                ? 'L15'
                : 'L16';
  } else if (edit && edit[0] === first && edit[1] === p.im?.[0] && edit[2] === p.im?.[1]) c = edit[3];
  else if (first[0] === 'X') {
    c = p.th.find((k) => k[0] !== 'X') || { 수학I: 'C05', 수학II: 'E05', 미적분: 'G09' }[p.sj] || 'X01';
  } else if (p.s === '미적분' && c[0] !== 'G')
    c = c[0] === 'F' ? 'G19' : c[0] === 'B' ? 'G07' : c[0] === 'D' ? 'G06' : 'G09';
  else if (first === 'H01' && /중복순열|같은 것이 있는 순열/.test(x)) c = 'H02';
  else if (first[0] === 'D' && /lim\s*n\s*→/.test(x)) c = 'D06';
  if (/외분/.test(x)) c = 'Z01';
  else if (first[0] === 'H' && /(?:원\s*모양|원형|원탁).*(?:둘러앉|회전하여|회전시켜)/.test(x)) c = 'H03';
  else if (first[0] === 'H' && /자연수.*분할/.test(x) && !x.includes('등분할')) c = 'H17';
  const a = themeAreas.get(c);
  if (!a) throw Error('Unknown theme ' + c);
  const oldSubject =
    {
      수학I: '수학Ⅰ',
      수학II: '수학Ⅱ',
      공통수학: '수학',
      '중등 수학': '수학',
      확률과통계: '확률과 통계',
      '집합·명제·함수(구 나형)': '수학',
    }[p.sj] || p.sj;
  p.origin20 = oldSubject;
  p.course20 = a.key;
  p.unit20 = a.title;
  p.curr20 = a.key === 'past' ? '이전 교육과정 · ' + oldSubject : a.name;
  if (c !== first) {
    // Keep cross-cutting methods and related themes, without tagging an obsolete concept as current.
    const related = p.th.filter(
      (k, j) => k !== c && (k[0] === 'X' || (j > 0 && themeAreas.get(k)?.key === a.key)),
    );
    p.th = [c, ...related];
    p.ty = state.themeByCode[c].n;
  }
}
let examNames = [];
export let courseScope = 'now';
export let allIds = [];
export const isCurrentCourse = (key) => !['ms', 'past', 'mix'].includes(key);
export function indexCurriculum() {
  for (const [c, n, k] of EXTRA_THEMES)
    if (!state.themeByCode[c]) {
      const t = { c, n, k, main: [], all: [], a: themeAreas.get(c).title };
      state.themes.push(t);
      state.themeByCode[c] = t;
    }
  state.problems.forEach(classifyProblem);
  examNames = [...new Set(state.problems.map((p) => p.e))].sort(
    (a, b) => examMonth({ e: a }) - examMonth({ e: b }) || a.localeCompare(b, 'ko'),
  );
  allIds = state.problems.map((_, i) => i);
  state.tocKey = '';
}
export function resetCurriculum() {
  allIds = [];
  state.tocKey = '';
  courseScope = 'now';
  examNames = [];
  filters.subj = filters.exam = filters.grade = filters.org = filters.sys = filters.pt = '';
  filters.left = filters.main = false;
  filters.sort = 'new';
}
export function inScope(p) {
  const key = p.course20;
  return (
    (courseScope === 'both' || (courseScope === 'now' ? isCurrentCourse(key) : key === courseScope)) &&
    (!filters.subj || (courseScope === 'past' ? p.origin20 : key) === filters.subj)
  );
}
export const isRelated = (c, p) => c.startsWith('X') || themeAreas.get(c).key === p.course20;
const formatCount = (n) => n.toLocaleString('ko-KR');
export function examFilter() {
  return `<div class="line20"><b>시행 월</b>${segmented('exam', [['', '전체'], ...examNames.map((v) => [v, v === '예시' ? '예시문항' : v])])}</div>`;
}
export function scopeFilter() {
  const opts = [
    ['now', '2022 개정'],
    ['ms', '중등 복습'],
    ['past', '이전 교육과정'],
    ['both', '모두 보기'],
  ];
  const keys = COURSES.filter(([key]) => isCurrentCourse(key)).map(([key, n]) => [key, n]);
  let subjects =
    courseScope === 'past'
      ? [...new Set(state.problems.filter((p) => p.course20 === 'past').map((p) => p.origin20))]
          .sort((a, b) => a.localeCompare(b, 'ko'))
          .map((n) => [n, n])
      : keys;
  if (courseScope === 'both')
    subjects = subjects.concat([
      ['ms', '중등 복습'],
      ['past', '이전 교육과정'],
    ]);
  const explanation = {
    now: '기출문제를 지금 배우는 과목별로 모았어요. 학년은 시험 당시 기준이에요.',
    past: '외분·원순열·분할과 일부 이차곡선 심화 문제예요. 과목은 기존 분류를 따릅니다.',
    ms: '고1 3월 학력평가로 중학교 수학을 복습하세요.',
    both: '2022 개정 과목과 중등 복습, 이전 교육과정이 모두 포함됩니다.',
  };
  return `<div class="scope20"><span class="seg" role="group" aria-label="교육과정">${opts.map(([k, v]) => `<button type="button" data-scope20="${k}" aria-pressed="${courseScope === k}" class="${courseScope === k ? 'on' : ''}">${v}</button>`).join('')}</span><small>${explanation[courseScope]}</small></div>
 ${courseScope === 'ms' ? '' : `<div class="line20"><b>${courseScope === 'past' ? '기존 과목' : '과목'}</b>${segmented('subj', [['', '전 과목'], ...subjects.map(([k, v]) => [esc(k), esc(v)])])}</div>`}`;
}
export function courseChip(p) {
  return `<span class="course20 ${p.course20 === 'past' ? 'past20' : ''}">${esc(p.curr20)} · ${esc(p.unit20)}</span>`;
}
export function themeRows(list, cur, side) {
  const pool = new Set(list);
  const blocks = [];
  for (const [key, name, kind, units] of COURSES) {
    const parts = [],
      all = new Set();
    for (const [title, codes] of units) {
      let links = '',
        size = 0;
      for (const c of codes.split(' ')) {
        const t = state.themeByCode[c];
        if (!t) continue;
        const hits = t.all.filter((i) => pool.has(i) && isRelated(c, state.problems[i]));
        if (!hits.length) continue;
        hits.forEach((i) => all.add(i));
        size++;
        const text = conceptHtml(t.n);
        links += `<a href="#t-${c}" class="${c === cur ? 'on' : ''}"><i>${c}</i><span>${side ? text : `<b>${text}</b>`}</span><em>${hits.length}</em></a>`;
      }
      if (!size) continue;
      parts.push(
        side
          ? `<div class="sub20">${esc(title)}</div>${links}`
          : `<section class="ch"><h2>${esc(title)}<span>${size}개 테마</span></h2>${links}</section>`,
      );
    }
    if (!parts.length) continue;
    blocks.push(
      side
        ? `<h4>${name}<span>${formatCount(all.size)}문항</span></h4>${parts.join('')}`
        : `<section class="courseGroup20"><div class="group20"><h2>${name}</h2><small>${kind}</small><b>${formatCount(all.size)}문항</b></div><div class="contents">${parts.join('')}</div></section>`,
    );
  }
  return (
    blocks.join('') || '<div class="empty">조건에 맞는 테마가 없어요. 시행 월이나 과목을 바꿔 보세요.</div>'
  );
}
export function homeThemes() {
  const list = allIds.filter(
    (i) => inScope(state.problems[i]) && (!filters.exam || state.problems[i].e === filters.exam),
  );
  return `<section class="tools select20" aria-label="목차 범위">${scopeFilter()}${examFilter()}<div class="sum20"><span>주제별로 같은 문항이 여러 테마에 연결될 수 있어요.</span><b>${formatCount(list.length)}문항</b></div></section>${themeRows(list, null, false)}`;
}
export function openThemeScope(c) {
  const a = themeAreas.get(c),
    t = state.themeByCode[c];
  if (!t || !a) return;
  if (a.key !== 'mix' && !t.all.some((i) => inScope(state.problems[i]) && isRelated(c, state.problems[i]))) {
    courseScope = isCurrentCourse(a.key) ? 'now' : a.key;
    filters.subj = '';
  }
  const valid = themeIds(t.all, c);
  if (!valid.length && a.key === 'mix') {
    courseScope = 'both';
    filters.subj = '';
  }
}
export function themeIds(ids, c) {
  return ids.filter((i) => inScope(state.problems[i]) && isRelated(c, state.problems[i]));
}
export function normalizeSearch(x) {
  return x
    .toLowerCase()
    .replace(/(미적분|수학)\s*(?:ⅱ|ii|2)/g, '$1②')
    .replace(/(미적분|수학)\s*(?:ⅰ|i|1)/g, '$1①');
}
export function courseSearchText(p) {
  const alias =
    {
      al: '수학Ⅰ 수1',
      d1: '수학Ⅱ 수2',
      pr: '확률과통계 확통',
      d2: '미적분2 미적2',
      c1: '공수1',
      c2: '공수2',
      ms: '중등 수학',
    }[p.course20] || '';
  return normalizeSearch([p.curr20, p.unit20, alias].join(' '));
}
export function noResults(q) {
  const middle = filters.grade === '고1' && filters.exam === '3월' && courseScope !== 'ms';
  const past = courseScope !== 'past' && q.some((w) => /원순열|외분|분할/.test(w));
  const help = middle
    ? '고1 3월 학력평가는 중학교 과정에서 출제돼요.'
    : past
      ? '원순열·외분·분할은 이전 교육과정에 따로 모아 두었어요.'
      : '조건에 맞는 문항이 없어요. 과목이나 시행 월을 바꿔 보세요.';
  const link =
    middle || past
      ? '<button type="button" class="btn" data-scope20="' +
        (middle ? 'ms' : 'past') +
        '">' +
        (middle ? '중등 복습' : '이전 교육과정') +
        ' 보기</button>'
      : '';
  return '<div class="empty"><p>' + help + '</p>' + link + '</div>';
}
export const YEARS = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027];

export function initCurriculum() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-scope20]');
    if (!b) return;
    filterChanged();
    courseScope = b.dataset.scope20;
    filters.subj = '';
    filters.exam = filters.grade = filters.org = filters.sys = filters.pt = '';
    filters.main = filters.left = false;
    state.shownCount = 20;
    route(true);
  });
}
