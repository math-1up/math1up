import { canStudy, lock, showEntrance } from './access.js';
import { callServer } from './api.js';
import { requestStart } from './bank-cache.js';
import { boot } from './boot.js';
import { roomSignature } from './classes.js';
import { indexCurriculum, YEARS } from './curriculum.js';
import { updateCounts } from './records.js';
import { route } from './router.js';
import { state } from './state.js';
import { studentInfo, studyProfile } from './student-info.js';
import { pendingChanges, scheduleSync, syncRecords } from './study-sync.js';

export async function unpackCatalog(j) {
  if (j.data) return j.data;
  if (!j.zip || typeof DecompressionStream !== 'function') return null;
  try {
    const b = atob(j.zip),
      bytes = new Uint8Array(b.length);
    for (let k = 0; k < b.length; k++) bytes[k] = b.charCodeAt(k);
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const d = await new Response(stream).json();
    return d?.themes?.length && d?.probs?.length ? d : null;
  } catch {
    return null;
  }
}
export function isDeskOnly() {
  return (
    !state.catalogReady &&
    canStudy() &&
    state.isTeacher &&
    state.booted &&
    !state.historyPending &&
    Array.isArray(state.notes)
  );
}
async function fetchCatalog() {
  if (isDeskOnly() && typeof DecompressionStream === 'function') {
    const epoch = state.accessEpoch;
    const j = await requestStart({ act: 'start16', zip: true, stu: studentInfo() });
    if (epoch !== state.accessEpoch || !canStudy()) throw Error('session');
    if (
      !j.allowed ||
      j.teacher !== state.isTeacher ||
      j.admin !== state.isAdmin ||
      !j.rooms ||
      roomSignature(j.rooms) !== roomSignature(state.rooms)
    ) {
      lock();
      state.roomsLoaded = false;
      state.isTeacher = state.isAdmin = false;
      state.rooms = [];
      boot();
      showEntrance();
      throw Error('changed');
    }
    const data = await unpackCatalog(j);
    if (data) return { data };
    if (epoch !== state.accessEpoch || !canStudy()) throw Error('session');
  }
  return callServer({ act: 'catalog15' });
}
export function loadCatalog(immediate) {
  if (!canStudy()) {
    showEntrance();
    return;
  }
  if (state.catalogRequest || state.catalogReady) return;
  state.catalogFailed = false;
  showEntrance();
  const epoch = state.accessEpoch;
  return (state.catalogRequest = (immediate ? Promise.resolve({ data: immediate }) : fetchCatalog())
    .then(({ data: d }) => {
      if (epoch !== state.accessEpoch || !canStudy()) return;
      if (!d?.themes?.length || !d?.probs?.length) throw Error('catalog');
      state.problems = d.probs;
      state.themes = d.themes;
      for (const p of state.problems) {
        p.grade ??= p.s.startsWith('고') ? p.s.slice(0, 2) : '고3';
        p.org ??= p.s.startsWith('고') ? '일반모의고사' : '평가원';
      }
      YEARS.splice(
        0,
        YEARS.length,
        ...Array.from(new Set(state.problems.map((p) => p.y))).sort((a, b) => a - b),
      );
      document.documentElement.style.setProperty('--year-count', YEARS.length);
      state.themes.forEach((t) => {
        t.main = [];
        t.all = [];
        state.themeByCode[t.c] = t;
      });
      indexCurriculum();
      state.problems.forEach((p, i) =>
        p.th.forEach((c, k) => {
          if (!state.themeByCode[c]) return;
          state.themeByCode[c].all.push(i);
          if (!k) state.themeByCode[c].main.push(i);
        }),
      );
      state.wrong = new Set([...state.wrong].filter((i) => i < state.problems.length));
      updateCounts();
      state.catalogReady = true;
      document.body.classList.remove('gate15');
      route();
      if (state.syncReady && !state.isTeacher) {
        if (studyProfile(studentInfo()) && !Object.keys(pendingChanges).length)
          scheduleSync(300 + Math.random() * 1700);
        else syncRecords();
      }
    })
    .catch(() => {
      if (epoch === state.accessEpoch) {
        state.catalogReady = false;
        state.catalogFailed = true;
        showEntrance();
      }
    })
    .finally(() => {
      if (epoch === state.accessEpoch) state.catalogRequest = null;
    }));
}
