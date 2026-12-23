// Compares two builds: same screens, same drawn notes, same server requests.
// node tests/browser/compare.cjs <old build folder> <new build folder> <question data folder>
const fs = require('node:fs'),
  crypto = require('node:crypto');
const { launch, loadData, seed, open } = require('./session.cjs');
const [before, after, dataDir] = process.argv.slice(2);
const md5 = (s) => crypto.createHash('md5').update(s).digest('hex').slice(0, 10);

const scripts = {
  guest: { who: null, steps: [] },
  newcomer: {
    who: 'newcomer',
    steps: [
      ['fill profile', (t) => t.fill({ '#hg': '1', '#hc': '38', '#hn': '9', '#hname': '새학생' })],
      ['save profile', (t) => t.click('#hsave')],
      ['join', async (t) => (await t.fill({ '#join6': t.room.code }), t.click('[data-room-op=join]'))],
    ],
  },
  student: {
    who: 'learner0',
    steps: [
      ['theme', (t) => t.go('t-A01')],
      ['pick', (t) => t.click('.pb:nth-of-type(1) [data-pick]')],
      ['pick wrong', (t) => t.click('.pb:nth-of-type(2) [data-pick]:nth-of-type(2)')],
      ['reset', (t) => t.click('[data-reset]')],
      ['to wrong list', (t) => t.click('.pb:nth-of-type(4) [data-x]')],
      ['to sheet', (t) => t.click('.pb:nth-of-type(3) [data-s]')],
      ['to sheet 2', (t) => t.click('.pb:nth-of-type(5) [data-s]')],
      ['similar', (t) => t.click('.pb:nth-of-type(1) .acts [data-open]')],
      ['close dialog', (t) => t.click('#dlgx')],
      ['theme filter', (t) => t.click('[data-f=pt][data-v="3"]')],
      ['main only', (t) => t.click('#f-main')],
      ['all', (t) => t.go('all')],
      ['grade 1', (t) => t.click('[data-f=grade][data-v="고1"]')],
      ['org', (t) => t.click('[data-f=org][data-v="평가원"]')],
      ['hard first', (t) => t.click('[data-f=sort][data-v=hard]')],
      ['more', (t) => t.click('#more')],
      ['unsolved', (t) => t.click('#f-left')],
      ['search', (t) => t.fill({ '#q': '2024 수능 22' }, 400)],
      ['search empty', (t) => t.fill({ '#q': '없는검색어' }, 400)],
      ['search course', (t) => t.fill({ '#q': '접선' }, 400)],
      ['home', async (t) => (await t.fill({ '#q': '' }, 400), t.go('home'))],
      ['subject', (t) => t.click('main [data-f=subj]:nth-of-type(2)')],
      ['month', (t) => t.click('main [data-f=exam]:nth-of-type(3)')],
      ['scope', (t) => t.click('[data-scope20]:not([aria-pressed=true])')],
      ['wrong', (t) => t.go('wrong')],
      ['wrong clear asks', (t) => t.click('#clrw')],
      ['recommend', (t) => t.click('#recset')],
      ['reorder', (t) => t.click('[data-mv$=":1"]')],
      ['set', (t) => t.go('set')],
      ['inbox', (t) => t.go('set-inbox')],
      ['given sheet', (t) => t.go('sheet-' + t.task.id)],
      ['set again', (t) => t.go('set-my')],
      ['clear set', (t) => t.click('#clrs')],
      ['shared link', (t) => t.go('s-0-5-a')],
      ['take shared', (t) => t.click('#takeset')],
      ['problem link', (t) => t.go('p-12')],
      ['close problem', (t) => t.click('#dlgx')],
    ],
  },
  studentNotes: {
    who: 'learner0',
    steps: [
      ['tasks', (t) => t.go('tasks')],
      ['notes', (t) => t.go('notes')],
      ['open feedback', (t) => t.click('.nc [data-gn]')],
      ['close feedback', (t) => t.click('#dlgx')],
      ['history', (t) => t.click('[data-hist10]')],
      ['round 1', (t) => t.click('[data-round10="0"]')],
      ['ask', async (t) => (await t.fill({ '#msg10': '질문 있어요' }), t.click('[data-action10=ask]'))],
      ['confirm', (t) => t.click('#confirm18')],
      ['compare rounds', (t) => t.click('#dlgin [data-cmp10]')],
      ['close compare', (t) => t.click('#dlgx')],
      ['new round', (t) => t.click('[data-gre]')],
      ['draw', (t) => t.draw('pen')],
      [
        'blue thick',
        async (t) => (await t.click('[data-c="1"]'), await t.click('[data-w="4.5"]'), t.draw('pen', 200)),
      ],
      ['undo', (t) => t.click('#pundo')],
      ['redo', (t) => t.click('#predo')],
      ['erase', async (t) => (await t.click('[data-t=erase]'), t.draw('pen', 0, 1))],
      ['space', async (t) => (await t.click('[data-t=space]'), t.draw('pen', 60, 1, true))],
      ['paper', (t) => t.click('#pmore')],
      ['zoom', (t) => t.click('#pzi')],
      ['zoom reset', (t) => t.click('#pzr')],
      ['as image', (t) => t.click('#pimg')],
      ['close image', (t) => t.click('#dlgx')],
      ['submit', (t) => t.click('#psend')],
      ['receipt', (t) => t.click('#confirm18')],
      ['close pad', (t) => t.click('#pclose')],
      ['refresh notes', (t) => t.click('#grefresh')],
      ['draft', (t) => t.click('[data-resume10]')],
      ['close draft', (t) => t.click('#pclose')],
    ],
  },
  studentPages: {
    who: 'learner1',
    steps: [
      ['report', (t) => t.go('report')],
      ['weak set', (t) => t.click('#weakset')],
      ['report again', (t) => t.go('report')],
      ['sync', (t) => t.click('#syncNow')],
      ['rooms', (t) => t.go('rooms')],
      ['students', (t) => t.go('students')],
      ['stats', (t) => t.go('stats')],
      ['login', (t) => t.go('login')],
      ['v28', (t) => t.go('v28')],
      ['v28 pick', (t) => t.click('[data-vpick]')],
      ['v28 answer', async (t) => (await t.fill({ '[id^=vin-]': '12' }), t.click('[data-vchk]'))],
      ['alerts', (t) => t.click('#bell27')],
      ['open alert', (t) => t.click('[data-alert27]')],
      ['read all', async (t) => (await t.click('#bell27'), t.click('#all27'))],
      ['close alerts', (t) => t.click('#close27')],
      ['edit profile', async (t) => (await t.go('home'), t.click('#hedit'))],
      ['logout', (t) => t.click('#accountLogout')],
    ],
  },
  phone: {
    who: 'learner1',
    viewport: { width: 390, height: 844 },
    touch: true,
    steps: [
      ['toc', (t) => t.click('#opentoc')],
      ['all', (t) => t.go('all')],
      ['open pad', (t) => t.click('[data-pad]')],
      ['finger', (t) => t.draw('touch')],
      ['pen after finger', (t) => t.draw('pen', 120)],
      ['finger scroll', (t) => t.draw('touch', 40, 1, true)],
      ['close', (t) => t.click('#pclose')],
    ],
  },
  coach: {
    who: 'coach',
    steps: [
      ['notes', (t) => t.go('notes')],
      ['filter', (t) => t.click('[data-status19=ask]')],
      ['student', (t) => t.click('[data-person19="1"]')],
      ['all students', (t) => t.click('[data-person19=all]')],
      ['search', (t) => t.fill({ '#name19': '연습2' })],
      ['search clear', (t) => t.fill({ '#name19': '' })],
      ['order', (t) => t.select('#sort19', 'student')],
      ['open', (t) => t.click('.open19')],
      ['ink', (t) => t.annotate()],
      ['ink undo', (t) => t.click('#undo9')],
      ['ink redo', (t) => t.click('#redo9')],
      ['comment', async (t) => (await t.fill({ '#dcm': '잘했어요' }), t.click('#save9'))],
      ['saved', (t) => t.click('#confirm18')],
      ['share', (t) => t.select('[data-gsh]', 'room')],
      ['next', (t) => t.click('#dlgin .top [data-gn]')],
      ['history', (t) => t.click('#dlgin [data-hist10]')],
      [
        'reply',
        async (t) => (await t.fill({ '#msg10': '이렇게 해 보세요' }), t.click('[data-action10=reply]')),
      ],
      ['reply saved', (t) => t.click('#confirm18')],
      ['done', (t) => t.click('[data-action10=done]')],
      ['done saved', (t) => t.click('#confirm18')],
      ['close', (t) => t.click('#dlgx')],
      ['seen', async (t) => (await t.click('[data-status19=new]'), t.click('#seen19'))],
      ['tasks', (t) => t.go('tasks')],
      ['task theme', (t) => t.click('[data-tadd]')],
      ['task save', async (t) => (await t.fill({ '#tt': '새 과제', '#tcode': 'A01' }), t.click('#tsave'))],
      ['task saved', (t) => t.click('#confirm18')],
      ['task delete', (t) => t.click('[data-tdel]')],
      ['task delete confirmed', (t) => t.click('[data-tdel]')],
      ['stats', (t) => t.go('stats')],
      ['stats refresh', (t) => t.click('#lrefresh')],
      ['stats set', (t) => t.click('#topset')],
      ['set', (t) => t.go('set')],
      ['given', (t) => t.go('sheet-' + t.task.id)],
      ['rooms', (t) => t.go('rooms')],
      ['students', (t) => t.go('students')],
      ['home', (t) => t.go('home')],
      ['alerts', (t) => t.click('#bell27')],
      ['close alerts', (t) => t.click('#close27')],
      ['logout', (t) => t.click('#accountLogout')],
    ],
  },
  admin: {
    who: 'teacher',
    steps: [
      ['rooms', (t) => t.go('rooms')],
      [
        'create',
        async (t) => (
          await t.fill({ '[data-title]': '2학년 B', '[data-mail]': 'coach@example.com' }),
          t.click('[data-room-op=create]')
        ),
      ],
      ['rotate', (t) => t.click('[data-room-op=rotate]')],
      ['pause', async (t) => (await t.open('main details'), t.click('[data-room-op=pause]'))],
      ['students', (t) => t.go('students')],
      ['remove', (t) => t.click('[data-room-op=remove]')],
      [
        'roster file',
        (t) =>
          t.page
            .locator('#file8')
            .setInputFiles('roster-template.xlsx')
            .catch(() => t.note('missing #file8')),
      ],
      ['stats', (t) => t.go('stats')],
      ['tasks', (t) => t.go('tasks')],
      ['notes', (t) => t.go('notes')],
      ['report', (t) => t.go('report')],
    ],
  },
  coachPhone: {
    who: 'coach',
    hash: '#notes',
    viewport: { width: 390, height: 844 },
    touch: true,
    steps: [
      ['student', (t) => t.click('[data-person19="0"]')],
      ['back', (t) => t.click('#back19')],
    ],
  },
};

const clean = (s) =>
  s
    .replace(/blob:[^"')&]+/g, 'BLOB')
    .replace(/data:image\/[^"')&]+/g, (x) => 'IMG' + md5(x))
    .replace(/ onclick="gOut\(\)"| data-logout=""/g, '');
async function snapshot(page) {
  return page.evaluate(() => {
    const html = (s) => document.querySelector(s)?.innerHTML ?? '';
    const on = (s) => document.querySelector(s)?.className;
    const values = [
      ...document.querySelectorAll(
        'main input,main select,main textarea,.pad input,.pad select,#dlg textarea',
      ),
    ].map((e) => (e.type === 'checkbox' ? e.checked : e.value));
    const image = (c) => (c && c.width ? c.toDataURL() : '');
    const pad = document.querySelector('#pad').classList.contains('on');
    return {
      hash: location.hash.replace(/sheet-.*/, 'sheet'),
      body: document.body.className,
      bar: document.querySelector('#accountBar').outerHTML,
      nav: html('#nav'),
      book: on('.book'),
      toc: html('#toc'),
      main: html('#main'),
      dialog: on('#dlg') + html('#dlgin'),
      ink: [...document.querySelectorAll('#dlgin canvas')].map(image).join('|'),
      pad: pad ? document.querySelector('#pad').outerHTML : '',
      paper: pad ? image(document.querySelector('#pc')) + image(document.querySelector('#pmap')) : '',
      toast: html('#toast'),
      receipt: document.querySelector('#receipt18').outerHTML,
      tray: document.querySelector('#tray27').outerHTML,
      values: JSON.stringify(values),
      saved: JSON.stringify(
        Object.entries(localStorage)
          .filter(([k]) => !/\.(syncDelta5|seed5|aq)$/.test(k))
          .sort(),
      ),
    };
  });
}
async function play(browser, root, data, script) {
  // A build folder with its own Code.gs is tested against that server.
  const own = root + '/Code.gs',
    { server, room, task } = seed(data, fs.existsSync(own) ? { source: own } : {});
  const calls = [],
    errors = [],
    trace = [];
  const s = await open(browser, root, server, script.who, { ...script, calls, errors });
  const { page } = s;
  let notes = [];
  const point = (type, kind, x, y) =>
    page.evaluate(
      ([type, kind, x, y]) => {
        const cv = document.querySelector('#pc');
        const r = cv.getBoundingClientRect();
        cv.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerType: kind,
            pointerId: kind === 'pen' ? 7 : 8,
            isPrimary: true,
            button: 0,
            buttons: type === 'pointerup' ? 0 : 1,
            clientX: r.left + x,
            clientY: r.top + y,
          }),
        );
      },
      [type, kind, x, y],
    );
  const t = {
    page,
    room,
    task,
    note: (m) => notes.push(m),
    go: (h) => page.evaluate((h) => (location.hash = h), h),
    async click(sel) {
      const el = page.locator(sel).first();
      if (!(await el.count())) return notes.push('missing ' + sel);
      await el.evaluate((e) => e.click());
    },
    async open(sel) {
      await page.evaluate((sel) => document.querySelectorAll(sel).forEach((d) => (d.open = true)), sel);
    },
    async fill(map, wait = 0) {
      for (const [sel, v] of Object.entries(map)) {
        const el = page.locator(sel).first();
        if (!(await el.count())) notes.push('missing ' + sel);
        else
          await el.evaluate((e, v) => {
            e.value = v;
            e.dispatchEvent(new Event('input', { bubbles: true }));
            e.dispatchEvent(new Event('change', { bubbles: true }));
          }, v);
      }
      if (wait) await page.waitForTimeout(wait);
    },
    select: (sel, v) => t.fill({ [sel]: v }),
    async draw(kind, dy = 0, lines = 3, vertical = false) {
      for (let k = 0; k < lines; k++) {
        const y0 = 300 + dy + k * 40;
        await point('pointerdown', kind, 90, y0);
        for (let i = 1; i <= 12; i++)
          await point(
            'pointermove',
            kind,
            vertical ? 90 : 90 + i * 14,
            vertical ? y0 + i * 9 : y0 + ((i * 7) % 11),
          );
        await point('pointerup', kind, vertical ? 90 : 258, vertical ? y0 + 108 : y0);
      }
      await page.waitForTimeout(1000); // draft autosave
    },
    async annotate() {
      await page.evaluate(() => {
        const cv = document.querySelector('.paper9 canvas'),
          r = cv.getBoundingClientRect();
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
              clientX: r.left + r.width * x,
              clientY: r.top + r.height * y,
            }),
          );
        send('pointerdown', 0.1, 0.1);
        for (let i = 1; i < 20; i++) send('pointermove', 0.1 + i * 0.03, 0.1 + (i % 5) * 0.02);
        send('pointerup', 0.7, 0.2);
      });
    },
  };
  const record = async (name) => {
    await s.settle();
    const snap = await snapshot(page);
    for (const k in snap) snap[k] = clean(String(snap[k]));
    // Background sync runs on timers, so its result is compared once at the end.
    const sent = calls
      .splice(0)
      .filter((raw) => !/"act":"(sync5|answer|access15)"/.test(raw))
      .map((raw) => {
        const q = JSON.parse(raw);
        for (const k of ['png', 'thumb23']) if (q[k]) q[k] = md5(q[k]);
        return JSON.stringify(q);
      })
      .sort()
      .join('\n');
    trace.push({
      name,
      snap: { ...snap, sent, notes: notes.join('; '), errors: errors.splice(0).join('\n') },
    });
    notes = [];
  };
  await page.waitForTimeout(400);
  await s.settle(700);
  await record('open');
  for (const [name, step] of script.steps) {
    await step(t);
    await page.waitForTimeout(30);
    await record(name);
  }
  await page.waitForTimeout(script.who ? 4500 : 0);
  await s.settle();
  const study = [...server.files.entries()]
    .filter(([k]) => !/^(cat|gz|variants|pack)/.test(k))
    .map(([, f]) => f.getBlob().getDataAsString())
    .filter((x) => x.startsWith('{'))
    .map((x) => x.replace(/\[1797987\d+,/g, '[T,'));
  const sheets = JSON.stringify([server.notes, server.sheets])
    .replace(/"?2026-12-23T[^"]+"?|1797987\d+|1797988\d+/g, 'T')
    .replace(/data:image[^"]+/g, (x) => md5(x));
  trace.push({
    name: 'server records',
    snap: { study: study.sort().join('\n'), sheets, errors: errors.join('\n') },
  });
  await page.close();
  return trace;
}
(async () => {
  const data = loadData(dataDir),
    browser = await launch(),
    only = process.env.ONLY?.split(',');
  let bad = 0,
    steps = 0;
  try {
    const jobs = Object.entries(scripts).filter(([name]) => !only || only.includes(name));
    await Promise.all(
      jobs.map(async ([name, script]) => {
        const [a, b] = await Promise.all([before, after].map((root) => play(browser, root, data, script)));
        a.forEach((x, i) => {
          steps++;
          if (process.env.VERBOSE && (x.snap.notes || x.snap.errors))
            console.log('  ', name, x.name, x.snap.notes, x.snap.errors);
          for (const k in x.snap) {
            const p = x.snap[k],
              q = b[i].snap[k];
            if (p === q) continue;
            bad++;
            let at = 0;
            while (p[at] === q[at]) at++;
            const cut = (v) => v.slice(Math.max(0, at - 60), at + 160);
            console.log(`DIFF ${name} / ${x.name} / ${k}\n  - ${cut(p)}\n  + ${cut(q)}`);
          }
        });
        console.log(name, a.length, 'steps compared');
      }),
    );
  } finally {
    await browser.close();
  }
  console.log(bad ? bad + ' differences' : `no differences in ${steps} steps`);
  process.exitCode = bad ? 1 : 0;
})();
