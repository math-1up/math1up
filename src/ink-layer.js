import { drawStroke } from './ink.js';

// Keeps finished strokes as a picture and redraws only the part that changed:
// a new stroke is added on top, a scroll moves the picture, an erase repaints its own rectangle.
export function inkLayer(drawBackground, strokeBounds, minWidth = 0) {
  let canvas = document.createElement('canvas'),
    spare = document.createElement('canvas'),
    key = '',
    image = null,
    left = 0,
    top = 0,
    scale = 1,
    drawn = [];
  const draw = (x, s) => drawStroke(x, s.w < minWidth / scale ? { ...s, w: minWidth / scale } : s);
  // Device pixels covered by a stroke, with room for its round ends.
  const box = (s) => {
    const b = strokeBounds(s),
      more = minWidth + 2;
    return [
      b[0] * scale - left - more,
      b[1] * scale - top - more,
      b[2] * scale - left + more,
      b[3] * scale - top + more,
    ];
  };
  function place(x) {
    x.setTransform(scale, 0, 0, scale, -left, -top);
  }
  function repaint(strokes, x0, y0, x1, y1) {
    x0 = Math.max(0, Math.floor(x0));
    y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(canvas.width, Math.ceil(x1));
    y1 = Math.min(canvas.height, Math.ceil(y1));
    if (x0 >= x1 || y0 >= y1) return;
    const x = canvas.getContext('2d');
    x.save();
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.beginPath();
    x.rect(x0, y0, x1 - x0, y1 - y0);
    x.clip();
    x.clearRect(x0, y0, x1 - x0, y1 - y0);
    place(x);
    drawBackground(x);
    for (const s of strokes) {
      const b = box(s);
      if (b[0] < x1 && b[2] > x0 && b[1] < y1 && b[3] > y0) draw(x, s);
    }
    x.restore();
  }
  function shift(strokes, dx, dy) {
    const { width, height } = canvas;
    const x = spare.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, width, height);
    x.drawImage(canvas, dx, dy);
    [canvas, spare] = [spare, canvas];
    if (dy) repaint(strokes, 0, dy > 0 ? 0 : height + dy, width, dy > 0 ? dy : height);
    if (dx) repaint(strokes, dx > 0 ? 0 : width + dx, 0, dx > 0 ? dx : width, height);
  }
  return {
    release() {
      canvas.width = spare.width = 0;
      key = '';
      image = null;
      drawn = [];
    },
    // view: size, scale and offset in device pixels, plus everything else the background depends on.
    paint(strokes, view) {
      const next = [view.width, view.height, view.scale, view.background].join(),
        dx = left - view.left,
        dy = top - view.top,
        sameView = next === key && image === view.image,
        near = Math.abs(dx) < view.width && Math.abs(dy) < view.height;
      if (!sameView || !near) {
        for (const c of [canvas, spare])
          if (c.width !== view.width || c.height !== view.height) {
            c.width = view.width;
            c.height = view.height;
          }
        ({ left, top, scale, image } = view);
        key = next;
        repaint(strokes, 0, 0, view.width, view.height);
      } else {
        ({ left, top } = view);
        const kept = drawn.length <= strokes.length && drawn.every((s, i) => s === strokes[i]);
        if (dx || dy) shift(drawn, dx, dy);
        if (kept) {
          const x = canvas.getContext('2d');
          place(x);
          for (const s of strokes.slice(drawn.length)) draw(x, s);
        } else {
          const before = new Set(drawn),
            after = new Set(strokes),
            changed = [...drawn.filter((s) => !after.has(s)), ...strokes.filter((s) => !before.has(s))].map(
              box,
            );
          if (changed.length)
            repaint(
              strokes,
              Math.min(...changed.map((b) => b[0])),
              Math.min(...changed.map((b) => b[1])),
              Math.max(...changed.map((b) => b[2])),
              Math.max(...changed.map((b) => b[3])),
            );
        }
      }
      drawn = strokes.slice();
      return canvas;
    },
  };
}
