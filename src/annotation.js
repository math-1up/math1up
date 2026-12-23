import { callServer } from './api.js';
import { commentSaved } from './coaching.js';
import { $, esc } from './dom.js';
import { updateNav } from './nav.js';
import { fingerDrawing, setFingerDrawing, toggleFingerDrawing } from './pen-input.js';
import { panZoom } from './annotation-view.js';
import { showReceipt } from './receipt.js';
import { state } from './state.js';

const dot = (color) => `<span class="dot" style="background:${color}"></span>`;
const TOOLS = [
  { red: [dot('#d42037'), '빨강 펜'], blue: [dot('#155ade'), '파랑 펜'], mark: ['형광펜'] },
  { text: ['글쓰기'], erase: ['지우개'], pan: ['화면 이동'] },
];
const group = (html) => `<span class="g">${html}</span>`;
export function mountAnnotation(draft, im, initial, panel = null) {
  const { n } = draft;
  if (!panel)
    $('#dload').outerHTML = `${
      state.isTeacher
        ? `<textarea class="cm" id="dcm" maxlength="2000" placeholder="학생에게 전할 총평">${esc(n.cm)}</textarea>
  <div class="area">${fingerDrawing ? '손가락으로 쓸 수 있어요. 두 손가락으로 밀면 스크롤, 벌리면 확대돼요.' : '펜으로만 써져요. 손가락 하나로 밀면 스크롤, 두 손가락으로 벌리면 확대돼요.'} 글쓰기를 고르고 풀이 위를 누르면 글을 넣어요. 지우개는 한 획씩 지워요. 모범 풀이에는 첨삭이 공개되지 않아요.</div>
  <div class="tools9">${TOOLS.map((tools) =>
    group(
      Object.entries(tools)
        .map(
          ([key, [label, name]]) =>
            `<button type="button" data-tool9="${key}"${name ? ` aria-label="${name}"` : ''}>${label}</button>`,
        )
        .join(''),
    ),
  ).join('')}
  ${group('<button type="button" id="fing9" title="펜이 없을 때만 켜세요">손가락으로 쓰기</button>')}
  ${group('<button type="button" id="undo9">되돌리기</button><button type="button" id="redo9">다시</button>')}
  ${group('<button type="button" id="zo9" aria-label="축소">−</button><button type="button" id="zr9" aria-label="원래 크기">100%</button><button type="button" id="zi9" aria-label="확대">+</button>')}
  <span role="status" id="mark9"></span><button type="button" id="save9">첨삭 저장</button></div>`
        : `${n.cm ? `<p class="cmv" style="white-space:pre-wrap">선생님 · ${esc(n.cm)}</p>` : ''}${initial.length ? '<div class="tools9"><button type="button" id="toggle9">원본만 보기</button></div>' : ''}`
    }
  <div${state.isTeacher ? ' class="view9"' : ''}><div class="paper9"><canvas aria-label="선생님 첨삭"></canvas></div></div>`;
  const paper = panel || $('.paper9');
  paper.prepend(im);
  const cv = paper.querySelector('canvas'),
    ctx = cv.getContext('2d'),
    W = (cv.width = Math.min(1400, im.naturalWidth)),
    H = (cv.height = Math.round((W * im.naturalHeight) / im.naturalWidth)),
    u = W / 850;
  let finished = null,
    ink = initial.slice(),
    undo = [],
    redo = [],
    mode = 'red',
    stroke = null,
    pid = null,
    base = JSON.stringify(initial);
  const boxes = new Map(),
    x = (v) => (v * W) / 10000,
    y = (v) => (v * H) / 10000;
  function draw(r) {
    const [t, a, b] = r;
    ctx.beginPath();
    if (t === 'text') {
      ctx.font = `bold ${19 * u}px sans-serif`;
      const lines = [];
      let line = '';
      for (const ch of r[3]) {
        if (ctx.measureText(line + ch).width > W * 0.72) {
          lines.push(line);
          line = '';
        }
        line += ch;
      }
      lines.push(line);
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 16 * u,
        h = (lines.length * 26 + 8) * u;
      const l = Math.min(W - w, x(a)),
        top = Math.min(H - h, y(b));
      boxes.set(r, [l, top, w, h]);
      ctx.fillStyle = '#fff3d5';
      ctx.fillRect(l, top, w, h);
      ctx.fillStyle = '#a21a1a';
      ctx.fillRect(l, top, 3 * u, h);
      lines.forEach((v, i) => ctx.fillText(v, l + 8 * u, top + (24 + 26 * i) * u));
      return;
    }
    ctx.strokeStyle = { red: '#d42037', blue: '#155ade', mark: 'rgba(255,207,0,.43)' }[t];
    ctx.lineWidth = (t === 'mark' ? 20 : 3) * u;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.moveTo(x(a), y(b));
    ctx.lineTo(x(a) + 0.01, y(b));
    for (let i = 3; i < r.length; i += 2) ctx.lineTo(x(r[i]), y(r[i + 1]));
    ctx.stroke();
  }
  function paint() {
    ctx.clearRect(0, 0, W, H);
    boxes.clear();
    ink.forEach(draw);
    finished = null;
  }
  // The finished marks are copied once per stroke; only the stroke being drawn is repainted.
  function paintStroke() {
    if (!finished) {
      finished = document.createElement('canvas');
      finished.width = W;
      finished.height = H;
      finished.getContext('2d').drawImage(cv, 0, 0);
    }
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(finished, 0, 0);
    draw(stroke);
  }
  paint();
  if (panel) {
    cv.style.pointerEvents = 'none';
    return;
  }
  if (!state.isTeacher) {
    cv.style.pointerEvents = 'none';
    if ($('#toggle9'))
      $('#toggle9').onclick = (e) => {
        cv.hidden = !cv.hidden;
        e.currentTarget.textContent = cv.hidden ? '첨삭 보기' : '원본만 보기';
      };
    return;
  }
  let writing = false;
  const cm = $('#dcm'),
    save = $('#save9'),
    status = $('#mark9');
  function update() {
    const raw = JSON.stringify(ink),
      full = raw.length > 44000 || ink.length > 800;
    draft.dirty = writing || raw !== base || cm.value !== n.cm;
    status.textContent = writing
      ? '입력 후 추가를 누르세요'
      : draft.busy
        ? '저장 중…'
        : full
          ? '용량 초과 · 일부 지워 주세요'
          : draft.dirty
            ? '미저장'
            : '저장됨';
    save.disabled = writing || full || draft.busy || !draft.dirty;
    $('#undo9').disabled = !undo.length || draft.busy;
    $('#redo9').disabled = !redo.length || draft.busy;
    cm.disabled = draft.busy;
  }
  function change(next) {
    undo.push(ink);
    if (undo.length > 80) undo.shift();
    redo = [];
    ink = next;
    paint();
    update();
  }
  $('#undo9').onclick = () => {
    if (!stroke && undo.length) {
      redo.push(ink);
      ink = undo.pop();
      paint();
      update();
    }
  };
  $('#redo9').onclick = () => {
    if (!stroke && redo.length) {
      undo.push(ink);
      ink = redo.pop();
      paint();
      update();
    }
  };
  cm.oninput = update;
  const buttons = [...document.querySelectorAll('[data-tool9]')];
  function choose(t) {
    mode = t;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool9 === mode)));
    cv.style.cursor = t === 'pan' ? 'grab' : 'crosshair';
  }
  buttons.forEach((b) => (b.onclick = () => choose(b.dataset.tool9)));
  $('#fing9').onclick = toggleFingerDrawing;
  setFingerDrawing(fingerDrawing);
  choose(mode);
  update();
  function point(e) {
    const r = cv.getBoundingClientRect(),
      limit = (a) => Math.max(0, Math.min(10000, Math.round(a * 10000)));
    return [limit((e.clientX - r.left) / r.width), limit((e.clientY - r.top) / r.height)];
  }
  function hit(r, X, Y) {
    if (boxes.has(r)) {
      const [a, b, w, h] = boxes.get(r);
      return X >= a && X <= a + w && Y >= b && Y <= b + h;
    }
    for (let i = 1; i < r.length; i += 2) {
      const a = x(r[i]),
        b = y(r[i + 1]),
        dx = x(r[i + 2] ?? r[i]) - a,
        dy = y(r[i + 3] ?? r[i + 1]) - b;
      const f = Math.min(1, Math.max(0, ((X - a) * dx + (Y - b) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(X - a - f * dx, Y - b - f * dy) < 14 * u) return true;
    }
    return false;
  }
  const cancelStroke = () => {
    pid = stroke = null;
    paint();
  };
  const view = panZoom({
    view: $('.view9'),
    paper,
    cv,
    isPan: () => mode === 'pan',
    cancelStroke,
    tap: (e) => mode === 'text' && press(e),
  });
  function press(e) {
    if (writing || draft.busy || pid !== null) return;
    const [a, b] = point(e);
    // The far end of a pen (32) and its side button (2) erase, as on the student's paper.
    if (mode === 'erase' || (e.pointerType === 'pen' && e.buttons & 34)) {
      const target = ink
        .slice()
        .reverse()
        .find((r) => hit(r, x(a), y(b)));
      if (target) change(ink.filter((r) => r !== target));
      return;
    }
    if (mode === 'text') {
      const box = document.createElement('form');
      box.style.cssText = `position:absolute;z-index:2;left:min(${a / 100}%,max(0px,100% - 350px));top:max(0px,min(${b / 100}%,100% - 54px));width:min(350px,100%);padding:6px;background:#fff3d5;display:flex;gap:4px;box-shadow:0 2px 9px #0003`;
      box.innerHTML =
        '<input aria-label="위치 코멘트" placeholder="코멘트 입력 (100자)" maxlength="100" required style="flex:1;min-width:0;font-size:16px"><button class="btn" type="submit">추가</button><button class="btn g" type="button">취소</button>';
      paper.append(box);
      const input = box.querySelector('input');
      const finish = () => {
        box.remove();
        writing = false;
        update();
      };
      box.onsubmit = (ev) => {
        ev.preventDefault();
        const msg = input.value.trim();
        if (!msg) return;
        finish();
        change([...ink, ['text', a, b, msg]]);
      };
      box.querySelector('[type=button]').onclick = finish;
      box.onkeydown = (ev) => {
        if (ev.key === 'Escape') {
          ev.stopPropagation();
          finish();
        }
      };
      writing = true;
      update();
      input.focus();
      return;
    }
    pid = e.pointerId;
    stroke = [mode, a, b];
    paintStroke();
  }
  cv.onpointerdown = (e) => {
    e.preventDefault();
    if (view.down(e)) press(e);
  };
  cv.onpointermove = (e) => {
    if (view.move(e) || pid !== e.pointerId) return;
    const [a, b] = point(e);
    if (Math.hypot(x(a - stroke.at(-2)), y(b - stroke.at(-1))) >= 2 * u) {
      stroke.push(a, b);
      paintStroke();
    }
  };
  cv.onpointerup = (e) => {
    view.up(e);
    if (pid === e.pointerId) {
      cv.onpointermove(e);
      const r = stroke;
      pid = stroke = null;
      change([...ink, r]);
    }
  };
  cv.onpointercancel = cv.onlostpointercapture = (e) => {
    view.up(e);
    if (pid === e.pointerId) cancelStroke();
  };
  save.onclick = async () => {
    if (draft.busy || stroke) return;
    const v = cm.value.trim();
    draft.busy = true;
    update();
    try {
      const res = await callServer({ act: 'comment', id: n.id, cm: v, ink, baseAt: n.cmAt });
      Object.assign(n, { cm: v, cmAt: res.cmAt, hasInk: res.hasInk, seen: true });
      base = JSON.stringify(ink);
      commentSaved(n);
      cm.value = cm.defaultValue = v;
      updateNav();
      showReceipt(
        'ok',
        '첨삭을 저장했어요',
        n.cnt + '차 풀이 · ' + n.label + '\n학생이 풀이노트에서 확인할 수 있어요.',
      );
    } catch (e) {
      alert(
        {
          stale: '다른 곳에서 먼저 수정했습니다. 새로고침 후 확인해 주세요.',
          login: '다시 로그인해 주세요.',
          forbidden: '제출물이 변경되었거나 권한이 없습니다.',
        }[e.code] || '저장하지 못했습니다. 다시 시도해 주세요.',
      );
    } finally {
      draft.busy = false;
      update();
    }
  };
}
