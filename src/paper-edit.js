import { toast } from './dom.js';
import { packStrokes } from './ink.js';
import { selectTool } from './pad.js';
import { padWrap, paper, paperScale, requestPaint, strokeBounds } from './paper.js';
import { scrollToLine } from './pen-input.js';
import { store } from './store.js';

export const paperChanged = () => {
  paper.map = null;
  paper.dirty = true;
  requestPaint();
  clearTimeout(paper.tm);
  paper.tm = setTimeout(saveDraft, 800);
};
export function pushHistory() {
  paper.undo.push({ s: paper.strokes.slice(), H: paper.H });
  if (paper.undo.length > 80) paper.undo.shift();
  paper.redo = [];
}
export function undoEdit() {
  if (!paper.undo.length) return toast('더 되돌릴 게 없어요');
  paper.redo.push({ s: paper.strokes.slice(), H: paper.H });
  const h = paper.undo.pop();
  paper.strokes = h.s;
  paper.H = h.H;
  paperChanged();
}
export function redoEdit() {
  if (!paper.redo.length) return;
  paper.undo.push({ s: paper.strokes.slice(), H: paper.H });
  const h = paper.redo.pop();
  paper.strokes = h.s;
  paper.H = h.H;
  paperChanged();
}
export const draftKey = (i) => 'note.' + i;
export function saveDraft() {
  if (paper.i < 0 || !paper.dirty) return;
  // 저장에 실패하면 dirty를 남겨 다음 기회에 다시 저장한다
  if (store.set(draftKey(paper.i), { s: packStrokes(paper.strokes), H: paper.H, t: Date.now() }))
    paper.dirty = false;
}
export function eraseAt(p) {
  const before = paper.strokes.length,
    R = 14,
    from = paper.cur.last || p,
    n = Math.max(1, Math.ceil(Math.hypot(p[0] - from[0], p[1] - from[1]) / 10));
  paper.cur.last = p;
  // 지우개가 빠르게 지나간 길도 빠짐없이 훑고, 점이 아니라 점 사이의 선분까지 본다
  for (let j = 1; j <= n; j++) {
    const X = from[0] + ((p[0] - from[0]) * j) / n,
      Y = from[1] + ((p[1] - from[1]) * j) / n;
    paper.strokes = paper.strokes.filter((s) => {
      const b = strokeBounds(s);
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
  if (paper.strokes.length !== before) {
    paper.cur.hit = true;
    paper.map = null;
    requestPaint();
  }
}
export function insertSpace(c) {
  const y0 = Math.max(c.y0, paper.ih + 8),
    dy = Math.round(c.y1 - c.y0);
  if (Math.abs(dy) < 12) return;
  if (dy < 0) {
    const a = y0 + dy;
    if (
      a < paper.ih + 8 ||
      paper.strokes.some((s) => {
        const b = strokeBounds(s);
        return b[3] > a && b[1] < y0;
      })
    )
      return toast('그 사이에 글씨나 문제가 있어 줄일 수 없어요');
  }
  pushHistory();
  paper.strokes = paper.strokes.map((s) =>
    strokeBounds(s)[1] >= y0 - 2 ? { c: s.c, w: s.w, pts: s.pts.map((q) => [q[0], q[1] + dy]) } : s,
  );
  paper.H = Math.max(paper.ih + 600, paper.H + dy);
  paperChanged();
  toast(dy > 0 ? '공간을 넣었어요. 되돌리기로 취소할 수 있어요' : '공간을 줄였어요');
}
// 누른 곳이 글자 한가운데여도 가장 가까운 줄 사이로 맞춘다
export const snapToGap = (y) => {
  const move = (up) => {
    let v = y;
    for (let i = 0; i < 40; i++) {
      const hit = paper.strokes.map(strokeBounds).filter((b) => b[1] < v - 0.5 && b[3] > v + 0.5);
      if (!hit.length) return v;
      v = up ? Math.min(...hit.map((b) => b[1])) : Math.max(...hit.map((b) => b[3]));
    }
    return NaN;
  };
  const best = [move(true), move(false)]
    .filter((v) => Math.abs(v - y) < 90)
    .sort((a, b) => Math.abs(a - y) - Math.abs(b - y))[0];
  return Math.max(best ?? y, paper.ih + 8);
};
export const openGap = (y) => {
  const v = snapToGap(y);
  insertSpace({ y0: v, y1: v + 180 });
  selectTool('pen');
};
export const addPaper = () => {
  const old = paper.H;
  pushHistory();
  paper.H += 900;
  paperChanged();
  scrollToLine(old - (padWrap.clientHeight / paperScale()) * 0.3);
  toast('종이를 아래에 이어 붙였어요');
};

export function initPaperEdit() {
  // 다른 앱으로 넘어가거나 탭이 닫혀도 마지막 획까지 저장
  addEventListener('pagehide', () => saveDraft());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveDraft();
  });
}
