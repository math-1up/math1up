import { canStudy } from './access.js';
import { fillPadRooms } from './classes.js';
import { $, toast } from './dom.js';
import { problemLabel } from './exam-labels.js';
import { loadProblemImage, renderNote, unpackStrokes } from './ink.js';
import { draftKey, paperChanged, pushHistory, redoEdit, saveDraft, undoEdit } from './paper-edit.js';
import { availableWidth, padWrap, paintPad, paper, releasePaper, viewport } from './paper.js';
import { fingerDrawing, zoomAt } from './pen-input.js';
import { redrawProblem, route } from './router.js';
import { isLoggedIn, renderLoginButtons } from './session.js';
import { state } from './state.js';
import { store } from './store.js';
import { studentInfo, studyProfile } from './student-info.js';
import { submitSolution } from './submit.js';

function fillPadStudent() {
  const s = studentInfo();
  $('#sg').value = s.g || '';
  $('#sc').value = s.c || '';
  $('#sn').value = s.n || '';
  $('#pname').value = s.name || state.session?.name || '';
}
function readPadStudent() {
  const s = {
    g: $('#sg').value,
    c: $('#sc').value.replace(/\D/g, ''),
    n: $('#sn').value.replace(/\D/g, ''),
    name: $('#pname').value.trim(),
  };
  if (studyProfile(s)) {
    store.set('stu', s);
    store.set('name', s.name);
  }
  return s;
}
export async function openPad(i, options = {}) {
  const request = ++state.padRequest;
  const indicator = setTimeout(() => {
    if (request === state.padRequest) toast('풀이 화면을 준비하고 있어요.');
  }, 450);
  const image = await loadProblemImage(i);
  clearTimeout(indicator);
  if (request !== state.padRequest) return;
  if (!image || !canStudy()) return toast('문항을 불러오지 못했어요. 다시 시도해 주세요.');
  const d = options.fresh ? null : store.get(draftKey(i), null);
  paper.i = i;
  paper.strokes = d ? unpackStrokes(d.s) : [];
  paper.img = image;
  paper.ih = Math.round((image.h * 760) / 522);
  paper.H = Math.max(d?.H || 0, paper.ih + 1000);
  paper.dirty = false;
  paper.cur = null;
  paper.undo = [];
  paper.redo = [];
  releasePaper();
  viewport.x = 0;
  viewport.y = -16;
  viewport.z = 1;
  $('#ptitle').textContent = problemLabel(state.problems[i]) + ' 풀이';
  fillPadStudent();
  $('#pad').classList.add('on');
  document.body.style.overflow = 'hidden';
  const qc = $('#pqv canvas');
  if (paper.img) {
    qc.width = 760;
    qc.height = paper.ih;
    qc.getContext('2d').drawImage(paper.img.im, 0, paper.img.y, 522, paper.img.h, 0, 0, 760, paper.ih);
  }
  $('#pqv').hidden = true;
  paintPad();
  document.querySelectorAll('.gbtn').forEach((e) => (e.hidden = false));
  renderLoginButtons();
  fillPadRooms();
  if (options.room && state.rooms.some((r) => r.active && r.id === options.room))
    $('#roomPad').value = options.room;
  const tip = fingerDrawing
    ? '손가락으로 쓸 수 있어요. 두 손가락으로 밀면 스크롤, 벌리면 확대돼요.'
    : '펜으로만 써져요. 손가락 하나로 밀면 스크롤, 두 손가락으로 벌리면 확대돼요.';
  $('#pmsg').textContent = isLoggedIn() ? tip : '제출하려면 먼저 구글 계정으로 로그인해요. ' + tip;
}
export function closePad() {
  if (state.view === 'notes' && !state.notes) route(true);
  saveDraft();
  $('#pad').classList.remove('on');
  releasePaper();
  document.body.style.overflow = '';
  redrawProblem(paper.i);
}
const pressOnly = (g, b) => {
  document.querySelectorAll(g + ' button').forEach((x) => x.classList.toggle('on', x === b));
};
export const selectTool = (t) => {
  paper.tool = t;
  pressOnly('#ptool', $(`#ptool [data-t=${t}]`));
  padWrap.classList.toggle('hand', t === 'hand');
};
function submitNote() {
  const st = readPadStudent();
  return submitSolution(st, st.name);
}

export function initPad() {
  document.addEventListener('keydown', (e) => {
    if (
      !$('#pad').classList.contains('on') ||
      !(e.ctrlKey || e.metaKey) ||
      e.target.matches('input,textarea')
    )
      return;
    if (e.key === 'z' && !e.shiftKey) {
      e.preventDefault();
      undoEdit();
    } else if (e.key === 'y' || (e.key === 'z' && e.shiftKey)) {
      e.preventDefault();
      redoEdit();
    }
  });
  $('#pad').addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) {
      if (e.target.closest('#pqv')) $('#pqv').hidden = true;
      return;
    }
    if (b.dataset.c) {
      paper.col = +b.dataset.c;
      paper.tool = 'pen';
      pressOnly('#pcol', b);
      pressOnly('#ptool', $('#ptool [data-t=pen]'));
      padWrap.classList.remove('hand');
    } else if (b.dataset.w) {
      paper.w = +b.dataset.w;
      pressOnly('#pw', b);
    } else if (b.dataset.t) {
      paper.tool = b.dataset.t;
      pressOnly('#ptool', b);
      padWrap.classList.toggle('hand', paper.tool === 'hand');
      if (paper.tool === 'space')
        toast('공간을 넣을 줄 사이를 톡 누르세요. 펜으로 끌면 원하는 만큼 벌어져요');
    } else if (b.id === 'pundo') undoEdit();
    else if (b.id === 'predo') redoEdit();
    else if (b.id === 'pclear') {
      if (!paper.strokes.length) return;
      pushHistory();
      paper.strokes = [];
      paper.H = paper.ih + 1000;
      paperChanged();
      toast('모두 지웠어요. ‘되돌리기’로 되살릴 수 있어요');
    } else if (b.id === 'pzi') {
      const r = padWrap.getBoundingClientRect();
      zoomAt(r.left + availableWidth() / 2, r.top + r.height / 2, viewport.z * 1.25);
    } else if (b.id === 'pzo') {
      const r = padWrap.getBoundingClientRect();
      zoomAt(r.left + availableWidth() / 2, r.top + r.height / 2, viewport.z / 1.25);
    } else if (b.id === 'pzr') {
      const r = padWrap.getBoundingClientRect();
      zoomAt(r.left + availableWidth() / 2, r.top + r.height / 2, 1);
    } else if (b.id === 'pq') {
      $('#pqv').hidden = !$('#pqv').hidden;
    } else if (b.id === 'pclose') closePad();
    else if (b.id === 'pimg') {
      const c = document.createElement('canvas');
      await renderNote(c, paper.i, paper.strokes, paper.H, 1);
      c.toBlob((bl) => {
        if (!bl) return;
        const u = URL.createObjectURL(bl);
        $('#dlgin').innerHTML =
          `<div class="top"><b class="serif">풀이 이미지</b><button class="btn g" id="dlgx" type="button">닫기</button></div><p class="area">이미지를 길게 누르거나 오른쪽 클릭해서 사진으로 저장할 수 있어요.</p><img src="${u}" alt="풀이 이미지" style="width:100%;border:1px solid var(--rule)">`;
        $('#dlg').style.zIndex = 80;
        $('#dlg').classList.add('on');
      }, 'image/png');
    } else if (b.id === 'psend') submitNote();
  });
}
