import { $ } from './dom.js';
import { state } from './state.js';
import { store } from './store.js';
import { recordChanges } from './study-sync.js';

export const saveRecords = () => {
  store.set('wrong', [...state.wrong]);
  store.set('set', state.worksheet);
  store.set('tries', state.attempts);
  updateCounts();
  recordChanges();
};
export const updateCounts = () => {
  $('#cw').textContent = state.wrong.size || '';
  $('#cs').textContent = state.isTeacher ? state.worksheet.length || '' : state.tasks.length || '';
};
