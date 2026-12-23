import { $, toast } from './dom.js';
import { INK_COLORS } from './ink.js';
import { selectTool } from './pad.js';
import {
  addPaper,
  eraseAt,
  insertSpace,
  openGap,
  paperChanged,
  pushHistory,
  snapToGap,
  undoEdit,
} from './paper-edit.js';
import {
  mapScale,
  padCanvas,
  padMap,
  padWrap,
  paintFrame,
  paintPad,
  paper,
  paperScale,
  placePaper,
  requestPaint,
  strokeBounds,
  viewport,
} from './paper.js';

export function zoomAt(cx, cy, z) {
  const r = padCanvas.getBoundingClientRect(),
    k0 = paperScale(),
    wx = (cx - r.left) / k0 + viewport.x,
    wy = (cy - r.top) / k0 + viewport.y;
  viewport.z = Math.min(4, Math.max(0.5, z));
  const k = paperScale();
  viewport.x = wx - (cx - r.left) / k;
  viewport.y = wy - (cy - r.top) / k;
  requestPaint();
}
const paperPoint = (e) => {
  const r = padCanvas.getBoundingClientRect(),
    k = paperScale();
  return [
    Math.round((e.clientX - r.left) / k + viewport.x),
    Math.round((e.clientY - r.top) / k + viewport.y),
  ];
};
const pointers = new Map();
let gesture = null;
function gestureTouches() {
  return [...pointers.values()].filter((p) => p.mode === 'g');
}
function startGesture() {
  const t = gestureTouches();
  if (t.length < 2) return;
  const [a, b] = t,
    r = padCanvas.getBoundingClientRect(),
    k = paperScale();
  const mx = (a.x + b.x) / 2,
    my = (a.y + b.y) / 2;
  gesture = {
    d0: Math.hypot(a.x - b.x, a.y - b.y) || 1,
    z0: viewport.z,
    zoom: false,
    wx: (mx - r.left) / k + viewport.x,
    wy: (my - r.top) / k + viewport.y,
  };
}
function moveGesture() {
  const t = gestureTouches();
  if (!gesture || t.length < 2) return;
  const [a, b] = t,
    r = padCanvas.getBoundingClientRect(),
    d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
  const mx = (a.x + b.x) / 2,
    my = (a.y + b.y) / 2;
  // 손가락 간격이 8% 넘게 달라질 때만 확대로 본다. 두 손가락 스크롤 중 배율이 떨리지 않는다
  if (!gesture.zoom && Math.abs(d / gesture.d0 - 1) > 0.08) {
    gesture.zoom = true;
    gesture.d0 = d;
  }
  if (gesture.zoom) viewport.z = Math.min(4, Math.max(0.5, (gesture.z0 * d) / gesture.d0));
  const k = paperScale();
  viewport.x = gesture.wx - (mx - r.left) / k;
  viewport.y = gesture.wy - (my - r.top) / k;
  requestPaint();
}
function endPointer(e) {
  const p = pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  if (!p) return;
  if (p.t === 'pen') penSeenAt = performance.now();
  if (p.mode === 'g') {
    if (gestureTouches().length < 2) {
      gesture = null;
      // 남은 손가락은 그대로 스크롤을 이어 간다
      pointers.forEach((q) => {
        if (q.mode === 'g')
          Object.assign(q, { mode: 'pan', wait: true, multi: true, x0: q.x, y0: q.y, vy: 0 });
      });
    }
    return;
  }
  if (p.mode === 'pan') {
    if (e.type !== 'pointerup') return;
    if (p.wait && !p.multi && paper.tool === 'space' && performance.now() - p.at < 600)
      return openGap(paperPoint(e)[1]);
    if (!p.wait && p.t === 'touch' && performance.now() - p.tm < 70) glide(p.vy, scrollPaper);
    return;
  }
  if (!paper.cur || paper.cur.id !== e.pointerId) return;
  const c = paper.cur;
  paper.cur = null;
  if (c.erase) {
    if (!c.hit) paper.undo.pop();
    else paperChanged();
    return;
  }
  if (c.space) {
    if (e.type === 'pointerup') {
      if (Math.abs(c.y1 - c.y0) < 12) openGap(c.y0);
      else {
        const y = snapToGap(c.y0);
        insertSpace({ y0: y, y1: y + c.y1 - c.y0 });
        selectTool('pen');
      }
    }
    requestPaint();
    return;
  }
  delete c.id;
  delete c.touch;
  delete c.bb;
  const b = strokeBounds(c);
  if (b[3] > paper.H - 320) {
    paper.H += 700;
    toast('종이를 아래로 늘렸어요');
  }
  paperChanged();
}
let mapDragging = false;
const moveToMap = (e) => {
  const r = padMap.getBoundingClientRect();
  viewport.y = (e.clientY - r.top) / mapScale() - padWrap.clientHeight / paperScale() / 2;
  requestPaint();
};
let penSeenAt = -1e9;
let glideFrame = 0;
let scrollHintShown = false;
// 펜이 없는 휴대폰에서만 손가락 쓰기를 기본으로 켠다
export let fingerDrawing = Math.min(screen.width, screen.height) < 500;
const FINGER_KEY = 'math1up.finger30';
try {
  fingerDrawing = (localStorage.getItem(FINGER_KEY) ?? (fingerDrawing ? '1' : '0')) === '1';
} catch {}
const isPenBusy = () =>
  performance.now() - penSeenAt < 250 || [...pointers.values()].some((q) => q.t === 'pen');
export const setFingerDrawing = (on, say) => {
  fingerDrawing = on;
  try {
    localStorage.setItem(FINGER_KEY, on ? '1' : '0');
  } catch {}
  document.querySelectorAll('#pfing,#fing9').forEach((b) => {
    b.setAttribute('aria-pressed', String(on));
    b.classList.toggle('on', on);
  });
  if (say) toast(say);
};
export const toggleFingerDrawing = () =>
  setFingerDrawing(
    !fingerDrawing,
    fingerDrawing
      ? '이제 펜으로만 써져요. 손가락은 스크롤이에요'
      : '손가락으로도 쓸 수 있어요. 스크롤은 두 손가락으로 하세요',
  );
const cancelFingerStroke = () => {
  if (!paper.cur?.touch) return;
  if (paper.cur.pts) {
    paper.strokes = paper.strokes.filter((s) => s !== paper.cur);
    paper.undo.pop();
  } else if (paper.cur.erase) {
    if (paper.cur.hit) undoEdit();
    else paper.undo.pop();
  }
  paper.cur = null;
  requestPaint();
};
const scrollPaper = (dy) => {
  const y = viewport.y;
  viewport.y -= dy / paperScale();
  paintPad();
  return Math.abs(viewport.y - y) > 0.01;
};
// 손가락을 떼면 조금 더 미끄러지는 스크롤
export const stopGlide = () => {
  cancelAnimationFrame(glideFrame);
  glideFrame = 0;
};
// moveBy(pixels) reports whether the page really moved.
export const glide = (v, moveBy) => {
  stopGlide();
  if (!(Math.abs(v) > 0.15) || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  let last = performance.now();
  const step = (now) => {
    const dt = Math.min(40, Math.max(0, now - last));
    last = now;
    const moved = moveBy(v * dt);
    v *= Math.pow(0.95, dt / 16);
    glideFrame = Math.abs(v) > 0.02 && (dt === 0 || moved) ? requestAnimationFrame(step) : 0;
  };
  glideFrame = requestAnimationFrame(step);
};
export const scrollToLine = (y) => {
  stopGlide();
  const from = viewport.y,
    t0 = performance.now();
  const step = (now) => {
    const f = Math.min(1, Math.max(0, (now - t0) / 240));
    viewport.y = from + (y - from) * (1 - (1 - f) ** 3);
    paintPad();
    glideFrame = f < 1 ? requestAnimationFrame(step) : 0;
  };
  glideFrame = requestAnimationFrame(step);
};
// 스크롤 직후의 첫 탭은 click이 오지 않을 때가 있어 손을 떼는 순간 처리한다
let addedAt = -1e9;
let addPressedAt = null;
const tapAddPaper = (e) => {
  if (e.pointerType !== 'pen' && isPenBusy()) return;
  if (performance.now() - addedAt < 600) return;
  addedAt = performance.now();
  addPaper();
};

export function initPenInput() {
  padCanvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    stopGlide();
    const t = e.pointerType,
      now = performance.now();
    if (t === 'mouse' && e.button === 2) return;
    // 놓친 up 이벤트가 남긴 흔적 정리
    if (e.isPrimary)
      pointers.forEach((q, id) => {
        if (q.t === t) pointers.delete(id);
      });
    if (paper.cur && !pointers.has(paper.cur.id)) paper.cur = null;
    try {
      padCanvas.setPointerCapture(e.pointerId);
    } catch (_) {}
    const p = {
      x: e.clientX,
      y: e.clientY,
      x0: e.clientX,
      y0: e.clientY,
      t,
      mode: null,
      at: now,
      tm: now,
      vy: 0,
    };
    if (t === 'touch') {
      // 펜을 쓰는 중이거나 막 뗀 직후의 손가락은 손바닥으로 본다
      if (isPenBusy()) p.mode = 'dead';
      pointers.set(e.pointerId, p);
      if (p.mode) return;
      const ts = [...pointers.values()].filter((q) => q.t === 'touch' && q.mode !== 'dead');
      if (ts.length >= 2) {
        cancelFingerStroke();
        ts.forEach((q, i) => (q.mode = i < 2 ? 'g' : 'dead'));
        startGesture();
        return;
      }
      if (!fingerDrawing || paper.tool === 'hand') {
        p.mode = 'pan';
        p.wait = true;
        return;
      }
    } else {
      if (t === 'pen') {
        // 펜이 닿으면 먼저 닿아 있던 손바닥은 무시한다
        cancelFingerStroke();
        pointers.forEach((q) => {
          if (q.t === 'touch') q.mode = 'dead';
        });
        gesture = null;
        if (fingerDrawing) setFingerDrawing(false, '펜을 인식했어요. 이제 손가락은 스크롤만 해요');
      }
      pointers.set(e.pointerId, p);
      if (paper.tool === 'hand' || e.button === 1) {
        p.mode = 'pan';
        return;
      }
    }
    if (paper.cur) return;
    p.mode = 'draw';
    const w = paperPoint(e),
      tch = t === 'touch';
    // 펜 뒤쪽 지우개(32)나 옆 단추(2)를 누르고 있으면 지우개
    if (paper.tool === 'erase' || (t === 'pen' && e.buttons & 34)) {
      pushHistory();
      paper.cur = { erase: true, touch: tch, id: e.pointerId, hit: false };
      eraseAt(w);
      return;
    }
    if (paper.tool === 'space') {
      paper.cur = { space: true, y0: w[1], y1: w[1], id: e.pointerId, touch: tch };
      requestPaint();
      return;
    }
    pushHistory();
    paper.cur = { c: paper.col, w: paper.w, pts: [w], id: e.pointerId, touch: tch };
    paper.strokes.push(paper.cur);
  });
  padCanvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'pen') penSeenAt = performance.now();
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    if (p.mode === 'g') {
      p.x = e.clientX;
      p.y = e.clientY;
      moveGesture();
      return;
    }
    if (p.mode === 'pan') {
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
        if (!scrollHintShown && !fingerDrawing) {
          scrollHintShown = true;
          if (!paper.strokes.length)
            toast('손가락은 스크롤이에요. 펜이 없으면 위의 ‘손가락으로 쓰기’를 켜세요');
        }
        return;
      }
      const k = paperScale(),
        dt = now - p.tm;
      if (!p.lock) viewport.x -= (e.clientX - p.x) / k;
      viewport.y -= (e.clientY - p.y) / k;
      if (dt > 0) p.vy = 0.3 * p.vy + (0.7 * (e.clientY - p.y)) / dt;
      p.x = e.clientX;
      p.y = e.clientY;
      p.tm = now;
      requestPaint();
      return;
    }
    if (p.mode !== 'draw' || !paper.cur || paper.cur.id !== e.pointerId) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (paper.cur.erase) {
      for (const ev of evs) eraseAt(paperPoint(ev));
      return;
    }
    if (paper.cur.space) {
      paper.cur.y1 = paperPoint(e)[1];
      requestPaint();
      return;
    }
    const q = paper.cur.pts,
      n0 = q.length;
    for (const ev of evs) {
      const w = paperPoint(ev),
        l = q[q.length - 1];
      if (Math.abs(w[0] - l[0]) + Math.abs(w[1] - l[1]) < 2) continue;
      q.push(w);
    }
    if (q.length > n0 && !paintFrame) {
      const x = padCanvas.getContext('2d');
      placePaper(x);
      x.strokeStyle = INK_COLORS[paper.cur.c];
      x.lineWidth = paper.cur.w;
      x.lineCap = 'round';
      x.lineJoin = 'round';
      x.beginPath();
      x.moveTo(q[n0 - 1][0], q[n0 - 1][1]);
      for (let j = n0; j < q.length; j++) x.lineTo(q[j][0], q[j][1]);
      x.stroke();
    }
  });
  padCanvas.addEventListener('pointerup', endPointer);
  padCanvas.addEventListener('pointercancel', endPointer);
  padWrap.addEventListener(
    'wheel',
    (e) => {
      if (e.target === padMap) return;
      e.preventDefault();
      if (e.ctrlKey) zoomAt(e.clientX, e.clientY, viewport.z * Math.exp(-e.deltaY * 0.01));
      else {
        const k = paperScale();
        viewport.x += e.deltaX / k;
        viewport.y += e.deltaY / k;
        requestPaint();
      }
    },
    { passive: false },
  );
  padMap.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    mapDragging = true;
    try {
      padMap.setPointerCapture(e.pointerId);
    } catch (_) {}
    moveToMap(e);
  });
  padMap.addEventListener('pointermove', (e) => {
    if (mapDragging) moveToMap(e);
  });
  padMap.addEventListener('pointerup', () => (mapDragging = false));
  padMap.addEventListener('pointercancel', () => (mapDragging = false));
  $('#padd30').addEventListener('pointerdown', (e) => {
    stopGlide();
    addPressedAt = [e.clientX, e.clientY];
  });
  $('#padd30').addEventListener('pointerup', (e) => {
    // 단추 위에서 시작한 스크롤은 누른 것으로 치지 않는다
    if (
      e.pointerType !== 'mouse' &&
      addPressedAt &&
      Math.hypot(e.clientX - addPressedAt[0], e.clientY - addPressedAt[1]) < 10
    )
      tapAddPaper(e);
  });
  $('#padd30').addEventListener('click', tapAddPaper);
  $('#pmore').addEventListener('click', addPaper);
  $('#pfing').addEventListener('click', toggleFingerDrawing);
  setFingerDrawing(fingerDrawing);
  for (const t of ['touchstart', 'touchmove'])
    padCanvas.addEventListener(t, (e) => e.cancelable && e.preventDefault(), { passive: false });
  padWrap.addEventListener('contextmenu', (e) => e.preventDefault());
  padCanvas.addEventListener('lostpointercapture', (e) => endPointer(e));
}
