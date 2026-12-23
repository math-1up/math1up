// Data written by one server version must look the same to the next one, and back again.
// node tests/upgrade.cjs <live Code.gs> [new Code.gs]
const assert = require('node:assert/strict'),
  createServer = require('./mock-server.cjs');
const [live, next = 'Code.gs'] = process.argv.slice(2);
const png =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK2QAAAAASUVORK5CYII=';
const server = createServer({ source: live }),
  { run, post, props, sheets, notes, files } = server,
  ok = (r) => (assert(r.ok, JSON.stringify(r)), r);
const teachers = ['coach', 'second'],
  students = Array.from({ length: 12 }, (_, i) => ({
    sub: 'learner' + i,
    stu: { g: 1 + (i % 3), c: 1 + (i % 9), n: i + 1, name: '연습' + (i + 1) },
    coach: teachers[i % 2],
  }));
const devices = {};
for (const { sub } of students) {
  const d = (devices[sub] = { id: server.id(), key: server.id() + server.id() });
  props['device17:' + d.id] = JSON.stringify({ sub, key: d.key, email: sub + '@example.com', trusted: true });
}
function send(u, act, more) {
  const d = devices[u.sub];
  const ts = Date.now(),
    rand = server.id(),
    content = JSON.stringify({ act, owner17: u.sub, stu: u.stu, ...more }),
    mac = server.sign(['v17', d.id, ts, rand, content].join('\n'), d.key).toString('hex');
  return post(JSON.stringify({ device17: d.id, ts, rand, content, mac }));
}
const roomOf = (name) => run('teacher', 'boot').rooms.find((r) => r.title === name);
const noteBy = (u, p) => ({
  grade: u.stu.g,
  cls: u.stu.c,
  no: u.stu.n,
  name: u.stu.name,
  p,
  label: '문항 ' + p,
  room: roomOf(u.coach).id,
  png,
  r: '①',
  ok: p % 2 === 0,
});

// A school year on the live version: classes, approvals, one waiting student, tasks, notes, feedback, answers.
for (const t of teachers) ok(run('teacher', 'room6', { op: 'create', email: t + '@example.com', title: t }));
for (const u of students) {
  const room = roomOf(u.coach);
  ok(run(u.sub, 'room6', { op: 'join', stu: u.stu, code: room.code }));
  if (u.sub === 'learner11') continue; // still waiting for approval
  const member = roomOf(u.coach).members.find((m) => m.email === u.sub + '@example.com').id;
  ok(run(u.coach, 'room6', { op: 'approve', room: room.id, member }));
}
ok(run('teacher', 'room6', { op: 'create', email: 'coach@example.com', title: '쉬는 반' }));
ok(run('teacher', 'room6', { op: 'pause', room: roomOf('쉬는 반').id, paused: true }));
for (const t of teachers)
  ok(
    run(t, 'task_save', {
      room: roomOf(t).id,
      title: t + ' 과제',
      memo: '메모',
      due: '2026-12-30',
      ps: [2687, 268, 926, 0],
    }),
  );
const active = students.slice(0, 11);
for (const u of active) {
  for (const p of [0, 3, 0]) u.note = ok(send(u, 'submit', noteBy(u, p))).id;
  ok(run(u.coach, 'comment', { id: u.note, baseAt: 0, cm: '첨삭 ' + u.sub, ink: [['red', 1, 2, 3, 4]] }));
  ok(send(u, 'event10', { id: u.note, kind: 'ask', body: '질문 ' + u.sub }));
  ok(run(u.coach, 'share', { id: u.note, to: 'room' }));
  ok(
    send(u, 'answer', { items: [0, 1, 2].map((p) => ({ p, r: '①', ok: p > 0, first: true, t: 1e12 + p })) }),
  );
  ok(send(u, 'sync5', { delta: { a1: [1e12, ['①', true]], w3: [1e12, 1], s7: [1e12, 0] } }));
}
const stored = () => JSON.stringify([props, sheets, notes, [...files.keys()]]);
const seen = () =>
  JSON.stringify([
    ...['teacher', ...teachers, 'stranger'].flatMap((t) =>
      ['boot', 'notes', 'tasks', 'log', 'shared'].map((act) => run(t, act)),
    ),
    ...students.flatMap((u) => [
      ...['boot', 'notes', 'tasks', 'shared', 'access15'].map((act) => send(u, act, {})),
      send(u, 'sync5', { delta: {}, read23: true }),
      u.note && run(u.coach, 'coach9', { id: u.note, image18: true }),
      u.note && send(u, 'conversation10', { id: u.note }),
    ]),
  ]);

const data = stored(),
  view = seen();
assert(view.includes('첨삭 learner0') && view.includes('질문 learner0') && view.includes('쉬는 반'));
assert.equal(stored(), data, 'reading changes nothing');
server.load(next);
assert.equal(stored(), data, 'a new version changes no stored data');
assert.equal(seen(), view, 'every account sees the same classes, students, tasks, notes and feedback');
assert.equal(stored(), data);
assert.equal(send(students[11], 'submit', noteBy(students[11], 1)).err, 'approval_required');

// New work on the new version, then a rollback to the live version.
const before = notes.length;
const [u] = active;
assert.equal(ok(send(u, 'submit', noteBy(u, 0))).cnt, 3, 'the attempt number continues');
ok(send(u, 'answer', { items: [{ p: 9, r: '②', ok: true, first: true, t: 1e12 + 9, again: 1 }] }));
assert.deepEqual(Object.keys(ok(send(u, 'sync5', { delta: { w4: [1e12, 1] } })).events).sort(), [
  'a1',
  's7',
  'w3',
  'w4',
]);
ok(run('second', 'task_save', { room: roomOf('second').id, title: '새 과제', ps: [5, 6] }));
assert.equal(notes.length, before + 1);
assert.equal(
  JSON.stringify(notes.slice(0, before)),
  JSON.stringify(JSON.parse(data)[2]),
  'old rows are untouched',
);
const after = seen();
server.load(live);
assert.equal(seen(), after, 'the live version reads the new data the same way');
console.log(
  `보존 확인: 수업 ${run('teacher', 'boot').rooms.length}개, 학생 ${students.length}명(승인 대기 1명), 풀이 ${notes.length - 1}건, 과제 ${sheets['과제'].length - 1}건, 채점 ${sheets['채점기록'].length - 1}건`,
);
