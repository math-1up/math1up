// The pad redraws only what changed. After random writing, erasing, scrolling and zooming,
// the screen must equal a full repaint, and look like the old build.
// node tests/browser/paper.cjs <old build folder> <new build folder> <question data folder>
const { launch, loadData, seed, open } = require('./session.cjs');
const [before, after, dataDir] = process.argv.slice(2);
const SIZES = [
  { width: 1180, height: 820 },
  { width: 820, height: 1180 },
  { width: 1366, height: 700, scale: 1.5 },
];
const SEAM = 30; // a stroke crossing the edge of a repainted strip may differ in a few smoothed pixels
let seedValue = 7;
const random = (n) => (seedValue = (seedValue * 48271) % 2147483647) % n;
const plan = Array.from({ length: 60 }, () => ({
  kind: ['write', 'write', 'write', 'erase', 'scroll', 'scroll', 'undo', 'redo', 'zoom', 'space'][random(10)],
  x: 60 + random(500),
  y: 60 + random(400),
  dx: random(200) - 100,
  dy: random(500) - 200,
  color: random(3),
}));

async function start(browser, root, data, size) {
  const s = await open(browser, root, seed(data).server, 'learner0', { viewport: size, scale: size.scale });
  await s.settle();
  await s.page.evaluate(() => (location.hash = 's-0'));
  await s.settle();
  await s.page.evaluate(() => document.querySelector('[data-pad="0"]').click());
  await s.page.waitForSelector('#pad.on');
  await s.page.waitForTimeout(300);
  return s;
}
const act = (page, op) =>
  page.evaluate(async (op) => {
    const cv = document.querySelector('#pc'),
      r = cv.getBoundingClientRect(),
      press = (sel) => document.querySelector(sel).click(),
      send = (type, x, y) =>
        cv.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerType: 'pen',
            pointerId: 7,
            isPrimary: true,
            button: 0,
            buttons: type === 'pointerup' ? 0 : 1,
            clientX: r.left + x,
            clientY: r.top + y,
          }),
        );
    if (op.kind === 'undo') press('#pundo');
    else if (op.kind === 'redo') press('#predo');
    else if (op.kind === 'zoom') press(op.dx > 0 ? '#pzi' : '#pzo');
    else if (op.kind === 'scroll')
      cv.dispatchEvent(
        new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX: op.dx / 7, deltaY: op.dy }),
      );
    else {
      press(`[data-t=${{ write: 'pen', erase: 'erase', space: 'space' }[op.kind]}]`);
      if (op.kind === 'write') press(`[data-c="${op.color}"]`);
      send('pointerdown', op.x, op.y);
      for (let i = 1; i < 14; i++)
        send(
          'pointermove',
          op.x + (op.dx * i) / 14 + ((i * 5) % 9),
          op.y + (op.dy * i) / 40 + ((i * 11) % 13),
        );
      send('pointerup', op.x + op.dx, op.y + op.dy / 3);
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, op);
const look = (page) =>
  page.evaluate(() => ['#pc', '#pmap'].map((s) => document.querySelector(s).toDataURL()));
const repaint = async (page, size) => {
  for (const d of [30, 0]) {
    await page.setViewportSize({ width: size.width, height: size.height - d });
    await page.waitForTimeout(60);
  }
};
// Largest change of any pixel, and how much ink (darkness) the two pictures differ by overall.
const differ = (page, a, b) =>
  page.evaluate(
    async ([a, b]) => {
      let width = 0;
      const read = async (src) => {
        const im = new Image();
        im.src = src;
        await im.decode();
        width = im.width;
        const c = new OffscreenCanvas(im.width, im.height).getContext('2d');
        c.fillStyle = '#ddd';
        c.fillRect(0, 0, im.width, im.height);
        c.drawImage(im, 0, 0);
        return c.getImageData(0, 0, im.width, im.height).data;
      };
      const [p, q] = [await read(a), await read(b)];
      if (p.length !== q.length) return { max: 999, ink: 1 };
      let max = 0,
        at = '',
        many = 0,
        dark = 0,
        gap = 0;
      for (let i = 0; i < p.length; i++) {
        if (Math.abs(p[i] - q[i]) > 40) many++;
        if (Math.abs(p[i] - q[i]) > max) {
          max = Math.abs(p[i] - q[i]);
          at = ((i >> 2) % width) + ',' + Math.floor((i >> 2) / width);
        }
        if (i % 4 < 3) {
          dark += 255 - p[i];
          gap += p[i] - q[i];
        }
      }
      return { max, at, many, ink: Math.abs(gap) / (dark || 1) };
    },
    [a, b],
  );
(async () => {
  const data = loadData(dataDir),
    browser = await launch();
  let bad = 0;
  try {
    await Promise.all(
      SIZES.map(async (size) => {
        const [old, now] = await Promise.all([before, after].map((root) => start(browser, root, data, size)));
        let worst = [0, 0],
          inkGap = 0;
        for (const [i, op] of plan.entries()) {
          await Promise.all([act(old.page, op), act(now.page, op)]);
          if (i % 4 !== 3) continue;
          const [was, shown] = await Promise.all([look(old.page), look(now.page)]);
          await Promise.all([old, now].map((s) => repaint(s.page, size)));
          const full = await look(now.page);
          for (const k of [0, 1]) {
            const d = await differ(now.page, shown[k], full[k]);
            worst[k] = Math.max(worst[k], d.many);
            if (d.many > SEAM)
              console.log(
                size.width,
                'step',
                i,
                op.kind,
                ['paper', 'map'][k],
                'stale',
                d.max,
                'at',
                d.at,
                'values',
                d.many,
              );
          }
          const gap = await differ(now.page, was[0], shown[0]);
          if (gap.ink > 0.02)
            console.log(size.width, 'step', i, op.kind, 'unlike the old build', JSON.stringify(gap));
          inkGap = Math.max(inkGap, gap.ink);
        }
        const ok = Math.max(...worst) <= SEAM && inkGap < 0.02 && !old.errors.length && !now.errors.length;
        if (!ok) bad++;
        console.log(
          `${size.width}x${size.height}: ${ok ? 'ok' : 'DIFFERENT'} · values off by more than 40: paper ${worst[0]}, map ${worst[1]} · ink against old build ${(inkGap * 100).toFixed(2)}%`,
          ...now.errors,
        );
      }),
    );
  } finally {
    await browser.close();
  }
  process.exitCode = bad ? 1 : 0;
})();
