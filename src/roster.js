import { callServer } from './api.js';
import { $, esc } from './dom.js';
import { readRosterFile } from './roster-file.js';
import { route } from './router.js';
import { isLoggedIn } from './session.js';
import { state } from './state.js';
import { studyProfile } from './student-info.js';

let loadingRoster = false;
export const studentNumber = (x) =>
  String(+x.g) + String(+x.c).padStart(2, '0') + String(+x.n).padStart(2, '0');
export function rosterPanel() {
  if (!state.isAdmin) return '';
  if (!state.roster) {
    if (!loadingRoster) {
      loadingRoster = true;
      const session = state.session;
      callServer({ act: 'pre8' })
        .then((j) => {
          if (state.isAdmin && session === state.session) state.roster = j;
        })
        .catch(() => {
          if (session === state.session) state.roster = { failed: true };
        })
        .finally(() => {
          loadingRoster = false;
          if (state.view === 'students' && isLoggedIn() && state.isAdmin) route(true);
        });
    }
    return '<p>사전 명단을 확인하고 있습니다.</p>';
  }
  if (state.roster.failed) return '<p>명단을 가져오지 못했습니다. 새로고침해 주세요.</p>';
  const { year, rows } = state.roster,
    now = new Date(),
    y = year || now.getFullYear() - (now.getMonth() < 2 ? 1 : 0);
  return `<section class="box room6"><h2>학생 명단 사전 등록</h2>
 <p>엑셀의 B6부터 학년, 반, 번호, 이름을 입력하세요. 처음 등록하면 명단과 일치하는 학생만 수업을 신청할 수 있습니다.</p>
 <a class="lnk" download="학생명단_등록양식.xlsx" href="roster-template.xlsx">엑셀 양식 다운로드</a>
 <div class="row"><label>학년도<input type="number" id="year8" min="${year || 2000}" max="2100" value="${y}"></label><label>학생 명단 파일<input type="file" id="file8" accept=".xlsx"></label></div>
 <p class="area">같은 학년도에는 새 학생만 추가됩니다. 같은 학번의 이름이 다르면 등록을 멈춥니다. 다음 학년도에는 기존 명단과 수업 참여 기록을 보관하고 새로 신청받습니다.</p>
 <div id="message8" role="status"></div><button class="btn" id="save8" type="button" disabled>확인 후 등록</button></section>
 ${
   year
     ? `<section class="box room6"><h2>${year}학년도 사전 명단 · ${rows.length}명</h2>
 <div class="row"><label>가입 상태<select id="status8"><option value="">전체</option>${['미가입', '승인 대기', '승인 완료', '계정 변경 대기', '수업 미참여'].map((k) => `<option value="${k}">${k} (${rows.filter((r) => r.status === k).length}명)</option>`).join('')}</select></label>
 <label>학번 또는 이름<input id="find8" type="search" autocomplete="off"></label></div>
 <div id="rows8" style="max-height:390px;overflow:auto"></div></section>`
     : ''
 }`;
}
export function paintRoster() {
  const box = $('#rows8');
  if (!box || !state.isAdmin || !state.roster?.rows) return;
  const q = $('#find8').value.trim().replace(/\s/g, ''),
    status = $('#status8').value;
  const filtered = state.roster.rows
    .filter(
      (m) => (!status || m.status === status) && (!q || studentNumber(m).includes(q) || m.name.includes(q)),
    )
    .sort((a, b) => studentNumber(a) - studentNumber(b));
  box.innerHTML = `<table class="ttbl" style="width:100%"><caption>${filtered.length}명 · 학습량은 계정별 누적 채점 문항 수</caption><thead><tr><th>학번</th><th>이름</th><th>상태</th><th>계정</th><th>학습량</th></tr></thead><tbody>${filtered.map((m) => `<tr><td>${studentNumber(m)}</td><td>${esc(m.name)}</td><td>${m.status}</td><td>${esc(m.email || '–')}</td><td>${m.count === null ? '–' : m.count + '문항'}</td></tr>`).join('')}</tbody></table>`;
}

export function initRoster() {
  document.addEventListener('input', (e) => {
    if (e.target.id === 'find8') paintRoster();
  });
  document.addEventListener('change', async (e) => {
    if (e.target.id === 'status8') paintRoster();
    if (e.target.id !== 'file8' || !state.isAdmin) return;
    const msg = $('#message8'),
      btn = $('#save8'),
      file = e.target.files[0];
    btn.disabled = true;
    btn.onclick = null;
    if (!file) {
      msg.textContent = '';
      return;
    }
    msg.textContent = '엑셀 확인 중…';
    try {
      const items = await readRosterFile(file);
      if (e.target.files[0] !== file) return;
      const old = new Map(state.roster.rows.map((m) => [studentNumber(m), m]));
      const conflicts = items.filter(
        (m) => old.has(studentNumber(m)) && studyProfile(m) !== studyProfile(old.get(studentNumber(m))),
      );
      const preview = () => {
        const year = Number($('#year8').value),
          same = year === state.roster.year;
        btn.disabled = !!(same && conflicts.length) || !$('#year8').checkValidity() || !year;
        msg.textContent =
          same && conflicts.length
            ? '이름이 다른 학번을 확인하세요. ' + conflicts.slice(0, 8).map(studentNumber).join(', ')
            : '총 ' +
              items.length +
              '명 중 신규 ' +
              items.filter((m) => !same || !old.has(studentNumber(m))).length +
              '명 · 미리보기 ' +
              items
                .slice(0, 3)
                .map((m) => studentNumber(m) + ' ' + m.name)
                .join(', ');
      };
      $('#year8').oninput = preview;
      preview();
      btn.onclick = async () => {
        if (!state.isAdmin || !isLoggedIn() || !state.roster || btn.disabled || e.target.files[0] !== file)
          return;
        const year = Number($('#year8').value),
          current = state.roster.year;
        const question =
          current && current !== year
            ? '기존 수업 참여를 종료하고 ' +
              year +
              '학년도로 전환합니다. 학생은 다시 신청해야 합니다. 계속할까요?'
            : year + '학년도 명단에 등록할까요? 학생 정보 네 항목만 학교 저장소에 전송합니다.';
        if (!confirm(question)) return;
        btn.disabled = true;
        e.target.disabled = true;
        $('#year8').disabled = true;
        try {
          const j = await callServer({ act: 'pre_save8', year, current, items, confirmYear: year });
          alert(j.added + '명 추가 · 전체 ' + j.total + '명');
          location.reload();
        } catch (error) {
          msg.textContent =
            {
              year: '학년도와 기존 명단을 확인하고 새로고침하세요.',
              existing_member:
                '현재 신청자와 참여 학생을 빠짐없이 포함하세요. 명단과 다른 신청은 먼저 확인하세요.',
              number_conflict: '이미 등록된 학번과 이름 또는 계정이 다릅니다.',
            }[error.code] || '등록 결과를 새로고침해서 확인하세요.';
          btn.disabled = false;
          e.target.disabled = false;
          $('#year8').disabled = false;
        }
      };
    } catch (err) {
      if (e.target.files[0] === file) msg.textContent = err.message;
    }
  });
}
