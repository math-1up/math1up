import { classKey, knownStudents, loadLog, loginGate, requireLog } from './answer-log.js';
import { callServer } from './api.js';
import { boot } from './boot.js';
import { roomOptions } from './classes.js';
import { isCurrentCourse, isRelated } from './curriculum.js';
import { $, esc, toast } from './dom.js';
import { filters } from './filters.js';
import { openSharedSolution } from './notes.js';
import { saveRecords } from './records.js';
import { route } from './router.js';
import { state } from './state.js';
import { store } from './store.js';
import { studentForm, studentLine, studyProfile } from './student-info.js';
import { brokenTaskCard, isBrokenTask } from './worksheets.js';

export const daysLeft = (d) => Math.floor((new Date(d + 'T23:59:00') - Date.now()) / 864e5);
export const dueLabel = (d) => {
  if (!d) return '';
  const x = daysLeft(d);
  return x < 0 ? '마감 지남' : x === 0 ? '오늘 마감' : `D-${x}`;
};
export function taskProgress(t) {
  let done = 0,
    ok = 0;
  if (t.room) {
    const m = new Map(t.progress || []);
    t.ps.forEach((p) => {
      if (m.has(p)) done++;
      if (m.get(p)) ok++;
    });
    return { done, ok, n: t.ps.length };
  }
  t.ps.forEach((p) => {
    const a = state.attempts[p],
      m = state.serverAnswers.get(p);
    if (a || m !== undefined) done++;
    if (a?.ok || m === 1) ok++;
  });
  return { done, ok, n: t.ps.length };
}
export const progressBar = (a, b, weak) =>
  `<span class="bar${weak ? ' weak' : ''}"><i style="width:${b ? Math.round((a / b) * 100) : 0}%"></i></span>`;
/* 학생: 과제 카드 */
export function taskCard(t) {
  if (isBrokenTask(t)) return brokenTaskCard(t);
  const g = taskProgress(t),
    late = t.due && daysLeft(t.due) < 0;
  return `<article class="task${late ? ' late' : ''}"><h3><span>${t.room ? esc(t.roomTitle) + ' · ' : ''}${esc(t.title)}</span><small>${dueLabel(t.due)}</small></h3>
  ${t.memo ? `<div class="area">${esc(t.memo)}</div>` : ''}<div class="row" style="flex-wrap:nowrap">${progressBar(g.done, g.n)}<span class="area" style="white-space:nowrap">${g.done}/${g.n} · 맞힘 ${g.ok}</span></div>
  <div class="row"><a class="btn${g.done < g.n ? '' : ' g'}" style="display:inline-flex;align-items:center;text-decoration:none" href="#sheet-${encodeURIComponent(t.id)}">${g.done ? (g.done < g.n ? '이어 풀기' : '다시 보기') : '풀기'}</a>${t.due ? `<span class="area">마감 ${t.due.slice(5).replace('-', '/')}</span>` : ''}</div></article>`;
}
export function tasksView() {
  const head = `<div class="run"><span>과제</span><span>${state.tasks.length}개</span></div><h1>과제</h1>`;
  const g0 = loginGate(head);
  if (g0) return g0;
  if (!state.isTeacher) {
    const box = studentForm();
    return (
      head +
      box +
      (studentLine() ? `<p>${studentLine()}</p>` : '') +
      (state.tasks.length
        ? `<div class="tasks">${state.tasks.map(taskCard).join('')}</div>`
        : '<div class="empty">아직 받은 과제가 없어요.</div>')
    );
  }
  const w = requireLog(head);
  if (w) return w;
  const R = knownStudents(),
    cls = [...new Set(R.map(classKey))]
      .filter((k) => k !== '0-0')
      .sort((a, b) => {
        const [x, y] = a.split('-').map(Number),
          [u, v] = b.split('-').map(Number);
        return x - u || y - v;
      });
  const done = new Map();
  state.answerLog.forEach((r) => {
    const e = r[1],
      p = r[6];
    if (!done.has(e)) done.set(e, new Map());
    const m = done.get(e);
    m.set(p, Math.max(m.get(p) || 0, r[8]));
  });
  const form = `<section class="box"><h2>새 과제 내기</h2>
  <div class="row"><label>배정 수업<select id="troom">${state.isAdmin ? '<option value="">기존 학년·반 지정</option>' : ''}${roomOptions(state.rooms.filter((r) => !r.paused))}</select></label><span class="area">수업을 선택하면 승인한 학생에게만 배정됩니다.</span></div>
  <div class="row"><label style="flex:1 1 240px">제목<input id="tt" placeholder="예: E08 접선 4문항"></label><label>마감<input id="tdue" type="date"></label></div>
  <div id="targets6" ${state.isAdmin ? '' : 'hidden'}><div class="row"><label style="flex:1 1 240px">대상<input id="ttarget" placeholder="1-3, 1-4 처럼 학년-반 / 1 (1학년 전체) / 전체"></label></div>
  ${cls.length ? `<div class="row" style="gap:4px"><span class="area">눌러서 추가:</span>${[...new Set(cls.map((k) => k.split('-')[0]))].map((g) => `<button class="lnk" data-tadd="${g}" type="button">${g}학년 전체</button>`).join('')}${cls.map((k) => `<button class="lnk" data-tadd="${k}" type="button">${k.replace('-', '학년 ')}반</button>`).join('')}<button class="lnk" data-tadd="전체" type="button">전체</button></div>` : ''}
  </div><div class="row"><label class="r"><input type="radio" name="tsrc" value="set"${state.worksheet.length ? ' checked' : ''}> 지금 학습지 ${state.worksheet.length}문항</label>
  <label class="r"><input type="radio" name="tsrc" value="theme"${state.worksheet.length ? '' : ' checked'}> 테마에서 고르기</label>
  <label>테마 코드<input id="tcode" placeholder="E08" style="width:80px"></label><label>문항 수<input id="tcount" inputmode="numeric" value="5" style="width:60px"></label>
  <label>배점<select id="tpt"><option value="">전체</option><option value="3">3점</option><option value="4">4점</option></select></label></div>
  <div class="row"><label style="flex:1 1 240px">안내 메모 (선택)<input id="tmemo" placeholder="예: 풀이노트도 꼭 제출하기"></label><button class="btn" id="tsave" type="button">과제 내기</button></div></section>`;
  const list = state.tasks
    .map((t) => {
      if (isBrokenTask(t)) return brokenTaskCard(t);
      const students = t.room
        ? (state.rooms.find((r) => r.id === t.room)?.members || []).filter((m) => m.at)
        : R;
      const progress = t.room ? new Map() : done;
      if (t.room)
        state.answerLog.forEach((r) => {
          if (!r[10]?.includes(t.room)) return;
          const e = r[1],
            p = r[6];
          if (!progress.has(e)) progress.set(e, new Map());
          const m = progress.get(e);
          m.set(p, Math.max(m.get(p) || 0, r[8]));
        });
      const targets = t.target.split(',').map((x) => x.trim());
      const ks = [...new Set(students.map(classKey))]
        .sort()
        .filter((k) => targets.includes('전체') || targets.includes(k) || targets.includes(k.split('-')[0]));
      let all = 0,
        fin = 0;
      const parts = ks
        .map((k) => {
          const ss = students.filter((s) => classKey(s) === k).sort((a, b) => (a.n || 99) - (b.n || 99));
          const rows = ss
            .map((s) => {
              const m = progress.get(s.email) || new Map();
              const d = t.ps.filter((p) => m.has(p)).length,
                o = t.ps.filter((p) => m.get(p) === 1).length;
              all++;
              if (d >= t.ps.length) fin++;
              return `<tr><td>${s.n || '–'}</td><td>${esc(s.name || '')}</td><td class="${d >= t.ps.length ? 'done' : d ? '' : 'none'}">${d}/${t.ps.length}${d >= t.ps.length ? ' 완료' : ''}</td><td>${o}</td></tr>`;
            })
            .join('');
          const kd = ss.filter((s) => {
            const m = progress.get(s.email) || new Map();
            return t.ps.every((p) => m.has(p));
          }).length;
          return `<details class="cl"><summary>${k.replace('-', '학년 ')}반 <span class="area">완료 ${kd}/${ss.length}명</span>${progressBar(kd, ss.length)}</summary><table class="ttbl"><thead><tr><th>번호</th><th>이름</th><th>푼 문항</th><th>맞힘</th></tr></thead><tbody>${rows}</tbody></table></details>`;
        })
        .join('');
      return `<article class="task"><h3><span>${t.room ? esc(t.roomTitle) + ' · ' : ''}${esc(t.title)}</span><small>${dueLabel(t.due)}</small></h3>
    <div class="area">대상 ${t.room ? esc(t.roomTitle) : esc(t.target)} · ${t.ps.length}문항${t.due ? ` · 마감 ${t.due}` : ''}${t.memo ? ` · ${esc(t.memo)}` : ''}</div>
    <div class="row"><b>완료 ${fin}/${all}명</b>${progressBar(fin, all)}</div>
    <div class="row"><a class="btn g" style="display:inline-flex;align-items:center;text-decoration:none" href="#sheet-${encodeURIComponent(t.id)}">문항 보기</a><button class="btn g" data-tset="${esc(t.id)}" type="button">학습지로 가져오기</button><button class="lnk" data-tdel="${esc(t.id)}" type="button">삭제</button></div>
    ${parts || '<p class="area">아직 이 대상 반에서 기록을 남긴 학생이 없어요.</p>'}</article>`;
    })
    .join('');
  return (
    head +
    `<p class="area">학생은 구글 로그인 후 학년·반·번호를 적으면 첫 화면과 ‘과제’ 메뉴에서 과제를 봐요. 수업 과제는 승인된 학생을 기준으로 집계합니다. 이전에 푼 문제도 참여 후 다시 채점하면 반영됩니다.</p>` +
    form +
    `<div class="dhead"><h2>낸 과제</h2><button class="btn g" id="lrefresh" type="button">새로고침</button></div>${state.tasks.length ? `<div class="tasks" style="grid-template-columns:repeat(auto-fill,minmax(340px,1fr))">${list}</div>` : '<div class="empty">아직 낸 과제가 없어요.</div>'}`
  );
}
export function handleTaskClick(t, e) {
  if (t.id === 'hsave') {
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
    return true;
  }
  if (t.id === 'hedit') {
    filters.edit = true;
    if (state.view === 'report') location.hash = 'home';
    else route(true);
    return true;
  }
  if (t.dataset.tadd) {
    const el = $('#ttarget'),
      v = el.value
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
    if (!v.includes(t.dataset.tadd)) v.push(t.dataset.tadd);
    el.value = v.join(', ');
    return true;
  }
  if (t.id === 'tsave') {
    const title = $('#tt').value.trim(),
      room = $('#troom').value,
      target = room ? '전체' : $('#ttarget').value.trim(),
      src = document.querySelector('input[name=tsrc]:checked')?.value;
    let ps = [];
    if (src === 'set') ps = state.worksheet.slice();
    else {
      const c = $('#tcode').value.trim().toUpperCase(),
        n = Math.max(1, Math.min(30, +$('#tcount').value || 5)),
        pt = $('#tpt').value;
      if (!state.themeByCode[c]) return toast('테마 코드를 확인해 주세요 (예: E08)');
      const primary = new Set(state.themeByCode[c].main);
      ps = state.themeByCode[c].main
        .concat(state.themeByCode[c].all.filter((i) => !primary.has(i)))
        .filter(
          (i) =>
            isRelated(c, state.problems[i]) &&
            (c[0] !== 'X' || isCurrentCourse(state.problems[i].course20)) &&
            (!pt || String(state.problems[i].pt) === pt),
        )
        .sort((a, b) => state.problems[b].y - state.problems[a].y)
        .slice(0, n);
    }
    if (!title || !target) return toast('제목과 대상을 적어 주세요');
    if (!ps.length) return toast('과제에 넣을 문항이 없어요');
    if (ps.length > 100) return toast('한 번에 100문항까지 배부할 수 있어요.');
    t.disabled = true;
    callServer({
      act: 'task_save',
      room,
      title,
      target,
      ps,
      due: $('#tdue').value,
      memo: $('#tmemo').value.trim(),
    })
      .then(() => {
        toast('과제를 냈어요');
        return loadLog(true);
      })
      .then(() => route(true))
      .catch((e) => {
        t.disabled = false;
        toast(
          e?.code === 'save_failed'
            ? '배부가 저장되지 않았어요'
            : e?.code === 'unknown_act'
              ? 'Apps Script를 v4로 다시 배포해야 해요'
              : '과제를 저장하지 못했어요',
        );
      });
    return true;
  }
  if (t.dataset.tdel) {
    if (!t.dataset.ok) {
      t.dataset.ok = 1;
      t.textContent = '한 번 더 누르면 삭제';
      t.classList.add('warn');
      return true;
    }
    callServer({ act: 'task_del', id: t.dataset.tdel })
      .then(() => {
        state.tasks = state.tasks.filter((x) => x.id !== t.dataset.tdel);
        toast('삭제했어요');
        route(true);
      })
      .catch(() => toast('삭제하지 못했어요'));
    return true;
  }
  if (t.dataset.tset) {
    const x = state.tasks.find((y) => y.id === t.dataset.tset);
    if (x) {
      state.worksheet = x.ps.slice();
      saveRecords();
      location.hash = 'set-my';
    }
    return true;
  }
  if (t.id === 'lrefresh') {
    state.answerLog = null;
    route(true);
    return true;
  }
  if (t.id === 'topset') {
    state.worksheet = t.dataset.ids.split(',').map(Number);
    saveRecords();
    toast('학습지에 담았어요. 과제로 낼 수도 있어요');
    location.hash = 'set-my';
    return true;
  }
  if (t.id === 'weakset') {
    const ids = Object.keys(state.attempts)
      .map(Number)
      .filter((i) => state.problems[i]);
    const TS = new Map();
    ids.forEach((i) =>
      state.problems[i].th.forEach((c) => {
        const y = TS.get(c) || { n: 0, o: 0 };
        y.n++;
        if (state.attempts[i].ok) y.o++;
        TS.set(c, y);
      }),
    );
    const weak = [...TS.entries()]
      .filter(([c, y]) => state.themeByCode[c] && y.n >= 2 && y.o / y.n < 0.7)
      .sort((a, b) => a[1].o / a[1].n - b[1].o / b[1].n)
      .slice(0, 5)
      .map((x) => x[0]);
    const out = [];
    weak.forEach((c) =>
      state.themeByCode[c].main
        .filter((i) => !state.attempts[i] && !out.includes(i))
        .sort((a, b) => state.problems[b].y - state.problems[a].y)
        .slice(0, 3)
        .forEach((i) => out.push(i)),
    );
    if (!out.length) return toast('새로 풀 문항이 없어요'), true;
    state.worksheet = out;
    saveRecords();
    location.hash = 'set-my';
    return true;
  }
  if (t.dataset.sopen) {
    e.preventDefault();
    openSharedSolution(t.dataset.sopen);
    return true;
  }
  return false;
}

export function initTasks() {
  document.addEventListener('change', (e) => {
    if (e.target.id === 'troom') $('#targets6').hidden = !!e.target.value;
  });
}
