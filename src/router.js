import { canStudy, showEntrance } from './access.js';
import { boot } from './boot.js';
import { isDeskOnly, loadCatalog } from './catalog.js';
import { classesView, roomPanel, studentsView } from './classes.js';
import { openCoaching, retryProblem } from './coaching.js';
import { online } from './config.js';
import { homeView, renderToc } from './contents.js';
import { openThemeScope, themeIds } from './curriculum.js';
import { $, esc, toast } from './dom.js';
import { filters } from './filters.js';
import { homeTop } from './home.js';
import { loadMath, mathRequest, needsMath } from './math.js';
import { updateAccountBar } from './nav.js';
import { paintThumbs, thumbObserver } from './note-images.js';
import { notesView, openNote, refreshNotes } from './notes.js';
import { closePad, openPad } from './pad.js';
import { closeDialog, openProblem } from './problem-dialog.js';
import { allView, themeView, wrongView } from './problem-lists.js';
import { gradeProblem, problemCard, progressOf } from './problems.js';
import { similarProblems } from './similar-problems.js';
import { saveRecords, updateCounts } from './records.js';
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
import { handleTaskClick, tasksView } from './tasks.js';
import { desk } from './teacher-desk.js';
import { gradeVariant, variantsView } from './variants.js';
import { decodeSheet, givenSheetView, sharedSheetView, worksheetView } from './worksheets.js';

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
  let v = 'home',
    html;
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
  } else if (h.startsWith('t-')) {
    v = 'theme';
    openThemeScope(h.slice(2));
    html = themeView(h.slice(2));
  } else if (h === 'all') {
    v = 'all';
    html = allView();
  } else if (h === 'wrong') {
    v = 'wrong';
    html = wrongView();
  } else if (['set', 'set-inbox', 'set-my'].includes(h)) {
    v = 'set';
    html = worksheetView();
  } else if (h.startsWith('sheet-')) {
    v = 'shared';
    html = givenSheetView(h.slice(6));
  } else if (h.startsWith('s-')) {
    v = 'shared';
    html = sharedSheetView(h);
  } else if (h === 'notes') {
    v = 'notes';
    html = notesView();
  } else if (h === 'tasks') {
    v = 'tasks';
    html = tasksView();
  } else if (h === 'students') {
    v = 'students';
    html = studentsView();
  } else if (h === 'login') {
    v = 'login';
    html = !online
      ? '<p>학생용 주소에서 로그인하세요.</p>'
      : isLoggedIn()
        ? '<h1>로그인 완료</h1>' + roomPanel() + '<a href="#home">목차로 이동</a>'
        : studentForm();
  } else if (h === 'rooms') {
    v = 'rooms';
    html = classesView();
  } else if (h === 'stats') {
    v = 'stats';
    html = statsView();
  } else if (h === 'report') {
    v = 'report';
    html = reportView() + backupPanel();
  } else if (h === 'v28') {
    v = 'v28';
    html = variantsView();
  } else if (/^p-\d+$/.test(h) && state.problems[+h.slice(2)]) {
    if (state.view === 'entry') {
      state.view = 'home';
      $('#main').innerHTML = homeTop() + homeView();
      $('.book').classList.add('wide');
    }
    openProblem(+h.slice(2));
    return;
  } else {
    filters.grade = filters.org = filters.sys = filters.pt = '';
    filters.left = filters.main = false;
    html = homeView();
    html = homeTop() + html;
  }
  updateAccountBar();
  const y = scrollY;
  $('#main').innerHTML = (v === 'home' || v === 'report' ? syncPanel() : '') + html;
  state.view = v;
  document
    .querySelectorAll('#nav a')
    .forEach((a) => a.classList.toggle('on', a.dataset.v === (v === 'shared' ? 'set' : v)));
  $('.book').classList.toggle(
    'wide',
    [
      'set',
      'shared',
      'home',
      'notes',
      'tasks',
      'stats',
      'rooms',
      'students',
      'login',
      'report',
      'v28',
    ].includes(v),
  );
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
  document.addEventListener('click', (e) => {
    const t = e.target.closest(
      '[data-vpick],[data-vchk],#hsave,#hedit,[data-tadd],#tsave,[data-tdel],[data-tset],#lrefresh,#topset,#weakset,[data-sopen],[data-gn],[data-resume10],[data-hist10],[data-cmp10],[data-gre],#grefresh,[data-pad],[data-pick],[data-chk],[data-reset],[data-x],[data-s],[data-open],[data-mv],[data-f],#more,#clrs,#clrw,#recset,#takeset,#dlgx,#opentoc,#closetoc',
    );
    if (!t) {
      if (e.target.id === 'dlg' || e.target.closest('#dlg a[href^="#t-"]')) closeDialog();
      return;
    }
    if (t.dataset.vpick) {
      gradeVariant(t.dataset.vpick, t.dataset.v);
    } else if (t.dataset.vchk) {
      gradeVariant(t.dataset.vchk, $('#vin-' + t.dataset.vchk).value);
    } else if (handleTaskClick(t, e)) {
    } else if (t.dataset.gn) {
      openNote(+t.dataset.gn);
    } else if (t.dataset.hist10) openCoaching(+t.dataset.hist10);
    else if (t.dataset.cmp10) openCoaching(+t.dataset.cmp10, true);
    else if (t.dataset.resume10) retryProblem(state.notes[+t.dataset.resume10], false);
    else if (t.dataset.gre) retryProblem(state.notes[+t.dataset.gre], true);
    else if (t.id === 'grefresh') refreshNotes();
    else if (t.dataset.pad) {
      closeDialog();
      openPad(+t.dataset.pad);
    } else if (t.dataset.pick) {
      gradeProblem(+t.dataset.pick, t.dataset.v);
    } else if (t.dataset.chk) {
      const i = +t.dataset.chk;
      gradeProblem(i, $('#in-' + i).value);
    } else if (t.dataset.reset) {
      delete state.attempts[+t.dataset.reset];
      saveRecords();
      redrawProblem(+t.dataset.reset);
    } else if (t.dataset.x) {
      const i = +t.dataset.x;
      state.wrong.has(i) ? state.wrong.delete(i) : state.wrong.add(i);
      saveRecords();
      redrawProblem(i);
      toast(state.wrong.has(i) ? '오답노트에 넣었어요' : '오답노트에서 뺐어요');
      if (state.view === 'wrong') route(true);
    } else if (t.dataset.s) {
      const i = +t.dataset.s,
        k = state.worksheet.indexOf(i);
      k < 0 ? state.worksheet.push(i) : state.worksheet.splice(k, 1);
      saveRecords();
      redrawProblem(i);
      toast(k < 0 ? '학습지에 담았어요' : '학습지에서 뺐어요');
      if (state.view === 'set') route(true);
    } else if (t.dataset.open) {
      e.preventDefault();
      openProblem(+t.dataset.open);
    } else if (t.dataset.f) {
      if (state.view === 'all' || state.view === 'theme' || state.view === 'home') filterChanged();
      filters[t.dataset.f] = t.dataset.v;
      if (state.view === 'home' && ['exam', 'subj'].includes(t.dataset.f)) {
        filters.grade = filters.org = filters.sys = filters.pt = '';
        filters.main = filters.left = false;
      }
      if (t.dataset.f === 'gg') filters.stu = '';
      if (t.dataset.f === 'stu' || t.dataset.f === 'gg') {
        route(true);
        if (t.dataset.f === 'stu') document.querySelector('.detail')?.scrollIntoView({ block: 'start' });
      } else {
        state.shownCount = 20;
        route(true);
      }
    } else if (t.dataset.mv) {
      const [k, d] = t.dataset.mv.split(':').map(Number),
        j = k + d;
      if (j >= 0 && j < state.worksheet.length) {
        [state.worksheet[k], state.worksheet[j]] = [state.worksheet[j], state.worksheet[k]];
        saveRecords();
        route(true);
      }
    } else if (t.id === 'more') {
      state.shownCount += 20;
      route(true);
    } else if (t.id === 'clrs') {
      if (!confirm('내가 담은 문항을 비울까요? 배부한 학습지와 받은 학습지는 남습니다.')) return;
      state.worksheet = [];
      saveRecords();
      route();
    } else if (t.id === 'clrw') {
      if (t.dataset.ok) {
        state.wrong.clear();
        saveRecords();
        route();
      } else {
        t.dataset.ok = 1;
        t.textContent = '한 번 더 누르면 비워져요';
      }
    } else if (t.id === 'recset') {
      const s = new Set();
      [...state.wrong].forEach((i) =>
        similarProblems(i, 3).forEach((j) => {
          if (!state.wrong.has(j)) s.add(j);
        }),
      );
      state.worksheet = [...s];
      saveRecords();
      location.hash = 'set-my';
    } else if (t.id === 'takeset') {
      state.worksheet = [...new Set([...state.worksheet, ...decodeSheet(location.hash.slice(1))])];
      saveRecords();
      location.hash = 'set-my';
    } else if (t.id === 'dlgx') {
      closeDialog();
      $('#dlg').style.zIndex = '';
    } else if (t.id === 'opentoc') {
      if (state.catalogReady) {
        if ($('.book').classList.contains('wide')) renderToc(null);
        $('#toc').classList.add('on');
      } else location.hash = 'home';
    } else if (t.id === 'closetoc') $('#toc').classList.remove('on');
  });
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
