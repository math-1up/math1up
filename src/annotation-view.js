import { $ } from './dom.js';
import { fingerDrawing, glide, setFingerDrawing, stopGlide } from './pen-input.js';

// Scrolls and zooms the marked page with the same finger rules as the student's paper.
export function panZoom({ view, paper, cv, isPan, cancelStroke, tap }) {
  const dlg = $('#dlg'),
    pointers = new Map(),
    fingers = () => [...pointers.values()].filter((p) => p.mode === 'g');
  let zoom = 1,
    gesture = null,
    penSeenAt = -1e9;
  // The page point (fx, fy as fractions) stays under the screen point.
  function place([fx, fy], cx, cy, z) {
    zoom = Math.min(4, Math.max(0.5, z));
    paper.style.width = zoom * 100 + '%';
    const r = cv.getBoundingClientRect();
    view.scrollLeft += r.left + fx * r.width - cx;
    dlg.scrollTop += r.top + fy * r.height - cy;
    $('#zr9').textContent = Math.round(zoom * 100) + '%';
  }
  const under = (cx, cy) => {
    const r = cv.getBoundingClientRect();
    return [(cx - r.left) / r.width, (cy - r.top) / r.height];
  };
  const zoomAt = (cx, cy, z) => place(under(cx, cy), cx, cy, z);
  const zoomMiddle = (z) => {
    const r = view.getBoundingClientRect();
    zoomAt(r.left + r.width / 2, Math.max(r.top, innerHeight / 2), z);
  };
  const pair = () => {
    const [a, b] = fingers();
    return [(a.x + b.x) / 2, (a.y + b.y) / 2, Math.hypot(a.x - b.x, a.y - b.y) || 1];
  };
  $('#zo9').onclick = () => zoomMiddle(zoom / 1.25);
  $('#zi9').onclick = () => zoomMiddle(zoom * 1.25);
  $('#zr9').onclick = () => zoomMiddle(1);
  view.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, zoom * Math.exp(-e.deltaY * 0.01));
    },
    { passive: false },
  );
  view.oncontextmenu = (e) => e.preventDefault();
  return {
    // True when this pointer should write.
    down(e) {
      const t = e.pointerType,
        now = performance.now();
      stopGlide();
      if (t === 'mouse' && e.button !== 0) return false;
      // Clear what a missed pointerup left behind.
      if (e.isPrimary)
        pointers.forEach((q, id) => {
          if (q.t === t) pointers.delete(id);
        });
      cv.setPointerCapture(e.pointerId);
      const p = { t, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: now, tm: now, vy: 0 };
      if (t === 'touch') {
        // A finger that lands while the pen is in use, or just after, is a palm.
        if (now - penSeenAt < 250 || [...pointers.values()].some((q) => q.t === 'pen')) p.mode = 'dead';
        pointers.set(e.pointerId, p);
        if (p.mode) return false;
        const touches = [...pointers.values()].filter((q) => q.t === 'touch' && q.mode !== 'dead');
        if (touches.length > 1) {
          cancelStroke();
          touches.forEach((q, i) => (q.mode = i < 2 ? 'g' : 'dead'));
          const [cx, cy, d] = pair();
          gesture = { at: under(cx, cy), d, z: zoom, zooming: false };
          return false;
        }
      } else {
        if (t === 'pen') {
          penSeenAt = now;
          if ([...pointers.values()].some((q) => q.mode === 'draw' && q.t === 'touch')) cancelStroke();
          pointers.forEach((q) => {
            if (q.t === 'touch') q.mode = 'dead';
          });
          gesture = null;
          if (fingerDrawing) setFingerDrawing(false, '펜을 인식했어요. 이제 손가락은 스크롤만 해요');
        }
        pointers.set(e.pointerId, p);
      }
      const pan = isPan() || (t === 'touch' && !fingerDrawing);
      p.mode = pan ? 'pan' : 'draw';
      p.wait = pan;
      return !pan;
    },
    // True when the pointer moved the page instead of a stroke.
    move(e) {
      if (e.pointerType === 'pen') penSeenAt = performance.now();
      const p = pointers.get(e.pointerId);
      if (!p || p.mode === 'draw') return false;
      const now = performance.now(),
        dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      if (p.mode === 'pan' && p.wait) {
        const mx = e.clientX - p.x0,
          my = e.clientY - p.y0;
        if (Math.hypot(mx, my) < 7) return true;
        p.wait = false;
        p.lock = Math.abs(my) > Math.abs(mx) * 1.6;
      } else if (p.mode === 'pan') {
        if (!p.lock) view.scrollLeft -= dx;
        dlg.scrollTop -= dy;
        if (now > p.tm) p.vy = 0.3 * p.vy + (0.7 * dy) / (now - p.tm);
      }
      Object.assign(p, { x: e.clientX, y: e.clientY, tm: now });
      if (p.mode === 'g' && gesture) {
        const [cx, cy, d] = pair();
        // Two fingers scroll until their distance changes by 8%, so the zoom does not tremble.
        if (!gesture.zooming && Math.abs(d / gesture.d - 1) > 0.08)
          Object.assign(gesture, { zooming: true, d });
        place(gesture.at, cx, cy, gesture.zooming ? (gesture.z * d) / gesture.d : zoom);
      }
      return true;
    },
    up(e) {
      const p = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      if (!p) return;
      if (p.t === 'pen') penSeenAt = performance.now();
      if (p.mode === 'g') {
        gesture = null;
        // The finger that stays keeps scrolling.
        fingers().forEach((q) =>
          Object.assign(q, { mode: 'pan', wait: true, multi: true, x0: q.x, y0: q.y, vy: 0 }),
        );
      } else if (p.mode === 'pan' && e.type === 'pointerup') {
        const now = performance.now();
        if (p.wait) {
          if (!p.multi && now - p.at < 600) tap(e);
        } else if (p.t === 'touch' && now - p.tm < 70)
          glide(p.vy, (dy) => {
            const y = dlg.scrollTop;
            dlg.scrollTop -= dy;
            return dlg.scrollTop !== y;
          });
      }
    },
  };
}
