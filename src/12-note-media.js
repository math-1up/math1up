// Immutable images only, scoped to this open session. Comments and access are rechecked.
const images18 = new Map(),
  fetching18 = new Map();
let imageObs18 = null;
function clearImages18() {
  imageObs18?.disconnect();
  images18.clear();
  fetching18.clear();
  previews23.clear();
  previewMode23 = false;
}
function cacheImage18(id, src) {
  if (!can15() || !src || src.length > 3000000) return;
  while (images18.size >= 12) images18.delete(images18.keys().next().value);
  images18.set(id, src);
}
async function gImg(id, shared = false) {
  if (!can15()) throw { code: 'approval_required' };
  if (!shared && images18.has(id)) return images18.get(id);
  if (fetching18.has(id)) return fetching18.get(id);
  const epoch = epoch15;
  const run = gcall({ act: 'img', id, stu: stuGet() }).then((j) => {
    if (epoch !== epoch15 || !can15()) throw { code: 'session' };
    if (!shared) cacheImage18(id, j.src);
    return j.src;
  });
  fetching18.set(id, run);
  try {
    return await run;
  } finally {
    if (fetching18.get(id) === run) fetching18.delete(id);
  }
}
async function note18(id, archive = 0) {
  if (archive) return Promise.all([gImg(id), gcall({ act: 'conversation10', id, archive })]);
  const image18 = !images18.has(id) && !fetching18.has(id);
  const [data, img] = await Promise.all([gcall({ act: 'coach9', id, image18 }), image18 ? null : gImg(id)]);
  const src = data.src || img || (await gImg(id));
  if (data.src) cacheImage18(id, src);
  return [src, data];
}
// Encode off the UI thread where the browser supports it. Keep canvas size for ink alignment.
function encode23(c, mime, quality) {
  return new Promise((resolve) => {
    try {
      c.toBlob(resolve, mime, quality);
    } catch {
      resolve(null);
    }
  });
}
function uri23(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}
async function packNote23(c) {
  let png = '',
    thumb23 = '';
  try {
    const web = await encode23(c, 'image/webp', 0.92);
    if (web?.type === 'image/webp' && web.size > 0) {
      const lossless = await encode23(c, 'image/png');
      png = await uri23(lossless?.size && lossless.size < web.size ? lossless : web);
    }
  } catch {}
  if (!png) png = c.toDataURL('image/png');
  try {
    const t = document.createElement('canvas'),
      ctx = t.getContext('2d');
    for (const w of [400, 280, 200]) {
      t.width = w;
      t.height = Math.max(1, Math.round((c.height * w) / c.width));
      ctx.drawImage(c, 0, 0, t.width, t.height);
      const b = await encode23(t, 'image/webp', 0.77);
      if (b?.type === 'image/webp' && b.size && b.size <= 34500) {
        thumb23 = await uri23(b);
        break;
      }
    }
  } catch {}
  return { png, thumb23 };
}
let previewMode23 = false;
const previews23 = new Map();
function gPaint() {
  imageObs18?.disconnect();
  const epoch = epoch15,
    queue = [],
    fallback = [];
  let busy = 0,
    fetching = false;
  const valid = () => epoch === epoch15 && can15() && view === 'notes' && imageObs18 === obs;
  const full = () => {
    while (valid() && busy < 3 && fallback.length) {
      const { im, id } = fallback.shift();
      if (!im.isConnected) continue;
      busy++;
      gImg(id, !!im.dataset.simg)
        .then((src) => {
          if (valid() && im.isConnected) im.src = src;
        })
        .catch(() => {
          im.alt = '미리보기 불러오기 실패 · 눌러서 열기';
        })
        .finally(() => {
          busy--;
          full();
        });
    }
  };
  const load = async () => {
    if (fetching || !valid()) return;
    fetching = true;
    try {
      while (valid() && queue.length) {
        const batch = queue.splice(0, 10).filter((x) => x.im.isConnected);
        const ids = [
          ...new Set(
            batch
              .filter(({ im, id }) => im.dataset.simg || (!previews23.has(id) && !images18.has(id)))
              .map((x) => x.id),
          ),
        ];
        let thumbs = new Map();
        if (previewMode23 && ids.length)
          try {
            const j = await gcall({ act: 'thumbs23', ids, stu: stuGet() });
            thumbs = new Map(j.thumbs || []);
          } catch {}
        if (!valid()) break;
        for (const { im, id } of batch) {
          const src = thumbs.get(id) || (!im.dataset.simg && (previews23.get(id) || images18.get(id)));
          if (!src) {
            fallback.push({ im, id });
            continue;
          }
          if (thumbs.has(id) && !im.dataset.simg) {
            if (previews23.size >= 40) previews23.delete(previews23.keys().next().value);
            previews23.set(id, src);
          }
          if (im.isConnected) im.src = src;
        }
        full();
      }
    } finally {
      fetching = false;
    }
  };
  const obs = (imageObs18 = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          const im = e.target;
          obs.unobserve(im);
          const id = im.dataset.simg || NOTES?.[+im.dataset.gimg]?.id;
          if (!id || !im.isConnected || im.dataset.done) continue;
          im.dataset.done = '1';
          queue.push({ im, id });
        }
      load();
    },
    { rootMargin: '240px 0px' },
  ));
  document
    .querySelectorAll('img[data-gimg]:not([data-done]),img[data-simg]:not([data-done])')
    .forEach((im) => obs.observe(im));
}
let math23 = null;
function wantMath23() {
  return !/^#(notes|rooms|students|login|tasks|stats|report|set(?:-my|-inbox)?|sheet-.+)$/.test(
    location.hash,
  );
}
function loadMath23() {
  if (window.katex) return Promise.resolve(true);
  if (math23) return math23;
  return (math23 = new Promise((resolve) => {
    if (!document.getElementById('mathCSS23')) {
      const css = document.createElement('link');
      css.id = 'mathCSS23';
      css.rel = 'stylesheet';
      css.href = 'katex/katex.min.css';
      document.head.append(css);
    }
    const script = document.createElement('script');
    script.onload = () => resolve(!!window.katex);
    script.onerror = () => {
      math23 = null;
      resolve(false);
    };
    script.src = 'katex/katex.min.js';
    document.head.append(script);
  }));
}

let NLOAD = 0;
const mapRows = (rows) =>
  rows.map((r) => ({
    ...r,
    gm: 1,
    g: r.g || 0,
    c: r.c || 0,
    n: r.n || 0,
    cnt: r.cnt || 1,
    cmAt: r.cmAt || 0,
    share: r.share || '',
  }));
const rounds10 = (n) => [...(n.history || []), n];
const status10 = {
  submitted: '제출',
  retry: '다시 풀기 요청',
  done: '해결 완료',
  review: '검토 중',
  ask: '학생 질문',
  reply: '선생님 답변',
  archive: '이전 첨삭',
};
const pending10 = (n) => rounds10(n).some((x) => x.ask);
const unread10 = (n) => rounds10(n).some((x) => x.unread);
const feedback10 = (n) => !!(n.hasInk || n.cm);
const receipt10 = (n) => (feedback10(n) ? (n.readAt >= n.cmAt ? '첨삭 열람' : '첨삭 미열람') : '');
const tag10 = (n) =>
  [
    n.cnt + '차',
    status10[n.status] || '제출',
    OWNER ? receipt10(n) : n.unread ? '새 소식' : '',
    n.ask ? '답변 대기' : '',
  ]
    .filter(Boolean)
    .join(' · ');
const apply10 = (n, s) => {
  for (const key of ['status', 'ask', 'readAt', 'notice', 'unread']) n[key] = s[key];
  navBadge();
};
function updateCm10(n) {
  n.notice = n.cmAt;
  n.unread = feedback10(n);
  const tag = $('#dlgin .bar10 strong');
  if (tag && coach9?.n === n) tag.textContent = tag10(n);
}
async function read10(n, notice) {
  if (OWNER || !notice || !n.unread) return;
  try {
    const res = await gcall({ act: 'event10', kind: 'read', id: n.id, notice });
    if ((n.notice || 0) <= notice) apply10(n, res);
  } catch (e) {
    toast(e.code === 'stale' ? '새 내용이 있어요. 새로고침해 주세요' : '열람 기록을 저장하지 못했어요');
  }
}
async function view10(n, data) {
  if (OWNER || !data?.cmAt || data.cmAt <= n.readAt || (!data.ink.length && !data.cm)) return;
  try {
    const res = await gcall({ act: 'event10', kind: 'view', id: n.id, cmAt: data.cmAt });
    if ((n.notice || 0) <= res.notice) apply10(n, res);
  } catch (e) {
    toast('열람 기록을 저장하지 못했어요. 다시 열어 주세요');
  }
}
function strip10(n, k) {
  const prev = (n.history || []).filter((x) => (OWNER ? x.ask : x.unread));
  return `<div class="strip10"><strong>${esc(tag10(n))}</strong>
  ${prev.length ? `<div>${prev.map((x) => x.cnt + '차').join(', ')} · ${OWNER ? '답변 대기' : '새 소식'}</div>` : ''}
  <div class="row"><button type="button" class="btn g" data-hist10="${k}">${OWNER ? '코칭 기록 · 답변' : '코칭 기록 · 질문하기'}</button>
  ${n.history?.length ? `<button class="btn g" type="button" data-cmp10="${k}">풀이 비교</button>` : ''}</div></div>`;
}
function retry10(n, fresh) {
  if (!n || OWNER) return;
  if (n.room && !ROOMS.some((r) => r.active && r.id === n.room)) {
    toast('현재 참여 중인 수업에서만 다시 제출할 수 있어요');
    return;
  }
  if (
    fresh &&
    store.get(draftKey(n.p), null) &&
    !confirm(
      '제출 기록은 그대로 남습니다. 이 기기에서 작성 중인 초안은 새 풀이를 쓰면 바뀝니다. 빈 종이를 열까요?',
    )
  )
    return;
  if (!leave9()) return;
  if (DLGN) closeP();
  openPad(n.p, { room: n.room || 'legacy', fresh });
}
async function panel10(el, n, archive) {
  el.innerHTML = '<p class="area">풀이를 불러오는 중…</p>';
  const [src, data] = await note18(n.id, archive);
  const im = new Image();
  im.src = src;
  im.alt = n.cnt + '차 풀이';
  await im.decode();
  if (!el.isConnected) return;
  el.innerHTML = `<div class="row"><b>${n.cnt}차 ${archive ? '이전 첨삭' : esc(status10[n.status] || '제출')}</b><span class="area">${when(n.at)} · ${n.ok === true ? '정답' : n.ok === false ? '오답' : '채점 안 함'}</span>
    ${data.ink.length ? '<button type="button" class="lnk">원본만 보기</button>' : ''}</div>
    ${data.cm ? `<p class="msg10">${esc(data.cm)}</p>` : ''}<div class="paper9"><canvas aria-label="첨삭"></canvas></div>`;
  mount9({ n }, im, data.ink, null, el.querySelector('.paper9'));
  const toggle = el.querySelector('button');
  if (toggle)
    toggle.onclick = () => {
      const cv = el.querySelector('canvas');
      cv.hidden = !cv.hidden;
      toggle.textContent = cv.hidden ? '첨삭 보기' : '원본만 보기';
    };
  return data;
}
async function history10(k, compare = false, idx, archive = 0) {
  const root = NOTES?.[k];
  if (!root || !leave9()) return;
  if (OWNER && !DLGN) navigation19 = visible19.slice();
  const all = rounds10(root),
    focus = all.findIndex((x) => (OWNER ? x.ask : x.unread));
  idx = idx ?? (compare || focus < 0 ? all.length - 1 : focus);
  const n = all[idx],
    state = (coach9 = { n, k, dirty: false, busy: false });
  DLGN = true;
  const dlg = $('#dlg'),
    box = $('#dlgin');
  box.classList.toggle('wide10', compare);
  box.innerHTML = `<div class="top"><b>${esc(stuLab(root))} · ${esc(root.label)} · ${compare ? '풀이 비교' : '코칭 기록'}</b><button class="btn g" type="button" id="dlgx">닫기</button></div>
  <div class="row rounds10">${all.map((r, i) => `<button type="button" class="btn ${i === idx && !compare ? '' : 'g'}" data-round10="${i}">${esc(tag10(r))}</button>`).join('')}
  ${all.length > 1 ? `<button class="btn ${compare ? '' : 'g'}" type="button" data-cmp10="${k}">풀이 비교</button>` : ''}</div>
  <p class="area">${esc(root.room ? roomName(root.room) : '기존 제출함')} · 보관 중인 풀이 ${all.length}개${all[0].cnt > 1 ? ' · 기록 보관을 시작하기 전 회차는 표시되지 않아요.' : ''}</p>
  <div id="body10"></div>`;
  dlg.classList.add('on');
  dlg.scrollTop = 0;
  box
    .querySelectorAll('[data-round10]')
    .forEach((b) => (b.onclick = () => history10(k, false, +b.dataset.round10)));
  const body = $('#body10');
  if (compare) {
    const option = (i) =>
      all
        .map(
          (r, j) => `<option value="${j}" ${i === j ? 'selected' : ''}>${r.cnt}차 · ${when(r.at)}</option>`,
        )
        .join('');
    body.innerHTML = `<div class="pair10">${[all.length - 2, all.length - 1].map((i, j) => `<section><select aria-label="${j ? '오른쪽' : '왼쪽'} 회차">${option(i)}</select><div></div></section>`).join('')}</div>`;
    body.querySelectorAll('select').forEach((sel) => {
      const load = () => {
        const panel = document.createElement('div');
        sel.nextElementSibling.replaceWith(panel);
        const target = all[+sel.value];
        panel10(panel, target)
          .then((data) => view10(target, data))
          .catch(() => (panel.textContent = '다시 선택해 주세요.'));
      };
      sel.onchange = load;
      load();
    });
    return;
  }
  body.innerHTML = '<p class="area">코칭 기록을 불러오는 중…</p>';
  try {
    const log = await gcall({ act: 'conversation10', id: n.id });
    if (coach9 !== state) return;
    apply10(n, log);
    const current = box.querySelector(`[data-round10="${idx}"]`);
    const refreshLabel = () => {
      if (coach9 === state) current.textContent = tag10(n);
    };
    refreshLabel();
    const revisions = log.events.filter((e) => e.kind === 'archive'),
      msgs = log.events.filter((e) => e.kind !== 'archive');
    body.innerHTML = `<div class="bar10 row">
    ${
      log.latest && OWNER
        ? `<button class="btn g" data-gn="${k}" type="button">첨삭하기</button>${['retry', 'done', 'review']
            .filter((t) => t !== n.status && (t !== 'review' || ['done', 'retry'].includes(n.status)))
            .map(
              (t) =>
                `<button type="button" class="btn g" data-action10="${t}">${t === 'review' ? '검토 재개' : status10[t]}</button>`,
            )
            .join('')}`
        : ''
    }
    ${!OWNER && log.latest ? `<button class="btn" type="button" data-gre="${k}">다시 풀기</button>` : ''}
    ${OWNER && receipt10(n) ? `<span>${receipt10(n)}${n.readAt >= n.cmAt ? ' · ' + when(n.readAt) : ''}</span>` : ''}</div>
    <section class="talk10"><b>${n.cnt}차 · 질문과 답변</b>
    ${msgs.map((e) => `<div class="msg10"><small>${status10[e.kind]} · ${when(e.at)}</small>${e.body ? '<br>' + esc(e.body) : ''}</div>`).join('')}
    <div class="row"><textarea class="cm" id="msg10" maxlength="1000" placeholder="${OWNER ? '학생에게 답변을 남겨 주세요' : '궁금한 부분을 선생님께 질문하세요'}"></textarea><button type="button" class="btn" data-action10="${OWNER ? 'reply' : 'ask'}">${OWNER ? '답변 보내기' : '질문하기'}</button></div></section>
    ${revisions.length ? `<label>첨삭 이력 <select id="rev10"><option value="0">최종 첨삭</option>${revisions.map((e, i) => `<option value="${e.row}" ${archive === e.row ? 'selected' : ''}>수정 전 ${i + 1} · ${when(e.at)}</option>`).join('')}</select></label>` : ''}
    <div id="image10"></div>`;
    if ($('#rev10')) $('#rev10').onchange = (e) => history10(k, false, idx, +e.target.value);
    const input = $('#msg10');
    input.oninput = () => (state.dirty = !!input.value.trim());
    body.querySelectorAll('[data-action10]').forEach(
      (b) =>
        (b.onclick = async () => {
          const kind = b.dataset.action10,
            chat = ['ask', 'reply'].includes(kind);
          if (state.busy) return;
          if (chat && !input.value.trim()) {
            input.focus();
            return;
          }
          if (!chat && state.dirty) {
            toast('작성한 답변을 먼저 보내 주세요');
            return;
          }
          state.busy = true;
          input.disabled = true;
          b.disabled = true;
          try {
            const res = await gcall({
              act: 'event10',
              id: n.id,
              kind,
              status: n.status,
              body: chat ? input.value : '',
            });
            apply10(n, res);
            state.dirty = false;
            state.busy = false;
            notice18(
              'ok',
              chat ? (OWNER ? '답변을 보냈어요' : '질문을 보냈어요') : status10[kind] || '기록을 저장했어요',
              n.cnt + '차 풀이 · ' + n.label,
            );
            history10(k, false, idx);
          } catch (e) {
            state.busy = false;
            input.disabled = false;
            b.disabled = false;
            toast(
              e.code === 'stale'
                ? '기록이 바뀌었어요. 새로고침해 주세요'
                : '저장하지 못했어요. 다시 시도해 주세요',
            );
          }
        }),
    );
    const data = await panel10($('#image10'), n, archive);
    if (state !== coach9 || archive || !data) return;
    if (data.cmAt !== log.cmAt) {
      toast('새 소식이 있어요. 기록을 다시 열어 주세요');
      return;
    }
    if (!OWNER) {
      if (log.unread) await read10(n, log.notice);
      else await view10(n, data);
      refreshLabel();
    } else if (n === root) gSeen([n]);
  } catch (e) {
    if (coach9 === state)
      ($('#image10') || body).textContent = '기록을 불러오지 못했어요. 회차를 다시 선택해 주세요.';
  }
}

const newCm = () => (OWNER || !NOTES ? 0 : NOTES.filter(unread10).length);
function navBadge() {
  counts();
  const nw = NOTES ? (OWNER ? NOTES.filter((n) => !n.seen || pending10(n)).length : newCm()) : 0;
  document
    .querySelectorAll('[data-notes-nav]')
    .forEach((a) => (a.innerHTML = '풀이노트' + (nw ? `<span class="nb">${nw}</span>` : '')));
  if (!GMODE) return;
  accountBar();
  const nt = $('#navtask'),
    ns = $('#navstat');
  nt.hidden = !(gLive() && (OWNER || TASKS.length));
  ns.hidden = !(gLive() && OWNER);
  const left = OWNER
    ? 0
    : TASKS.filter((t) => {
        if (brokenTask(t)) return false;
        const g = taskProg(t);
        return g.done < g.n && !(t.due && dleft(t.due) < 0);
      }).length;
  nt.innerHTML = '과제' + (left ? `<span class="nb">${left}</span>` : '');
}
function groupStu() {
  const m = new Map();
  for (const n of NOTES) {
    let s = m.get(n.email);
    if (!s) {
      s = { email: n.email, name: n.name, g: n.g, c: n.c, n: n.n, items: [], nw: 0 };
      m.set(n.email, s);
    }
    s.items.push(n);
    if (!n.seen) s.nw++;
  }
  return [...m.values()];
}
const stuLab = (s) =>
  (s.g ? `${s.g}학년 ` : '') + (s.c ? `${s.c}반 ` : '') + (s.n ? `${s.n}번 ` : '') + (s.name || '');
const when = (t) =>
  new Date(t).toLocaleString('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
