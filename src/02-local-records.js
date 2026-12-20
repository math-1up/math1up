// Each login uses its own local records. Never upload guest or legacy records.
function accountKey(session) {
  return session?.sub
    ? 'gb.u.' + session.sub + '.'
    : session?.email
      ? 'gb.mail.' + session.email + '.'
      : 'gb.guest.';
}
const marker17 = 'math1up.device.v17';
function resident17() {
  try {
    const r = JSON.parse(localStorage.getItem(marker17) || 'null');
    if (/^[a-f0-9]{32}$/.test(r?.id17) && r?.sub && r.email)
      return { sub: r.sub, id17: r.id17, email: r.email, name: r.name || r.email };
  } catch {}
  return null;
}
function initial17() {
  try {
    const t = JSON.parse(sessionStorage.getItem('gb.gt') || 'null');
    if (t?.sub && t.exp * 1000 > Date.now() + 60000) return t;
  } catch {}
  return resident17();
}
let profileKey = accountKey(window.GB_CFG?.site === location.host ? initial17() : null);
const store = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem(profileKey + k) ?? 'null') ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(profileKey + k, JSON.stringify(v));
      return true;
    } catch {
      toast('저장 공간이 부족하거나 차단됐어요. 내 리포트에서 기록을 백업하세요.');
      return false;
    }
  },
};
function transferPanel() {
  return (
    '<details class="box"><summary>학습 기록 백업·복원</summary><p class="area">' +
    (profileKey === accountKey(null)
      ? '이 브라우저의 비로그인 기록입니다. 로그인하면 계정별 기록으로 바뀝니다.'
      : '이 브라우저에서 현재 계정으로 공부한 기록입니다.') +
    ' 채점, 오답노트, 학습지, 변형문제 기록을 파일로 옮길 수 있어요. 필기와 제출물은 제외됩니다. 복원한 기록은 선생님께 전송되지 않습니다.</p>' +
    '<div class="row"><button class="btn" type="button" id="backupStudy">내 기록 저장</button><button type="button" class="btn g" id="restoreStudy">파일에서 복원</button><input hidden type="file" id="studyFile" accept=".json"></div>' +
    (hasLegacy()
      ? '<p class="area">업데이트 전 이 브라우저의 공용 기록은 계정에 자동으로 합치지 않아요. 본인만 쓰던 기기라면 이전 기록을 확인한 뒤 가져오세요.</p><button type="button" class="lnk" id="oldStudy">이전 기록 가져오기</button>'
      : '') +
    '</details>'
  );
}
function hasLegacy() {
  try {
    return ['tries', 'wrong', 'set', 'vt'].some((k) => localStorage.getItem('gb.' + k));
  } catch {
    return false;
  }
}
function backupStudy() {
  const payload = { format: 'math1up-1', tries, wrong: [...wrong], set: mine, vt: store.get('vt', {}) };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(payload)], { type: 'application/json' }));
  a.download = '수학기출-학습기록-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function restoreStudy(b) {
  const valid = (i) => Number.isInteger(i) && i >= 0 && i < P.length;
  const fail = () => {
    throw Error('파일 형식이나 문항 번호를 확인하세요.');
  };
  if (
    b?.format !== 'math1up-1' ||
    ![b.set, b.wrong].every((a) => Array.isArray(a) && a.length <= P.length && a.every(valid))
  )
    fail();
  const next = { ...tries },
    vt = { ...store.get('vt', {}) };
  for (const [src, dest, variant] of [
    [b.tries, next, false],
    [b.vt, vt, true],
  ]) {
    if (!src || Array.isArray(src) || typeof src !== 'object') fail();
    for (const [id, t] of Object.entries(src)) {
      if (variant ? !/^(6|16|17|18|27|29)-[12]$/.test(id) : !valid(+id) || String(+id) !== id) fail();
      if (
        !t ||
        typeof t.r !== 'string' ||
        !/^([①-⑤]|\d{1,3})$/.test(t.r) ||
        typeof t.ok !== 'boolean' ||
        !Number.isSafeInteger(t.t) ||
        t.t < 0
      )
        fail();
      const ok = variant
        ? t.ok
        : P[id].a === '전원정답'
          ? CIR.includes(t.r)
          : isMC(P[id])
            ? P[id].a === t.r
            : Number(P[id].a) === Number(t.r);
      if (!dest[id] || dest[id].t < t.t) dest[id] = { r: t.r, ok, t: t.t };
    }
  }
  if (
    !confirm(
      '채점 ' +
        Object.keys(b.tries).length +
        '개와 오답 ' +
        b.wrong.length +
        '개를 합칠까요? 같은 문제는 최근 기록을 남깁니다.',
    )
  )
    return;
  tries = next;
  wrong = new Set([...wrong, ...b.wrong]);
  mine = [...new Set([...mine, ...b.set])];
  store.set('vt', vt);
  save();
  route(true);
}
document.addEventListener('click', (e) => {
  if (e.target.id === 'backupStudy') backupStudy();
  if (e.target.id === 'restoreStudy') $('#studyFile').click();
  if (e.target.id === 'oldStudy') {
    try {
      const old = (k) => JSON.parse(localStorage.getItem('gb.' + k) || 'null');
      restoreStudy({
        format: 'math1up-1',
        tries: old('tries') || {},
        wrong: old('wrong') || [],
        set: old('set') || [],
        vt: old('vt') || {},
      });
    } catch {
      toast('이전 기록을 읽지 못했어요.');
    }
  }
});
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'studyFile') return;
  const f = e.target.files[0];
  if (!f) return;
  e.target.value = '';
  try {
    if (f.size > 2000000) throw Error();
    restoreStudy(JSON.parse(await f.text()));
  } catch {
    toast('이 앱에서 저장한 학습 기록 파일을 선택하세요.');
  }
});

let wrong = new Set(store.get('wrong', [])),
  mine = store.get('set', []),
  tries = store.get('tries', {});
const save = () => {
  store.set('wrong', [...wrong]);
  store.set('set', mine);
  store.set('tries', tries);
  counts();
  recordStudy();
};
const counts = () => {
  $('#cw').textContent = wrong.size || '';
  $('#cs').textContent = OWNER ? mine.length || '' : TASKS.length || '';
};
const toast = (m) => {
  const t = $('#toast');
  t.textContent = m;
  t.classList.add('on');
  clearTimeout(toast.h);
  toast.h = setTimeout(() => t.classList.remove('on'), 3400);
};
const receipt18 = $('#receipt18');
function notice18(kind, title, detail) {
  const wait = kind === 'wait',
    b = $('#confirm18');
  receipt18.dataset.kind = kind;
  receipt18.querySelector('.icon18').textContent = wait ? '' : kind === 'error' ? '!' : '✓';
  $('#result18').textContent = title;
  $('#detail18').textContent = detail;
  b.hidden = wait;
  if (!receipt18.open) receipt18.showModal();
  if (!wait) b.focus({ preventScroll: true });
}
function done18() {
  if (receipt18.open) receipt18.close();
}
$('#confirm18').onclick = done18;
receipt18.addEventListener('cancel', (e) => {
  if (receipt18.dataset.kind === 'wait') e.preventDefault();
});
document.addEventListener(
  'keydown',
  (e) => {
    if (receipt18.open && e.key === 'Escape') e.stopImmediatePropagation();
  },
  true,
);
let posting18 = false,
  studyFlight18 = null;
function syncStudy(previous) {
  if (studyFlight18) return studyFlight18;
  return (studyFlight18 = syncRun18(previous).finally(() => {
    studyFlight18 = null;
  }));
}
async function submit18(st, name) {
  if (posting18) return;
  const session = GT,
    btn = $('#psend'),
    pick = $('#roomPad'),
    rid = pick.hidden ? '' : pick.value,
    i = N.i;
  const room = ROOMS.find((r) => r.id === rid && r.active);
  const problem = P[i] ? label(P[i]) : '';
  const msg = (s) => ($('#pmsg').textContent = s);
  const bad = (s, title = '제출 전 확인해 주세요') => {
    msg(s);
    notice18('error', title, s);
  };
  if (!gLive()) return bad('Google 계정으로 다시 로그인해 주세요.');
  if (OWNER) return bad('학생 계정에서만 풀이를 제출할 수 있어요.');
  if (!N.strokes.length) return bad('아직 쓴 풀이가 없어요. 풀이를 적은 다음 제출하세요.');
  if (!studyProfile(st) || !name) return bad('학년, 반, 번호, 이름을 확인하세요.');
  if (!room) return bad('제출할 수업을 선택하세요.');
  if (!can15() || !P[i]) return bad('수업 승인 상태를 다시 확인하세요.');
  posting18 = btn.disabled = true;
  saveDraft();
  const key = studyProfile(st);
  const where = room.title + ' · ' + problem;
  let sent = false;
  try {
    notice18('wait', '풀이를 제출하고 있어요', where + '\n저장 결과가 나올 때까지 잠시 기다려 주세요.');
    msg('선생님께 풀이를 제출하는 중…');
    if (key !== cloudVerified) await syncStudy();
    if (session !== GT || !can15()) return;
    if (key !== cloudVerified)
      return bad('등록한 학년, 반, 번호, 이름과 동기화 상태를 확인하세요.\n' + cloudStatus);
    const c = document.createElement('canvas');
    await renderNote(c, i, N.strokes, N.H, 1);
    if (session !== GT || !can15()) return;
    const { png, thumb23 } = await packNote23(c);
    if (session !== GT || !can15()) return;
    if (!/^data:image\/(?:png|webp);base64,/.test(png))
      return bad('풀이 이미지를 만들지 못했어요. 풀이 길이나 기기 메모리를 확인하세요.');
    sent = true;
    const result = await gcall({
      act: 'submit',
      room: rid,
      p: i,
      label: problem,
      name,
      grade: st.g,
      cls: st.c,
      no: st.n,
      r: tries[i]?.r || '',
      ok: tries[i] ? tries[i].ok : null,
      png,
      thumb23,
    });
    if (!result.id) throw Error('receipt');
    if (thumb23 && session === GT && can15()) {
      previewMode23 = true;
      previews23.set(result.id, thumb23);
    }
    if (session !== GT || !can15()) return;
    const turn = (result.cnt || 1) + '차 풀이';
    NOTES = null;
    saved11 = null;
    notesFlight11 = null;
    notesError11 = false;
    cacheImage18(result.id, png);
    msg(turn + ' 제출 완료 · 선생님 첨삭은 풀이노트에서 확인하세요.');
    notice18(
      'ok',
      '선생님께 풀이를 제출했어요',
      where +
        '\n' +
        turn +
        '가 저장됐어요. ' +
        (result.cnt > 1 ? '이전 풀이와 첨삭도 그대로 남아 있어요.' : '첨삭은 풀이노트에서 확인하세요.'),
    );
    fetchNotes11();
  } catch (err) {
    if (session !== GT || !can15()) return;
    const known = {
      too_big: '풀이 이미지가 너무 커서 저장되지 않았어요.',
      forbidden: '현재 수업의 승인 상태를 확인하세요.',
      bad_note: '풀이 이미지를 확인해 주세요.',
      roster_locked: '수업에 등록된 학생 정보를 확인하세요.',
    };
    if (sent && !known[err?.code]) {
      NOTES = null;
      notesFlight11 = null;
      notesError11 = false;
      bad(
        '저장 응답을 받지 못했어요. 중복 제출을 피하려면 풀이노트에서 이번 회차를 먼저 확인하세요.',
        '제출 결과를 확인하지 못했어요',
      );
    } else bad(known[err?.code] || '연결 상태를 확인하고 다시 제출하세요.', '풀이를 제출하지 못했어요');
  } finally {
    posting18 = btn.disabled = false;
    if (receipt18.dataset.kind === 'wait') done18();
  }
}
