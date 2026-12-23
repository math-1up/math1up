// Times the slow paths of one or more builds in Chrome with the processor slowed 4 times.
// node tests/browser/speed.cjs <question data folder> <build folder>...
const { launch, loadData, seed, open } = require('./session.cjs');
const [dataDir, ...builds] = process.argv.slice(2);
const median = (a) => a.sort((x, y) => x - y)[a.length >> 1];
const line = (k, points) =>
  Array.from({ length: points }, (_, i) => [
    60 + ((k * 37) % 700) + i * 4,
    420 + ((k * 53) % 2600) + ((i * 7) % 23),
  ]);
const encode = (pts) => {
  let px = 0,
    py = 0;
  return pts
    .map(([x, y]) => {
      const r = x - px + ',' + (y - py);
      [px, py] = [x, y];
      return r;
    })
    .join(';');
};
const strokes = (n) => Array.from({ length: n }, (_, k) => ({ c: k % 3, w: 2.2, p: encode(line(k, 40)) }));

async function measure(browser, root, data) {
  const out = {};
  const { server } = seed(data);
  const student = async (extra, hash) => {
    const s = await open(browser, root, server, 'learner0', { hash, realTime: true });
    await s.settle(500);
    await s.page.evaluate((extra) => {
      for (const [k, v] of Object.entries(extra))
        localStorage.setItem('gb.u.learner0.' + k, JSON.stringify(v));
    }, extra);
    await s.page.reload();
    await s.settle(900);
    const cdp = await s.page.context().newCDPSession(s.page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    return s;
  };
  // A long note: 700 strokes of 40 points.
  {
    const { page } = await student({ 'note.0': { s: strokes(700), H: 3400, t: 1 } }, '#s-0');
    await page.evaluate(() => document.querySelector('[data-pad="0"]').click());
    await page.waitForSelector('#pad.on');
    await page.waitForTimeout(500);
    const r = await page.evaluate(async () => {
      const cv = document.querySelector('#pc'),
        box = cv.getBoundingClientRect(),
        frame = () => new Promise((r) => requestAnimationFrame(r));
      const send = (type, id, kind, x, y) =>
        cv.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerType: kind,
            pointerId: id,
            isPrimary: true,
            buttons: 1,
            clientX: box.left + x,
            clientY: box.top + y,
          }),
        );
      const flush = () => cv.getContext('2d').getImageData(0, 0, 1, 1); // waits for the drawing itself
      const timed = async (act) => {
        await frame();
        const t = performance.now();
        act();
        await frame();
        flush();
        return performance.now() - t;
      };
      const scroll = [],
        ends = [];
      const wrap = document.querySelector('#pwrap');
      for (let i = 0; i < 15; i++)
        scroll.push(
          await timed(() =>
            wrap.dispatchEvent(
              new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: i % 2 ? 60 : 40 }),
            ),
          ),
        );
      for (let i = 0; i < 9; i++) {
        send('pointerdown', 7, 'pen', 100, 200 + i * 20);
        for (let k = 1; k < 20; k++) send('pointermove', 7, 'pen', 100 + k * 8, 200 + i * 20 + (k % 5));
        await frame();
        ends.push(await timed(() => send('pointerup', 7, 'pen', 260, 200 + i * 20)));
      }
      return { scroll, ends };
    });
    out['긴 풀이 스크롤 1회 (ms)'] = median(r.scroll);
    out['획 하나 마침 (ms)'] = median(r.ends);
    if (process.env.VERBOSE) console.log(r.ends.map(Math.round).join(' '));
    await page.close();
  }
  // Lists: 200 cards with 40 saved drafts and 2,500 graded problems.
  {
    const drafts = {},
      tries = {};
    for (let i = 0; i < 2500; i++) tries[i] = { r: '①', ok: i % 3 > 0, t: 1 };
    const { page } = await student({ tries }, '#all');
    const ids = await page.evaluate(async () => {
      for (let i = 0; i < 9; i++) document.querySelector('#more').click();
      return [...document.querySelectorAll('.pb')].map((e) => e.dataset.i);
    });
    for (const i of ids.slice(0, 40)) drafts['note.' + i] = { s: strokes(60), H: 1500, t: 1 };
    const r = await page.evaluate(async (drafts) => {
      for (const [k, v] of Object.entries(drafts))
        localStorage.setItem('gb.u.learner0.' + k, JSON.stringify(v));
      const lists = [];
      for (let i = 0; i < 5; i++) {
        const t = performance.now();
        document.querySelector('[data-f=sort][data-v=' + (i % 2 ? 'new' : 'old') + ']').click();
        lists.push(performance.now() - t);
      }
      return { lists };
    }, drafts);
    out['문항 목록 다시 그리기 (ms)'] = median(r.lists);
    await page.close();
  }
  // Teacher marks a note that already holds 250 lines.
  {
    const note = server.run('coach', 'notes').rows[0];
    const current = server.run('coach', 'coach9', { id: note.id });
    const ink = Array.from({ length: 250 }, (_, k) => [
      'red',
      ...line(k, 14).flatMap(([x, y]) => [x * 9, y * 2]),
    ]);
    const saved = server.run('coach', 'comment', { id: note.id, baseAt: current.cmAt, cm: '첨삭', ink });
    if (!saved.ok) throw Error(JSON.stringify(saved));
    const s = await open(browser, root, server, 'coach', { hash: '#notes', realTime: true });
    await s.settle(700);
    const { page } = s;
    await page.locator('.open19').first().click();
    await page.waitForSelector('#undo9');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const moves = await page.evaluate(async () => {
      const cv = document.querySelector('.paper9 canvas'),
        box = cv.getBoundingClientRect(),
        times = [];
      cv.setPointerCapture = () => {};
      const send = (type, x, y) =>
        cv.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerType: 'pen',
            pointerId: 5,
            isPrimary: true,
            button: 0,
            buttons: 1,
            clientX: box.left + box.width * x,
            clientY: box.top + box.height * y,
          }),
        );
      send('pointerdown', 0.1, 0.1);
      for (let i = 1; i < 60; i++) {
        const t = performance.now();
        send('pointermove', 0.1 + i * 0.012, 0.1 + (i % 5) * 0.01);
        cv.getContext('2d').getImageData(0, 0, 1, 1);
        times.push(performance.now() - t);
        await new Promise((r) => requestAnimationFrame(r));
      }
      send('pointerup', 0.8, 0.1);
      return times;
    });
    out['첨삭 펜 이동 1회 (ms)'] = median(moves);
    await page.close();
  }
  out['app.js 압축 크기 (KB)'] =
    require('node:zlib').gzipSync(require('node:fs').readFileSync(root + '/app.js')).length / 1024;
  return out;
}
// Start-up and grading vary more from run to run than between builds, so the builds take turns.
async function takeTurns(browser, data) {
  const runs = [];
  for (const root of builds) {
    const { page, settle } = await open(browser, root, seed(data).server, 'learner0', {
      hash: '#all',
      realTime: true,
    });
    await settle(500);
    await page.evaluate(() => {
      const tries = {};
      for (let i = 0; i < 2500; i++) tries[i] = { r: '①', ok: i % 3 > 0, t: 1 };
      localStorage.setItem('gb.u.learner0.tries', JSON.stringify(tries));
    });
    runs.push({ page, cdp: await page.context().newCDPSession(page), boot: [], grade: [] });
  }
  for (let n = 0; n < 12; n++)
    for (const { page, cdp, boot, grade } of n % 2 ? runs : [...runs].reverse()) {
      await page.bringToFront();
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await page.reload();
      await page.waitForSelector('main .pb');
      boot.push(await page.evaluate(() => performance.now()));
      grade.push(
        ...(await page.evaluate(async () => {
          const times = [];
          for (let i = 0; i < 8; i++) {
            const b = document.querySelectorAll('.pb')[i].querySelector('[data-pick]');
            if (!b) continue;
            const t = performance.now();
            b.click();
            times.push(performance.now() - t);
            await new Promise((r) => setTimeout(r, 30));
          }
          return times;
        })),
      );
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    }
  return runs.map((r) => ({
    '첫 화면까지 (ms, 모의 서버)': median(r.boot),
    '답 하나 채점 (ms)': median(r.grade),
  }));
}
(async () => {
  const data = loadData(dataDir),
    browser = await launch(),
    rows = [];
  try {
    // One build at a time: builds measured together would slow each other down.
    for (const b of builds) rows.push(await measure(browser, b, data));
    (await takeTurns(browser, data)).forEach((r, i) => Object.assign(rows[i], r));
  } finally {
    await browser.close();
  }
  for (const k of Object.keys(rows[0]))
    console.log(k.padEnd(28), rows.map((r) => r[k].toFixed(1).padStart(9)).join(''));
})();
