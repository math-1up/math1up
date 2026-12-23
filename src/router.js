import { canStudy, showEntrance } from './access.js';
import { boot } from './boot.js';
import { isDeskOnly, loadCatalog } from './catalog.js';
import { classesView, roomPanel, studentsView } from './classes.js';
import { online } from './config.js';
import { homeView, renderToc } from './contents.js';
import { openThemeScope, themeIds } from './curriculum.js';
import { $, esc } from './dom.js';
import { filters } from './filters.js';
import { homeTop } from './home.js';
import { loadMath, mathRequest, needsMath } from './math.js';
import { updateAccountBar } from './nav.js';
import { paintThumbs, thumbObserver } from './note-images.js';
import { notesView } from './notes.js';
import { closePad } from './pad.js';
import { closeDialog, openProblem } from './problem-dialog.js';
import { allView, themeView, wrongView } from './problem-lists.js';
import { gradeProblem, problemCard, progressOf } from './problems.js';
import { updateCounts } from './records.js';
import { reportView } from './report.js';
import { paintRoster } from './roster.js';
import { isLoggedIn, renderLoginButtons } from './session.js';
import { state } from './state.js';
import { statsView } from './stats.js';
import { store } from './store.js';
import { filterChanged, scheduleWarm, warmTimer } from './strips.js';
import { studentForm } from './student-info.js';
import { backupPanel } from './study-backup.js';
import { syncPanel } from './study-sync.js';
import { tasksView } from './tasks.js';
import { desk } from './teacher-desk.js';
import { variantsView } from './variants.js';
import { givenSheetView, sharedSheetView, worksheetView } from './worksheets.js';

const PAGES = {
  all: () => ['all', allView()],
  wrong: () => ['wrong', wrongView()],
  set: () => ['set', worksheetView()],
  'set-inbox': () => ['set', worksheetView()],
  'set-my': () => ['set', worksheetView()],
  notes: () => ['notes', notesView()],
  tasks: () => ['tasks', tasksView()],
  students: () => ['students', studentsView()],
  login: () => [
    'login',
    isLoggedIn() ? '<h1>로그인 완료</h1>' + roomPanel() + '<a href="#home">목차로 이동</a>' : studentForm(),
  ],
  rooms: () => ['rooms', classesView()],
  stats: () => ['stats', statsView()],
  report: () => ['report', reportView() + backupPanel()],
  v28: () => ['v28', variantsView()],
};
// Returns the view name and its HTML for the part of the address after '#'.
function page(h) {
  if (h.startsWith('t-')) {
    openThemeScope(h.slice(2));
    return ['theme', themeView(h.slice(2))];
  }
  if (h.startsWith('sheet-')) return ['shared', givenSheetView(h.slice(6))];
  if (h.startsWith('s-')) return ['shared', sharedSheetView(h)];
  if (Object.hasOwn(PAGES, h)) return PAGES[h]();
  filters.grade = filters.org = filters.sys = filters.pt = '';
  filters.left = filters.main = false;
  const html = homeView();
  return ['home', homeTop() + html];
}
export function route(keep) {
  if (!state.catalogReady || !canStudy()) {
    if (!isDeskOnly()) {
      showEntrance();
      return;
    }
    if (location.hash !== '#notes') {
      loadCatalog();
      return;
    }
    document.body.classList.remove('gate15');
  }
  if (needsMath() && !window.katex && !mathRequest) {
    const epoch = state.accessEpoch,
      hash = location.hash;
    loadMath().then((ok) => {
      if (
        ok &&
        epoch === state.accessEpoch &&
        hash === location.hash &&
        canStudy() &&
        !$('#dlg.on') &&
        !$('#pad.on')
      )
        route(true);
    });
  }
  let h = '';
  try {
    h = decodeURIComponent(location.hash.slice(1));
  } catch {
    history.replaceState(null, '', '#home');
  }
  if (!keep) state.shownCount = 20;
  let v, html;
  if (
    online &&
    isLoggedIn() &&
    (h.startsWith('sheet-') ||
      ['set', 'set-my', 'set-inbox', 'notes', 'tasks', 'students', 'rooms', 'stats', 'login'].includes(h)) &&
    (!state.booted || !state.roomsLoaded || state.historyPending)
  ) {
    v = h.startsWith('sheet-') ? 'shared' : h.startsWith('set') ? 'set' : h;
    if (!state.booted && !state.booting && !state.historyFailed) boot();
    html =
      '<div class="empty" role="status">' +
      (state.bootError || state.historyFailed
        ? esc(state.bootError || '학습 기록을 불러오지 못했어요.') +
          ' <button class="btn g" type="button" id="retryBoot11">다시 시도</button>'
        : '계정과 학습 기록을 불러오는 중…') +
      '</div>';
  } else if (/^p-\d+$/.test(h) && state.problems[+h.slice(2)]) {
    if (state.view === 'entry') {
      state.view = 'home';
      $('#main').innerHTML = homeTop() + homeView();
      $('.book').classList.add('wide');
    }
    openProblem(+h.slice(2));
    return;
  } else [v, html] = page(h);
  updateAccountBar();
  const y = scrollY;
  $('#main').innerHTML = (v === 'home' || v === 'report' ? syncPanel() : '') + html;
  state.view = v;
  document
    .querySelectorAll('#nav a')
    .forEach((a) => a.classList.toggle('on', a.dataset.v === (v === 'shared' ? 'set' : v)));
  $('.book').classList.toggle('wide', !['all', 'theme', 'wrong'].includes(v));
  $('#toc').classList.remove('on');
  if (state.catalogReady && !$('.book').classList.contains('wide'))
    renderToc(h.startsWith('t-') ? h.slice(2) : null);
  scrollTo(0, keep ? y : 0);
  if (v === 'students' && state.roomsLoaded && state.booted) paintRoster();
  if (v === 'notes' && state.notes) {
    if (state.isTeacher) {
      thumbObserver?.disconnect();
      if ($('#students19')) $('#students19').scrollTop = desk.top;
    } else paintThumbs();
  }
  if (v === 'all' && !store.get('usesAll21', false)) store.set('usesAll21', true);
  scheduleWarm();
  if (online && document.querySelector('main .gbtn')) setTimeout(renderLoginButtons, 0);
}
function refreshProgress() {
  const t = state.themeByCode[location.hash.slice(3)],
    el = document.querySelector('.prog');
  if (!t || !el) return;
  const s = progressOf(themeIds(t.all, t.c));
  el.innerHTML =
    '이 테마 <b>' +
    s.d +
    '</b> / ' +
    themeIds(t.all, t.c).length +
    '문항 풂' +
    (s.d ? ' · 정답률 <b>' + Math.round((s.o / s.d) * 100) + '%</b>' : '');
}
export function redrawProblem(i) {
  refreshProgress();
  document.querySelectorAll(`.pb[data-i="${i}"]`).forEach((el) => {
    const k = el.querySelector('.no').textContent,
      d = document.createElement('div');
    d.innerHTML = problemCard(i, k, { rec: !!el.querySelector('.rec') });
    el.replaceWith(d.firstElementChild);
  });
  updateCounts();
}
let searchTimer;

export function initRouter() {
  document.addEventListener('change', (e) => {
    if (e.target.id === 'f-main') {
      filterChanged();
      filters.main = e.target.checked;
      route();
    } else if (e.target.id === 'f-left') {
      filterChanged();
      filters.left = e.target.checked;
      route();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if ($('#dlg').classList.contains('on')) closeDialog();
      else if ($('#pad').classList.contains('on')) closePad();
    }
    if (e.key === 'Enter' && e.target.id?.startsWith('in-'))
      gradeProblem(+e.target.id.slice(3), e.target.value);
  });
  $('#q').addEventListener('input', () => {
    clearTimeout(searchTimer);
    clearTimeout(warmTimer);
    searchTimer = setTimeout(() => {
      if (location.hash !== '#all') location.hash = 'all';
      else route();
    }, 250);
  });
  addEventListener('hashchange', () => {
    state.padRequest++;
    clearTimeout(searchTimer);
    if ($('#dlg.on')) {
      closeDialog();
      if ($('#dlg.on')) {
        if (state.view === 'notes') history.replaceState(null, '', '#notes');
        return;
      }
    }
    route();
  });
}
