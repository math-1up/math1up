const examGroup = (p) =>
  p.org === '평가원' || ['3월', '6월', '9월'].includes(p.e) ? '평가원' : '일반모의고사';
const month = (p) =>
  /^\d+월$/.test(p.e) ? parseInt(p.e, 10) : p.e === '수능' ? 13 : p.e === '예시' ? 14 : 15;
const exam = (p) =>
  p.org === '일반모의고사'
    ? p.e + ' 전국연합학력평가'
    : p.e === '예시'
      ? '예시문항'
      : p.e === '수능'
        ? '수능'
        : ['6월', '9월'].includes(p.e)
          ? p.e + ' 모평'
          : p.e;
const subn = (s) =>
  s === '확률과통계' ? '선택 확통' : s === '미적분' ? '선택 미적분' : s === '기하' ? '선택 기하' : s;
const label = (p) =>
  [
    p.grade || '고3',
    '·',
    p.y,
    p.org === '일반모의고사' ? '' : '평가원',
    exam(p),
    subn(p.s.replace(/^고[12]/, '')),
    p.n + '번',
  ]
    .filter(Boolean)
    .join(' ');
const lvl = (p) => LV[p.lv] ?? 1;
const isMC = (p) => p.a === '전원정답' || CIR.includes(p.a);

const sp = (i) => {
  const [g, y, h, H] = P[i].im;
  return `<div class="sp" role="img" aria-label="${esc(label(P[i]))} 문항" data-u="${g}" style="aspect-ratio:522/${h};background-position:0 ${H > h ? (y / (H - h)) * 100 : 0}%"><span class="area">문항 불러오는 중…</span></div>`;
};
