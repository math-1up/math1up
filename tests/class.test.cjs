// 30 authenticated sessions against the actual Apps Script handler, over local HTTP.
const http = require('node:http'),
  assert = require('node:assert/strict');
const { ctx, props, sheets, notes, files, count, id, sign, run, post, zip, strips } =
  require('./mock-server.cjs')();
const oldPNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK2QAAAAASUVORK5CYII=';
const thumb = 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA';
function newRoom(sub) {
  assert(run('teacher', 'room6', { op: 'create', email: sub + '@example.com', title: sub }).ok);
  return run('teacher', 'boot').rooms.find((r) => r.title === sub);
}
const room = newRoom('coach'),
  second = newRoom('other');
const peers = Array.from({ length: 30 }, (_, i) => ({
  sub: 'learner' + i,
  stu: { g: 1, c: 38, n: i + 1, name: '연습' + (i + 1) },
  id: id(),
  secret: id() + id(),
  i,
}));
for (const u of peers) {
  const s = u.sub;
  assert(run(s, 'room6', { op: 'join', stu: u.stu, code: room.code }).ok);
  const row = run('teacher', 'boot')
    .rooms.find((r) => r.id === room.id)
    .members.find((m) => m.email === s + '@example.com');
  u.member = row.id;
  assert(run('coach', 'room6', { op: 'approve', room: room.id, member: row.id }).ok);
  props['device17:' + u.id] = JSON.stringify({
    sub: s,
    key: u.secret,
    email: s + '@example.com',
    trusted: true,
  });
}
for (let i = 0; i < 100; i++)
  sheets['수업참여'].push([second.id, 'unrelated' + i, 'unused@example.com', 1, 1, 1, 'unused', 1, id(), 0]);
const makeNote = (u, p, png) => ({
  grade: 1,
  cls: 38,
  no: u.i + 1,
  name: u.stu.name,
  p,
  label: '연습 ' + p,
  room: room.id,
  png,
  ...(png === oldPNG ? {} : { thumb23: thumb }),
});
for (let n = 0; n < 4; n++)
  for (const u of peers) {
    const legacy = run(u.sub, 'submit', makeNote(u, n, oldPNG));
    assert(legacy.ok);
    const cm = run('coach', 'comment', {
      id: legacy.id,
      baseAt: 0,
      cm: '기존 첨삭 ' + n,
      ink: [['red', 10, 10, 20, 20]],
    });
    assert(cm.ok);
    if (n === 0) u.legacy = legacy.id;
  }
const prior = JSON.stringify(notes),
  priorFiles = Array.from(files.keys()),
  priorN = notes.length;
function packet(u, act, extra) {
  const ts = Date.now(),
    rand = id(),
    content = JSON.stringify({ act, owner17: u.sub, stu: u.stu, ...extra });
  return JSON.stringify({
    device17: u.id,
    ts,
    rand,
    content,
    mac: sign(['v17', u.id, ts, rand, content].join('\n'), u.secret).toString('hex'),
  });
}
let active = 0,
  peak = 0,
  total = 0,
  gate = [],
  path = '/' + id();
const server = http.createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== path) {
    res.writeHead(404).end();
    return;
  }
  let body = '';
  for await (const chunk of req) body += chunk;
  active++;
  peak = Math.max(peak, active);
  total++;
  await new Promise((resolve) => {
    gate.push(resolve);
    if (gate.length === 30) {
      let waiters = gate;
      gate = [];
      waiters.forEach((done) => done());
    }
  });
  const data = post(body);
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify(data));
  active--;
});

async function phase(act, payload, verify, lockCount) {
  const before = count.locks,
    start = performance.now();
  const results = await Promise.all(
    peers.map(async (u) => {
      const req = await fetch('http://127.0.0.1:' + server.address().port + path, {
        method: 'POST',
        body: packet(u, act, payload(u)),
        signal: AbortSignal.timeout(20000),
      });
      assert(req.ok);
      const j = await req.json();
      assert(j.ok, act + ' ' + u.i + ' ' + j.err);
      verify(j, u);
      return j;
    }),
  );
  if (lockCount !== undefined) assert.equal(count.locks - before, lockCount);
  console.log(
    act,
    results.length,
    'OK',
    count.locks - before,
    'write locks',
    Math.round(performance.now() - start),
    'ms/batch',
  );
}
async function test() {
  const requests = [];
  ctx.UrlFetchApp = {
    fetchAll: (xs) =>
      xs.map((x) => {
        requests.push(x);
        return { getResponseCode: () => 201 };
      }),
  };
  ctx.deliverAlerts27();
  assert(props.ready27);
  await phase(
    'push27',
    (u) => ({ quiet: false, endpoint: 'https://fcm.googleapis.com/fcm/send/test' + u.i }),
    (j) => assert(j.ok),
    30,
  );
  const questions = [2687, 268, 926, 1000, 1111, 2222, 1234, 2333, 3111, 31, 23, 0];
  const task = run('coach', 'task_save', { room: room.id, title: 'TEST', ps: questions });
  assert(task.ok);
  for (const sub of ['coach', peers[0].sub]) {
    const assigned = run(sub, 'tasks', { stu: peers[0].stu }).tasks.find((t) => t.id === task.id);
    assert(!assigned.broken);
    assert.deepEqual([...assigned.ps], questions);
  }
  assert(!run('other', 'tasks').tasks.some((t) => t.id === task.id));
  await phase(
    'access15',
    () => ({}),
    (j, u) => {
      assert.equal(j.alerts27.items[0].id, task.id);
      u.tag = j.alerts27.tag;
    },
    0,
  );
  await phase(
    'access15',
    (u) => ({ bell27: u.tag }),
    (j) => assert(!j.alerts27),
    0,
  );
  ctx.deliverAlerts27();
  assert.equal(requests.length, 30);
  ctx.deliverAlerts27();
  assert.equal(requests.length, 30);
  assert(
    requests.every((r) => !r.payload && !r.followRedirects && r.headers.Authorization.startsWith('vapid t=')),
  );
  console.log('30 eligible push recipients, no repeat, no personal data PASS');

  await phase(
    'start16',
    () => ({ zip: true, cache23: true }),
    (j, u) => {
      assert(j.allowed && j.zip === zip && j.vault23?.key);
      u.meta = j.vault23;
    },
    0,
  );
  assert.equal(new Set(peers.map((u) => u.meta.key)).size, 30);
  await phase(
    'start16',
    (u) => ({ zip: true, cache23: true, known23: u.meta.tag }),
    (j, u) => {
      assert(j.allowed && j.same23 && !j.zip && !j.data);
      assert.equal(j.vault23.key, u.meta.key);
    },
    0,
  );
  await phase(
    'boot',
    () => ({}),
    (j, u) => {
      assert.equal(j.rows.length, 4);
      assert(j.rows.every((r) => r.email === u.sub + '@example.com' && r.hasInk));
    },
    0,
  );
  await phase(
    'sprites15',
    (u) => ({ ids: [u.i % 12] }),
    (j, u) => assert.equal(j.images[u.i % 12], strips[u.i % 12]),
    0,
  );
  await phase(
    'sync5',
    () => ({ delta: {}, read23: true }),
    (j) => assert.deepEqual(j.events, {}),
    0,
  );
  await phase(
    'sync5',
    () => ({ delta: { w7: [Date.now(), 1] }, read23: true }),
    (j) => assert(j.events.w7),
    30,
  );
  await phase(
    'sync5',
    () => ({ delta: {}, read23: true }),
    (j) => assert(j.events.w7),
    0,
  );
  await phase(
    'answer',
    () => ({ items: [1, 2, 3, 4].map((p) => ({ p, ok: true, first: true, r: '1' })) }),
    (j) => assert.equal(j.n, 4),
    30,
  );
  await phase(
    'submit',
    (u) => makeNote(u, 0, thumb),
    (j, u) => {
      assert(j.id && j.cnt === 2);
      u.note = j.id;
    },
    30,
  );
  for (const u of peers)
    assert(
      run('coach', 'comment', { id: u.note, baseAt: 0, cm: '두 번째', ink: [['blue', 11, 12, 55, 99]] }).ok,
    );
  await phase(
    'thumbs23',
    (u) => ({ ids: [u.note, peers[(u.i + 1) % 30].note] }),
    (j, u) => assert.deepEqual(j.thumbs, [[u.note, thumb]]),
    0,
  );
  await phase(
    'coach9',
    (u) => ({ id: u.legacy, image18: true }),
    (j) => {
      assert.equal(j.src, oldPNG);
      assert.equal(j.cm, '기존 첨삭 0');
      assert.equal(j.ink.length, 1);
    },
    0,
  );
  await phase(
    'coach9',
    (u) => ({ id: u.note, image18: true }),
    (j) => {
      assert.equal(j.src, thumb);
      assert.equal(j.cm, '두 번째');
      assert.equal(j.ink.length, 1);
    },
    0,
  );
  await phase(
    'boot',
    () => ({}),
    (j, u) => {
      const r = j.rows.find((r) => r.p === 0);
      assert.equal(j.rows.length, 4);
      assert.equal(j.mine.length, 4);
      assert(
        r.cnt === 2 &&
          r.id === u.note &&
          r.history[0].cm === '기존 첨삭 0' &&
          r.history[0].id === u.legacy &&
          r.cm === '두 번째',
      );
    },
    0,
  );
  assert.equal(new Set(peers.map((u) => u.note)).size, 30);
  assert.equal(notes.length, priorN + 30);
  assert.equal(JSON.stringify(notes.slice(0, priorN)), prior);
  assert(priorFiles.every((k) => files.has(k)));
  assert.equal(peak, 30);
  assert(count.lookups > 0);
  const u = peers[0];
  assert(!run('other', 'coach9', { id: u.note }).ok);
  props.m23_revision = 'changed';
  const send = (act, q) => post(packet(u, act, q));
  assert(send('start16', { cache23: true, zip: true, known23: u.meta.tag }).zip);
  assert(run('coach', 'room6', { room: room.id, op: 'remove', member: u.member }).ok);
  const revoked = send('start16', { cache23: true, zip: true, known23: u.meta.tag });
  assert(!revoked.allowed && !revoked.vault23 && !revoked.data && !revoked.zip);
  for (let act of ['sprites15', 'thumbs23', 'coach9', 'notes', 'sync5'])
    assert.equal(send(act, { ids: [0] }).err, 'approval_required');
  console.log({ peak, total, legacyPreserved: priorN - 1, added: 30, revoked: true });
}
server.listen(0, '127.0.0.1', () =>
  test()
    .catch((e) => {
      console.error(
        String(e).slice(0, 200),
        e.stack?.split('\n').find((s) => s.includes('class.test.cjs')),
      );
      process.exitCode = 1;
    })
    .finally(() => {
      server.close();
      server.closeAllConnections();
    }),
);
