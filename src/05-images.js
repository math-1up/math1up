// One blob URL per mounted strip. Closing the last card releases it.
const blobMap23 = new Map(),
  mounted23 = new WeakMap();
function mount23(el, url) {
  try {
    const id = el.dataset.u;
    let ref = blobMap23.get(id);
    if (!ref) {
      const bytes = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (x) => x.charCodeAt(0));
      ref = { url: URL.createObjectURL(new Blob([bytes], { type: 'image/webp' })), n: 0 };
      blobMap23.set(id, ref);
    }
    ref.n++;
    mounted23.set(el, ref);
    return ref.url;
  } catch {
    return url;
  }
}
function unmount23(el) {
  const ref = mounted23.get(el);
  if (!ref) return;
  mounted23.delete(el);
  if (--ref.n === 0 && blobMap23.get(el.dataset.u) === ref) {
    URL.revokeObjectURL(ref.url);
    blobMap23.delete(el.dataset.u);
  }
}
function clearBank23() {
  vault23 = null;
  for (const ref of blobMap23.values()) URL.revokeObjectURL(ref.url);
  blobMap23.clear();
}

const memory15 = new Map(),
  queue15 = new Map(),
  flights21 = new Set();
let bytes21 = 0,
  pumpTimer21 = 0,
  warmTimer21 = 0,
  after21 = 0;
function clearSprites15() {
  clearTimeout(pumpTimer21);
  clearTimeout(warmTimer21);
  after21 = 0;
  memory15.clear();
  bytes21 = 0;
  for (const item of queue15.values()) item.resolve(null);
  queue15.clear();
  for (const flight of flights21) flight.abort();
  flights21.clear();
}
function cache21(id, url) {
  // Keep a small LRU bounded by encoded length even for large strips.
  while (memory15.size && (memory15.size >= 40 || bytes21 + url.length > 8000000)) {
    const first = memory15.keys().next().value;
    bytes21 -= memory15.get(first).length;
    memory15.delete(first);
  }
  memory15.set(id, url);
  bytes21 += url.length;
}
function schedule21() {
  clearTimeout(pumpTimer21);
  pumpTimer21 = setTimeout(pump15, Math.max(16, after21 - Date.now()));
}
function changeFilter21() {
  after21 = Date.now() + 270;
  clearTimeout(warmTimer21);
  schedule21();
}
function needed21(v) {
  return v.direct || [...v.targets].some((el) => el.isConnected) || (v.warm && view === 'home');
}
async function pump15() {
  if (!can15()) return;
  const pending = [];
  for (const [id, v] of queue15) {
    if (v.flight || v.reading) continue;
    if (!needed21(v)) {
      queue15.delete(id);
      v.resolve(null);
      continue;
    }
    pending.push([id, v]);
  }
  if (!pending.length) return;
  if (Date.now() < after21 && !pending.some(([, v]) => v.direct)) return schedule21();
  // A disconnected list must never occupy both download slots while a new list waits.
  if (flights21.size >= 2) {
    const stale = [...flights21].find((f) => !f.jobs.some(([, v]) => needed21(v)));
    if (!stale) return;
    flights21.delete(stale);
    stale.abort();
    for (const [id, v] of stale.jobs)
      if (queue15.get(id) === v) {
        queue15.delete(id);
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
    epoch = epoch15;
  flight.jobs = jobs;
  flights21.add(flight);
  for (const [, v] of jobs) v.flight = flight;
  if (pending.length > jobs.length && flights21.size < 2) schedule21();
  const slow = setTimeout(() => {
    scan24();
    progress22(flight, '문항을 받는 데 평소보다 오래 걸리고 있어요.');
  }, 4500);
  const cold25 = setTimeout(() => {
    scan24();
    progress22(flight, '서버에서 문항을 가져오고 있어요. 다른 문항을 먼저 풀어도 돼요.');
  }, 12000);
  let images = {};
  try {
    images = await strips23(
      jobs.map(([g]) => g),
      flight.signal,
    );
  } catch {
    if (vault23 && epoch === epoch15 && !flight.signal.aborted)
      await Promise.allSettled(jobs.map(([id, v]) => recover24(id, v)));
  } finally {
    clearTimeout(slow);
    clearTimeout(cold25);
    flights21.delete(flight);
    for (const [g, v] of jobs) {
      if (epoch !== epoch15 || queue15.get(g) !== v) continue;
      const url = images[g] && can15() ? 'data:image/webp;base64,' + images[g] : null;
      if (url) cache21(g, url);
      v.resolve(url);
      queue15.delete(g);
    }
    if (epoch === epoch15 && queue15.size) pump15();
  }
}
function progress22(flight, text) {
  if (
    !can15() ||
    !flights21.has(flight) ||
    flight.signal.aborted ||
    !flight.jobs.some(([, v]) => needed21(v))
  )
    return false;
  for (const [id, item] of flight.jobs) {
    if (queue15.get(id) !== item) continue;
    for (const el of item.targets) {
      const msg = el.isConnected && el.querySelector('span.area');
      if (msg) msg.textContent = text;
    }
  }
  return true;
}
function getSprite15(g, el = null, warm = false) {
  if (!can15()) return Promise.resolve(null);
  if (memory15.has(g)) {
    const url = memory15.get(g);
    memory15.delete(g);
    memory15.set(g, url);
    return Promise.resolve(url);
  }
  let item = queue15.get(g);
  if (!item) {
    item = { targets: new Set() };
    item.promise = new Promise((resolve) => (item.resolve = resolve));
    queue15.set(g, item);
    if (vault23) {
      item.reading = true;
      recover24(g, item)
        .catch(() => {})
        .finally(() => {
          item.reading = false;
          if (queue15.get(g) === item) schedule21();
        });
    }
  }
  if (el) item.targets.add(el);
  else if (warm) item.warm = true;
  else item.direct = true;
  if (!item.flight && !item.reading) schedule21();
  return item.promise;
}
async function show15(el) {
  io.unobserve(el);
  el.dataset.loading = '1';
  const epoch = epoch15,
    url = await getSprite15(Number(el.dataset.u), el);
  if (epoch !== epoch15 || !can15() || !el.isConnected) return;
  if (url) {
    el.textContent = '';
    el.style.backgroundImage = 'url("' + mount23(el, url) + '")';
  } else el.innerHTML = '<button type="button" class="btn g" data-again15>문항 다시 불러오기</button>';
}
document.addEventListener(
  'click',
  (e) => {
    if (e.target.matches('[data-again15]')) {
      const el = e.target.parentElement;
      el.textContent = '문항 불러오는 중…';
      show15(el);
      e.stopImmediatePropagation();
    }
  },
  true,
);
const io = new IntersectionObserver(
  (es) =>
    es.forEach((e) => {
      if (e.isIntersecting && e.target.isConnected && !e.target.dataset.loading) show15(e.target);
    }),
  { rootMargin: '550px' },
);
function track21(node, on) {
  if (node.nodeType !== 1) return;
  const track = (el) => {
    if (!on) {
      io.unobserve(el);
      if (!el.isConnected) unmount23(el);
    } else if (el.isConnected && !el.dataset.loading) {
      if (memory15.has(Number(el.dataset.u))) show15(el);
      else io.observe(el);
    }
  };
  if (node.matches('.sp[data-u]')) track(node);
  else if (node.childElementCount) node.querySelectorAll('.sp[data-u]').forEach(track);
}
const mo = new MutationObserver((records) => {
  for (const r of records) {
    r.removedNodes.forEach((n) => track21(n, false));
    r.addedNodes.forEach((n) => track21(n, true));
  }
});
mo.observe(document.body, { childList: true, subtree: true });
function warmAll21() {
  clearTimeout(warmTimer21);
  if (
    !can15() ||
    !ready11 ||
    view !== 'home' ||
    document.hidden ||
    $('#q').value.trim() ||
    navigator.connection?.saveData ||
    $('#dlg.on') ||
    $('#pad.on')
  )
    return;
  for (const i of filt(home20).slice(0, 4)) getSprite15(P[i].im[0], null, true);
}
function idleAll21() {
  clearTimeout(warmTimer21);
  if (view === 'home' && !F.subj && !F.exam && scope20 === 'now' && store.get('usesAll21', false))
    warmTimer21 = setTimeout(warmAll21, 850);
}
for (const ev of ['pointerover', 'focusin'])
  document.addEventListener(ev, (e) => {
    if (e.target.closest?.('a[href="#all"]') && view === 'home') {
      clearTimeout(warmTimer21);
      warmTimer21 = setTimeout(warmAll21, 90);
    }
  });
