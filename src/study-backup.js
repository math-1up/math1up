import { $, toast } from './dom.js';
import { CIRCLED, isMultipleChoice } from './exam-labels.js';
import { saveRecords } from './records.js';
import { route } from './router.js';
import { state } from './state.js';
import { accountKey, profileKey, store } from './store.js';

export function backupPanel() {
  return (
    '<details class="box"><summary>학습 기록 백업·복원</summary><p class="area">' +
    (profileKey === accountKey(null)
      ? '이 브라우저의 비로그인 기록입니다. 로그인하면 계정별 기록으로 바뀝니다.'
      : '이 브라우저에서 현재 계정으로 공부한 기록입니다.') +
    ' 채점, 오답노트, 학습지, 변형문제 기록을 파일로 옮길 수 있어요. 필기와 제출물은 제외됩니다. 복원한 기록은 선생님께 전송되지 않습니다.</p>' +
    '<div class="row"><button class="btn" type="button" id="backupStudy">내 기록 저장</button><button type="button" class="btn g" id="restoreStudy">파일에서 복원</button><input hidden type="file" id="studyFile" accept=".json"></div>' +
    (hasLegacyRecords()
      ? '<p class="area">업데이트 전 이 브라우저의 공용 기록은 계정에 자동으로 합치지 않아요. 본인만 쓰던 기기라면 이전 기록을 확인한 뒤 가져오세요.</p><button type="button" class="lnk" id="oldStudy">이전 기록 가져오기</button>'
      : '') +
    '</details>'
  );
}
function hasLegacyRecords() {
  try {
    return ['tries', 'wrong', 'set', 'vt'].some((k) => localStorage.getItem('gb.' + k));
  } catch {
    return false;
  }
}
function backupStudy() {
  const payload = {
    format: 'math1up-1',
    tries: state.attempts,
    wrong: [...state.wrong],
    set: state.worksheet,
    vt: store.get('vt', {}),
  };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(payload)], { type: 'application/json' }));
  a.download = '수학기출-학습기록-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function restoreStudy(b) {
  const valid = (i) => Number.isInteger(i) && i >= 0 && i < state.problems.length;
  const fail = () => {
    throw Error('파일 형식이나 문항 번호를 확인하세요.');
  };
  if (
    b?.format !== 'math1up-1' ||
    ![b.set, b.wrong].every((a) => Array.isArray(a) && a.length <= state.problems.length && a.every(valid))
  )
    fail();
  const next = { ...state.attempts },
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
        : state.problems[id].a === '전원정답'
          ? CIRCLED.includes(t.r)
          : isMultipleChoice(state.problems[id])
            ? state.problems[id].a === t.r
            : Number(state.problems[id].a) === Number(t.r);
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
  state.attempts = next;
  state.wrong = new Set([...state.wrong, ...b.wrong]);
  state.worksheet = [...new Set([...state.worksheet, ...b.set])];
  store.set('vt', vt);
  saveRecords();
  route(true);
}

export function initStudyBackup() {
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
}
