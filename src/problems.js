import { canStudy } from './access.js';
import { conceptHtml } from './concepts.js';
import { courseChip } from './curriculum.js';
import { esc, toast } from './dom.js';
import {
  CIRCLED,
  isCorrect,
  isMultipleChoice,
  LEVEL_NAMES,
  problemLabel,
  problemLevel,
} from './exam-labels.js';
import { queueAnswer } from './grading-queue.js';
import { saveRecords } from './records.js';
import { redrawProblem } from './router.js';
import { similarProblems } from './similar-problems.js';
import { state } from './state.js';
import { store } from './store.js';

export const problemImage = (i) => {
  const [g, y, h, H] = state.problems[i].im;
  return `<div class="sp" role="img" aria-label="${esc(problemLabel(state.problems[i]))} 문항" data-u="${g}" style="aspect-ratio:522/${h};background-position:0 ${H > h ? (y / (H - h)) * 100 : 0}%"><span class="area">문항 불러오는 중…</span></div>`;
};
function answerRow(i) {
  const p = state.problems[i],
    t = state.attempts[i];
  if (!p.a) return '<p>정답 미등록 · 채점 제외</p>';
  let res = '';
  if (t) {
    res = t.ok ? `<span class="res o">정답</span>` : `<span class="res x">오답 · 정답 ${esc(p.a)}</span>`;
  }
  if (isMultipleChoice(p)) {
    return `${p.a === '전원정답' ? '<small>출제 기관에서 전원 정답으로 처리한 문항입니다.</small>' : ''}<div class="ans">${[...CIRCLED].map((c) => `<button class="c${t && t.r === c ? ' pick' : ''}${t && !t.ok && c === p.a ? ' right' : ''}" data-pick="${i}" data-v="${c}" type="button" aria-label="${c}번 고르기">${c}</button>`).join('')}${res}${t ? `<button class="acts" data-reset="${i}" type="button" style="font-size:13px;color:var(--mute);text-decoration:underline">다시 풀기</button>` : ''}</div>`;
  }
  return `<div class="ans"><input id="in-${i}" inputmode="numeric" placeholder="답" value="${t ? esc(t.r) : ''}" aria-label="단답 입력"><button class="go" data-chk="${i}" type="button">채점</button>${res}${t ? `<button data-reset="${i}" type="button" style="font-size:13px;color:var(--mute);text-decoration:underline">다시 풀기</button>` : ''}</div>`;
}
export function problemCard(i, k, opt = {}) {
  const p = state.problems[i],
    t = state.attempts[i],
    w = state.wrong.has(i),
    s = state.worksheet.includes(i);
  const tags = p.th
    .map((c) => `<a href="#t-${esc(c)}"><b>${esc(c)}</b> ${conceptHtml(state.themeByCode[c]?.n || '')}</a>`)
    .join(' · ');
  let rec = '';
  if (opt.rec || (t && !t.ok)) {
    const r = similarProblems(i, opt.rec ? 4 : 3);
    rec = `<div class="rec"><b>${t && !t.ok ? '틀렸어요. 같은 생각을 쓰는 기출로 다시 연습해 보세요' : '비슷한 기출'}</b>${r.map((j) => `<a href="#p-${j}" data-open="${j}">${esc(problemLabel(state.problems[j]))} <span class="area">· ${conceptHtml(state.problems[j].ty)}</span></a>`).join('')}</div>`;
  }
  return `<article class="pb" data-i="${i}">
  <div class="ph"><span class="no">${k}</span><span class="src">${esc(problemLabel(p))}</span><span class="pt">${p.pt}점 · 난도 ${LEVEL_NAMES[problemLevel(p)]}</span></div>
  <div class="tags">${courseChip(p)}${tags}</div>
  <div class="pic" data-open="${i}">${problemImage(i)}${t ? `<span class="mark">${t.ok ? '○' : '／'}</span>` : ''}</div>
  ${answerRow(i)}
  <div class="acts"><button class="${w ? 'on' : ''}" data-x="${i}" type="button">${w ? '오답노트에 있음' : '오답노트에 넣기'}</button><button class="${s ? 'on' : ''}" data-s="${i}" type="button">${s ? '학습지에 담김' : '학습지에 담기'}</button><button data-open="${i}" type="button">유사 기출 보기</button><button data-pad="${i}" type="button">${store.get('note.' + i, null) ? '풀이노트 이어 쓰기' : '태블릿으로 풀기'}</button></div>${rec}</article>`;
}
export function gradeProblem(i, v) {
  if (!canStudy() || !state.problems[i]) return;
  const p = state.problems[i];
  v = String(v).trim();
  if (!v || !p.a) return;
  if (!isMultipleChoice(p) && !/^[0-9]{1,3}$/.test(v)) return toast('0~999 사이 정수를 입력하세요');
  const ok = isCorrect(p, v),
    first = !state.attempts[i];
  state.attempts[i] = { r: v, ok, t: Date.now() };
  queueAnswer(i, v, ok, first);
  if (!ok) state.wrong.add(i);
  saveRecords();
  redrawProblem(i);
  toast(ok ? '정답이에요' : '틀렸어요. 오답노트에 넣었어요');
}
export function problemSheet(ids) {
  if (!ids.length) return '<div class="empty">조건에 맞는 문항이 없어요.</div>';
  return `<div class="sheet">${ids
    .slice(0, state.shownCount)
    .map((i, k) => problemCard(i, k + 1))
    .join(
      '',
    )}</div>${ids.length > state.shownCount ? `<button class="more" id="more" type="button">다음 ${Math.min(20, ids.length - state.shownCount)}문항 (${state.shownCount} / ${ids.length})</button>` : ''}`;
}
export function progressOf(ids) {
  let d = 0,
    o = 0;
  for (const i of ids) {
    if (!state.attempts[i]) continue;
    d++;
    if (state.attempts[i].ok) o++;
  }
  return { d, o };
}
export function clearAnswer(i) {
  delete state.attempts[i];
  saveRecords();
  redrawProblem(i);
}
