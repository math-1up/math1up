import { canStudy } from './access.js';
import { fetchStrips, recoverStrip, scanBank } from './bank-cache.js';
import { allIds, courseScope } from './curriculum.js';
import { $ } from './dom.js';
import { filterProblems, filters } from './filters.js';
import { state } from './state.js';
import { store } from './store.js';

// One blob URL per mounted strip. Closing the last card releases it.
const blobs = new Map();
const mountedBlobs = new WeakMap();
function mountBlob(el, url) {
  try {
    const id = el.dataset.u;
    let ref = blobs.get(id);
    if (!ref) {
      const bytes = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (x) => x.charCodeAt(0));
      ref = { url: URL.createObjectURL(new Blob([bytes], { type: 'image/webp' })), n: 0 };
      blobs.set(id, ref);
    }
    ref.n++;
    mountedBlobs.set(el, ref);
    return ref.url;
  } catch {
    return url;
  }
}
function releaseBlob(el) {
  const ref = mountedBlobs.get(el);
  if (!ref) return;
  mountedBlobs.delete(el);
  if (--ref.n === 0 && blobs.get(el.dataset.u) === ref) {
    URL.revokeObjectURL(ref.url);
    blobs.delete(el.dataset.u);
  }
}
export function clearVault() {
  state.vault = null;
  for (const ref of blobs.values()) URL.revokeObjectURL(ref.url);
  blobs.clear();
}
export const stripCache = new Map();
export const stripQueue = new Map();
export const stripFlights = new Set();
let cachedLength = 0;
let pumpTimer = 0;
export let warmTimer = 0;
let pumpAfter = 0;
export function clearStrips() {
  clearTimeout(pumpTimer);
  clearTimeout(warmTimer);
  pumpAfter = 0;
  stripCache.clear();
  cachedLength = 0;
  for (const item of stripQueue.values()) item.resolve(null);
  stripQueue.clear();
  for (const flight of stripFlights) flight.abort();
  stripFlights.clear();
}
export function cacheStrip(id, url) {
  // Keep a small LRU bounded by encoded length even for large strips.
  while (stripCache.size && (stripCache.size >= 40 || cachedLength + url.length > 8000000)) {
    const first = stripCache.keys().next().value;
    cachedLength -= stripCache.get(first).length;
    stripCache.delete(first);
  }
  stripCache.set(id, url);
  cachedLength += url.length;
}
function schedulePump() {
  clearTimeout(pumpTimer);
  pumpTimer = setTimeout(pumpStrips, Math.max(16, pumpAfter - Date.now()));
}
export function filterChanged() {
  pumpAfter = Date.now() + 270;
  clearTimeout(warmTimer);
  schedulePump();
}
function isNeeded(v) {
  return v.direct || [...v.targets].some((el) => el.isConnected) || (v.warm && state.view === 'home');
}
async function pumpStrips() {
  if (!canStudy()) return;
  const pending = [];
  for (const [id, v] of stripQueue) {
    if (v.flight || v.reading) continue;
    if (!isNeeded(v)) {
      stripQueue.delete(id);
      v.resolve(null);
      continue;
    }
    pending.push([id, v]);
  }
  if (!pending.length) return;
  if (Date.now() < pumpAfter && !pending.some(([, v]) => v.direct)) return schedulePump();
  // A disconnected list must never occupy both download slots while a new list waits.
  if (stripFlights.size >= 2) {
    const stale = [...stripFlights].find((f) => !f.jobs.some(([, v]) => isNeeded(v)));
    if (!stale) return;
    stripFlights.delete(stale);
    stale.abort();
    for (const [id, v] of stale.jobs)
      if (stripQueue.get(id) === v) {
        stripQueue.delete(id);
        v.resolve(null);
      }
  }
  const priority = ([, v]) => (v.direct ? 0 : v.targets.size ? 1 : 2);
  // The server reads one Drive file for every 12 consecutive strips on a cache miss.
  // Keep strips from the same file together, with at most two files per flight.
  const packs = new Set(),
    jobs = [];
  for (const job of pending.sort((a, b) => priority(a) - priority(b))) {
    const pack = Math.floor(job[0] / 12);
    if (packs.size >= 2 && !packs.has(pack)) continue;
    packs.add(pack);
    jobs.push(job);
    if (jobs.length === 4) break;
  }
  const flight = new AbortController(),
    epoch = state.accessEpoch;
  flight.jobs = jobs;
  stripFlights.add(flight);
  for (const [, v] of jobs) v.flight = flight;
  if (pending.length > jobs.length && stripFlights.size < 2) schedulePump();
  const slow = setTimeout(() => {
    scanBank();
    showStripProgress(flight, '문항을 받는 데 평소보다 오래 걸리고 있어요.');
  }, 4500);
  const cold25 = setTimeout(() => {
    scanBank();
    showStripProgress(flight, '서버에서 문항을 가져오고 있어요. 다른 문항을 먼저 풀어도 돼요.');
  }, 12000);
  let images = {};
  try {
    images = await fetchStrips(
      jobs.map(([g]) => g),
      flight.signal,
    );
  } catch {
    if (state.vault && epoch === state.accessEpoch && !flight.signal.aborted)
      await Promise.allSettled(jobs.map(([id, v]) => recoverStrip(id, v)));
  } finally {
    clearTimeout(slow);
    clearTimeout(cold25);
    stripFlights.delete(flight);
    for (const [g, v] of jobs) {
      if (epoch !== state.accessEpoch || stripQueue.get(g) !== v) continue;
      const url = images[g] && canStudy() ? 'data:image/webp;base64,' + images[g] : null;
      if (url) cacheStrip(g, url);
      v.resolve(url);
      stripQueue.delete(g);
    }
    if (epoch === state.accessEpoch && stripQueue.size) pumpStrips();
  }
}
export function showStripProgress(flight, text) {
  if (
    !canStudy() ||
    !stripFlights.has(flight) ||
    flight.signal.aborted ||
    !flight.jobs.some(([, v]) => isNeeded(v))
  )
    return false;
  for (const [id, item] of flight.jobs) {
    if (stripQueue.get(id) !== item) continue;
    for (const el of item.targets) {
      const msg = el.isConnected && el.querySelector('span.area');
      if (msg) msg.textContent = text;
    }
  }
  return true;
}
export function getStrip(g, el = null, warm = false) {
  if (!canStudy()) return Promise.resolve(null);
  if (stripCache.has(g)) {
    const url = stripCache.get(g);
    stripCache.delete(g);
    stripCache.set(g, url);
    return Promise.resolve(url);
  }
  let item = stripQueue.get(g);
  if (!item) {
    item = { targets: new Set() };
    item.promise = new Promise((resolve) => (item.resolve = resolve));
    stripQueue.set(g, item);
    if (state.vault) {
      item.reading = true;
      recoverStrip(g, item)
        .catch(() => {})
        .finally(() => {
          item.reading = false;
          if (stripQueue.get(g) === item) schedulePump();
        });
    }
  }
  if (el) item.targets.add(el);
  else if (warm) item.warm = true;
  else item.direct = true;
  if (!item.flight && !item.reading) schedulePump();
  return item.promise;
}
export async function showStrip(el) {
  stripObserver.unobserve(el);
  el.dataset.loading = '1';
  const epoch = state.accessEpoch,
    url = await getStrip(Number(el.dataset.u), el);
  if (epoch !== state.accessEpoch || !canStudy() || !el.isConnected) return;
  if (url) {
    el.textContent = '';
    el.style.backgroundImage = 'url("' + mountBlob(el, url) + '")';
  } else el.innerHTML = '<button type="button" class="btn g" data-again15>문항 다시 불러오기</button>';
}
export const stripObserver = new IntersectionObserver(
  (es) =>
    es.forEach((e) => {
      if (e.isIntersecting && e.target.isConnected && !e.target.dataset.loading) showStrip(e.target);
    }),
  { rootMargin: '550px' },
);
function trackStrips(node, on) {
  if (node.nodeType !== 1) return;
  const track = (el) => {
    if (!on) {
      stripObserver.unobserve(el);
      if (!el.isConnected) releaseBlob(el);
    } else if (el.isConnected && !el.dataset.loading) {
      if (stripCache.has(Number(el.dataset.u))) showStrip(el);
      else stripObserver.observe(el);
    }
  };
  if (node.matches('.sp[data-u]')) track(node);
  else if (node.childElementCount) node.querySelectorAll('.sp[data-u]').forEach(track);
}
const cardObserver = new MutationObserver((records) => {
  for (const r of records) {
    r.removedNodes.forEach((n) => trackStrips(n, false));
    r.addedNodes.forEach((n) => trackStrips(n, true));
  }
});
function warmHome() {
  clearTimeout(warmTimer);
  if (
    !canStudy() ||
    !state.catalogReady ||
    state.view !== 'home' ||
    document.hidden ||
    $('#q').value.trim() ||
    navigator.connection?.saveData ||
    $('#dlg.on') ||
    $('#pad.on')
  )
    return;
  for (const i of filterProblems(allIds).slice(0, 4)) getStrip(state.problems[i].im[0], null, true);
}
export function scheduleWarm() {
  clearTimeout(warmTimer);
  if (
    state.view === 'home' &&
    !filters.subj &&
    !filters.exam &&
    courseScope === 'now' &&
    store.get('usesAll21', false)
  )
    warmTimer = setTimeout(warmHome, 850);
}

export function initStrips() {
  document.addEventListener(
    'click',
    (e) => {
      if (e.target.matches('[data-again15]')) {
        const el = e.target.parentElement;
        el.textContent = '문항 불러오는 중…';
        showStrip(el);
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  cardObserver.observe(document.body, { childList: true, subtree: true });
  for (const ev of ['pointerover', 'focusin'])
    document.addEventListener(ev, (e) => {
      if (e.target.closest?.('a[href="#all"]') && state.view === 'home') {
        clearTimeout(warmTimer);
        warmTimer = setTimeout(warmHome, 90);
      }
    });
}
