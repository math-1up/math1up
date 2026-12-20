const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
// Curriculum grouping is applied in memory, after authorization, without changing problem IDs.
const groups20 = [
  [
    'c1',
    '공통수학1',
    '공통 과목',
    [
      ['다항식', 'K01 K02 K03'],
      ['방정식과 부등식', 'K04 K05 K06 K07 K08 K09'],
      ['경우의 수', 'H01'],
      ['행렬', 'K15'],
    ],
  ],
  [
    'c2',
    '공통수학2',
    '공통 과목',
    [
      ['도형의 방정식', 'K10 K11 K12 K13'],
      ['집합과 명제', 'J01 J02 K16'],
      ['함수와 그래프', 'K14 J05 J03 K17 J04'],
    ],
  ],
  [
    'al',
    '대수',
    '일반 선택',
    [
      ['지수함수와 로그함수', 'A01 A02 A03 A04 A05 A06 A07'],
      ['삼각함수', 'B01 B02 B03 B04 B05 B06 B07 B08'],
      ['수열', 'C01 C02 C03 C04 C05 C06 C07 C08 C09 C10 C11'],
    ],
  ],
  [
    'd1',
    '미적분Ⅰ',
    '일반 선택',
    [
      ['함수의 극한과 연속', 'D01 D02 D03 D04 D05 D07 D08'],
      ['미분', 'E14 E01 E02 E03 E04 E05 E06 E07 E08 E09 E10 E11 E12 E13'],
      ['적분', 'F01 F02 F03 F04 F05 F06 F07 F08'],
    ],
  ],
  [
    'pr',
    '확률과 통계',
    '일반 선택',
    [
      ['경우의 수', 'H02 H04 H05 H06'],
      ['확률', 'H07 H08 H09 H10 H16'],
      ['통계', 'H11 H12 H13 H14 H15'],
    ],
  ],
  [
    'd2',
    '미적분Ⅱ',
    '진로 선택',
    [
      ['수열의 극한', 'G01 G02 D06 G03 G04 G05'],
      ['미분법', 'G06 G07 G08 G09 G10 G11'],
      ['적분법', 'G19 G12 G13 G14 G15 G16 G17 G18'],
    ],
  ],
  [
    'ge',
    '기하',
    '진로 선택',
    [
      ['이차곡선', 'I01 I02 I03 I04'],
      ['공간도형과 공간좌표', 'I10 I09 I08'],
      ['벡터', 'I05 I06 I07'],
    ],
  ],
  [
    'ms',
    '중등 복습',
    '고1 입학 전',
    [
      ['수와 연산', 'L02 L11 L01'],
      ['변화와 관계', 'L14 L09 L15 L03 L16'],
      ['도형과 측정', 'L04 L05 L06 L08 L10 L13'],
      ['자료와 가능성', 'L17 L07 L12'],
    ],
  ],
  [
    'past',
    '이전 교육과정',
    '별도 연습',
    [
      ['외분', 'Z01'],
      ['경우의 수', 'H03 H17'],
      ['이차곡선과 직선', 'Z02'],
    ],
  ],
  ['mix', '풀이 원리', '단원 통합', [['여러 단원에 쓰이는 전략', 'X01 X02 X03 X04 X05 X06 X07 X08 X09 X10']]],
];
const areas20 = new Map(),
  courses20 = Object.fromEntries(groups20.map((g) => [g[0], g]));
for (const [key, name, , units] of groups20)
  for (const [title, list] of units) for (const c of list.split(' ')) areas20.set(c, { key, name, title });
const extended20 = [
  ['L14', '식의 계산과 인수분해', ['공통인수를 먼저 찾고 곱셈 공식을 이용해 식을 정리하세요.']],
  [
    'L15',
    '방정식과 부등식',
    ['미지수를 정하고 조건을 식으로 나타내세요. 구한 해가 원래 조건에 맞는지 확인하세요.'],
  ],
  ['L16', '좌표평면과 함수의 그래프', ['좌표와 그래프의 교점을 확인하고 식과 그림을 연결하세요.']],
  ['L17', '경우의 수와 확률', ['가능한 경우를 중복 없이 나열하고 조건에 맞는 경우를 세어 보세요.']],
  [
    'G19',
    '여러 가지 함수의 부정적분과 정적분',
    ['함수의 형태를 확인한 뒤 미분하면 주어진 함수가 되는 식을 찾으세요.'],
  ],
  ['Z01', '선분의 외분과 외분점', ['선분의 연장선 위에 점을 표시하고 두 끝점까지의 거리의 비를 확인하세요.']],
  [
    'Z02',
    '이차곡선과 직선의 교점·이동한 곡선의 접선',
    ['두 식을 연립하고 실근의 개수와 교점의 관계를 확인하세요.'],
  ],
];
const edits20 = {
  2638: ['L01', 671, 1891, 'K04'],
  1739: ['L05', 677, 1332, 'K10'],
  4286: ['L10', 684, 899, 'K10'],
  1694: ['L05', 677, 3654, 'K12'],
  1704: ['L10', 686, 300, 'K12'],
  1710: ['L05', 677, 3804, 'K12'],
  1973: ['L08', 683, 936, 'K12'],
  2081: ['L08', 682, 4476, 'K12'],
  3360: ['E04', 496, 0, 'K12'],
  3373: ['L05', 677, 1236, 'K12'],
  3673: ['B07', 447, 4162, 'K12'],
  3912: ['E04', 495, 2430, 'K12'],
  4042: ['E04', 495, 783, 'K12'],
  4277: ['B07', 447, 2870, 'K12'],
  4280: ['B07', 447, 3299, 'K12'],
  4288: ['E04', 494, 3884, 'K12'],
  4050: ['H05', 559, 2495, 'K14'],
  200: ['H05', 50, 0, 'J03'],
  736: ['H05', 184, 0, 'J04'],
  4529: ['K14', 669, 3782, 'J04'],
  33: ['H05', 8, 146, 'H01'],
  154: ['H05', 38, 590, 'H01'],
  888: ['H05', 222, 0, 'H01'],
  1195: ['H01', 298, 949, 'H02'],
  1419: ['H05', 354, 566, 'H02'],
  4523: ['H01', 550, 1226, 'H02'],
  4559: ['H17', 573, 4202, 'H02'],
  4861: ['H01', 548, 2490, 'H02'],
  5011: ['H01', 549, 1494, 'H02'],
  5177: ['H01', 547, 825, 'H02'],
  5215: ['H01', 547, 2792, 'H02'],
  1011: ['H01', 252, 1398, 'H04'],
  4889: ['H01', 548, 2352, 'H04'],
  4970: ['H01', 548, 3433, 'H04'],
  5222: ['H01', 547, 2829, 'H04'],
  4742: ['H01', 549, 4002, 'H05'],
  5213: ['H01', 547, 1644, 'H05'],
  1331: ['H05', 332, 617, 'H09'],
  1507: ['X09', 376, 424, 'A04'],
  1139: ['X01', 284, 375, 'B02'],
  1277: ['X03', 319, 74, 'C07'],
  3483: ['A04', 419, 170, 'D03'],
  1087: ['X07', 271, 1148, 'D03'],
  3065: ['G09', 538, 3233, 'E02'],
  946: ['C03', 236, 270, 'E02'],
  239: ['A03', 59, 629, 'E03'],
  754: ['J01', 188, 307, 'E03'],
  875: ['H06', 218, 687, 'E04'],
  1186: ['X07', 296, 1194, 'E05'],
  1563: ['X10', 390, 680, 'E05'],
  138: ['H05', 34, 358, 'E08'],
  235: ['A06', 58, 607, 'E08'],
  5302: ['C05', 460, 2107, 'F05'],
  4820: ['K14', 669, 2306, 'F07'],
  4824: ['K14', 669, 2656, 'F07'],
  3059: ['E01', 489, 2980, 'G01'],
  44: ['B07', 11, 0, 'G06'],
  4539: ['D05', 487, 1746, 'G06'],
  4898: ['A04', 419, 682, 'G06'],
  4360: ['B02', 439, 2501, 'G07'],
  702: ['B03', 175, 249, 'G07'],
  4380: ['B07', 448, 0, 'G08'],
  4554: ['D01', 473, 2995, 'G08'],
  443: ['E04', 110, 1293, 'G09'],
  973: ['E04', 243, 245, 'G09'],
  3058: ['E01', 489, 2892, 'G09'],
  4503: ['E05', 498, 2187, 'G09'],
  4550: ['E05', 498, 2543, 'G09'],
  4598: ['E04', 496, 1628, 'G09'],
  4666: ['E04', 496, 1703, 'G09'],
  4724: ['E02', 492, 2896, 'G09'],
  4729: ['B01', 432, 1823, 'G09'],
  4738: ['E02', 492, 3052, 'G09'],
  4743: ['E02', 492, 3138, 'G09'],
  4778: ['E02', 492, 3565, 'G09'],
  4787: ['E02', 492, 3710, 'G09'],
  4850: ['E02', 492, 0, 'G09'],
  4854: ['E04', 496, 240, 'G09'],
  4856: ['E01', 489, 2604, 'G09'],
  4901: ['E04', 496, 552, 'G09'],
  4913: ['E02', 492, 464, 'G09'],
  4958: ['E02', 492, 809, 'G09'],
  4961: ['E02', 492, 972, 'G09'],
  4976: ['E02', 492, 1116, 'G09'],
  5034: ['E04', 496, 900, 'G09'],
  5095: ['E02', 491, 3205, 'G09'],
  5263: ['E04', 495, 4466, 'G09'],
  5268: ['J03', 603, 3208, 'G09'],
  4960: ['E04', 496, 689, 'G10'],
  1386: ['E03', 346, 584, 'G11'],
  4374: ['E10', 499, 1831, 'G11'],
  4378: ['E03', 494, 3421, 'G11'],
  4421: ['E04', 496, 2217, 'G11'],
  4486: ['E05', 498, 2045, 'G11'],
  4563: ['E05', 498, 2707, 'G11'],
  4719: ['E05', 497, 4227, 'G11'],
  4792: ['E05', 498, 0, 'G11'],
  4904: ['E05', 497, 2899, 'G11'],
  4973: ['K14', 669, 513, 'G11'],
  4978: ['E05', 497, 3087, 'G11'],
  5043: ['E05', 497, 3169, 'G11'],
  5489: ['F01', 503, 466, 'G11'],
  1477: ['X09', 369, 228, 'G11'],
  4560: ['F01', 507, 2746, 'G12'],
  4606: ['F03', 508, 2174, 'G12'],
  4914: ['F01', 504, 2610, 'G12'],
  4966: ['F01', 504, 3261, 'G12'],
  5717: ['F01', 501, 3297, 'G12'],
  5100: ['F05', 510, 3785, 'G13'],
  2803: ['F01', 506, 773, 'G14'],
  4371: ['I06', 588, 2967, 'G14'],
  767: ['A05', 191, 537, 'G15'],
  4383: ['F05', 511, 2524, 'G15'],
  4483: ['F05', 511, 3032, 'G15'],
  4548: ['F01', 507, 1458, 'G15'],
  4665: ['F05', 511, 1460, 'G15'],
  4728: ['F05', 511, 1944, 'G15'],
  4786: ['F05', 511, 2181, 'G15'],
  4910: ['F05', 511, 0, 'G15'],
  4971: ['F05', 511, 248, 'G15'],
  5027: ['F05', 511, 516, 'G15'],
  251: ['A05', 62, 567, 'G16'],
  4611: ['K10', 655, 2271, 'G16'],
  4840: ['K10', 655, 157, 'G16'],
  1111: ['E04', 277, 959, 'G17'],
  4434: ['F01', 506, 3564, 'G17'],
  4553: ['F03', 508, 3382, 'G17'],
  4673: ['F03', 508, 2361, 'G17'],
  4740: ['F01', 505, 3739, 'G17'],
  4803: ['F03', 508, 2913, 'G17'],
  4853: ['F03', 508, 952, 'G17'],
  5023: ['F03', 508, 1095, 'G17'],
  6085: ['F01', 500, 2252, 'G17'],
  1019: ['X09', 254, 1106, 'G18'],
  4734: ['F01', 505, 3270, 'G18'],
  4980: ['F01', 504, 3475, 'G18'],
  4476: ['F01', 506, 4092, 'G19'],
  4493: ['F01', 507, 0, 'G19'],
  4500: ['F01', 507, 834, 'G19'],
  4538: ['F01', 507, 1207, 'G19'],
  4623: ['F01', 505, 1887, 'G19'],
  4667: ['F01', 505, 2446, 'G19'],
  4680: ['F01', 505, 2754, 'G19'],
  4683: ['F03', 508, 2639, 'G19'],
  4718: ['F01', 505, 2937, 'G19'],
  4726: ['F01', 505, 3082, 'G19'],
  4782: ['F01', 505, 3889, 'G19'],
  4793: ['F01', 505, 4214, 'G19'],
  4917: ['F01', 504, 3038, 'G19'],
  4959: ['F01', 504, 3122, 'G19'],
  5033: ['F01', 504, 3739, 'G19'],
  5283: ['F01', 504, 715, 'G19'],
  4373: ['K14', 669, 3255, 'I03'],
  6124: ['I02', 578, 0, 'I03'],
  6309: ['I02', 577, 2035, 'I03'],
  6125: ['I01', 574, 1840, 'I02'],
  4359: ['B07', 447, 4281, 'I08'],
  4382: ['K10', 655, 3201, 'I08'],
  258: ['I01', 64, 950, 'Z02'],
  447: ['I02', 111, 614, 'Z02'],
  542: ['I01', 135, 1037, 'Z02'],
  1116: ['I01', 279, 0, 'Z02'],
  4498: ['I01', 577, 436, 'Z02'],
  4603: ['I03', 582, 3809, 'Z02'],
  4725: ['I02', 580, 0, 'Z02'],
  4785: ['I01', 576, 3906, 'Z02'],
  4801: ['I02', 580, 175, 'Z02'],
  5020: ['I02', 579, 4391, 'Z02'],
  5707: ['I01', 575, 524, 'Z02'],
  5845: ['I01', 575, 2515, 'Z02'],
  5983: ['I03', 581, 1056, 'Z02'],
  6076: ['I02', 577, 3357, 'Z02'],
  6306: ['I02', 577, 1835, 'Z02'],
};
function classify20(p, i) {
  const first = p.th[0],
    x = p.tx || '',
    edit = edits20[i];
  let c = first;
  if (p.grade === '고1' && p.e === '3월') {
    if (first[0] !== 'L')
      c =
        first[0] === 'H'
          ? 'L17'
          : first === 'A01'
            ? 'L01'
            : /^K0[123]$/.test(first)
              ? 'L14'
              : /^K0[5789]$/.test(first)
                ? 'L15'
                : 'L16';
  } else if (edit && edit[0] === first && edit[1] === p.im?.[0] && edit[2] === p.im?.[1]) c = edit[3];
  else if (first[0] === 'X') {
    c = p.th.find((k) => k[0] !== 'X') || { 수학I: 'C05', 수학II: 'E05', 미적분: 'G09' }[p.sj] || 'X01';
  } else if (p.s === '미적분' && c[0] !== 'G')
    c = c[0] === 'F' ? 'G19' : c[0] === 'B' ? 'G07' : c[0] === 'D' ? 'G06' : 'G09';
  else if (first === 'H01' && /중복순열|같은 것이 있는 순열/.test(x)) c = 'H02';
  else if (first[0] === 'D' && /lim\s*n\s*→/.test(x)) c = 'D06';
  if (/외분/.test(x)) c = 'Z01';
  else if (first[0] === 'H' && /(?:원\s*모양|원형|원탁).*(?:둘러앉|회전하여|회전시켜)/.test(x)) c = 'H03';
  else if (first[0] === 'H' && /자연수.*분할/.test(x) && !x.includes('등분할')) c = 'H17';
  const a = areas20.get(c);
  if (!a) throw Error('Unknown theme ' + c);
  const oldSubject =
    {
      수학I: '수학Ⅰ',
      수학II: '수학Ⅱ',
      공통수학: '수학',
      '중등 수학': '수학',
      확률과통계: '확률과 통계',
      '집합·명제·함수(구 나형)': '수학',
    }[p.sj] || p.sj;
  p.origin20 = oldSubject;
  p.course20 = a.key;
  p.unit20 = a.title;
  p.curr20 = a.key === 'past' ? '이전 교육과정 · ' + oldSubject : a.name;
  if (c !== first) {
    // Keep cross-cutting methods and related themes, without tagging an obsolete concept as current.
    const related = p.th.filter(
      (k, j) => k !== c && (k[0] === 'X' || (j > 0 && areas20.get(k)?.key === a.key)),
    );
    p.th = [c, ...related];
    p.ty = TM[c].n;
  }
}
let exams20 = [],
  scope20 = 'now',
  home20 = [],
  side20 = '';
const isNow20 = (key) => !['ms', 'past', 'mix'].includes(key);
function index20() {
  for (const [c, n, k] of extended20)
    if (!TM[c]) {
      const t = { c, n, k, main: [], all: [], a: areas20.get(c).title };
      TH.push(t);
      TM[c] = t;
    }
  P.forEach(classify20);
  exams20 = [...new Set(P.map((p) => p.e))].sort(
    (a, b) => month({ e: a }) - month({ e: b }) || a.localeCompare(b, 'ko'),
  );
  home20 = P.map((_, i) => i);
  side20 = '';
}
function reset20() {
  home20 = [];
  side20 = '';
  scope20 = 'now';
  exams20 = [];
  F.subj = F.exam = F.grade = F.org = F.sys = F.pt = '';
  F.left = F.main = false;
  F.sort = 'new';
}
function inScope20(p) {
  const key = p.course20;
  return (
    (scope20 === 'both' || (scope20 === 'now' ? isNow20(key) : key === scope20)) &&
    (!F.subj || (scope20 === 'past' ? p.origin20 : key) === F.subj)
  );
}
const related20 = (c, p) => c.startsWith('X') || areas20.get(c).key === p.course20;
const num20 = (n) => n.toLocaleString('ko-KR');
function monthRow20() {
  return `<div class="line20"><b>시행 월</b>${seg('exam', [['', '전체'], ...exams20.map((v) => [v, v === '예시' ? '예시문항' : v])])}</div>`;
}
function switch20() {
  const opts = [
    ['now', '2022 개정'],
    ['ms', '중등 복습'],
    ['past', '이전 교육과정'],
    ['both', '모두 보기'],
  ];
  const keys = groups20.filter(([key]) => isNow20(key)).map(([key, n]) => [key, n]);
  let subjects =
    scope20 === 'past'
      ? [...new Set(P.filter((p) => p.course20 === 'past').map((p) => p.origin20))]
          .sort((a, b) => a.localeCompare(b, 'ko'))
          .map((n) => [n, n])
      : keys;
  if (scope20 === 'both')
    subjects = subjects.concat([
      ['ms', '중등 복습'],
      ['past', '이전 교육과정'],
    ]);
  const explanation = {
    now: '기출문제를 지금 배우는 과목별로 모았어요. 학년은 시험 당시 기준이에요.',
    past: '외분·원순열·분할과 일부 이차곡선 심화 문제예요. 과목은 기존 분류를 따릅니다.',
    ms: '고1 3월 학력평가로 중학교 수학을 복습하세요.',
    both: '2022 개정 과목과 중등 복습, 이전 교육과정이 모두 포함됩니다.',
  };
  return `<div class="scope20"><span class="seg" role="group" aria-label="교육과정">${opts.map(([k, v]) => `<button type="button" data-scope20="${k}" aria-pressed="${scope20 === k}" class="${scope20 === k ? 'on' : ''}">${v}</button>`).join('')}</span><small>${explanation[scope20]}</small></div>
 ${scope20 === 'ms' ? '' : `<div class="line20"><b>${scope20 === 'past' ? '기존 과목' : '과목'}</b>${seg('subj', [['', '전 과목'], ...subjects.map(([k, v]) => [esc(k), esc(v)])])}</div>`}`;
}
function chip20(p) {
  return `<span class="course20 ${p.course20 === 'past' ? 'past20' : ''}">${esc(p.curr20)} · ${esc(p.unit20)}</span>`;
}
function rows20(list, cur, side) {
  const pool = new Set(list);
  const blocks = [];
  for (const [key, name, kind, units] of groups20) {
    const parts = [],
      all = new Set();
    for (const [title, codes] of units) {
      let links = '',
        size = 0;
      for (const c of codes.split(' ')) {
        const t = TM[c];
        if (!t) continue;
        const hits = t.all.filter((i) => pool.has(i) && related20(c, P[i]));
        if (!hits.length) continue;
        hits.forEach((i) => all.add(i));
        size++;
        const text = concept(t.n);
        links += `<a href="#t-${c}" class="${c === cur ? 'on' : ''}"><i>${c}</i><span>${side ? text : `<b>${text}</b>`}</span><em>${hits.length}</em></a>`;
      }
      if (!size) continue;
      parts.push(
        side
          ? `<div class="sub20">${esc(title)}</div>${links}`
          : `<section class="ch"><h2>${esc(title)}<span>${size}개 테마</span></h2>${links}</section>`,
      );
    }
    if (!parts.length) continue;
    blocks.push(
      side
        ? `<h4>${name}<span>${num20(all.size)}문항</span></h4>${parts.join('')}`
        : `<section class="courseGroup20"><div class="group20"><h2>${name}</h2><small>${kind}</small><b>${num20(all.size)}문항</b></div><div class="contents">${parts.join('')}</div></section>`,
    );
  }
  return (
    blocks.join('') || '<div class="empty">조건에 맞는 테마가 없어요. 시행 월이나 과목을 바꿔 보세요.</div>'
  );
}
function homeRows20() {
  const list = home20.filter((i) => inScope20(P[i]) && (!F.exam || P[i].e === F.exam));
  return `<section class="tools select20" aria-label="목차 범위">${switch20()}${monthRow20()}<div class="sum20"><span>주제별로 같은 문항이 여러 테마에 연결될 수 있어요.</span><b>${num20(list.length)}문항</b></div></section>${rows20(list, null, false)}`;
}
function openTheme20(c) {
  const a = areas20.get(c),
    t = TM[c];
  if (!t || !a) return;
  if (a.key !== 'mix' && !t.all.some((i) => inScope20(P[i]) && related20(c, P[i]))) {
    scope20 = isNow20(a.key) ? 'now' : a.key;
    F.subj = '';
  }
  const valid = themeIds20(t.all, c);
  if (!valid.length && a.key === 'mix') {
    scope20 = 'both';
    F.subj = '';
  }
}
function themeIds20(ids, c) {
  return ids.filter((i) => inScope20(P[i]) && related20(c, P[i]));
}
function normalized20(x) {
  return x
    .toLowerCase()
    .replace(/(미적분|수학)\s*(?:ⅱ|ii|2)/g, '$1②')
    .replace(/(미적분|수학)\s*(?:ⅰ|i|1)/g, '$1①');
}
function courseSearch20(p) {
  const alias =
    {
      al: '수학Ⅰ 수1',
      d1: '수학Ⅱ 수2',
      pr: '확률과통계 확통',
      d2: '미적분2 미적2',
      c1: '공수1',
      c2: '공수2',
      ms: '중등 수학',
    }[p.course20] || '';
  return normalized20([p.curr20, p.unit20, alias].join(' '));
}
function noResults20(q) {
  const middle = F.grade === '고1' && F.exam === '3월' && scope20 !== 'ms';
  const past = scope20 !== 'past' && q.some((w) => /원순열|외분|분할/.test(w));
  const help = middle
    ? '고1 3월 학력평가는 중학교 과정에서 출제돼요.'
    : past
      ? '원순열·외분·분할은 이전 교육과정에 따로 모아 두었어요.'
      : '조건에 맞는 문항이 없어요. 과목이나 시행 월을 바꿔 보세요.';
  const link =
    middle || past
      ? '<button type="button" class="btn" data-scope20="' +
        (middle ? 'ms' : 'past') +
        '">' +
        (middle ? '중등 복습' : '이전 교육과정') +
        ' 보기</button>'
      : '';
  return '<div class="empty"><p>' + help + '</p>' + link + '</div>';
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-scope20]');
  if (!b) return;
  changeFilter21();
  scope20 = b.dataset.scope20;
  F.subj = '';
  F.exam = F.grade = F.org = F.sys = F.pt = '';
  F.main = F.left = false;
  page = 20;
  route(true);
});

const LV = { '2점(하)': 0, '3점(중)': 1, '4점(상)': 2, '킬러·준킬러(최상)': 3 },
  LVN = ['하', '중', '상', '최상'];
const YEARS = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027];
const CIR = '①②③④⑤';
let TH = [],
  TM = {},
  P = [],
  page = 20;
