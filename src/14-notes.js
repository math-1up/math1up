/* teacher & student lists */
let NOTES = null;
async function loadNotes() {
  const j = await gcall({ act: 'notes' });
  OWNER = j.teacher;
  roomState(j);
  LOG = null;
  NLOAD = Date.now();
  const r = mapRows(j.rows);
  setTimeout(navBadge, 0);
  return r;
}
function vNotes() {
  const who = OWNER ? '학생 풀이노트' : !NOTES ? '풀이노트' : '내 풀이노트';
  let head = `<div class="run"><span>${who}</span><span>${NOTES ? NOTES.length + '개' : ''}</span></div><h1>${who}</h1>`;
  if (notesError11)
    head =
      (OWNER && NOTES ? '' : head) +
      '<div class="box">풀이 목록을 갱신하지 못했어요. ' +
      (NOTES ? '이전 목록을 표시합니다. ' : '') +
      '<button type="button" class="btn g" id="retryNotes11">다시 시도</button></div>';
  if (NOTES) return vNotesG(head);
  if (notesError11) return head;
  fetchNotes11();
  return head + '<div class="empty">풀이를 불러오는 중…</div>';
}
