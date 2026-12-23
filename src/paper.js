import { $ } from './dom.js';
import { inkLayer } from './ink-layer.js';
import { drawStroke, PAPER_WIDTH } from './ink.js';

export const paper = {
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
  undo: [],
  redo: [],
};
export const padCanvas = $('#pc');
export const padWrap = $('#pwrap');
export const padMap = $('#pmap');
export const viewport = { x: 0, y: 0, z: 1 };
export let paintFrame = 0;
const pixelRatio = () => window.devicePixelRatio || 1;
export const availableWidth = () => Math.max(200, padWrap.clientWidth - 70);
export const paperScale = () => Math.min(1.6, (availableWidth() - 24) / PAPER_WIDTH) * viewport.z;
export function strokeBounds(s) {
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
  if (s !== paper.cur) s.bb = r;
  return r;
}
function clampViewport() {
  const k = paperScale(),
    w = availableWidth() / k,
    h = padWrap.clientHeight / k;
  if (w >= PAPER_WIDTH + 24 / k) viewport.x = -(w - PAPER_WIDTH) / 2;
  else viewport.x = Math.min(Math.max(viewport.x, -12 / k), PAPER_WIDTH - w + 12 / k);
  // 종이 아래에 '종이 추가' 단추가 들어갈 자리를 남긴다
  viewport.y = Math.min(Math.max(viewport.y, -16 / k), Math.max(-16 / k, paper.H - h + 96 / k));
}
export const requestPaint = () => {
  if (!paintFrame)
    paintFrame = requestAnimationFrame(() => {
      paintFrame = 0;
      paintPad();
    });
};
function drawProblem(x) {
  if (paper.img) x.drawImage(paper.img.im, 0, paper.img.y, 522, paper.img.h, 0, 0, 760, paper.ih);
}
const page = inkLayer((x) => {
  x.save();
  x.shadowColor = 'rgba(0,0,0,.22)';
  x.shadowBlur = 6 * pixelRatio();
  x.fillStyle = '#fff';
  x.fillRect(0, 0, PAPER_WIDTH, paper.H);
  x.restore();
  drawProblem(x);
  x.strokeStyle = '#e6e6e6';
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(0, paper.ih + 8);
  x.lineTo(PAPER_WIDTH, paper.ih + 8);
  x.stroke();
}, strokeBounds);
const overview = inkLayer(
  (x) => {
    x.fillStyle = '#fff';
    x.fillRect(0, 0, PAPER_WIDTH, paper.H);
    drawProblem(x);
  },
  strokeBounds,
  1.4,
);
let mapPicture = null;
export function releasePaper() {
  page.release();
  overview.release();
  mapPicture = null;
}
// Whole device pixels, so a scroll can move the finished picture without blurring it.
function paperOffset() {
  const size = paperScale() * pixelRatio();
  return { left: Math.round(viewport.x * size), top: Math.round(viewport.y * size) };
}
export function placePaper(x) {
  const size = paperScale() * pixelRatio(),
    { left, top } = paperOffset();
  x.setTransform(size, 0, 0, size, -left, -top);
}
export function paintPad() {
  const W = padWrap.clientWidth,
    Hh = padWrap.clientHeight,
    d = pixelRatio();
  if (!W || !Hh) return;
  if (padCanvas.width !== Math.round(W * d) || padCanvas.height !== Math.round(Hh * d)) {
    padCanvas.width = Math.round(W * d);
    padCanvas.height = Math.round(Hh * d);
  }
  clampViewport();
  const k = paperScale(),
    x = padCanvas.getContext('2d'),
    { left, top } = paperOffset(),
    live = paper.cur?.pts ? paper.cur : null;
  const picture = page.paint(live ? paper.strokes.filter((s) => s !== live) : paper.strokes, {
    width: padCanvas.width,
    height: padCanvas.height,
    scale: d * k,
    left,
    top,
    image: paper.img,
    background: paper.H + '/' + paper.ih,
  });
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, padCanvas.width, padCanvas.height);
  x.drawImage(picture, 0, 0);
  placePaper(x);
  if (live) drawStroke(x, live);
  if (paper.cur?.space) {
    const a = Math.min(paper.cur.y0, paper.cur.y1),
      b = Math.max(paper.cur.y0, paper.cur.y1),
      down = paper.cur.y1 >= paper.cur.y0;
    x.fillStyle = down ? 'rgba(31,79,214,.10)' : 'rgba(217,56,30,.12)';
    x.fillRect(0, a, PAPER_WIDTH, b - a);
    x.strokeStyle = down ? '#1f4fd6' : '#d9381e';
    x.lineWidth = 2 / k;
    x.setLineDash([8 / k, 6 / k]);
    x.beginPath();
    x.moveTo(0, a);
    x.lineTo(PAPER_WIDTH, a);
    x.moveTo(0, b);
    x.lineTo(PAPER_WIDTH, b);
    x.stroke();
    x.setLineDash([]);
    x.fillStyle = x.strokeStyle;
    x.font = `700 ${14 / k}px sans-serif`;
    x.fillText(down ? '↓ 이만큼 공간을 넣어요' : '↑ 빈 공간을 줄여요', 12 / k, b - 6 / k);
  }
  drawMap();
  $('#pzr').textContent = Math.round(viewport.z * 100) + '%';
  $('#pq').hidden = !(paper.img && viewport.y > paper.ih * 0.45);
  if ($('#pq').hidden) $('#pqv').hidden = true;
  placeAddButton();
}
export const mapScale = () => Math.min(padMap.clientWidth / PAPER_WIDTH, padMap.clientHeight / paper.H);
function drawMap() {
  const W = padMap.clientWidth,
    Hh = padMap.clientHeight,
    d = pixelRatio();
  if (!W || !Hh) return;
  if (padMap.width !== Math.round(W * d) || padMap.height !== Math.round(Hh * d)) {
    padMap.width = Math.round(W * d);
    padMap.height = Math.round(Hh * d);
  }
  const x = padMap.getContext('2d'),
    m = mapScale(),
    ox = (W - PAPER_WIDTH * m) / 2;
  // While a stroke is being drawn or erased the small map waits for it to end.
  if (!paper.cur || !mapPicture)
    mapPicture = overview.paint(paper.strokes, {
      width: Math.max(1, Math.round(PAPER_WIDTH * m * d)),
      height: Math.max(1, Math.round(paper.H * m * d)),
      scale: m * d,
      left: 0,
      top: 0,
      image: paper.img,
      background: paper.H + '/' + paper.ih,
    });
  x.setTransform(d, 0, 0, d, 0, 0);
  x.clearRect(0, 0, W, Hh);
  x.drawImage(mapPicture, ox, 0, PAPER_WIDTH * m, paper.H * m);
  const k = paperScale();
  x.fillStyle = 'rgba(217,56,30,.12)';
  x.strokeStyle = '#d9381e';
  x.lineWidth = 1.5;
  const ry = Math.max(0, viewport.y * m),
    rh = Math.min(paper.H * m, (padWrap.clientHeight / k) * m);
  x.fillRect(ox, ry, PAPER_WIDTH * m, rh);
  x.strokeRect(ox + 0.75, ry + 0.75, PAPER_WIDTH * m - 1.5, rh - 1.5);
}
// 종이 끝을 따라다니는 '종이 추가' 단추
const placeAddButton = () => {
  const b = $('#padd30'),
    k = paperScale(),
    y = (paper.H - viewport.y) * k + 18;
  b.hidden = y > padWrap.clientHeight - 20;
  if (!b.hidden) {
    b.style.top = y + 'px';
    b.style.left =
      (Math.max(0, viewport.x) + Math.min(PAPER_WIDTH, viewport.x + availableWidth() / k)) * 0.5 * k -
      viewport.x * k +
      'px';
  }
};

export function initPaper() {
  try {
    padCanvas.getContext('2d', { desynchronized: true });
  } catch {
    padCanvas.getContext('2d');
  }
  new ResizeObserver(() => {
    if ($('#pad').classList.contains('on')) {
      paintPad();
    }
  }).observe(padWrap);
}
