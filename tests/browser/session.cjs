// Opens a build of the site in Chrome against the mock server. The question files stay outside the repository.
const fs = require('node:fs'),
  path = require('node:path'),
  { chromium } = require('playwright-core');
const createServer = require('../mock-server.cjs');
const START = Date.parse('2026-12-23T10:00:00+09:00');
const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK2QAAAAASUVORK5CYII=';
const TYPES = { html: 'text/html', css: 'text/css', js: 'application/javascript', woff2: 'font/woff2' };

function loadData(dir) {
  const read = (f) => fs.readFileSync(path.join(dir, f));
  const variants = JSON.parse(read('v28/variants.json'));
  variants.graphics ??= Object.fromEntries(
    ['06', '16', '17', '18', '27', '29'].map((n) => ['q' + n, read(`v28/q${n}.webp`).toString('base64')]),
  );
  return {
    catalog: JSON.parse(read('data.json')),
    strips: Array.from({ length: 687 }, (_, i) =>
      read('s/' + String(i).padStart(3, '0') + '.webp').toString('base64'),
    ),
    variants,
  };
}
const people = ['teacher', 'coach', 'learner0', 'learner1', 'newcomer'];
const profile = (i) => ({ g: 1, c: 38, n: i + 1, name: '연습' + (i + 1) });

// One class with two approved learners, notes with two rounds, feedback, a question and an assignment.
function seed(data, options = {}) {
  const users = Object.fromEntries(people.map((p) => [p, { sub: p, email: p + '@example.com' }]));
  const server = createServer({ ...data, users, clock: START, ...options });
  const ok = (r) => {
    if (!r.ok) throw Error('seed ' + JSON.stringify(r));
    return r;
  };
  ok(server.run('teacher', 'room6', { op: 'create', email: 'coach@example.com', title: '1학년 A' }));
  const room = server.run('teacher', 'boot').rooms[0];
  for (const i of [0, 1]) {
    ok(server.run('learner' + i, 'room6', { op: 'join', stu: profile(i), code: room.code }));
    const member = server.run('teacher', 'boot').rooms[0].members.find((m) => !m.at);
    ok(server.run('coach', 'room6', { op: 'approve', room: room.id, member: member.id }));
    for (const p of [0, 3, 0]) {
      const note = ok(
        server.run('learner' + i, 'submit', {
          grade: 1,
          cls: 38,
          no: i + 1,
          name: '연습' + (i + 1),
          p,
          label: '연습 문항 ' + p,
          room: room.id,
          png: PNG,
          r: '①',
          ok: p === 3,
        }),
      );
      if (p === 0 && note.cnt === 1)
        ok(
          server.run('coach', 'comment', {
            id: note.id,
            baseAt: 0,
            cm: '첫 풀이 첨삭',
            ink: [['red', 100, 100, 2000, 2000]],
          }),
        );
      if (p === 3)
        ok(server.run('learner' + i, 'event10', { id: note.id, kind: 'ask', body: '이 부분이 궁금해요' }));
    }
    ok(
      server.run('learner' + i, 'answer', {
        stu: profile(i),
        items: [0, 1, 2, 3].map((p) => ({ p, r: '①', ok: p % 2 === 0, first: true })),
      }),
    );
  }
  const task = ok(
    server.run('coach', 'task_save', {
      room: room.id,
      title: '지수 연습',
      memo: '꼼꼼히',
      due: '2026-12-24',
      ps: [2687, 268, 926, 1000, 1111, 2222, 1234, 2333, 3111, 31, 23, 0],
    }),
  );
  return { server, room, task };
}

async function open(
  browser,
  root,
  server,
  who,
  {
    calls = [],
    errors = [],
    viewport,
    delay = 0,
    hash = '',
    touch = false,
    realTime = false,
    scale = 1,
  } = {},
) {
  const page = await browser.newPage({
    serviceWorkers: 'block',
    viewport: viewport || { width: 1180, height: 820 },
    hasTouch: touch,
    deviceScaleFactor: scale,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    reducedMotion: 'reduce',
  });
  if (!realTime) await page.clock.setFixedTime(START + 60000);
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  page.on('dialog', (d) => d.accept().catch(() => {}));
  await page.addInitScript(
    ([who, stu, exp, fixed]) => {
      // A scripted event has no coalesced points; a real pen event always lists at least itself.
      const coalesced = PointerEvent.prototype.getCoalescedEvents;
      PointerEvent.prototype.getCoalescedEvents = function () {
        const list = coalesced.call(this);
        return list.length ? list : [this];
      };
      if (fixed) Math.random = () => 0; // fixed retry and polling jitter
      if (!who || sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      sessionStorage.setItem(
        'gb.gt',
        JSON.stringify({ token: who, email: who + '@example.com', name: who, sub: who, exp }),
      );
      if (stu) localStorage.setItem('gb.u.' + who + '.stu', JSON.stringify(stu));
    },
    [
      who,
      who?.startsWith('learner') ? profile(+who.at(-1)) : null,
      (realTime ? Date.now() : START) / 1000 + 36000,
      !realTime,
    ],
  );
  const net = { busy: 0, offline: false };
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://localhost') return route.abort();
    const file = url.pathname.replace(/^\/math1up\//, '');
    if (file === '/mock') {
      if (net.offline) return route.abort();
      const raw = route.request().postData();
      calls.push(raw);
      net.busy++;
      const reply = JSON.stringify(server.post(raw));
      if (delay) await new Promise((r) => setTimeout(r, delay));
      net.busy--;
      return route.fulfill({ body: reply, contentType: 'application/json' }).catch(() => {});
    }
    if (file === 'config.js')
      return route.fulfill({
        body: 'window.GB_CFG={site:"localhost",gas:"/mock",clientId:"local"}',
        contentType: TYPES.js,
      });
    const full = path.join(root, file || 'index.html');
    if (!fs.existsSync(full)) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({
      body: fs.readFileSync(full),
      contentType: (TYPES[full.split('.').pop()] || 'application/octet-stream') + '; charset=utf-8',
    });
  });
  await page.goto('http://localhost/math1up/index.html' + hash);
  const settle = async (quiet = 220) => {
    let calm = 0;
    for (let t = 0; t < 12000 && calm < quiet; t += 40) {
      await page.waitForTimeout(40);
      calm = net.busy ? 0 : calm + 40;
    }
  };
  return { page, net, settle, calls, errors };
}
const launch = () =>
  chromium.launch({
    channel: 'chrome',
    args: ['--disable-background-networking', '--disable-accelerated-2d-canvas', '--disable-gpu'],
  });
module.exports = { launch, loadData, seed, open, START, PNG };
