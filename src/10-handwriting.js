/* ---------- 풀이노트 (tablet handwriting) ---------- */
const COLS = ['#111111', '#1f4fd6', '#d9381e'],
  NW = 1000;
let N = {
  i: -1,
  strokes: [],
  H: 0,
  img: null,
  ih: 0,
  col: 0,
  w: 2.2,
  tool: 'pen',
  cur: null,
  pen: false,
  dirty: false,
};
let DB = null,
  USER = null,
  UID = null,
  OWNER = false,
  CANW = null;
const encS = (s) => {
  let px = 0,
    py = 0;
  return s.pts
    .map(([x, y]) => {
      const r = x - px + ',' + (y - py);
      px = x;
      py = y;
      return r;
    })
    .join(';');
};
const decS = (t) => {
  let x = 0,
    y = 0;
  return t
    ? t.split(';').map((q) => {
        const [a, b] = q.split(',').map(Number);
        x += a;
        y += b;
        return [x, y];
      })
    : [];
};
const pack = (st) => st.map((s) => ({ c: s.c, w: s.w, p: encS(s) }));
const unpack = (st) => (st || []).map((s) => ({ c: s.c | 0, w: +s.w || 2.2, pts: decS(String(s.p || '')) }));
async function loadSprite(i) {
  if (!can15() || !P[i]) return null;
  const [g, y, h] = P[i].im,
    url = await getSprite15(g);
  if (!url || !can15()) return null;
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res({ im, y, h });
    im.onerror = () => res(null);
    im.src = url;
  });
}
async function renderNote(cv, i, strokes, H, scale) {
  const sp = N.i === i && N.img ? N.img : await loadSprite(i);
  if (!sp) throw Error('image');
  const ih = sp ? Math.round((sp.h * 760) / 522) : 0;
  H = Math.max(H || 0, ih + 900);
  cv.width = Math.round(NW * scale);
  cv.height = Math.round(H * scale);
  const x = cv.getContext('2d');
  x.setTransform(scale, 0, 0, scale, 0, 0);
  x.fillStyle = '#fff';
  x.fillRect(0, 0, NW, H);
  if (sp) x.drawImage(sp.im, 0, sp.y, 522, sp.h, 0, 0, 760, ih);
  x.strokeStyle = '#e6e6e6';
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(0, ih + 8);
  x.lineTo(NW, ih + 8);
  x.stroke();
  strokes.forEach((s) => drawS(x, s));
  return cv;
}
function drawS(x, s) {
  const p = s.pts;
  if (!p.length) return;
  x.strokeStyle = COLS[s.c] || COLS[0];
  x.lineWidth = s.w;
  x.lineCap = "round";
  x.lineJoin = "round";
  x.beginPath();
  x.moveTo(p[0][0], p[0][1]);
  if (p.length === 1) x.lineTo(p[0][0] + 0.1, p[0][1]);
  for (let k = 1; k < p.length; k++) {
    const a = p[k - 1],
      b = p[k];
    x.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  // 마지막 점까지 이어야 획 끝이 잘리지 않는다 (점 2개짜리 '−'는 절반만 그려졌음)
  if (p.length > 1) x.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
  x.stroke();
}
const cv = $('#pc'),
  wrap = $('#pwrap'),
  map = $('#pmap');
try {
  cv.getContext('2d', { desynchronized: true });
} catch {
  cv.getContext('2d');
}
const V = { x: 0, y: 0, z: 1 };
let HIST = [],
  REDO = [],
  MAPC = null,
  RAF = 0;
const dpr = () => window.devicePixelRatio || 1;
const availW = () => Math.max(200, wrap.clientWidth - 70);
const K = () => Math.min(1.6, (availW() - 24) / NW) * V.z;
function bb(s) {
  if (s.bb) return s.bb;
  let a = 1e9,
    b = 1e9,
    c = -1e9,
    d = -1e9;
  for (const q of s.pts) {
    if (q[0] < a) a = q[0];
    if (q[1] < b) b = q[1];
    if (q[0] > c) c = q[0];
    if (q[1] > d) d = q[1];
  }
  const r = [a - s.w, b - s.w, c + s.w, d + s.w];
  if (s !== N.cur) s.bb = r;
  return r;
}
function clampV() {
  const k = K(),
    w = availW() / k,
    h = wrap.clientHeight / k;
  if (w >= NW + 24 / k) V.x = -(w - NW) / 2;
  else V.x = Math.min(Math.max(V.x, -12 / k), NW - w + 12 / k);
  // 종이 아래에 '종이 추가' 단추가 들어갈 자리를 남긴다
  V.y = Math.min(Math.max(V.y, -16 / k), Math.max(-16 / k, N.H - h + 96 / k));
}
const later = () => {
  if (!RAF)
    RAF = requestAnimationFrame(() => {
      RAF = 0;
      padDraw();
    });
};
function padDraw() {
  const W = wrap.clientWidth,
    Hh = wrap.clientHeight,
    d = dpr();
  if (!W || !Hh) return;
  if (cv.width !== Math.round(W * d) || cv.height !== Math.round(Hh * d)) {
    cv.width = Math.round(W * d);
    cv.height = Math.round(Hh * d);
  }
  clampV();
  const k = K(),
    x = cv.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, cv.width, cv.height);
  x.setTransform(d * k, 0, 0, d * k, -V.x * k * d, -V.y * k * d);
  x.save();
  x.shadowColor = 'rgba(0,0,0,.22)';
  x.shadowBlur = 6 * d;
  x.fillStyle = '#fff';
  x.fillRect(0, 0, NW, N.H);
  x.restore();
  if (N.img) x.drawImage(N.img.im, 0, N.img.y, 522, N.img.h, 0, 0, 760, N.ih);
  x.strokeStyle = '#e6e6e6';
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(0, N.ih + 8);
  x.lineTo(NW, N.ih + 8);
  x.stroke();
  const x0 = V.x,
    y0 = V.y,
    x1 = V.x + W / k,
    y1 = V.y + Hh / k;
  for (const s of N.strokes) {
    const b = bb(s);
    if (b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1) continue;
    drawS(x, s);
  }
  if (N.cur?.space) {
    const a = Math.min(N.cur.y0, N.cur.y1),
      b = Math.max(N.cur.y0, N.cur.y1),
      down = N.cur.y1 >= N.cur.y0;
    x.fillStyle = down ? 'rgba(31,79,214,.10)' : 'rgba(217,56,30,.12)';
    x.fillRect(0, a, NW, b - a);
    x.strokeStyle = down ? '#1f4fd6' : '#d9381e';
    x.lineWidth = 2 / k;
    x.setLineDash([8 / k, 6 / k]);
    x.beginPath();
    x.moveTo(0, a);
    x.lineTo(NW, a);
    x.moveTo(0, b);
    x.lineTo(NW, b);
    x.stroke();
    x.setLineDash([]);
    x.fillStyle = x.strokeStyle;
    x.font = `700 ${14 / k}px sans-serif`;
    x.fillText(down ? '↓ 이만큼 공간을 넣어요' : '↑ 빈 공간을 줄여요', 12 / k, b - 6 / k);
  }
  drawMap();
  $('#pzr').textContent = Math.round(V.z * 100) + '%';
  $('#pq').hidden = !(N.img && V.y > N.ih * 0.45);
  if ($('#pq').hidden) $('#pqv').hidden = true;
  tail30();
}
function buildMap() {
  const m = Math.min(map.clientWidth / NW, map.clientHeight / N.H),
    d = dpr(),
    c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(NW * m * d));
  c.height = Math.max(1, Math.round(N.H * m * d));
  const x = c.getContext('2d');
  x.setTransform(m * d, 0, 0, m * d, 0, 0);
  x.fillStyle = '#fff';
  x.fillRect(0, 0, NW, N.H);
  if (N.img) x.drawImage(N.img.im, 0, N.img.y, 522, N.img.h, 0, 0, 760, N.ih);
  N.strokes.forEach((s) => drawS(x, { ...s, w: Math.max(s.w, 1.4 / m) }));
  MAPC = { c, m };
}
function drawMap() {
  const W = map.clientWidth,
    Hh = map.clientHeight,
    d = dpr();
  if (!W || !Hh) return;
  if (!MAPC) buildMap();
  if (map.width !== Math.round(W * d) || map.height !== Math.round(Hh * d)) {
    map.width = Math.round(W * d);
    map.height = Math.round(Hh * d);
  }
  const x = map.getContext('2d'),
    m = MAPC.m,
    ox = (W - NW * m) / 2;
  x.setTransform(d, 0, 0, d, 0, 0);
  x.clearRect(0, 0, W, Hh);
  x.drawImage(MAPC.c, ox, 0, NW * m, N.H * m);
  const k = K();
  x.fillStyle = 'rgba(217,56,30,.12)';
  x.strokeStyle = '#d9381e';
  x.lineWidth = 1.5;
  const ry = Math.max(0, V.y * m),
    rh = Math.min(N.H * m, (wrap.clientHeight / k) * m);
  x.fillRect(ox, ry, NW * m, rh);
  x.strokeRect(ox + 0.75, ry + 0.75, NW * m - 1.5, rh - 1.5);
}
const changed = () => {
  MAPC = null;
  N.dirty = true;
  later();
  clearTimeout(N.tm);
  N.tm = setTimeout(saveDraft, 800);
};
function pushHist() {
  HIST.push({ s: N.strokes.slice(), H: N.H });
  if (HIST.length > 80) HIST.shift();
  REDO = [];
}
function undo() {
  if (!HIST.length) return toast('더 되돌릴 게 없어요');
  REDO.push({ s: N.strokes.slice(), H: N.H });
  const h = HIST.pop();
  N.strokes = h.s;
  N.H = h.H;
  changed();
}
function redo() {
  if (!REDO.length) return;
  HIST.push({ s: N.strokes.slice(), H: N.H });
  const h = REDO.pop();
  N.strokes = h.s;
  N.H = h.H;
  changed();
}
function zoomAt(cx, cy, z) {
  const r = cv.getBoundingClientRect(),
    k0 = K(),
    wx = (cx - r.left) / k0 + V.x,
    wy = (cy - r.top) / k0 + V.y;
  V.z = Math.min(4, Math.max(0.5, z));
  const k = K();
  V.x = wx - (cx - r.left) / k;
  V.y = wy - (cy - r.top) / k;
  later();
}
const draftKey = (i) => 'note.' + i;
function stuGet() {
  const s = store.get('stu', null) || {};
  if (!s.name) s.name = store.get('name', '');
  return s;
}
function stuFill() {
  const s = stuGet();
  $('#sg').value = s.g || '';
  $('#sc').value = s.c || '';
  $('#sn').value = s.n || '';
  $('#pname').value = s.name || GT?.name || '';
}
function stuRead() {
  const s = {
    g: $('#sg').value,
    c: $('#sc').value.replace(/\D/g, ''),
    n: $('#sn').value.replace(/\D/g, ''),
    name: $('#pname').value.trim(),
  };
  if (!GMODE || studyProfile(s)) {
    store.set('stu', s);
    store.set('name', s.name);
  }
  return s;
}
let openPaper18 = 0;
async function openPad(i, options = {}) {
  const request = ++openPaper18;
  const indicator = setTimeout(() => {
    if (request === openPaper18) toast('풀이 화면을 준비하고 있어요.');
  }, 450);
  const image = await loadSprite(i);
  clearTimeout(indicator);
  if (request !== openPaper18) return;
  if (!image || !can15()) return toast('문항을 불러오지 못했어요. 다시 시도해 주세요.');
  const d = options.fresh ? null : store.get(draftKey(i), null);
  N.i = i;
  N.strokes = d ? unpack(d.s) : [];
  N.img = image;
  N.ih = Math.round((image.h * 760) / 522);
  N.H = Math.max(d?.H || 0, N.ih + 1000);
  N.dirty = false;
  N.cur = null;
  HIST = [];
  REDO = [];
  MAPC = null;
  V.x = 0;
  V.y = -16;
  V.z = 1;
  $('#ptitle').textContent = label(P[i]) + ' 풀이';
  stuFill();
  document.querySelectorAll('.stu select,#sc,#sn').forEach((e) => (e.hidden = !GMODE));
  $('#pad').classList.add('on');
  document.body.style.overflow = 'hidden';
  const qc = $('#pqv canvas');
  if (N.img) {
    qc.width = 760;
    qc.height = N.ih;
    qc.getContext('2d').drawImage(N.img.im, 0, N.img.y, 522, N.img.h, 0, 0, 760, N.ih);
  }
  $('#pqv').hidden = true;
  padDraw();
  if (GMODE) {
    document.querySelectorAll('.gbtn').forEach((e) => (e.hidden = false));
    gBtns();
    stuFill();
    roomPad();
    if (options.room && ROOMS.some((r) => r.active && r.id === options.room))
      $('#roomPad').value = options.room;
  }
  const tip = FING30
    ? '손가락으로 쓸 수 있어요. 두 손가락으로 밀면 스크롤, 벌리면 확대돼요.'
    : '펜으로만 써져요. 손가락 하나로 밀면 스크롤, 두 손가락으로 벌리면 확대돼요.';
  $('#pmsg').textContent = GMODE
    ? gLive()
      ? tip
      : '제출하려면 먼저 구글 계정으로 로그인해요. ' + tip
    : DB
      ? tip
      : '이 화면에서는 온라인 제출을 지원하지 않아요. 풀이는 이 기기에 저장되고, ‘이미지로 보기’로 사진 저장할 수 있어요.';
}
function closePad() {
  if (view === 'notes' && !NOTES) route(true);
  saveDraft();
  $('#pad').classList.remove('on');
  document.body.style.overflow = '';
  redraw(N.i);
}
function saveDraft() {
  if (N.i < 0 || !N.dirty) return;
  // 저장에 실패하면 dirty를 남겨 다음 기회에 다시 저장한다
  if (store.set(draftKey(N.i), { s: pack(N.strokes), H: N.H, t: Date.now() })) N.dirty = false;
}
const wpos = (e) => {
  const r = cv.getBoundingClientRect(),
    k = K();
  return [Math.round((e.clientX - r.left) / k + V.x), Math.round((e.clientY - r.top) / k + V.y)];
};
function eraseAt(p) {
  const before = N.strokes.length,
    R = 14,
    from = N.cur.last || p,
    n = Math.max(1, Math.ceil(Math.hypot(p[0] - from[0], p[1] - from[1]) / 10));
  N.cur.last = p;
  // 지우개가 빠르게 지나간 길도 빠짐없이 훑고, 점이 아니라 점 사이의 선분까지 본다
  for (let j = 1; j <= n; j++) {
    const X = from[0] + ((p[0] - from[0]) * j) / n,
      Y = from[1] + ((p[1] - from[1]) * j) / n;
    N.strokes = N.strokes.filter((s) => {
      const b = bb(s);
      if (X < b[0] - R || X > b[2] + R || Y < b[1] - R || Y > b[3] + R) return true;
      for (let i = 0; i < s.pts.length; i++) {
        const a = s.pts[i],
          c = s.pts[i + 1] || a,
          dx = c[0] - a[0],
          dy = c[1] - a[1],
          f = Math.min(1, Math.max(0, ((X - a[0]) * dx + (Y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
        if (Math.hypot(X - a[0] - f * dx, Y - a[1] - f * dy) < R) return false;
      }
      return true;
    });
  }
  if (N.strokes.length !== before) {
    N.cur.hit = true;
    MAPC = null;
    later();
  }
}
function applySpace(c) {
  const y0 = Math.max(c.y0, N.ih + 8),
    dy = Math.round(c.y1 - c.y0);
  if (Math.abs(dy) < 12) return;
  if (dy < 0) {
    const a = y0 + dy;
    if (
      a < N.ih + 8 ||
      N.strokes.some((s) => {
        const b = bb(s);
        return b[3] > a && b[1] < y0;
      })
    )
      return toast("그 사이에 글씨나 문제가 있어 줄일 수 없어요");
  }
  pushHist();
  N.strokes = N.strokes.map((s) => (bb(s)[1] >= y0 - 2 ? { c: s.c, w: s.w, pts: s.pts.map((q) => [q[0], q[1] + dy]) } : s));
  N.H = Math.max(N.ih + 600, N.H + dy);
  changed();
  toast(dy > 0 ? "공간을 넣었어요. 되돌리기로 취소할 수 있어요" : "공간을 줄였어요");
}
const PT = new Map();
let G = null;
function touchesG() {
  return [...PT.values()].filter((p) => p.mode === 'g');
}
function startG() {
  const t = touchesG();
  if (t.length < 2) return;
  const [a, b] = t,
    r = cv.getBoundingClientRect(),
    k = K();
  const mx = (a.x + b.x) / 2,
    my = (a.y + b.y) / 2;
  G = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: V.z, zoom: false, wx: (mx - r.left) / k + V.x, wy: (my - r.top) / k + V.y };
}
function moveG() {
  const t = touchesG();
  if (!G || t.length < 2) return;
  const [a, b] = t,
    r = cv.getBoundingClientRect(),
    d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
  const mx = (a.x + b.x) / 2,
    my = (a.y + b.y) / 2;
  // 손가락 간격이 8% 넘게 달라질 때만 확대로 본다. 두 손가락 스크롤 중 배율이 떨리지 않는다
  if (!G.zoom && Math.abs(d / G.d0 - 1) > 0.08) {
    G.zoom = true;
    G.d0 = d;
  }
  if (G.zoom) V.z = Math.min(4, Math.max(0.5, (G.z0 * d) / G.d0));
  const k = K();
  V.x = G.wx - (mx - r.left) / k;
  V.y = G.wy - (my - r.top) / k;
  later();
}
cv.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  stopGlide30();
  const t = e.pointerType,
    now = performance.now();
  if (t === "mouse" && e.button === 2) return;
  // 놓친 up 이벤트가 남긴 흔적 정리
  if (e.isPrimary)
    PT.forEach((q, id) => {
      if (q.t === t) PT.delete(id);
    });
  if (N.cur && !PT.has(N.cur.id)) N.cur = null;
  try {
    cv.setPointerCapture(e.pointerId);
  } catch (_) {}
  const p = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t, mode: null, at: now, tm: now, vy: 0 };
  if (t === "touch") {
    // 펜을 쓰는 중이거나 막 뗀 직후의 손가락은 손바닥으로 본다
    if (penBusy30()) p.mode = "dead";
    PT.set(e.pointerId, p);
    if (p.mode) return;
    const ts = [...PT.values()].filter((q) => q.t === "touch" && q.mode !== "dead");
    if (ts.length >= 2) {
      dropFinger30();
      ts.forEach((q, i) => (q.mode = i < 2 ? "g" : "dead"));
      startG();
      return;
    }
    if (!FING30 || N.tool === "hand") {
      p.mode = "pan";
      p.wait = true;
      return;
    }
  } else {
    if (t === "pen") {
      // 펜이 닿으면 먼저 닿아 있던 손바닥은 무시한다
      dropFinger30();
      PT.forEach((q) => {
        if (q.t === "touch") q.mode = "dead";
      });
      G = null;
      if (FING30) finger30(false, "펜을 인식했어요. 이제 손가락은 스크롤만 해요");
    }
    PT.set(e.pointerId, p);
    if (N.tool === "hand" || e.button === 1) {
      p.mode = "pan";
      return;
    }
  }
  if (N.cur) return;
  p.mode = "draw";
  const w = wpos(e),
    tch = t === "touch";
  // 펜 뒤쪽 지우개(32)나 옆 단추(2)를 누르고 있으면 지우개
  if (N.tool === "erase" || (t === "pen" && e.buttons & 34)) {
    pushHist();
    N.cur = { erase: true, touch: tch, id: e.pointerId, hit: false };
    eraseAt(w);
    return;
  }
  if (N.tool === "space") {
    N.cur = { space: true, y0: w[1], y1: w[1], id: e.pointerId, touch: tch };
    later();
    return;
  }
  pushHist();
  N.cur = { c: N.col, w: N.w, pts: [w], id: e.pointerId, touch: tch };
  N.strokes.push(N.cur);
});
cv.addEventListener('pointermove', (e) => {
  if (e.pointerType === "pen") PENAT = performance.now();
  const p = PT.get(e.pointerId);
  if (!p) return;
  e.preventDefault();
  if (p.mode === 'g') {
    p.x = e.clientX;
    p.y = e.clientY;
    moveG();
    return;
  }
if (p.mode === "pan") {
  const now = performance.now();
  if (p.wait) {
    const dx = e.clientX - p.x0,
      dy = e.clientY - p.y0;
    if (Math.hypot(dx, dy) < 7) return;
    p.wait = false;
    p.lock = Math.abs(dy) > Math.abs(dx) * 1.6;
    p.x = e.clientX;
    p.y = e.clientY;
    p.tm = now;
    if (!told30 && !FING30) {
      told30 = true;
      if (!N.strokes.length) toast("손가락은 스크롤이에요. 펜이 없으면 위의 ‘손가락으로 쓰기’를 켜세요");
    }
    return;
  }
  const k = K(),
    dt = now - p.tm;
  if (!p.lock) V.x -= (e.clientX - p.x) / k;
  V.y -= (e.clientY - p.y) / k;
  if (dt > 0) p.vy = 0.3 * p.vy + (0.7 * (e.clientY - p.y)) / dt;
  p.x = e.clientX;
  p.y = e.clientY;
  p.tm = now;
  later();
  return;
}
  if (p.mode !== 'draw' || !N.cur || N.cur.id !== e.pointerId) return;
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  if (N.cur.erase) {
    for (const ev of evs) eraseAt(wpos(ev));
    return;
  }
  if (N.cur.space) {
    N.cur.y1 = wpos(e)[1];
    later();
    return;
  }
  const q = N.cur.pts,
    n0 = q.length;
  for (const ev of evs) {
    const w = wpos(ev),
      l = q[q.length - 1];
    if (Math.abs(w[0] - l[0]) + Math.abs(w[1] - l[1]) < 2) continue;
    q.push(w);
  }
  if (q.length > n0 && !RAF) {
    const x = cv.getContext('2d'),
      k = K(),
      d = dpr();
    x.setTransform(d * k, 0, 0, d * k, -V.x * k * d, -V.y * k * d);
    x.strokeStyle = COLS[N.cur.c];
    x.lineWidth = N.cur.w;
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(q[n0 - 1][0], q[n0 - 1][1]);
    for (let j = n0; j < q.length; j++) x.lineTo(q[j][0], q[j][1]);
    x.stroke();
  }
});
function endPtr(e) {
  const p = PT.get(e.pointerId);
  PT.delete(e.pointerId);
  if (!p) return;
  if (p.t === "pen") PENAT = performance.now();
  if (p.mode === "g") {
    if (touchesG().length < 2) {
      G = null;
      // 남은 손가락은 그대로 스크롤을 이어 간다
      PT.forEach((q) => {
        if (q.mode === "g") Object.assign(q, { mode: "pan", wait: true, multi: true, x0: q.x, y0: q.y, vy: 0 });
      });
    }
    return;
  }
  if (p.mode === "pan") {
    if (e.type !== "pointerup") return;
    if (p.wait && !p.multi && N.tool === "space" && performance.now() - p.at < 600) return gap30(wpos(e)[1]);
    if (!p.wait && p.t === "touch" && performance.now() - p.tm < 70) glide30(p.vy);
    return;
  }
  if (!N.cur || N.cur.id !== e.pointerId) return;
  const c = N.cur;
  N.cur = null;
  if (c.erase) {
    if (!c.hit) HIST.pop();
    else changed();
    return;
  }
  if (c.space) {
    if (e.type === "pointerup") {
      if (Math.abs(c.y1 - c.y0) < 12) gap30(c.y0);
      else {
        const y = snap30(c.y0);
        applySpace({ y0: y, y1: y + c.y1 - c.y0 });
        tool30("pen");
      }
    }
    later();
    return;
  }
  delete c.id;
  delete c.touch;
  delete c.bb;
  const b = bb(c);
  if (b[3] > N.H - 320) {
    N.H += 700;
    toast("종이를 아래로 늘렸어요");
  }
  changed();
}
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', endPtr);
wrap.addEventListener(
  'wheel',
  (e) => {
    if (e.target === map) return;
    e.preventDefault();
    if (e.ctrlKey) zoomAt(e.clientX, e.clientY, V.z * Math.exp(-e.deltaY * 0.01));
    else {
      const k = K();
      V.x += e.deltaX / k;
      V.y += e.deltaY / k;
      later();
    }
  },
  { passive: false },
);
let MAPD = false;
const mapGo = (e) => {
  const r = map.getBoundingClientRect();
  if (!MAPC) buildMap();
  V.y = (e.clientY - r.top) / MAPC.m - wrap.clientHeight / K() / 2;
  later();
};
map.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  MAPD = true;
  try {
    map.setPointerCapture(e.pointerId);
  } catch (_) {}
  mapGo(e);
});
map.addEventListener('pointermove', (e) => {
  if (MAPD) mapGo(e);
});
map.addEventListener('pointerup', () => (MAPD = false));
map.addEventListener('pointercancel', () => (MAPD = false));
new ResizeObserver(() => {
  if ($('#pad').classList.contains('on')) {
    MAPC = null;
    padDraw();
  }
}).observe(wrap);
document.addEventListener('keydown', (e) => {
  if (!$('#pad').classList.contains('on') || !(e.ctrlKey || e.metaKey) || e.target.matches('input,textarea'))
    return;
  if (e.key === 'z' && !e.shiftKey) {
    e.preventDefault();
    undo();
  } else if (e.key === 'y' || (e.key === 'z' && e.shiftKey)) {
    e.preventDefault();
    redo();
  }
});
$('#pad').addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) {
    if (e.target.closest('#pqv')) $('#pqv').hidden = true;
    return;
  }
  if (b.dataset.c) {
    N.col = +b.dataset.c;
    N.tool = 'pen';
    seg1('#pcol', b);
    seg1('#ptool', $('#ptool [data-t=pen]'));
    wrap.classList.remove('hand');
  } else if (b.dataset.w) {
    N.w = +b.dataset.w;
    seg1('#pw', b);
  } else if (b.dataset.t) {
    N.tool = b.dataset.t;
    seg1('#ptool', b);
    wrap.classList.toggle('hand', N.tool === 'hand');
    if (N.tool === 'space') toast('공간을 넣을 줄 사이를 톡 누르세요. 펜으로 끌면 원하는 만큼 벌어져요');
  } else if (b.id === 'pundo') undo();
  else if (b.id === 'predo') redo();
  else if (b.id === 'pclear') {
    if (!N.strokes.length) return;
    pushHist();
    N.strokes = [];
    N.H = N.ih + 1000;
    changed();
    toast('모두 지웠어요. ‘되돌리기’로 되살릴 수 있어요');
  } else if (b.id === 'pzi') {
    const r = wrap.getBoundingClientRect();
    zoomAt(r.left + availW() / 2, r.top + r.height / 2, V.z * 1.25);
  } else if (b.id === 'pzo') {
    const r = wrap.getBoundingClientRect();
    zoomAt(r.left + availW() / 2, r.top + r.height / 2, V.z / 1.25);
  } else if (b.id === 'pzr') {
    const r = wrap.getBoundingClientRect();
    zoomAt(r.left + availW() / 2, r.top + r.height / 2, 1);
  } else if (b.id === 'pq') {
    $('#pqv').hidden = !$('#pqv').hidden;
  } else if (b.id === 'pclose') closePad();
  else if (b.id === 'pimg') {
    const c = document.createElement('canvas');
    await renderNote(c, N.i, N.strokes, N.H, 1);
    c.toBlob((bl) => {
      if (!bl) return;
      const u = URL.createObjectURL(bl);
      $('#dlgin').innerHTML =
        `<div class="top"><b class="serif">풀이 이미지</b><button class="btn g" id="dlgx" type="button">닫기</button></div><p class="area">이미지를 길게 누르거나 오른쪽 클릭해서 사진으로 저장할 수 있어요.</p><img src="${u}" alt="풀이 이미지" style="width:100%;border:1px solid var(--rule)">`;
      $('#dlg').style.zIndex = 80;
      $('#dlg').classList.add('on');
    }, 'image/png');
  } else if (b.id === 'psend') submitNote();
});
const seg1 = (g, b) => {
  document.querySelectorAll(g + ' button').forEach((x) => x.classList.toggle('on', x === b));
};
let PENAT = -1e9,
  GLIDE = 0,
  told30 = false,
  // 펜이 없는 휴대폰에서만 손가락 쓰기를 기본으로 켠다
  FING30 = Math.min(screen.width, screen.height) < 500;
const fingerKey30 = "math1up.finger30";
try {
  FING30 = (localStorage.getItem(fingerKey30) ?? (FING30 ? "1" : "0")) === "1";
} catch {}
const penBusy30 = () => performance.now() - PENAT < 250 || [...PT.values()].some((q) => q.t === "pen");
const finger30 = (on, say) => {
  FING30 = on;
  try {
    localStorage.setItem(fingerKey30, on ? "1" : "0");
  } catch {}
  const b = $("#pfing");
  b.setAttribute("aria-pressed", String(on));
  b.classList.toggle("on", on);
  if (say) toast(say);
};
const tool30 = (t) => {
  N.tool = t;
  seg1("#ptool", $(`#ptool [data-t=${t}]`));
  wrap.classList.toggle("hand", t === "hand");
};
const dropFinger30 = () => {
  if (!N.cur?.touch) return;
  if (N.cur.pts) {
    N.strokes = N.strokes.filter((s) => s !== N.cur);
    HIST.pop();
  } else if (N.cur.erase) {
    if (N.cur.hit) undo();
    else HIST.pop();
  }
  N.cur = null;
  later();
};
// 손가락을 떼면 조금 더 미끄러지는 스크롤
const stopGlide30 = () => {
  cancelAnimationFrame(GLIDE);
  GLIDE = 0;
};
const glide30 = (v) => {
  stopGlide30();
  if (!(Math.abs(v) > 0.15) || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  let last = performance.now();
  const step = (now) => {
    const dt = Math.min(40, Math.max(0, now - last)),
      y = V.y;
    last = now;
    V.y -= (v * dt) / K();
    v *= Math.pow(0.95, dt / 16);
    padDraw();
    GLIDE = Math.abs(v) > 0.02 && (dt === 0 || Math.abs(V.y - y) > 0.01) ? requestAnimationFrame(step) : 0;
  };
  GLIDE = requestAnimationFrame(step);
};
const goto30 = (y) => {
  stopGlide30();
  const from = V.y,
    t0 = performance.now();
  const step = (now) => {
    const f = Math.min(1, Math.max(0, (now - t0) / 240));
    V.y = from + (y - from) * (1 - (1 - f) ** 3);
    padDraw();
    GLIDE = f < 1 ? requestAnimationFrame(step) : 0;
  };
  GLIDE = requestAnimationFrame(step);
};
// 누른 곳이 글자 한가운데여도 가장 가까운 줄 사이로 맞춘다
const snap30 = (y) => {
  const move = (up) => {
    let v = y;
    for (let i = 0; i < 40; i++) {
      const hit = N.strokes.map(bb).filter((b) => b[1] < v - 0.5 && b[3] > v + 0.5);
      if (!hit.length) return v;
      v = up ? Math.min(...hit.map((b) => b[1])) : Math.max(...hit.map((b) => b[3]));
    }
    return NaN;
  };
  const best = [move(true), move(false)].filter((v) => Math.abs(v - y) < 90).sort((a, b) => Math.abs(a - y) - Math.abs(b - y))[0];
  return Math.max(best ?? y, N.ih + 8);
};
const gap30 = (y) => {
  const v = snap30(y);
  applySpace({ y0: v, y1: v + 180 });
  tool30("pen");
};
const addPaper30 = () => {
  const old = N.H;
  pushHist();
  N.H += 900;
  changed();
  goto30(old - (wrap.clientHeight / K()) * 0.3);
  toast("종이를 아래에 이어 붙였어요");
};
// 종이 끝을 따라다니는 '종이 추가' 단추
const tail30 = () => {
  const b = $("#padd30"),
    k = K(),
    y = (N.H - V.y) * k + 18;
  b.hidden = y > wrap.clientHeight - 20;
  if (!b.hidden) {
    b.style.top = y + "px";
    b.style.left = (Math.max(0, V.x) + Math.min(NW, V.x + availW() / k)) * 0.5 * k - V.x * k + "px";
  }
};
// 스크롤 직후의 첫 탭은 click이 오지 않을 때가 있어 손을 떼는 순간 처리한다
let addAt30 = -1e9,
  addFrom30 = null;
const tapAdd30 = (e) => {
  if (e.pointerType !== "pen" && penBusy30()) return;
  if (performance.now() - addAt30 < 600) return;
  addAt30 = performance.now();
  addPaper30();
};
$("#padd30").addEventListener("pointerdown", (e) => {
  stopGlide30();
  addFrom30 = [e.clientX, e.clientY];
});
$("#padd30").addEventListener("pointerup", (e) => {
  // 단추 위에서 시작한 스크롤은 누른 것으로 치지 않는다
  if (e.pointerType !== "mouse" && addFrom30 && Math.hypot(e.clientX - addFrom30[0], e.clientY - addFrom30[1]) < 10) tapAdd30(e);
});
$("#padd30").addEventListener("click", tapAdd30);
$("#pmore").addEventListener("click", addPaper30);
$("#pfing").addEventListener("click", () =>
  finger30(!FING30, FING30 ? "이제 펜으로만 써져요. 손가락은 스크롤이에요" : "손가락으로도 쓸 수 있어요. 스크롤은 두 손가락으로 하세요"),
);
finger30(FING30);
for (const t of ["touchstart", "touchmove"]) cv.addEventListener(t, (e) => e.cancelable && e.preventDefault(), { passive: false });
wrap.addEventListener("contextmenu", (e) => e.preventDefault());
cv.addEventListener("lostpointercapture", (e) => endPtr(e));
// 다른 앱으로 넘어가거나 탭이 닫혀도 마지막 획까지 저장
addEventListener("pagehide", () => saveDraft());
document.addEventListener("visibilitychange", () => {
  if (document.hidden) saveDraft();
});
async function submitNote() {
  const st = stuRead(),
    name = st.name;
  if (GMODE) {
    return submit18(st, name);
  }
  if (!DB || !UID) {
    $('#pmsg').textContent = '이 화면에서는 온라인 제출을 지원하지 않아요. 지금은 이 기기에만 저장돼요.';
    return;
  }
  if (!name) {
    $('#pmsg').textContent = '이름을 먼저 적어 주세요.';
    $('#pname').focus();
    return;
  }
  if (!N.strokes.length) {
    $('#pmsg').textContent = '아직 쓴 풀이가 없어요.';
    return;
  }
  const body = {
    p: N.i,
    label: label(P[N.i]),
    name,
    s: pack(N.strokes),
    H: N.H,
    at: Date.now(),
    r: tries[N.i]?.r || '',
    ok: tries[N.i] ? tries[N.i].ok : null,
  };
  if (JSON.stringify(body).length > 240000) {
    $('#pmsg').textContent =
      '풀이가 너무 길어 한 번에 제출할 수 없어요. 필요 없는 부분을 지우고 다시 제출해 주세요.';
    return;
  }
  $('#psend').disabled = true;
  $('#pmsg').textContent = '제출하는 중…';
  try {
    const ref = DB.doc(`notes/${UID}/items/p${N.i}`),
      old = await ref.get().catch(() => null);
    if (old?.exists) {
      const o = old.data();
      if (o.cm) {
        body.cm = o.cm;
        body.cmAt = o.cmAt || 0;
      }
    }
    body.seen = false;
    await ref.set(body);
    await DB.doc(`notes/${UID}`).set({ name, at: body.at });
    saveDraft();
    $('#pmsg').textContent = '제출했어요. 선생님이 확인하면 ‘내 풀이노트’에서 코멘트를 볼 수 있어요.';
    toast('풀이노트를 제출했어요');
  } catch (err) {
    $('#pmsg').textContent =
      err?.code === 'invalid_argument'
        ? '제출 권한이 없어요. 선생님에게 이 웹앱 초대를 부탁해 주세요. 풀이는 이 기기에 저장돼 있어요.'
        : err?.code === 'quota_exceeded'
          ? '저장 공간이 가득 찼어요. 선생님에게 알려 주세요.'
          : '제출하지 못했어요. 잠시 뒤 다시 눌러 주세요.';
  }
  $('#psend').disabled = false;
}
