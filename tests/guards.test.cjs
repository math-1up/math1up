const { test } = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const loadModule = require('./load-module.cjs');
const ctx = {};
vm.runInNewContext(fs.readFileSync('Code.gs', 'utf8'), ctx);

test('lock policy preserves authorization reads and locks mutations by default', () => {
  for (const act of ['sprites15', 'start16', 'catalog15', 'thumbs23', 'access15'])
    assert.equal(ctx.needsWriteLock_({ act }), false);
  for (const act of ['submit', 'comment', 'task_save', 'unknown', 'sync5'])
    assert.equal(ctx.needsWriteLock_({ act }), true);
  assert.equal(ctx.needsWriteLock_({ act: 'sync5', read23: true, delta: {} }), false);
  assert.equal(ctx.needsWriteLock_({ act: 'sync5', read23: true, delta: { x: 1 } }), true);
});
test('numeric or malformed assignment cells are never interpreted as a question ID', () => {
  for (const raw of [2.687e47, 3, null, '1,,3', '1.2', '-1', '9007199254740992'])
    assert.equal(ctx.taskQuestions_(raw).length, 0);
  assert.deepEqual([...ctx.taskQuestions_("'0,2687,926")], [0, 2687, 926]);
});
test('assignment write verifies target and IDs before reporting success', () => {
  let row,
    corrupt = false;
  ctx.Utilities = { getUuid: () => 'mock' };
  ctx.SpreadsheetApp = { flush() {} };
  ctx.props18_ = () => ({ m15_ready: 6418 });
  ctx.tab = () => ({
    getLastRow: () => 1,
    getMaxRows: () => 2,
    getRange: (r, c) => ({
      setNumberFormat: (f) => assert.equal(f, '@'),
      setValues: (rows) => {
        row = rows[0];
      },
      getValues: () => [[row[3], corrupt ? 2.687e47 : row[4]]],
      getValue: () => row[c - 1],
      clearContent: () => {
        row = null;
      },
    }),
  });
  const task = { title: 'test', target: '1-3, 1-4', room: 'mock', ps: [0, -1, 1.5, 2687, 268, 926] };
  assert(ctx.taskSave(task).ok);
  assert.equal(row[3], "'1-3, 1-4");
  assert.equal(row[4], "'0,2687,268,926");
  corrupt = true;
  assert.equal(ctx.taskSave(task).err, 'save_failed');
  assert.equal(row, null);
});
test('ranking respects explicit links, topic overlap, course and catalog order', () => {
  const problems = [[1], [2], [1], [1], [1]].map((th, i) => ({
    th,
    y: 2024,
    course20: i === 4 ? 'past' : 'now',
    sim: [1],
  }));
  const { similarProblems, state } = loadModule('similar-problems', 'state');
  Object.assign(state, {
    problems,
    themeByCode: { 1: { all: [4, 3, 2, 0] } },
    attempts: { 2: { ok: true }, 1: { ok: false } },
  });
  assert.deepEqual([...similarProblems(0)], [3, 1, 2]);
  state.attempts = {};
  assert.deepEqual([...similarProblems(0)], [2, 3, 1]);
});
