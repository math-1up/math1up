import { mountAnnotation } from './annotation.js';
import { callServer } from './api.js';
import { roomName } from './classes.js';
import { $, esc, toast } from './dom.js';
import { updateNav } from './nav.js';
import { fetchNote } from './note-images.js';
import { hasFeedback, noteRounds, noteSummary, readReceipt, STATUS_LABELS } from './note-status.js';
import { leaveNote, markSeen } from './notes.js';
import { openPad } from './pad.js';
import { draftKey } from './paper-edit.js';
import { closeDialog } from './problem-dialog.js';
import { showReceipt } from './receipt.js';
import { state } from './state.js';
import { store } from './store.js';
import { formatTime, studentLabel } from './student-info.js';
import { visibleNotes } from './teacher-desk.js';

const applyStatus = (n, s) => {
  for (const key of ['status', 'ask', 'readAt', 'notice', 'unread']) n[key] = s[key];
  updateNav();
};
export function commentSaved(n) {
  n.notice = n.cmAt;
  n.unread = hasFeedback(n);
  const tag = $('#dlgin .bar10 strong');
  if (tag && state.openNote?.n === n) tag.textContent = noteSummary(n);
}
async function markNoticeRead(n, notice) {
  if (state.isTeacher || !notice || !n.unread) return;
  try {
    const res = await callServer({ act: 'event10', kind: 'read', id: n.id, notice });
    if ((n.notice || 0) <= notice) applyStatus(n, res);
  } catch (e) {
    toast(e.code === 'stale' ? '새 내용이 있어요. 새로고침해 주세요' : '열람 기록을 저장하지 못했어요');
  }
}
export async function markFeedbackSeen(n, data) {
  if (state.isTeacher || !data?.cmAt || data.cmAt <= n.readAt || (!data.ink.length && !data.cm)) return;
  try {
    const res = await callServer({ act: 'event10', kind: 'view', id: n.id, cmAt: data.cmAt });
    if ((n.notice || 0) <= res.notice) applyStatus(n, res);
  } catch (e) {
    toast('열람 기록을 저장하지 못했어요. 다시 열어 주세요');
  }
}
export function coachingStrip(n, k) {
  const prev = (n.history || []).filter((x) => (state.isTeacher ? x.ask : x.unread));
  return `<div class="strip10"><strong>${esc(noteSummary(n))}</strong>
  ${prev.length ? `<div>${prev.map((x) => x.cnt + '차').join(', ')} · ${state.isTeacher ? '답변 대기' : '새 소식'}</div>` : ''}
  <div class="row"><button type="button" class="btn g" data-hist10="${k}">${state.isTeacher ? '코칭 기록 · 답변' : '코칭 기록 · 질문하기'}</button>
  ${n.history?.length ? `<button class="btn g" type="button" data-cmp10="${k}">풀이 비교</button>` : ''}</div></div>`;
}
export function retryProblem(n, fresh) {
  if (!n || state.isTeacher) return;
  if (n.room && !state.rooms.some((r) => r.active && r.id === n.room)) {
    toast('현재 참여 중인 수업에서만 다시 제출할 수 있어요');
    return;
  }
  if (
    fresh &&
    store.get(draftKey(n.p), null) &&
    !confirm(
      '제출 기록은 그대로 남습니다. 이 기기에서 작성 중인 초안은 새 풀이를 쓰면 바뀝니다. 빈 종이를 열까요?',
    )
  )
    return;
  if (!leaveNote()) return;
  if (state.noteDialogOpen) closeDialog();
  openPad(n.p, { room: n.room || 'legacy', fresh });
}
async function roundPanel(el, n, archive) {
  el.innerHTML = '<p class="area">풀이를 불러오는 중…</p>';
  const [src, data] = await fetchNote(n.id, archive);
  const im = new Image();
  im.src = src;
  im.alt = n.cnt + '차 풀이';
  await im.decode();
  if (!el.isConnected) return;
  el.innerHTML = `<div class="row"><b>${n.cnt}차 ${archive ? '이전 첨삭' : esc(STATUS_LABELS[n.status] || '제출')}</b><span class="area">${formatTime(n.at)} · ${n.ok === true ? '정답' : n.ok === false ? '오답' : '채점 안 함'}</span>
    ${data.ink.length ? '<button type="button" class="lnk">원본만 보기</button>' : ''}</div>
    ${data.cm ? `<p class="msg10">${esc(data.cm)}</p>` : ''}<div class="paper9"><canvas aria-label="첨삭"></canvas></div>`;
  mountAnnotation({ n }, im, data.ink, el.querySelector('.paper9'));
  const toggle = el.querySelector('button');
  if (toggle)
    toggle.onclick = () => {
      const cv = el.querySelector('canvas');
      cv.hidden = !cv.hidden;
      toggle.textContent = cv.hidden ? '첨삭 보기' : '원본만 보기';
    };
  return data;
}
export async function openCoaching(k, compare = false, idx, archive = 0) {
  const root = state.notes?.[k];
  if (!root || !leaveNote()) return;
  if (state.isTeacher && !state.noteDialogOpen) state.noteOrder = visibleNotes.slice();
  const all = noteRounds(root),
    focus = all.findIndex((x) => (state.isTeacher ? x.ask : x.unread));
  idx = idx ?? (compare || focus < 0 ? all.length - 1 : focus);
  const n = all[idx],
    draft = (state.openNote = { n, k, dirty: false, busy: false });
  state.noteDialogOpen = true;
  const dlg = $('#dlg'),
    box = $('#dlgin');
  box.classList.toggle('wide10', compare);
  box.innerHTML = `<div class="top"><b>${esc(studentLabel(root))} · ${esc(root.label)} · ${compare ? '풀이 비교' : '코칭 기록'}</b><button class="btn g" type="button" id="dlgx">닫기</button></div>
  <div class="row rounds10">${all.map((r, i) => `<button type="button" class="btn ${i === idx && !compare ? '' : 'g'}" data-round10="${i}">${esc(noteSummary(r))}</button>`).join('')}
  ${all.length > 1 ? `<button class="btn ${compare ? '' : 'g'}" type="button" data-cmp10="${k}">풀이 비교</button>` : ''}</div>
  <p class="area">${esc(root.room ? roomName(root.room) : '기존 제출함')} · 보관 중인 풀이 ${all.length}개${all[0].cnt > 1 ? ' · 기록 보관을 시작하기 전 회차는 표시되지 않아요.' : ''}</p>
  <div id="body10"></div>`;
  dlg.classList.add('on');
  dlg.scrollTop = 0;
  box
    .querySelectorAll('[data-round10]')
    .forEach((b) => (b.onclick = () => openCoaching(k, false, +b.dataset.round10)));
  const body = $('#body10');
  if (compare) {
    const option = (i) =>
      all
        .map(
          (r, j) =>
            `<option value="${j}" ${i === j ? 'selected' : ''}>${r.cnt}차 · ${formatTime(r.at)}</option>`,
        )
        .join('');
    body.innerHTML = `<div class="pair10">${[all.length - 2, all.length - 1].map((i, j) => `<section><select aria-label="${j ? '오른쪽' : '왼쪽'} 회차">${option(i)}</select><div></div></section>`).join('')}</div>`;
    body.querySelectorAll('select').forEach((sel) => {
      const load = () => {
        const panel = document.createElement('div');
        sel.nextElementSibling.replaceWith(panel);
        const target = all[+sel.value];
        roundPanel(panel, target)
          .then((data) => markFeedbackSeen(target, data))
          .catch(() => (panel.textContent = '다시 선택해 주세요.'));
      };
      sel.onchange = load;
      load();
    });
    return;
  }
  body.innerHTML = '<p class="area">코칭 기록을 불러오는 중…</p>';
  try {
    const log = await callServer({ act: 'conversation10', id: n.id });
    if (state.openNote !== draft) return;
    applyStatus(n, log);
    const current = box.querySelector(`[data-round10="${idx}"]`);
    const refreshLabel = () => {
      if (state.openNote === draft) current.textContent = noteSummary(n);
    };
    refreshLabel();
    const revisions = log.events.filter((e) => e.kind === 'archive'),
      msgs = log.events.filter((e) => e.kind !== 'archive');
    body.innerHTML = `<div class="bar10 row">
    ${
      log.latest && state.isTeacher
        ? `<button class="btn g" data-gn="${k}" type="button">첨삭하기</button>${['retry', 'done', 'review']
            .filter((t) => t !== n.status && (t !== 'review' || ['done', 'retry'].includes(n.status)))
            .map(
              (t) =>
                `<button type="button" class="btn g" data-action10="${t}">${t === 'review' ? '검토 재개' : STATUS_LABELS[t]}</button>`,
            )
            .join('')}`
        : ''
    }
    ${!state.isTeacher && log.latest ? `<button class="btn" type="button" data-gre="${k}">다시 풀기</button>` : ''}
    ${state.isTeacher && readReceipt(n) ? `<span>${readReceipt(n)}${n.readAt >= n.cmAt ? ' · ' + formatTime(n.readAt) : ''}</span>` : ''}</div>
    <section class="talk10"><b>${n.cnt}차 · 질문과 답변</b>
    ${msgs.map((e) => `<div class="msg10"><small>${STATUS_LABELS[e.kind]} · ${formatTime(e.at)}</small>${e.body ? '<br>' + esc(e.body) : ''}</div>`).join('')}
    <div class="row"><textarea class="cm" id="msg10" maxlength="1000" placeholder="${state.isTeacher ? '학생에게 답변을 남겨 주세요' : '궁금한 부분을 선생님께 질문하세요'}"></textarea><button type="button" class="btn" data-action10="${state.isTeacher ? 'reply' : 'ask'}">${state.isTeacher ? '답변 보내기' : '질문하기'}</button></div></section>
    ${revisions.length ? `<label>첨삭 이력 <select id="rev10"><option value="0">최종 첨삭</option>${revisions.map((e, i) => `<option value="${e.row}" ${archive === e.row ? 'selected' : ''}>수정 전 ${i + 1} · ${formatTime(e.at)}</option>`).join('')}</select></label>` : ''}
    <div id="image10"></div>`;
    if ($('#rev10')) $('#rev10').onchange = (e) => openCoaching(k, false, idx, +e.target.value);
    const input = $('#msg10');
    input.oninput = () => (draft.dirty = !!input.value.trim());
    body.querySelectorAll('[data-action10]').forEach(
      (b) =>
        (b.onclick = async () => {
          const kind = b.dataset.action10,
            chat = ['ask', 'reply'].includes(kind);
          if (draft.busy) return;
          if (chat && !input.value.trim()) {
            input.focus();
            return;
          }
          if (!chat && draft.dirty) {
            toast('작성한 답변을 먼저 보내 주세요');
            return;
          }
          draft.busy = true;
          input.disabled = true;
          b.disabled = true;
          try {
            const res = await callServer({
              act: 'event10',
              id: n.id,
              kind,
              status: n.status,
              body: chat ? input.value : '',
            });
            applyStatus(n, res);
            draft.dirty = false;
            draft.busy = false;
            showReceipt(
              'ok',
              chat
                ? state.isTeacher
                  ? '답변을 보냈어요'
                  : '질문을 보냈어요'
                : STATUS_LABELS[kind] || '기록을 저장했어요',
              n.cnt + '차 풀이 · ' + n.label,
            );
            openCoaching(k, false, idx);
          } catch (e) {
            draft.busy = false;
            input.disabled = false;
            b.disabled = false;
            toast(
              e.code === 'stale'
                ? '기록이 바뀌었어요. 새로고침해 주세요'
                : '저장하지 못했어요. 다시 시도해 주세요',
            );
          }
        }),
    );
    const data = await roundPanel($('#image10'), n, archive);
    if (draft !== state.openNote || archive || !data) return;
    if (data.cmAt !== log.cmAt) {
      toast('새 소식이 있어요. 기록을 다시 열어 주세요');
      return;
    }
    if (!state.isTeacher) {
      if (log.unread) await markNoticeRead(n, log.notice);
      else await markFeedbackSeen(n, data);
      refreshLabel();
    } else if (n === root) markSeen([n]);
  } catch (e) {
    if (state.openNote === draft)
      ($('#image10') || body).textContent = '기록을 불러오지 못했어요. 회차를 다시 선택해 주세요.';
  }
}
