import { canStudy, lock, showEntrance } from './access.js';
import { receiveAlerts } from './alerts.js';
import { callServer } from './api.js';
import { requestStart } from './bank-cache.js';
import { isDeskOnly, loadCatalog, unpackCatalog } from './catalog.js';
import { applyRooms, fillPadRooms } from './classes.js';
import { online } from './config.js';
import { $ } from './dom.js';
import { homeExtras } from './home.js';
import { loadMath, needsMath } from './math.js';
import { updateAccountBar, updateNav } from './nav.js';
import { normalizeNotes } from './note-status.js';
import { refreshNotes } from './notes.js';
import { route } from './router.js';
import { isLoggedIn, renderLoginButtons } from './session.js';
import { state } from './state.js';
import { store } from './store.js';
import { studentInfo } from './student-info.js';
import { setSyncStatus, syncRecords } from './study-sync.js';

export function boot() {
  if (!online || !isLoggedIn()) return;
  const session = state.session;
  if (state.booting?.session === session) return state.booting.promise;
  state.booted = false;
  state.bootError = '';
  updateAccountBar();
  if (needsMath())
    loadMath().then((ok) => {
      if (
        ok &&
        state.catalogReady &&
        canStudy() &&
        needsMath() &&
        state.view === 'home' &&
        !$('#dlg.on') &&
        !$('#pad.on')
      )
        route(true);
    });
  const job = (state.booting = { session });
  job.promise = (async () => {
    try {
      let j;
      if (
        !state.catalogReady &&
        location.hash === '#notes' &&
        (state.session.id17 || !state.session.remember17) &&
        store.get('staff21', false) === true
      ) {
        j = await callServer({ act: 'boot', stu: studentInfo() });
        j.withBoot18 = true;
      } else if (!state.catalogReady) {
        try {
          j = await requestStart({
            act: 'start16',
            withBoot18: /^#(notes|rooms|students|set(?:-my|-inbox)?|sheet-.+|tasks|stats|report)$/.test(
              location.hash,
            ),
            stu: studentInfo(),
            zip: typeof DecompressionStream === 'function',
          });
        } catch (e) {
          if (!['unknown_act', 'server'].includes(e?.code) && !(e instanceof TypeError)) throw e;
        }
        if (session !== state.session || state.booting !== job) return;
        if (j?.allowed === true) {
          const d = await unpackCatalog(j);
          if (session !== state.session || state.booting !== job || !isLoggedIn()) return;
          if (d) {
            state.allowed = true;
            state.isTeacher = j.teacher;
            applyRooms(j);
            state.accessCheckedAt = Date.now();
            state.historyPending = true;
            state.historyFailed = false;
            state.booted = true;
            state.syncReady = true;
            await loadCatalog(d);
            if (session !== state.session || !canStudy() || state.booting !== job) return;
            job.fast = state.catalogReady;
          }
        }
      }
      if (j?.allowed !== false && !j?.withBoot18) j = await callServer({ act: 'boot', stu: studentInfo() });
      if (session !== state.session || state.booting !== job) return;
      state.historyPending = false;
      state.historyFailed = false;
      if (typeof j.allowed !== 'boolean') throw Error('version');
      if (!j.allowed && (state.catalogReady || state.allowed)) lock();
      state.allowed = j.allowed;
      state.accessCheckedAt = Date.now();
      const rows = normalizeNotes(j.rows || []),
        mine = new Map(j.mine || []);
      state.isTeacher = j.teacher;
      applyRooms(j);
      if (store.get('staff21', false) !== !!(j.allowed && j.teacher))
        store.set('staff21', !!(j.allowed && j.teacher));
      state.answerLog = null;
      state.notes = rows;
      state.notesLoadedAt = Date.now();
      state.notesFailed = false;
      state.notesRequest = null;
      state.previousNotes = null;
      state.tasksRevision = j.rev17 || '';
      state.tasks = j.tasks || [];
      state.serverAnswers = mine;
      state.sharedSolutions = j.shared || [];

      state.syncReady = state.allowed;
      updateNav();
      if ($('#pad').classList.contains('on')) fillPadRooms();
      if (j.allowed) receiveAlerts(j);
    } catch (e) {
      if (session !== state.session) return;
      if (
        state.catalogReady &&
        state.historyPending &&
        canStudy() &&
        !['login', 'approval_required', 'session'].includes(e?.code)
      ) {
        state.historyFailed = true;
        return;
      }
      lock();
      state.roomsLoaded = false;
      state.isTeacher = state.isAdmin = false;
      state.rooms = [];
      state.bootError =
        e?.code === 'login'
          ? '로그인 시간이 만료됐어요. 다시 로그인해 주세요.'
          : '서버에 연결하지 못했어요. 연결을 확인해 주세요.';
      if (e?.code === 'login') {
        state.session = null;
        sessionStorage.removeItem('gb.gt');
        state.roomsLoaded = false;
        state.isAdmin = false;
        state.isTeacher = false;
        state.rooms = [];
        state.notes = null;
        state.tasks = [];
        state.answerLog = null;
        state.roster = null;
        state.sharedSolutions = [];

        renderLoginButtons();
      }
      setSyncStatus(state.bootError);
    } finally {
      if (state.booting === job) {
        state.booting = null;
        state.booted = true;
        updateAccountBar();
        if (!state.catalogReady) {
          if (isDeskOnly() && location.hash === '#notes') route(true);
          else if (canStudy()) loadCatalog();
          else showEntrance();
        } else if (job.fast && state.view === 'home' && $('#history16')) {
          $('#history16').innerHTML = homeExtras();
        } else if (
          state.catalogReady &&
          [
            'entry',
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
          ].includes(state.view)
        )
          route(true);
        if (
          !job.fast &&
          state.catalogReady &&
          state.syncReady &&
          !state.isTeacher &&
          session === state.session
        )
          syncRecords();
      }
    }
  })();
  return job.promise;
}

export function initBoot() {
  addEventListener('online', () => {
    if (!state.catalogReady && !isDeskOnly()) {
      if (isLoggedIn()) boot();
      return;
    }
    if (!isLoggedIn()) return;
    if (state.bootError) boot();
    else if (state.view === 'notes' && state.notesFailed) refreshNotes();
  });
  document.addEventListener('click', (e) => {
    if (e.target.id === 'retryData11') loadCatalog();
    if (e.target.id === 'retryBoot11') boot();
    if (e.target.id === 'retryNotes11') refreshNotes();
  });
}
