import { canStudy } from './access.js';
import { paper } from './paper.js';
import { state } from './state.js';
import { getStrip } from './strips.js';

/* ---------- 풀이노트 (tablet handwriting) ---------- */
export const INK_COLORS = ['#111111', '#1f4fd6', '#d9381e'];
export const PAPER_WIDTH = 1000;
const encodeStroke = (s) => {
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
const decodeStroke = (t) => {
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
export const packStrokes = (st) => st.map((s) => ({ c: s.c, w: s.w, p: encodeStroke(s) }));
export const unpackStrokes = (st) =>
  (st || []).map((s) => ({ c: s.c | 0, w: +s.w || 2.2, pts: decodeStroke(String(s.p || '')) }));
export async function loadProblemImage(i) {
  if (!canStudy() || !state.problems[i]) return null;
  const [g, y, h] = state.problems[i].im,
    url = await getStrip(g);
  if (!url || !canStudy()) return null;
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res({ im, y, h });
    im.onerror = () => res(null);
    im.src = url;
  });
}
export async function renderNote(cv, i, strokes, H, scale) {
  const sp = paper.i === i && paper.img ? paper.img : await loadProblemImage(i);
  if (!sp) throw Error('image');
  const ih = sp ? Math.round((sp.h * 760) / 522) : 0;
  H = Math.max(H || 0, ih + 900);
  cv.width = Math.round(PAPER_WIDTH * scale);
  cv.height = Math.round(H * scale);
  const x = cv.getContext('2d');
  x.setTransform(scale, 0, 0, scale, 0, 0);
  x.fillStyle = '#fff';
  x.fillRect(0, 0, PAPER_WIDTH, H);
  if (sp) x.drawImage(sp.im, 0, sp.y, 522, sp.h, 0, 0, 760, ih);
  x.strokeStyle = '#e6e6e6';
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(0, ih + 8);
  x.lineTo(PAPER_WIDTH, ih + 8);
  x.stroke();
  strokes.forEach((s) => drawStroke(x, s));
  return cv;
}
export function drawStroke(x, s) {
  const p = s.pts;
  if (!p.length) return;
  x.strokeStyle = INK_COLORS[s.c] || INK_COLORS[0];
  x.lineWidth = s.w;
  x.lineCap = 'round';
  x.lineJoin = 'round';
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
