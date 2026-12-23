import { canStudy } from './access.js';
import { callServer } from './api.js';
import { $ } from './dom.js';
import { problemLabel } from './exam-labels.js';
import { renderNote } from './ink.js';
import { cacheNoteImage, notePreviews, packNoteImage } from './note-images.js';
import { loadNotes } from './notes.js';
import { paper } from './paper.js';
import { saveDraft } from './paper-edit.js';
import { closeReceipt, receiptDialog, showReceipt } from './receipt.js';
import { isLoggedIn } from './session.js';
import { state } from './state.js';
import { studyProfile } from './student-info.js';
import { syncRecords, syncStatus } from './study-sync.js';

let submitting = false;
export async function submitSolution(st, name) {
  if (submitting) return;
  const session = state.session,
    btn = $('#psend'),
    pick = $('#roomPad'),
    rid = pick.hidden ? '' : pick.value,
    i = paper.i;
  const room = state.rooms.find((r) => r.id === rid && r.active);
  const problem = state.problems[i] ? problemLabel(state.problems[i]) : '';
  const msg = (s) => ($('#pmsg').textContent = s);
  const bad = (s, title = '제출 전 확인해 주세요') => {
    msg(s);
    showReceipt('error', title, s);
  };
  if (!isLoggedIn()) return bad('Google 계정으로 다시 로그인해 주세요.');
  if (state.isTeacher) return bad('학생 계정에서만 풀이를 제출할 수 있어요.');
  if (!paper.strokes.length) return bad('아직 쓴 풀이가 없어요. 풀이를 적은 다음 제출하세요.');
  if (!studyProfile(st) || !name) return bad('학년, 반, 번호, 이름을 확인하세요.');
  if (!room) return bad('제출할 수업을 선택하세요.');
  if (!canStudy() || !state.problems[i]) return bad('수업 승인 상태를 다시 확인하세요.');
  submitting = btn.disabled = true;
  saveDraft();
  const key = studyProfile(st);
  const where = room.title + ' · ' + problem;
  let sent = false;
  try {
    showReceipt('wait', '풀이를 제출하고 있어요', where + '\n저장 결과가 나올 때까지 잠시 기다려 주세요.');
    msg('선생님께 풀이를 제출하는 중…');
    if (key !== state.verifiedProfile) await syncRecords();
    if (session !== state.session || !canStudy()) return;
    if (key !== state.verifiedProfile)
      return bad('등록한 학년, 반, 번호, 이름과 동기화 상태를 확인하세요.\n' + syncStatus);
    const c = document.createElement('canvas');
    await renderNote(c, i, paper.strokes, paper.H, 1);
    if (session !== state.session || !canStudy()) return;
    const { png, thumb23 } = await packNoteImage(c);
    if (session !== state.session || !canStudy()) return;
    if (!/^data:image\/(?:png|webp);base64,/.test(png))
      return bad('풀이 이미지를 만들지 못했어요. 풀이 길이나 기기 메모리를 확인하세요.');
    sent = true;
    const result = await callServer({
      act: 'submit',
      room: rid,
      p: i,
      label: problem,
      name,
      grade: st.g,
      cls: st.c,
      no: st.n,
      r: state.attempts[i]?.r || '',
      ok: state.attempts[i] ? state.attempts[i].ok : null,
      png,
      thumb23,
    });
    if (!result.id) throw Error('receipt');
    if (thumb23 && session === state.session && canStudy()) {
      state.hasPreviews = true;
      notePreviews.set(result.id, thumb23);
    }
    if (session !== state.session || !canStudy()) return;
    const turn = (result.cnt || 1) + '차 풀이';
    state.notes = null;
    state.previousNotes = null;
    state.notesRequest = null;
    state.notesFailed = false;
    cacheNoteImage(result.id, png);
    msg(turn + ' 제출 완료 · 선생님 첨삭은 풀이노트에서 확인하세요.');
    showReceipt(
      'ok',
      '선생님께 풀이를 제출했어요',
      where +
        '\n' +
        turn +
        '가 저장됐어요. ' +
        (result.cnt > 1 ? '이전 풀이와 첨삭도 그대로 남아 있어요.' : '첨삭은 풀이노트에서 확인하세요.'),
    );
    loadNotes();
  } catch (err) {
    if (session !== state.session || !canStudy()) return;
    const known = {
      too_big: '풀이 이미지가 너무 커서 저장되지 않았어요.',
      forbidden: '현재 수업의 승인 상태를 확인하세요.',
      bad_note: '풀이 이미지를 확인해 주세요.',
      roster_locked: '수업에 등록된 학생 정보를 확인하세요.',
    };
    if (sent && !known[err?.code]) {
      state.notes = null;
      state.notesRequest = null;
      state.notesFailed = false;
      bad(
        '저장 응답을 받지 못했어요. 중복 제출을 피하려면 풀이노트에서 이번 회차를 먼저 확인하세요.',
        '제출 결과를 확인하지 못했어요',
      );
    } else bad(known[err?.code] || '연결 상태를 확인하고 다시 제출하세요.', '풀이를 제출하지 못했어요');
  } finally {
    submitting = btn.disabled = false;
    if (receiptDialog.dataset.kind === 'wait') closeReceipt();
  }
}
