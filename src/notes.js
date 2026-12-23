import { canStudy } from './access.js';
import { mountAnnotation } from './annotation.js';
import { callServer } from './api.js';
import { boot } from './boot.js';
import { applyRooms, roomName } from './classes.js';
import { coachingStrip, markFeedbackSeen } from './coaching.js';
import { $, esc, toast } from './dom.js';
import { updateNav } from './nav.js';
import { fetchNote, noteImage } from './note-images.js';
import { hasFeedback, hasUnread, normalizeNotes, noteSummary, unreadNoteCount } from './note-status.js';
import { route } from './router.js';
import { state } from './state.js';
import { formatTime, studentLabel } from './student-info.js';
import { desk, deskView, paintDesk, visibleNotes } from './teacher-desk.js';

function shareField(n, k) {
  return `<div class="share19"><select data-gsh="${k}" aria-label="모범 풀이로 공유">${(n.room
    ? [
        ['', '모범 풀이 공유 안 함'],
        ['room', '이 수업에만 공유'],
      ]
    : [
        ['', '모범 풀이 공유 안 함'],
        ...(n.g && n.c ? [[n.g + '-' + n.c, `${n.g}학년 ${n.c}반에 공유`]] : []),
        ...(n.g ? [[String(n.g), `${n.g}학년 전체에 공유`]] : []),
        ['전체', '모든 학생에게 공유'],
      ]
  )
    .map(([v, l]) => `<option value="${esc(v)}"${n.share === v ? ' selected' : ''}>${l}</option>`)
    .join('')}</select></div>`;
}
function noteCard(n, withWho) {
  const k = state.notes.indexOf(n),
    newCm = !state.isTeacher && hasUnread(n);
  return `<article class="nc ${newCm ? 'new' : ''}"><button class="th" data-gn="${k}" type="button" aria-label="${esc(n.label)} 풀이 크게 보기"><img data-gimg="${k}" alt=""></button>
  <div><b class="serif">${esc(n.label || '')}</b>${newCm ? '<span class="badge">새 소식</span>' : ''}
  <div class="area">${n.room ? esc(roomName(n.room)) + ' · ' : ''}${withWho ? esc(studentLabel(n)) + ' · ' : ''}${formatTime(n.at)}${n.cnt > 1 ? ` · 다시 제출 ${n.cnt - 1}회` : ''} · ${n.ok === true ? '<span class="ok">정답</span>' : n.ok === false ? `오답(${esc(n.r)})` : '채점 안 함'}</div></div>
  ${coachingStrip(n, k)}
  ${hasFeedback(n) ? `<button type="button" class="btn g" data-gn="${k}">선생님 첨삭 보기</button>` : ''}
  <div class="cmv ${n.cm ? '' : 'none'}">${n.cm ? '선생님: ' + esc(n.cm) : n.hasInk ? '풀이 위에 첨삭이 있어요' : '아직 선생님 코멘트가 없어요'}</div>
  <div class="row"><button class="btn g" data-resume10="${k}" type="button">초안 열기</button><button class="btn" data-gre="${k}" type="button">다시 풀기</button></div></article>`;
}
function notesContent(head) {
  if (state.isTeacher) return (state.notesFailed ? head : '') + deskView();
  if (!state.isTeacher && state.sharedSolutions.length) {
    const sh = `<div class="dhead" style="margin-top:28px"><h2>선생님이 고른 모범 풀이</h2><span class="area">이름 없이 공유돼요</span></div><div class="ncards">${state.sharedSolutions.map((x) => `<article class="nc"><button class="th" data-sopen="${esc(x.id)}" type="button"><img data-simg="${esc(x.id)}" alt=""></button><div><b class="serif">${esc(x.label || '')}</b></div><div class="row"><a class="btn g" style="display:inline-flex;align-items:center;text-decoration:none" href="#p-${x.p}">문항 보기</a></div></article>`).join('')}</div>`;
    head = head;
    const own = state.notes.length
      ? ownNotes(head)
      : head +
        '<div class="empty">아직 제출한 풀이노트가 없어요. 문항 아래 ‘태블릿으로 풀기’로 풀고 제출해 보세요.</div>';
    return own + sh;
  }
  return ownNotes(head);
}
function ownNotes(head) {
  if (!state.notes.length)
    return (
      head +
      `<div class="empty">${state.isTeacher ? '아직 제출된 풀이노트가 없어요. 학생이 문항 아래 ‘태블릿으로 풀기’에서 쓰고 제출하면 여기에 모여요.' : '제출한 풀이노트가 없어요. 문항 아래 ‘태블릿으로 풀기’로 풀고 제출해 보세요.'}</div>`
    );
  const tb = `<button class="btn g" id="grefresh" type="button">새로고침</button>`;
  if (!state.isTeacher) {
    const me = state.notes[0],
      newc = unreadNoteCount();
    return (
      head +
      `<div class="tools"><span>${esc(studentLabel(me))} · 제출 ${state.notes.length}문항${newc ? ` · 새 소식 ${newc}개` : ''}</span><span style="margin-left:auto">${tb}</span></div>
    <p class="area">다시 풀기는 빈 종이를 열어요. 제출한 풀이와 첨삭은 그대로 남습니다. 코칭 기록에서 회차별 질문과 답변을 확인하세요.</p>
    <div class="ncards">${state.notes.map((n) => noteCard(n)).join('')}</div>`
    );
  }
  return head;
}
export async function markSeen(list) {
  const pending = list.filter((n) => !n.seen);
  for (let i = 0; i < pending.length; i += 500) {
    const group = pending.slice(i, i + 500);
    try {
      await callServer({ act: 'seen', ids: group.map((n) => n.id) });
    } catch {
      return false;
    }
    group.forEach((n) => (n.seen = true));
  }
  if (pending.length) updateNav();
  return true;
}
export async function openNote(k) {
  const n = state.notes?.[k];
  if (!n || !leaveNote()) return;
  if (state.isTeacher && !state.noteDialogOpen) state.noteOrder = visibleNotes.slice();
  state.noteDialogOpen = true;
  $('#dlgin').classList.remove('wide10');
  const draft = (state.openNote = { n, k, dirty: false, busy: false });
  const list =
      state.isTeacher && state.noteOrder.includes(n)
        ? state.noteOrder
        : state.isTeacher
          ? state.notes.filter((r) => r.email === n.email)
          : state.notes,
    pos = list.indexOf(n);
  $('#dlgin').innerHTML =
    `<div class="top"><b class="serif">${esc(studentLabel(n))} · ${esc(n.label || '')}</b><span style="display:flex;gap:6px">${pos > 0 ? `<button class="btn g" data-gn="${state.notes.indexOf(list[pos - 1])}" type="button">← 이전</button>` : ''}${pos < list.length - 1 ? `<button class="btn g" data-gn="${state.notes.indexOf(list[pos + 1])}" type="button">다음 →</button>` : ''}<button class="btn g" id="dlgx" type="button">닫기</button></span></div>
  <div class="area">${formatTime(n.at)}${n.cnt > 1 ? ` · 다시 제출 ${n.cnt - 1}회` : ''} · ${n.ok === true ? '정답' : n.ok === false ? `오답(${esc(n.r)})` : '채점 안 함'} · <a href="#p-${n.p}">문항 보기</a></div>
  <div class="row bar10"><strong>${esc(noteSummary(n))}</strong><button type="button" class="btn g" data-hist10="${k}">${state.isTeacher ? '코칭 기록 · 답변' : '코칭 기록 · 질문하기'}</button>${n.history?.length ? `<button type="button" class="btn g" data-cmp10="${k}">풀이 비교</button>` : ''}</div>${state.isTeacher ? shareField(n, k) : ''}
  <p class="area" id="dload">풀이와 첨삭을 불러오는 중…</p>`;
  $('#dlg').classList.add('on');
  $('#dlg').scrollTop = 0;

  try {
    const [src, data] = await fetchNote(n.id);
    const im = new Image();
    im.alt = '학생 풀이';
    im.src = src;
    await im.decode();
    if (draft !== state.openNote) return;
    if (state.isTeacher && !n.seen)
      markSeen([n]).then((ok) => {
        if (!ok && canStudy()) toast('읽음 표시를 저장하지 못했어요.');
        else if (!state.noteDialogOpen && state.view === 'notes') paintDesk(true);
      });
    Object.assign(n, { cm: data.cm, cmAt: data.cmAt, hasInk: !!data.ink.length });
    mountAnnotation(draft, im, data.ink);
    if (!state.isTeacher) {
      await markFeedbackSeen(n, data);
      if (state.openNote === draft) $('#dlgin .bar10 strong').textContent = noteSummary(n);
    }
  } catch (e) {
    if (draft === state.openNote && $('#dload'))
      $('#dload').textContent =
        e.code === 'stale'
          ? '다른 곳에서 수정했어요. 작성한 글을 복사하고 새로고침해 주세요.'
          : '풀이를 불러오지 못했어요. 닫고 다시 열어 주세요.';
  }
}
export function leaveNote() {
  if (state.openNote?.busy) {
    toast('기록을 저장하고 있어요');
    return false;
  }
  if (state.openNote?.dirty && !confirm('저장하지 않은 글이나 첨삭을 버리고 나갈까요?')) return false;
  state.openNote = null;
  return true;
}
export function refreshNotes() {
  if (
    state.notesRequest ||
    state.booting ||
    state.view !== 'notes' ||
    !canStudy() ||
    $('#dlg.on') ||
    $('#pad.on')
  )
    return;
  const b = $('#grefresh');
  if (b) {
    b.disabled = true;
    b.textContent = '확인 중…';
  }
  const frame = $('#desk19');
  if (frame) {
    frame.setAttribute('aria-busy', 'true');
    frame.inert = true;
    desk.top = $('#students19').scrollTop;
  } else document.querySelectorAll('main .ncards').forEach((el) => (el.inert = true));
  state.notesFailed = false;
  state.previousNotes = state.notes;
  loadNotes();
}
async function requestNotes() {
  const j = await callServer({ act: 'notes' });
  state.isTeacher = j.teacher;
  applyRooms(j);
  state.answerLog = null;
  state.notesLoadedAt = Date.now();
  const r = normalizeNotes(j.rows);
  setTimeout(updateNav, 0);
  return r;
}
export function notesView() {
  const who = state.isTeacher ? '학생 풀이노트' : !state.notes ? '풀이노트' : '내 풀이노트';
  let head = `<div class="run"><span>${who}</span><span>${state.notes ? state.notes.length + '개' : ''}</span></div><h1>${who}</h1>`;
  if (state.notesFailed)
    head =
      (state.isTeacher && state.notes ? '' : head) +
      '<div class="box">풀이 목록을 갱신하지 못했어요. ' +
      (state.notes ? '이전 목록을 표시합니다. ' : '') +
      '<button type="button" class="btn g" id="retryNotes11">다시 시도</button></div>';
  if (state.notes) return notesContent(head);
  if (state.notesFailed) return head;
  loadNotes();
  return head + '<div class="empty">풀이를 불러오는 중…</div>';
}
export function loadNotes() {
  if (state.notesRequest) return;
  const job = (state.notesRequest = { session: state.session });
  requestNotes()
    .then((n) => {
      if (state.notesRequest !== job || job.session !== state.session) return;
      state.notes = n || [];
      state.previousNotes = null;
      state.notesFailed = false;
    })
    .catch((e) => {
      if (state.notesRequest !== job || job.session !== state.session) return;
      state.notes = state.previousNotes;
      state.notesFailed = true;
      if (e?.code === 'login') boot();
    })
    .finally(() => {
      if (state.notesRequest !== job) return;
      state.notesRequest = null;
      if (job.session === state.session && location.hash === '#notes' && canStudy()) route(true);
    });
}
export async function openSharedSolution(id) {
  const x = state.sharedSolutions.find((s) => s.id === id);
  $('#dlgin').innerHTML =
    `<div class="top"><b class="serif">모범 풀이 · ${esc(x?.label || '')}</b><button class="btn g" id="dlgx" type="button">닫기</button></div><p class="area" id="dload">불러오는 중…</p>`;
  $('#dlg').classList.add('on');
  try {
    const src = await noteImage(id, true);
    $('#dload')?.remove();
    const im = document.createElement('img');
    im.src = src;
    im.alt = '모범 풀이';
    im.style.cssText = 'width:100%;border:1px solid var(--rule);background:#fff';
    $('#dlgin').appendChild(im);
  } catch (e) {
    if ($('#dload')) $('#dload').textContent = '불러오지 못했어요.';
  }
}

export function initNotes() {
  addEventListener('beforeunload', (e) => {
    if (state.openNote?.dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (!t.dataset?.gsh) return;
    const n = state.notes[+t.dataset.gsh];
    if (!n) return;
    callServer({ act: 'share', id: n.id, to: t.value })
      .then(() => {
        n.share = t.value;
        toast(t.value ? '모범 풀이로 공유했어요 (이름은 보이지 않아요)' : '공유를 껐어요');
      })
      .catch((e) =>
        toast(e?.code === 'unknown_act' ? 'Apps Script를 v4로 다시 배포해야 해요' : '바꾸지 못했어요'),
      );
  });
}
