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
const picture =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK2QAAAAASUVORK5CYII=';
// A signed request, as a browser that keeps its login sends it.
function device(server, sub, stu) {
  const id = server.id(),
    secret = server.id() + server.id();
  server.props['device17:' + id] = JSON.stringify({
    sub,
    key: secret,
    email: sub + '@example.com',
    trusted: true,
  });
  return (act, more) => {
    const ts = Date.now(),
      rand = server.id(),
      content = JSON.stringify({ act, owner17: sub, stu, ...more }),
      mac = server.sign(['v17', id, ts, rand, content].join('\n'), secret).toString('hex');
    return JSON.stringify({ device17: id, ts, rand, content, mac });
  };
}
const noteOf = (world, p = 3) => ({
  grade: 1,
  cls: 3,
  no: 5,
  name: '연습생',
  p,
  label: '연습 ' + p,
  room: world.room.id,
  png: picture,
});
test('a submission does its Drive work before the lock', () => {
  const world = classroom(),
    pack = device(world, 'learner', world.stu);
  world.post(pack('submit', noteOf(world))); // the first one also creates the folders
  const files = world.files.size;
  world.count.driveInLock = 0;
  const second = world.post(pack('submit', noteOf(world)));
  assert.equal(second.cnt, 2);
  assert.equal(world.count.driveInLock, 0);
  assert.equal(world.files.size, files + 1);
  const [first, again] = world.notes.slice(1);
  assert.equal(again[21], first[8], 'both attempts belong to one thread');
});
test('a student removed while waiting for the lock leaves no row and no picture', () => {
  const world = classroom(),
    pack = device(world, 'learner', world.stu);
  world.post(pack('submit', noteOf(world)));
  const files = world.files.size,
    rows = world.notes.length,
    member = world.run('teacher', 'boot').rooms[0].members[0].id;
  world.hooks.lock = () =>
    assert(world.run('coach', 'room6', { op: 'remove', room: world.room.id, member }).ok);
  assert.equal(world.post(pack('submit', noteOf(world))).ok, false);
  assert.equal(world.files.size, files);
  assert.equal(world.notes.length, rows);
});
test('a repeated request is stored once', () => {
  const world = classroom(),
    pack = device(world, 'learner', world.stu);
  world.post(pack('submit', noteOf(world)));
  const files = world.files.size,
    request = pack('submit', noteOf(world, 4));
  world.hooks.lock = () => assert(world.post(request).ok); // the copy arrives first
  assert.equal(world.post(request).err, 'duplicate17');
  assert.equal(world.post(request).err, 'duplicate17');
  assert.equal(world.files.size, files + 1);
  assert.equal(world.notes.length, 3);
});
test('two students starting a class at once share one class folder', () => {
  const { ctx, hooks, folders } = classroom(),
    who = (n) => [n + '@example.com', { g: 2, c: 7, n, name: '연습' + n }];
  hooks.lock = () => ctx.studentFolder(...who(2));
  ctx.studentFolder(...who(1));
  const [grade, ...rest] = folders.get('root').children;
  assert.equal(rest.length, 0);
  assert.equal(grade.children.length, 1);
  assert.equal(grade.children[0].children.length, 2);
});
test('two devices of one student saving at once keep both records', () => {
  const world = classroom(),
    [tablet, phone] = [0, 1].map(() => device(world, 'learner', world.stu)),
    sync = (pack, key) => world.post(pack('sync5', { delta: { [key]: [Date.now(), 1] } }));
  assert(sync(tablet, 'w1').ok);
  world.count.driveInLock = 0;
  assert(sync(tablet, 'w2').ok);
  assert.equal(world.count.driveInLock, 1, 'only the write is inside the lock');
  world.hooks.lock = () => assert(sync(phone, 'w3').ok);
  const merged = sync(tablet, 'w4').events;
  assert.deepEqual(Object.keys(merged).sort(), ['w1', 'w2', 'w3', 'w4']);
  const stored = world.post(tablet('sync5', { delta: {}, read23: true })).events;
  assert.deepEqual(Object.keys(stored).sort(), ['w1', 'w2', 'w3', 'w4']);
});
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
