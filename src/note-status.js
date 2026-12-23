import { state } from './state.js';

export const normalizeNotes = (rows) =>
  rows.map((r) => ({
    ...r,
    g: r.g || 0,
    c: r.c || 0,
    n: r.n || 0,
    cnt: r.cnt || 1,
    cmAt: r.cmAt || 0,
    share: r.share || '',
  }));
export const noteRounds = (n) => [...(n.history || []), n];
export const STATUS_LABELS = {
  submitted: '제출',
  retry: '다시 풀기 요청',
  done: '해결 완료',
  review: '검토 중',
  ask: '학생 질문',
  reply: '선생님 답변',
  archive: '이전 첨삭',
};
export const hasQuestion = (n) => noteRounds(n).some((x) => x.ask);
export const hasUnread = (n) => noteRounds(n).some((x) => x.unread);
export const hasFeedback = (n) => !!(n.hasInk || n.cm);
export const readReceipt = (n) => (hasFeedback(n) ? (n.readAt >= n.cmAt ? '첨삭 열람' : '첨삭 미열람') : '');
export const noteSummary = (n) =>
  [
    n.cnt + '차',
    STATUS_LABELS[n.status] || '제출',
    state.isTeacher ? readReceipt(n) : n.unread ? '새 소식' : '',
    n.ask ? '답변 대기' : '',
  ]
    .filter(Boolean)
    .join(' · ');
export const unreadNoteCount = () =>
  state.isTeacher || !state.notes ? 0 : state.notes.filter(hasUnread).length;
