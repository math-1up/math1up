import { canStudy } from './access.js';
import { conceptHtml } from './concepts.js';
import { courseChip } from './curriculum.js';
import { $, esc } from './dom.js';
import { problemLabel } from './exam-labels.js';
import { leaveNote } from './notes.js';
import { problemCard, problemImage } from './problems.js';
import { similarProblems } from './similar-problems.js';
import { route } from './router.js';
import { state } from './state.js';
import { paintDesk } from './teacher-desk.js';

export function openProblem(i) {
  if (!canStudy() || !state.problems[i]) return;
  const p = state.problems[i],
    r = similarProblems(i, 6);
  $('#dlgin').innerHTML =
    `<div class="top"><span class="src serif" style="font-weight:700">${esc(problemLabel(p))} · ${p.pt}점</span><button class="btn g" id="dlgx" type="button">닫기</button></div>
  <div class="tags">${courseChip(p)}${p.th.map((c) => `<a href="#t-${c}"><b>${c}</b> ${conceptHtml(state.themeByCode[c]?.n || '')}</a>`).join(' · ')}</div>
  <div style="background:#fff;padding:10px">${problemImage(i, 1)}</div>
  <h3 class="serif" style="margin:22px 0 0;border-bottom:2px solid var(--ink);padding-bottom:6px">비슷한 기출 ${r.length}문항</h3><div class="sheet">${r.map((j, k) => problemCard(j, k + 1)).join('')}</div>`;
  $('#dlg').classList.add('on');
  $('#dlg').scrollTop = 0;
  const sh = state.sharedSolutions.filter((x) => x.p === i);
  if (sh.length) {
    const d = document.createElement('div');
    d.className = 'rec';
    d.innerHTML = `<b>선생님이 고른 모범 풀이</b>${sh.map((x, k) => `<a href="#" data-sopen="${esc(x.id)}">모범 풀이 ${k + 1} 보기</a>`).join('')}`;
    $('#dlgin .tags').after(d);
  }
}
export const closeDialog = () => {
  if (!leaveNote()) return;
  $('#dlgin').classList.remove('wide10');
  $('#dlg').classList.remove('on');
  if (state.noteDialogOpen) {
    state.noteDialogOpen = false;
    state.noteOrder = [];
    if (state.view === 'notes') {
      if (state.isTeacher && $('#desk19')) paintDesk(true);
      else route(true);
    }
  }
};
