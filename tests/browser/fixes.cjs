// Behaviour that differs on purpose from the old build.
// node tests/browser/fixes.cjs <build folder> <question data folder>
const assert = require('node:assert/strict');
const { launch, loadData, seed, open, START } = require('./session.cjs');
const [root, dataDir] = process.argv.slice(2);

const pen = (page, target, steps) =>
  page.evaluate(
    ([target, steps]) => {
      const cv = document.querySelector(target),
        r = cv.getBoundingClientRect();
      cv.setPointerCapture = () => {};
      for (const [type, pointerType, pointerId, x, y] of steps)
        cv.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerType,
            pointerId,
            isPrimary: true,
            button: 0,
            buttons: type === 'pointerup' ? 0 : 1,
            clientX: r.left + x,
            clientY: r.top + y,
          }),
        );
    },
    [target, steps],
  );
const stroke = (kind, id, y) => [
  ['pointerdown', kind, id, 90, y],
  ['pointermove', kind, id, 160, y + 10],
  ['pointermove', kind, id, 240, y],
  ['pointerup', kind, id, 240, y],
];
const later = async (s, minutes) => {
  s.now = (s.now || START + 60000) + minutes * 60000;
  await s.page.clock.setFixedTime(s.now);
  await s.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await s.settle();
};
const checks = {
  async 'a lost connection keeps the pad open, a refusal still closes it'(browser, data) {
    const world = seed(data),
      s = await open(browser, root, world.server, 'learner0', { hash: '#s-0' });
    await s.settle();
    await s.page.evaluate(() => document.querySelector('[data-pad="0"]').click());
    await s.page.waitForSelector('#pad.on');
    await pen(s.page, '#pc', stroke('pen', 7, 300));
    s.net.offline = true;
    await later(s, 4);
    await s.page.waitForFunction(
      () => document.querySelector('#toast').textContent.includes('연결이 끊겼어요'),
      null,
      { timeout: 45000 },
    );
    assert(await s.page.evaluate(() => document.querySelector('#pad').classList.contains('on')));
    s.net.offline = false;
    await later(s, 2);
    assert(await s.page.evaluate(() => document.querySelector('#pad').classList.contains('on')));
    const calls = s.calls.length;
    const member = world.server
      .run('teacher', 'boot')
      .rooms.find((r) => r.id === world.room.id)
      .members.find((m) => m.email === 'learner0@example.com').id;
    assert(world.server.run('coach', 'room6', { op: 'remove', room: world.room.id, member }).ok);
    await later(s, 2);
    assert(s.calls.length > calls);
    assert.deepEqual(
      await s.page.evaluate(() => [
        document.querySelector('#pad').classList.contains('on'),
        document.body.classList.contains('gate15'),
      ]),
      [false, true],
      'a removed student loses access even while writing',
    );
    assert.deepEqual(s.errors, []);
  },
  async 'a lost connection with nothing open still closes the questions'(browser, data) {
    const s = await open(browser, root, seed(data).server, 'learner0', { hash: '#all' });
    await s.settle();
    s.net.offline = true;
    await later(s, 4);
    await s.page.waitForFunction(() => document.body.classList.contains('gate15'), null, { timeout: 45000 });
  },
  async 'the teacher pen wins over a palm'(browser, data) {
    const s = await open(browser, root, seed(data).server, 'coach', { hash: '#notes' });
    await s.settle();
    await s.page.evaluate(() => document.querySelector('.open19').click());
    await s.page.waitForSelector('#undo9');
    const cv = '.paper9 canvas',
      marks = async () => {
        const image = () => s.page.evaluate((cv) => document.querySelector(cv).toDataURL(), cv);
        let n = 0;
        const last = await image();
        while (!(await s.page.evaluate(() => document.querySelector('#undo9').disabled))) {
          await s.page.evaluate(() => document.querySelector('#undo9').click());
          n++;
        }
        for (let i = 0; i < n; i++) await s.page.evaluate(() => document.querySelector('#redo9').click());
        assert.equal(await image(), last, 'undo and redo restore the marks');
        return n;
      };
    await pen(s.page, cv, stroke('touch', 3, 60));
    assert.equal(await marks(), 1, 'a finger writes until a pen is used');
    // The palm lands first and stays down while the pen writes.
    await pen(s.page, cv, [
      stroke('touch', 3, 120)[0],
      stroke('touch', 3, 120)[1],
      ...stroke('pen', 7, 180),
      stroke('touch', 3, 120)[3],
    ]);
    assert.equal(await marks(), 2, 'only the pen stroke is added');
    await pen(s.page, cv, stroke('touch', 4, 240));
    assert.equal(await marks(), 2, 'a later palm is ignored');
    await pen(s.page, cv, stroke('mouse', 1, 240));
    assert.equal(await marks(), 3, 'a mouse still writes');
    assert.deepEqual(s.errors, []);
  },
};
(async () => {
  const data = loadData(dataDir),
    browser = await launch();
  await Promise.all(
    Object.entries(checks).map(([name, check]) =>
      check(browser, data).then(
        () => console.log('ok  ', name),
        (e) => {
          process.exitCode = 1;
          console.log('FAIL', name, e.message.slice(0, 500));
        },
      ),
    ),
  );
  await browser.close();
})();
