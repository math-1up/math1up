/* teacher & student lists */
let NOTES = null,
  NOTESU = null;
async function loadNotes() {
  if (GMODE) {
    const j = await gcall({ act: 'notes' });
    GTEACH = j.teacher;
    OWNER = j.teacher;
    roomState(j);
    LOG = null;
    NLOAD = Date.now();
    const r = mapRows(j.rows);
    setTimeout(navBadge, 0);
    return r;
  }
  if (!DB) return null;
  if (OWNER) {
    const st = await DB.collection('notes').get();
    const out = [];
    for (const d of st.docs) {
      const it = await DB.collection(`notes/${d.id}/items`).get();
      it.docs.forEach((x) => out.push({ uid: d.id, id: x.id, ...x.data() }));
    }
    return out.sort((a, b) => b.at - a.at);
  }
  if (!UID) return null;
  const it = await DB.collection(`notes/${UID}/items`).get();
  return it.docs.map((x) => ({ uid: UID, id: x.id, ...x.data() })).sort((a, b) => b.at - a.at);
}
function vNotes() {
  const who = OWNER ? '학생 풀이노트' : GMODE && !NOTES ? '풀이노트' : '내 풀이노트';
  let head = `<div class="run"><span>${who}</span><span>${NOTES ? NOTES.length + '개' : ''}</span></div><h1>${who}</h1>`;
  if (GMODE && !gLive()) {
    setTimeout(() => {
      document.querySelectorAll('.gbtn').forEach((e) => (e.hidden = false));
      gBtns();
    }, 0);
    return (
      head +
      `<div class="empty">구글 계정으로 로그인하면 내가 제출한 풀이노트와 선생님 코멘트를 볼 수 있어요.<div style="display:flex;justify-content:center;margin-top:14px"><span class="gbtn"></span></div></div>`
    );
  }
  if (!DB && !GMODE)
    return (
      head +
      `<div class="empty">이 화면은 기기 저장 전용입니다. 제출은 선생님이 안내한 웹앱에서 구글 로그인 후 이용하세요.<br>학생은 문항 아래 ‘태블릿으로 풀기’로 쓰고, 이 기기에 저장된 풀이를 ‘이미지로 보기’로 저장할 수 있어요.</div>`
    );
  if (GMODE) {
    if (notesError11)
      head =
        (OWNER && NOTES ? '' : head) +
        '<div class="box">풀이 목록을 갱신하지 못했어요. ' +
        (NOTES ? '이전 목록을 표시합니다. ' : '') +
        '<button type="button" class="btn g" id="retryNotes11">다시 시도</button></div>';
    if (!NOTES) {
      if (notesError11) return head;
      fetchNotes11();
      return head + '<div class="empty">풀이를 불러오는 중…</div>';
    }
    return vNotesG(head);
  }
  if (!NOTES) {
    loadNotes()
      .then((n) => {
        NOTES = n || [];
        if (location.hash === '#notes') route(true);
      })
      .catch((e) => {
        NOTES = [];
        if (e?.code === 'login') {
          GT = null;
        }
        toast('풀이노트를 불러오지 못했어요');
        route(true);
      });
    return head + '<div class="empty">불러오는 중…</div>';
  }
  if (!NOTES.length)
    return (
      head +
      `<div class="empty">${OWNER ? '아직 제출된 풀이노트가 없어요. 학생이 문항 아래 ‘태블릿으로 풀기’에서 쓰고 제출하면 여기에 모여요.' : '제출한 풀이노트가 없어요.'}</div>`
    );
  const names = [...new Set(NOTES.map((n) => n.name))];
  const f = F.who || '';
  const rows = NOTES.filter((n) => !f || n.name === f);
  return (
    head +
    (OWNER
      ? `<div class="tools">${seg('who', [['', '전체'], ...names.map((x) => [x, x])])}<span class="n">새로 온 풀이 ${NOTES.filter((n) => !n.seen).length}개</span></div>`
      : '') +
    `<div class="scroll"><table class="nlist"><thead><tr><th>풀이</th><th>문항</th>${OWNER ? '<th>학생</th>' : ''}<th>채점</th><th>선생님 코멘트</th></tr></thead><tbody>${rows
      .map(
        (n, k) => `<tr>
  <td>${n.gm ? `<img data-note="${NOTES.indexOf(n)}" alt="풀이" style="width:150px;min-height:60px;border:1px solid var(--rule);background:#fff;cursor:zoom-in">` : `<canvas data-note="${NOTES.indexOf(n)}" width="10" height="10"></canvas>`}</td>
  <td><b class="serif">${esc(n.label || '')}</b><div class="area">${new Date(n.at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div></td>
  ${OWNER ? `<td>${esc(n.name || '')}${n.email ? `<div class="area">${esc(n.email)}</div>` : ''}${n.seen ? '' : '<span class="badge">새 풀이</span>'}</td>` : ''}
  <td>${n.ok === true ? '<span class="ok">정답</span>' : n.ok === false ? `오답 (${esc(n.r)})` : '–'}</td>
  <td>${OWNER ? `<textarea class="cm" data-cm="${NOTES.indexOf(n)}" placeholder="코멘트를 적고 저장해요">${esc(n.cm || '')}</textarea><button class="btn g" data-cms="${NOTES.indexOf(n)}" type="button" style="margin-top:6px">${n.seen ? '코멘트 저장' : '확인하고 저장'}</button>` : esc(n.cm || '아직 없음')}</td></tr>`,
      )
      .join('')}</tbody></table></div>`
  );
}
async function paintThumbs() {
  for (const im of document.querySelectorAll('img[data-note]')) {
    const n = NOTES[+im.dataset.note];
    if (n && !im.dataset.done) {
      im.dataset.done = 1;
      try {
        im.src = await gImg(n.id);
      } catch (e) {
        im.alt = '불러오지 못함';
      }
    }
  }
  for (const c of document.querySelectorAll('canvas[data-note]')) {
    const n = NOTES[+c.dataset.note];
    if (n && !c.dataset.done) {
      c.dataset.done = 1;
      await renderNote(c, n.p, unpack(n.s), n.H, 0.3);
    }
  }
}
async function openNote(k) {
  const n = NOTES[k];
  if (n.gm) {
    $('#dlgin').innerHTML =
      `<div class="top"><b class="serif">${esc(n.name || '')} · ${esc(n.label || '')}</b><button class="btn g" id="dlgx" type="button">닫기</button></div><p class="area">불러오는 중…</p>`;
    $('#dlg').classList.add('on');
    try {
      const src = await gImg(n.id);
      $('#dlgin p').remove();
      const im = document.createElement('img');
      im.src = src;
      im.alt = '풀이';
      im.style.width = '100%';
      $('#dlgin').appendChild(im);
    } catch (e) {
      $('#dlgin p').textContent = '불러오지 못했어요.';
    }
    return;
  }
  const c = document.createElement('canvas');
  await renderNote(c, n.p, unpack(n.s), n.H, 1);
  c.style.width = '100%';
  $('#dlgin').innerHTML =
    `<div class="top"><b class="serif">${esc(n.name || '')} · ${esc(n.label || '')}</b><button class="btn g" id="dlgx" type="button">닫기</button></div>`;
  $('#dlgin').appendChild(c);
  $('#dlg').classList.add('on');
  $('#dlg').scrollTop = 0;
}
async function saveCm(k) {
  const n = NOTES[k],
    v = document.querySelector(`[data-cm="${k}"]`).value.trim();
  if (n.gm) {
    try {
      await gcall({ act: 'comment', row: n.row, id: n.id, cm: v });
      n.cm = v;
      n.seen = true;
      toast('저장했어요');
      route(true);
    } catch (e) {
      toast(e?.code === 'login' ? '다시 로그인해 주세요' : '저장하지 못했어요');
    }
    return;
  }
  try {
    await DB.doc(`notes/${n.uid}/items/${n.id}`).update({ cm: v, cmAt: Date.now(), seen: true });
    n.cm = v;
    n.seen = true;
    toast('저장했어요');
    route(true);
  } catch (e) {
    toast('저장하지 못했어요');
  }
}
(async () => {
  try {
    const u = await claude.use('user');
    USER = u;
    OWNER = (await u?.isOwner()) ?? false;
    UID = await u?.id?.();
    DB = await claude.use('db');
    document.querySelectorAll('[data-notes-nav]').forEach((a) => {
      a.hidden = false;
      a.textContent = OWNER ? '학생 풀이' : '내 풀이노트';
    });
    if (location.hash === '#notes') route(true);
  } catch (e) {}
})();
