const LEVELS = { '2점(하)': 0, '3점(중)': 1, '4점(상)': 2, '킬러·준킬러(최상)': 3 };
export const LEVEL_NAMES = ['하', '중', '상', '최상'];
export const CIRCLED = '①②③④⑤';
export const examGroup = (p) =>
  p.org === '평가원' || ['3월', '6월', '9월'].includes(p.e) ? '평가원' : '일반모의고사';
export const examMonth = (p) =>
  /^\d+월$/.test(p.e) ? parseInt(p.e, 10) : p.e === '수능' ? 13 : p.e === '예시' ? 14 : 15;
const examName = (p) =>
  p.org === '일반모의고사'
    ? p.e + ' 전국연합학력평가'
    : p.e === '예시'
      ? '예시문항'
      : p.e === '수능'
        ? '수능'
        : ['6월', '9월'].includes(p.e)
          ? p.e + ' 모평'
          : p.e;
const subjectName = (s) =>
  s === '확률과통계' ? '선택 확통' : s === '미적분' ? '선택 미적분' : s === '기하' ? '선택 기하' : s;
export const problemLabel = (p) =>
  [
    p.grade || '고3',
    '·',
    p.y,
    p.org === '일반모의고사' ? '' : '평가원',
    examName(p),
    subjectName(p.s.replace(/^고[12]/, '')),
    p.n + '번',
  ]
    .filter(Boolean)
    .join(' ');
export const problemLevel = (p) => LEVELS[p.lv] ?? 1;
export const isMultipleChoice = (p) => p.a === '전원정답' || CIRCLED.includes(p.a);
export const isCorrect = (p, answer) =>
  p.a === '전원정답'
    ? CIRCLED.includes(answer)
    : isMultipleChoice(p)
      ? answer === p.a
      : Number(answer) === Number(p.a);
