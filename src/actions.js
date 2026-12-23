// Every button and link that a screen draws, and what a click on it does. The first match wins.
import { openCoaching, retryProblem } from './coaching.js';
import { renderToc } from './contents.js';
import { $, toast } from './dom.js';
import { chooseFilter } from './filters.js';
import { openNote, openSharedSolution, refreshNotes } from './notes.js';
import { openPad } from './pad.js';
import { closeDialog, openProblem } from './problem-dialog.js';
import { clearWrong, toggleWrong, wrongSheet } from './problem-lists.js';
import { clearAnswer, gradeProblem } from './problems.js';
import { weakThemeSheet } from './report.js';
import { route } from './router.js';
import { state } from './state.js';
import { editStudentInfo, saveStudentInfo } from './student-info.js';
import { addTaskTarget, deleteTask, saveTask } from './tasks.js';
import { gradeVariant } from './variants.js';
import {
  clearWorksheet,
  decodeSheet,
  moveInWorksheet,
  replaceWorksheet,
  toggleInWorksheet,
} from './worksheets.js';

const ACTIONS = {
  '[data-vpick]': (t) => gradeVariant(t.dataset.vpick, t.dataset.v),
  '[data-vchk]': (t) => gradeVariant(t.dataset.vchk, $('#vin-' + t.dataset.vchk).value),
  '#hsave': saveStudentInfo,
  '#hedit': editStudentInfo,
  '[data-tadd]': addTaskTarget,
  '#tsave': saveTask,
  '[data-tdel]': deleteTask,
  '[data-tset]': (t) => {
    const task = state.tasks.find((x) => x.id === t.dataset.tset);
    if (task) replaceWorksheet(task.ps.slice());
  },
  '#lrefresh': () => {
    state.answerLog = null;
    route(true);
  },
  '#topset': (t) => {
    toast('학습지에 담았어요. 과제로 낼 수도 있어요');
    replaceWorksheet(t.dataset.ids.split(',').map(Number));
  },
  '#weakset': weakThemeSheet,
  '[data-sopen]': (t, e) => {
    e.preventDefault();
    openSharedSolution(t.dataset.sopen);
  },
  '[data-gn]': (t) => openNote(+t.dataset.gn),
  '[data-hist10]': (t) => openCoaching(+t.dataset.hist10),
  '[data-cmp10]': (t) => openCoaching(+t.dataset.cmp10, true),
  '[data-resume10]': (t) => retryProblem(state.notes[+t.dataset.resume10], false),
  '[data-gre]': (t) => retryProblem(state.notes[+t.dataset.gre], true),
  '#grefresh': refreshNotes,
  '[data-pad]': (t) => {
    closeDialog();
    openPad(+t.dataset.pad);
  },
  '[data-pick]': (t) => gradeProblem(+t.dataset.pick, t.dataset.v),
  '[data-chk]': (t) => gradeProblem(+t.dataset.chk, $('#in-' + t.dataset.chk).value),
  '[data-reset]': (t) => clearAnswer(+t.dataset.reset),
  '[data-x]': (t) => toggleWrong(+t.dataset.x),
  '[data-s]': (t) => toggleInWorksheet(+t.dataset.s),
  '[data-open]': (t, e) => {
    e.preventDefault();
    openProblem(+t.dataset.open);
  },
  '[data-f]': (t) => chooseFilter(t.dataset.f, t.dataset.v),
  '[data-mv]': (t) => moveInWorksheet(...t.dataset.mv.split(':').map(Number)),
  '#more': () => {
    state.shownCount += 20;
    route(true);
  },
  '#clrs': clearWorksheet,
  '#clrw': clearWrong,
  '#recset': wrongSheet,
  '#takeset': () =>
    replaceWorksheet([...new Set([...state.worksheet, ...decodeSheet(location.hash.slice(1))])]),
  '#dlgx': () => {
    closeDialog();
    $('#dlg').style.zIndex = '';
  },
  '#opentoc': () => {
    if (!state.catalogReady) return (location.hash = 'home');
    if ($('.book').classList.contains('wide')) renderToc(null);
    $('#toc').classList.add('on');
  },
  '#closetoc': () => $('#toc').classList.remove('on'),
};
const ANY_ACTION = Object.keys(ACTIONS).join();

export function initActions() {
  document.addEventListener('click', (e) => {
    const t = e.target.closest(ANY_ACTION);
    if (t) ACTIONS[Object.keys(ACTIONS).find((selector) => t.matches(selector))](t, e);
    else if (e.target.id === 'dlg' || e.target.closest('#dlg a[href^="#t-"]')) closeDialog();
  });
}
