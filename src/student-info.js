import { boot } from './boot.js';
import { online } from './config.js';
import { $, esc, toast } from './dom.js';
import { filters } from './filters.js';
import { route } from './router.js';
import { isLoggedIn } from './session.js';
import { state } from './state.js';
import { store } from './store.js';

export function studentInfo() {
  const s = store.get('stu', null) || {};
  if (!s.name) s.name = store.get('name', '');
  return s;
}
export const studentLabel = (s) =>
  (s.g ? `${s.g}학년 ` : '') + (s.c ? `${s.c}반 ` : '') + (s.n ? `${s.n}번 ` : '') + (s.name || '');
export const classKey = (s) => `${s.g || 0}-${s.c || 0}`;
export const formatTime = (t) =>
  new Date(t).toLocaleString('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
// Per-account events. A null value records a removal, including "다시 풀기".
export function studyProfile(s) {
  if (!s) return '';
  const parts = [s.g, s.c, s.n].map(Number),
    name = String(s.name || '')
      .normalize('NFC')
      .replace(/\s+/g, '');
  if (
    !name ||
    name.length > 30 ||
    /^[=+@-]/.test(name) ||
    !parts.every((x, i) => Number.isInteger(x) && x >= 1 && x <= [3, 40, 99][i])
  )
    return '';
  return JSON.stringify([...parts, name]);
}
export const hasStudentInfo = (s) => s && s.g && s.c && s.n && s.name;
/* 학생 정보·로그인 상자 */
export function studentForm() {
  if (!online) return '';
  if (!isLoggedIn())
    return `<div class="box"><h2>구글 계정으로 로그인하세요</h2><p>과제는 로그인 후 시작하세요. 같은 계정과 학년·반·번호·이름으로 다른 기기에서도 이어서 풀 수 있어요.</p><details><summary class="area">학습 기록과 교사 관리 안내</summary><p class="area">선생님이 수업 참여를 승인하면 문제를 풀 수 있어요. 로그인하고 내 정보를 등록하면 채점·오답노트·학습지가 선생님의 비공개 저장소에 자동 백업돼요. 관리자는 학교 계정으로 로그인한 뒤 상단에서 교사와 학생을 관리할 수 있어요.</p></details><span class="gbtn"></span></div>`;
  if (state.isTeacher || !state.booted) return '';
  const s = studentInfo();
  if (hasStudentInfo(s) && !filters.edit) return '';
  return `<div class="box"><h2>내 정보</h2><p class="area" style="margin:0 0 6px">학년·반·번호를 적어야 선생님이 반별로 내 기록을 볼 수 있어요. 기기마다 같은 정보를 한 번 입력하세요.</p>
  <div class="row"><label>학년<select id="hg"><option value="">선택</option>${[1, 2, 3].map((g) => `<option value="${g}"${String(s.g) === String(g) ? ' selected' : ''}>${g}학년</option>`).join('')}</select></label>
  <label>반<input id="hc" inputmode="numeric" maxlength="2" value="${esc(s.c || '')}" style="width:60px"></label><label>번호<input id="hn" inputmode="numeric" maxlength="2" value="${esc(s.n || '')}" style="width:60px"></label>
  <label>이름<input id="hname" value="${esc(s.name || state.session?.name || '')}" style="width:120px"></label><button class="btn" id="hsave" type="button">저장</button></div></div>`;
}
export function studentLine() {
  if (!online || !isLoggedIn() || state.isTeacher) return '';
  const s = studentInfo();
  if (!hasStudentInfo(s)) return '';
  return `<span class="area">${esc(studentLabel(s))} · <button class="lnk" id="hedit" type="button" style="min-height:0;padding:0">정보 고치기</button></span>`;
}
export function saveStudentInfo() {
  const s = {
    g: $('#hg').value,
    c: $('#hc').value.replace(/\D/g, ''),
    n: $('#hn').value.replace(/\D/g, ''),
    name: $('#hname').value.trim(),
  };
  if (!studyProfile(s)) return toast('학년 1~3, 반 1~40, 번호 1~99와 이름을 확인하세요');
  store.set('stu', s);
  store.set('name', s.name);
  filters.edit = false;
  toast('저장했어요');
  state.verifiedProfile = '';
  state.tasks = [];
  state.sharedSolutions = [];
  route(true);
  boot();
}
export function editStudentInfo() {
  filters.edit = true;
  if (state.view === 'report') location.hash = 'home';
  else route(true);
}
