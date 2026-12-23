import { canStudy } from './access.js';
import { callServer } from './api.js';
import { $, esc, toast } from './dom.js';
import { loadMath } from './math.js';
import { route } from './router.js';
import { state } from './state.js';
import { store } from './store.js';
import { recordChanges } from './study-sync.js';

function loadVariants() {
  if (state.variantsRequested) return;
  state.variantsRequested = true;
  const js = Promise.all([callServer({ act: 'variants15' }), loadMath()]).then(([j]) => j.data);
  js.then((d) => {
    if (!canStudy()) return;
    if (!window.katex) throw Error();
    state.variants = d;
    if (state.view === 'v28') route(true);
  }).catch(() => {
    state.variantsRequested = false;
    if (state.view === 'v28')
      $('#main').innerHTML = '<p>변형문제를 불러오지 못했어요. 새로고침해 주세요.</p>';
  });
}
const renderTex = (t) =>
  String(t)
    .replaceAll('p(1-p)/n', '\\dfrac{p(1-p)}{n}')
    .replace(/\$([^$]+)\$/g, (m, x) => {
      try {
        return katex.renderToString(x, { throwOnError: false });
      } catch (e) {
        return esc(x);
      }
    });
const VARIANT_CHOICES = ['①', '②', '③', '④', '⑤'];
export function variantsView() {
  const head = `<div class="run"><span>2028 수능 예시문항 · 평가목표 변형문제</span><span>대수 · 미적분Ⅰ · 확률과 통계</span></div><h1>2028 예시문항 변형문제</h1>`;
  if (!state.variants || !window.katex) {
    loadVariants();
    return head + '<div class="empty">불러오는 중…</div>';
  }
  const vt = store.get('vt', {});
  const B = [6, 16, 17, 18, 27, 29];
  const done = state.variants.items.filter((v) => vt[v.id]).length,
    ok = state.variants.items.filter((v) => vt[v.id]?.ok).length;
  return (
    head +
    `<p class="area">평가원 2028 예시문항 6개의 평가목표(성취기준·행동영역)는 그대로 두고 숫자·함수·상황만 바꾼 문항이에요. 모두 2028 출제 범위(대수·미적분Ⅰ·확률과 통계) 안이에요.</p>
  <section class="score"><div><b>${state.variants.items.length}</b>변형문항</div><div><b>${done}</b>푼 문항</div><div><b class="s">${ok}</b>맞힘</div></section>
  <div class="v28">${B.map((n) => {
    const o = state.variants.orig[n],
      g = o.goal,
      its = state.variants.items.filter((v) => v.base === n);
    return `<section class="vb"><h2>${n}번 · ${esc(o.heading)}</h2>
    <div class="goal"><b>평가목표</b> ${esc(g.std)} · 행동영역 <b>${esc(g.beh)}</b><br><span class="area">출제 의도: ${esc(g.intent)} · 유지한 핵심: ${renderTex(esc(g.keep).replace('p̂', ' $\\hat p$ ').replace('E(p̂)=p, V(p̂)=p(1−p)/n', '$\\mathrm{E}(\\hat p)=p$, $\\mathrm{V}(\\hat p)=\\dfrac{p(1-p)}{n}$').replace('x→0에서 /x³ 극한이 존재', '$x\\to0$ 에서 $x^3$ 으로 나눈 식의 극한이 존재').replace('0/0 꼴', '$\\dfrac{0}{0}$ 꼴').replace('8^{aₙ}', '$8^{a_n}$'))}</span></div>
    <details><summary>원래 예시문항 보기 (정답 ${esc(o.a)})</summary><img src="data:image/webp;base64,${state.variants.graphics['q' + String(n).padStart(2, '0')]}"  alt="2028 예시문항 ${n}번" style="width:100%;max-width:522px;background:#fff;margin-top:6px"></details>
    ${its
      .map((v) => {
        const t = vt[v.id];
        return `<article class="vq" data-vid="${v.id}"><div class="ph"><span class="no">${esc(v.id)}</span><span class="src">변형문제 · ${v.pt}점</span></div>
      <div class="goal" style="margin-top:4px">평가목표: ${esc(v.goal.code)} ${esc(v.goal.subj)}, 행동영역 ${esc(v.goal.beh)}</div>
      <div class="qt">${renderTex(v.q)}</div>${v.fig ? `<div class="vfig">${v.fig}</div>` : ''}
      ${
        v.mc
          ? `<div class="mc">${v.mc.map((c, k) => `<button type="button" data-vpick="${v.id}" data-v="${VARIANT_CHOICES[k]}" class="${t?.r === VARIANT_CHOICES[k] ? 'on' : ''}">${VARIANT_CHOICES[k]} ${renderTex(c)}</button>`).join('')}</div>`
          : `<div class="row" style="max-width:320px"><input id="vin-${v.id}" inputmode="numeric" placeholder="답" value="${esc(t?.r || '')}"><button class="btn g" data-vchk="${v.id}" type="button">채점</button></div>`
      }
      ${t ? `<span class="res ${t.ok ? '' : 'no'}">${t.ok ? '○ 정답' : '／ 다시 생각해 보세요'}</span>` : ''}
      <details><summary>바꾼 점</summary>${renderTex(v.change)}</details>
      <details><summary>풀이 보기</summary><div>${renderTex(v.sol)}</div><div class="area">정답 ${esc(v.a)}</div></details></article>`;
      })
      .join('')}</section>`;
  }).join('')}</div>`
  );
}
export function gradeVariant(id, r) {
  if (!canStudy() || !state.variants) return;
  const v = state.variants.items.find((x) => x.id === id);
  if (!v || !String(r).trim()) return;
  r = String(r).trim();
  if (!v.mc && !/^[0-9]{1,3}$/.test(r)) return toast('0~999 사이 정수를 입력하세요');
  const ok = v.mc ? r === v.a : String(Number(r)) === String(Number(v.a));
  const vt = store.get('vt', {});
  vt[id] = { r, ok, t: Date.now() };
  store.set('vt', vt);
  recordChanges();
  toast(ok ? '정답이에요' : '틀렸어요');
  route(true);
}
