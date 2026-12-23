const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  createServer = require('./mock-server.cjs');

function classroom() {
  const server = createServer(),
    { run } = server,
    stu = { g: 1, c: 3, n: 5, name: '연습생' };
  assert(run('teacher', 'room6', { op: 'create', email: 'coach@example.com', title: 'A' }).ok);
  const room = run('teacher', 'boot').rooms[0];
  assert(run('learner', 'room6', { op: 'join', stu, code: room.code }).ok);
  const member = run('teacher', 'boot').rooms[0].members[0].id;
  assert(run('coach', 'room6', { op: 'approve', room: room.id, member }).ok);
  return { ...server, room, stu };
}
test('an answer sent again after a lost reply is stored once', () => {
  const { run, sheets, stu } = classroom(),
    send = (items) => run('learner', 'answer', { stu, items }),
    saved = () => sheets['채점기록'].length - 1;
  const first = { p: 3, r: '①', ok: true, first: true, t: 1000000 },
    second = { p: 3, r: '②', ok: false, first: false, t: 1009000 };
  assert.equal(send([first]).n, 1);
  const reply = send([{ ...first, again: 1 }, second]);
  assert(reply.ok);
  assert.equal(reply.n, 2, 'the browser may drop both from its queue');
  assert.equal(saved(), 2);
  assert.equal(
    send([
      { ...first, again: 1 },
      { ...second, again: 1 },
    ]).n,
    2,
  );
  assert.equal(saved(), 2);
  send([{ ...first, p: 4, again: 1 }]);
  assert.equal(saved(), 3, 'a send that never arrived is stored');
});
test("another student's identical answer is kept", () => {
  const { run, sheets, room, stu } = classroom(),
    peer = { ...stu, n: 6, name: '연습둘' },
    item = { p: 3, r: '①', ok: true, first: true, t: 1000000, again: 1 };
  run('peer', 'room6', { op: 'join', stu: peer, code: room.code });
  const id = run('teacher', 'boot').rooms[0].members.find((m) => m.email === 'peer@example.com').id;
  run('coach', 'room6', { op: 'approve', room: room.id, member: id });
  assert(run('learner', 'answer', { stu, items: [item] }).ok);
  assert(run('peer', 'answer', { stu: peer, items: [item] }).ok);
  assert.equal(sheets['채점기록'].length - 1, 2);
});
test('sharing with class 1-3 stays text and survives a later comment', () => {
  const { ctx, notes } = classroom(),
    row = Array(22).fill('');
  row[0] = new Date();
  row[8] = 'note1';
  notes.push(row);
  assert(ctx.share('note1', '1-3').ok);
  assert(notes[1].includes('1-3'));
  assert(ctx.comment({ cm: '좋아요' }, notes[1], 1).ok);
  assert(notes[1].includes('1-3'));
});
