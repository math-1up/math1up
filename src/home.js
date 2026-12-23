import { roomPanel } from './classes.js';
import { online, siteMismatch } from './config.js';
import { unreadNoteCount } from './note-status.js';
import { isLoggedIn } from './session.js';
import { state } from './state.js';
import { studentForm } from './student-info.js';
import { daysLeft, taskCard } from './tasks.js';

export function homeTop() {
  if (siteMismatch)
    return `<div class="box"><b>이 사이트는 아직 구글 제출 설정 전이에요.</b> <span class="area">관리하는 선생님은 저장소의 config.js를 자기 OAuth 클라이언트 ID·Apps Script 주소·사이트 주소로 바꿔 주세요 (README 참고). 그 전까지는 문제 풀이와 채점만 이 기기에 저장돼요.</span></div>`;
  if (!online) return '';
  return studentForm() + '<div id="history16">' + homeExtras() + '</div>';
}
export function homeExtras() {
  let h = roomPanel();
  if (state.historyPending && state.historyFailed)
    return (
      h +
      '<p class="area">과제와 풀이 기록을 가져오지 못했어요. <button id="retryBoot11" type="button" class="lnk">다시 시도</button></p>'
    );
  if (state.historyPending)
    return (
      h +
      '<p class="area busy16" role="status">과제와 풀이 기록을 불러오는 중입니다. 지금 바로 문제를 풀 수 있어요.</p>'
    );
  if (isLoggedIn() && !state.isTeacher) {
    const nc = unreadNoteCount();
    if (nc)
      h += `<div class="box" style="border-color:var(--spot)"><b>선생님이 내 풀이에 코멘트를 남겼어요 <span class="nb">${nc}</span></b> <a href="#notes" style="margin-left:8px">풀이노트에서 보기</a></div>`;
    const open = state.tasks.filter((t) => !(t.due && daysLeft(t.due) < -7));
    if (open.length)
      h += `<div class="dhead" style="margin-top:18px"><h2>내 과제</h2></div><div class="tasks">${open.map(taskCard).join('')}</div>`;
  }
  if (isLoggedIn() && state.isTeacher)
    h += `<div class="box"><b>${state.isAdmin ? '관리자' : '담당 교사'} 바로가기</b> <span class="area">· <a href="#tasks">과제 내기</a> · <a href="#stats">반별 오답 통계</a> · <a href="#notes">학생 풀이노트</a></span></div>`;
  return h;
}
