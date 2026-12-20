const lessons15 = new Map([
  [
    '밑 변환: log_a b = log_c b / log_c a, log_a b × log_b c = log_a c',
    '밑을 바꾸면 $\\log_a b=\\dfrac{\\log_c b}{\\log_c a}$, $\\log_a b\\cdot\\log_b c=\\log_a c$',
  ],
  [
    '거듭제곱 정리: a^(m/n) = ⁿ√(a^m), 모든 수를 같은 밑의 거듭제곱으로 바꿔 지수끼리 계산',
    '$a^{\\frac{m}{n}}=\\sqrt[n]{a^m}$ 이므로 밑을 통일한 뒤 지수를 계산한다.',
  ],
  [
    'log_a b = k ⇔ a^k = b 로 바꾸면 미지수 문제가 지수 문제로 바뀐다',
    '$\\log_a b=k\\iff a^k=b$ 로 바꾸어 지수방정식을 푼다.',
  ],
  ['y=a^x 와 y=log_a x 는 y=x 대칭(역함수)', '$y=a^x$ 와 $y=\\log_a x$ 는 직선 $y=x$ 에 대하여 대칭이다.'],
  [
    '밑이 역수인 두 그래프 a^x, (1/a)^x 는 y축 대칭; log_a x, log_(1/a) x 는 x축 대칭',
    '$y=a^x$ 와 $y=\\left(\\dfrac{1}{a}\\right)^x$ 는 $y$축 대칭이고, $y=\\log_a x$ 와 $y=\\log_{\\frac{1}{a}} x$ 는 $x$축 대칭이다.',
  ],
  [
    '합성꼴 a^(f(x)), log(f(x)) 는 f(x)의 최대·최소를 먼저 구한다',
    '$a^{f(x)}$, $\\log f(x)$ 에서는 먼저 $f(x)$ 의 최댓값과 최솟값을 구한다.',
  ],
  [
    '단위원 위의 점 (cos θ, sin θ), tan θ = 기울기',
    '단위원 위의 점은 $(\\cos\\theta,\\sin\\theta)$ 이고, 원점과 이 점을 잇는 직선의 기울기는 $\\tan\\theta$ 이다.',
  ],
  [
    'π±θ, π/2±θ 변환: 사분면 부호 + (π/2 홀수배면 sin↔cos)',
    '$\\pi\\pm\\theta$, $\\dfrac{\\pi}{2}\\pm\\theta$ 의 삼각함수는 사분면으로 부호를 정한다. $\\dfrac{\\pi}{2}$ 의 홀수 배만큼 이동하면 사인과 코사인을 바꾼다.',
  ],
  [
    'sin²θ+cos²θ=1 로 하나의 값에서 나머지 값 결정 (사분면으로 부호 결정)',
    '$\\sin^2\\theta+\\cos^2\\theta=1$ 을 이용하고 사분면으로 부호를 정한다.',
  ],
  [
    'y=a sin(bx+c)+d: 주기 2π/|b|, 최댓값 |a|+d, 최솟값 −|a|+d',
    '$y=a\\sin(bx+c)+d$ 의 주기는 $\\dfrac{2\\pi}{|b|}$, 최댓값은 $d+|a|$, 최솟값은 $d-|a|$ 이다.',
  ],
  [
    'a/sin A = 2R — 외접원 반지름이 나오면 사인법칙',
    '외접원의 반지름이 $R$ 이면 사인법칙 $\\dfrac{a}{\\sin A}=2R$ 을 쓴다.',
  ],
  [
    '넓이 = ½ab sin C, 같은 높이의 두 삼각형 넓이비 = 밑변 비',
    '삼각형의 넓이는 $\\dfrac{1}{2}ab\\sin C$ 이다. 높이가 같은 두 삼각형의 넓이의 비는 밑변의 길이의 비와 같다.',
  ],
  ['S_n 과 a_n 의 관계', '$S_n$ 과 $a_n$ 의 관계'],
  ['a_n = a r^(n−1), 등비중항 b² = ac', '$a_n=ar^{n-1}$, 등비중항은 $b^2=ac$'],
  [
    'S_n = a(r^n −1)/(r−1): 합의 비 S_2n/S_n = 1 + r^n 처럼 항의 개수에 주목',
    '$r\\ne1$ 이면 $S_n=\\dfrac{a(r^n-1)}{r-1}$ 이다. $S_n\\ne0$ 이면 $\\dfrac{S_{2n}}{S_n}=1+r^n$ 이다.',
  ],
  [
    'a_1 = S_1, a_n = S_n − S_(n−1) (n≥2) — n=1 은 따로 확인',
    '$a_1=S_1$, $a_n=S_n-S_{n-1}\\;(n\\ge2)$ 이므로 첫째항은 따로 확인한다.',
  ],
  [
    '∑(pa_k + qb_k) = p∑a_k + q∑b_k (곱·몫은 분리 불가)',
    '$\\sum(pa_k+qb_k)=p\\sum a_k+q\\sum b_k$ 이다. 곱과 몫은 이렇게 분리할 수 없다.',
  ],
  [
    '∑k = n(n+1)/2, ∑k² = n(n+1)(2n+1)/6, ∑k³ = {n(n+1)/2}²',
    '$\\displaystyle\\sum_{k=1}^{n}k=\\frac{n(n+1)}{2}$, $\\displaystyle\\sum_{k=1}^{n}k^2=\\frac{n(n+1)(2n+1)}{6}$, $\\displaystyle\\sum_{k=1}^{n}k^3=\\left(\\frac{n(n+1)}{2}\\right)^2$',
  ],
  [
    '1/(k(k+1)) = 1/k − 1/(k+1), 1/(√a+√b) 는 유리화',
    '$\\dfrac{1}{k(k+1)}=\\dfrac{1}{k}-\\dfrac{1}{k+1}$ 로 나누어 항을 소거한다. $\\dfrac{1}{\\sqrt a+\\sqrt b}$ 는 분모를 유리화한다.',
  ],
  ['a_(n+1) = f(a_n) 은 n=1,2,3… 대입이 기본', '$a_{n+1}=f(a_n)$ 이면 $n=1,2,3,\\ldots$ 을 차례로 대입한다.'],
  ['0/0 꼴과 인수의 개수', '$\\dfrac{0}{0}$ 꼴과 인수의 개수'],
  [
    'lim (분자/분모) 가 수렴하고 분모→0 이면 분자→0 → 분자는 그 인수를 가진다',
    '$\\displaystyle\\lim_{x\\to a}\\frac{f(x)}{g(x)}$ 가 수렴하고 $g(x)\\to0$ 이면 $f(x)\\to0$ 이다. 다항식 $f(x)$ 는 $x-a$ 를 인수로 가진다.',
  ],
  ['∞/∞ 꼴과 최고차항 결정', '$\\dfrac{\\infty}{\\infty}$ 꼴과 최고차항 결정'],
  [
    'lim x^n, lim (x^(2n)…)/(…) 꼴은 |x|<1, |x|=1, |x|>1 로 나눠 함수식을 구한다',
    '$\\displaystyle\\lim_{n\\to\\infty}x^n$ 이나 $\\displaystyle\\lim_{n\\to\\infty}\\frac{x^{2n}+\\cdots}{\\cdots}$ 은 $|x|<1$, $|x|=1$, $|x|>1$ 로 나누어 구한다.',
  ],
  [
    'lim (f(a+h)−f(a))/h = f′(a); h 자리 표현을 맞춰 변형(2h, −h 등)',
    "$\\displaystyle\\lim_{h\\to0}\\frac{f(a+h)-f(a)}{h}=f'(a)$ 에 맞게 $2h$, $-h$ 등 증분을 확인한다.",
  ],
  [
    'lim (f(x)−f(a))/(x−a) 꼴은 x→a 미분계수',
    "$\\displaystyle\\lim_{x\\to a}\\frac{f(x)-f(a)}{x-a}=f'(a)$ 는 $x=a$ 에서의 미분계수이다.",
  ],
  ['∫ x^n dx = x^(n+1)/(n+1) + C', '$\\displaystyle\\int x^n\\,dx=\\frac{x^{n+1}}{n+1}+C$ $\\, (n\\ne-1)$'],
  [
    '정적분은 구간을 나누고 합칠 수 있다: ∫_a^b + ∫_b^c = ∫_a^c',
    '구간을 나누어 더하면 $\\displaystyle\\int_a^b f(x)\\,dx+\\int_b^c f(x)\\,dx=\\int_a^c f(x)\\,dx$ 이다.',
  ],
  [
    '∫_a^x f(t)dt = (x에 대한 식) → 양변 미분 f(x) = …, x=a 대입 → 0 = …',
    "$\\displaystyle\\int_a^x f(t)\\,dt=F(x)$ 이면 양변을 미분해 $f(x)=F'(x)$ 를 얻고, $x=a$ 를 대입해 $F(a)=0$ 을 확인한다.",
  ],
  [
    '∫_0^1 f(t)dt 처럼 상수인 정적분은 k 로 놓고 다시 대입',
    '$\\displaystyle\\int_0^1 f(t)\\,dt$ 처럼 값이 일정한 정적분은 상수 $k$ 로 놓고 다시 대입한다.',
  ],
  [
    'g(x) = ∫_a^x f(t)dt → g′(x) = f(x), g(a) = 0',
    "$\\displaystyle g(x)=\\int_a^x f(t)\\,dt$ 이면 $g'(x)=f(x)$, $g(a)=0$ 이다.",
  ],
  [
    '우함수: ∫_−a^a f = 2∫_0^a f, 기함수: ∫_−a^a f = 0',
    '우함수이면 $\\displaystyle\\int_{-a}^a f(x)\\,dx=2\\int_0^a f(x)\\,dx$, 기함수이면 $\\displaystyle\\int_{-a}^a f(x)\\,dx=0$ 이다.',
  ],
  [
    '포물선과 직선 사이 넓이 = |a|(β−α)³/6 공식 활용',
    '포물선의 이차항 계수가 $a$ 이고 직선과 만나는 두 점의 $x$좌표가 $\\alpha<\\beta$ 이면 둘 사이의 넓이는 $\\dfrac{|a|(\\beta-\\alpha)^3}{6}$ 이다.',
  ],
  [
    '∞/∞ 은 최고차항으로 나누기, ∞−∞ 의 √ 는 유리화',
    '$\\dfrac{\\infty}{\\infty}$ 꼴은 최고차항으로 나눈다. $\\infty-\\infty$ 꼴에 근호가 있으면 유리화한다.',
  ],
  ['등비수열의 수렴 조건과 r^n 극한 함수', '등비수열의 수렴 조건과 $r^n$ 극한 함수'],
  ['{r^n} 수렴 ⇔ −1 < r ≤ 1', '수열 $\\{r^n\\}$ 의 수렴 조건은 $-1<r\\le1$ 이다.'],
  [
    'lim r^n 이 들어간 함수는 |r|<1, r=1, |r|>1, r=−1 로 나눠 구한다',
    '$\\displaystyle\\lim_{n\\to\\infty}r^n$ 은 $|r|<1$, $r=1$, $|r|>1$, $r=-1$ 로 나누어 살핀다.',
  ],
  [
    '∑a_n 수렴 ⇒ lim a_n = 0 (역은 성립 X)',
    '$\\displaystyle\\sum_{n=1}^{\\infty}a_n$ 이 수렴하면 $\\displaystyle\\lim_{n\\to\\infty}a_n=0$ 이다. 역은 성립하지 않는다.',
  ],
  [
    '∑ar^(n−1) = a/(1−r), 수렴 조건 |r| < 1',
    '$|r|<1$ 이면 $\\displaystyle\\sum_{n=1}^{\\infty}ar^{n-1}=\\frac{a}{1-r}$ 이다.',
  ],
  [
    'lim (1+x)^(1/x) = e, lim ln(1+x)/x = 1, lim (e^x −1)/x = 1',
    '$\\displaystyle\\lim_{x\\to0}(1+x)^{\\frac{1}{x}}=e$, $\\displaystyle\\lim_{x\\to0}\\frac{\\ln(1+x)}{x}=1$, $\\displaystyle\\lim_{x\\to0}\\frac{e^x-1}{x}=1$',
  ],
  [
    'lim sin x / x = 1, lim tan x / x = 1, (1−cos x)/x² → 1/2',
    '$\\displaystyle\\lim_{x\\to0}\\frac{\\sin x}{x}=1$, $\\displaystyle\\lim_{x\\to0}\\frac{\\tan x}{x}=1$, $\\displaystyle\\lim_{x\\to0}\\frac{1-\\cos x}{x^2}=\\frac{1}{2}$',
  ],
  ['도형에서의 극한 (θ→0 근사)', '도형에서의 극한 ($\\theta\\to0$ 근사)'],
  [
    'θ→0 일 때 sin θ ≈ θ, tan θ ≈ θ, 1−cos θ ≈ θ²/2',
    '$\\theta\\to0$ 일 때 $\\sin\\theta\\approx\\theta$, $\\tan\\theta\\approx\\theta$, $1-\\cos\\theta\\approx\\dfrac{\\theta^2}{2}$',
  ],
  [
    '역함수 미분 (f⁻¹)′(b) = 1/f′(a) (단, f(a)=b)',
    "$f(a)=b$, $f'(a)\\ne0$ 일 때 역함수의 미분계수는 $(f^{-1})'(b)=\\dfrac{1}{f'(a)}$ 이다.",
  ],
  [
    'dy/dx = (dy/dt)/(dx/dt)',
    '$\\displaystyle\\frac{dy}{dx}=\\frac{\\dfrac{dy}{dt}}{\\dfrac{dx}{dt}}$ $\\left(\\dfrac{dx}{dt}\\ne0\\right)$',
  ],
  [
    'lim ∑ f(a + k(b−a)/n)·(b−a)/n = ∫_a^b f(x)dx',
    '$\\displaystyle\\lim_{n\\to\\infty}\\sum_{k=1}^n f\\!\\left(a+\\frac{k(b-a)}{n}\\right)\\frac{b-a}{n}$ $=\\displaystyle\\int_a^b f(x)\\,dx$',
  ],
  [
    'k/n 을 x 로, 1/n 을 dx 로 바꾸고 구간을 확인',
    '$\\dfrac{k}{n}$ 을 $x$ 로, $\\dfrac{1}{n}$ 을 $dx$ 로 바꾸고 적분 구간을 확인한다.',
  ],
  [
    '속도 벡터 (x′, y′), 속력 √(x′²+y′²), 가속도 (x″, y″)',
    "속도 벡터는 $(x',y')$, 속력은 $\\sqrt{(x')^2+(y')^2}$, 가속도 벡터는 $(x'',y'')$ 이다.",
  ],
  [
    '곡선 길이 = ∫√(x′²+y′²)dt 또는 ∫√(1+f′²)dx',
    "곡선의 길이는 $\\displaystyle\\int\\sqrt{(x')^2+(y')^2}\\,dt$ 또는 $\\displaystyle\\int\\sqrt{1+(f'(x))^2}\\,dx$ 로 구한다.",
  ],
  [
    'F(x)=∫_a^x f(t)dt → F′=f; 피적분함수에 x 가 있으면 밖으로 빼고 미분',
    "$\\displaystyle F(x)=\\int_a^x f(t)\\,dt$ 이면 $F'(x)=f(x)$ 이다. $t$ 와 무관한 인수는 적분 기호 밖으로 빼고 미분한다.",
  ],
  [
    '극한과 결합: lim (1/h)∫_a^(a+h) f = f(a)',
    '$f$ 가 $a$ 에서 연속이면 $\\displaystyle\\lim_{h\\to0}\\frac{1}{h}\\int_a^{a+h} f(x)\\,dx=f(a)$ 이다.',
  ],
  [
    '∫_a^b f(x)dx + ∫_f(a)^f(b) f⁻¹(y)dy = b f(b) − a f(a) (넓이의 직사각형 관계)',
    '$\\displaystyle\\int_a^b f(x)\\,dx+\\int_{f(a)}^{f(b)} f^{-1}(y)\\,dy$ $=bf(b)-af(a)$ 를 직사각형의 넓이로 이해한다.',
  ],
  [
    '같은 것이 있는 순열 n!/(p!q!…), 순서가 정해진 것은 같은 문자로 취급',
    '같은 것이 있는 순열의 수는 $\\dfrac{n!}{p!\\,q!\\cdots}$ 이다. 순서가 정해진 것은 같은 문자로 취급한다.',
  ],
  [
    '수학적 확률 = 해당 경우 수 / 전체 경우 수 (같은 것도 구별해서 셀 것)',
    '각 경우가 일어날 가능성이 같을 때 수학적 확률은 $\\dfrac{\\text{해당하는 경우의 수}}{\\text{전체 경우의 수}}$ 이다.',
  ],
  [
    "P(B|A) = P(A∩B)/P(A): '~일 때' 뒤가 분모",
    '$P(B\\mid A)=\\dfrac{P(A\\cap B)}{P(A)}$ 에서 조건으로 주어진 사건의 확률이 분모이다.',
  ],
  [
    'Z = (X−m)/σ 로 표준화, 평균에 대한 대칭 P(X ≤ m−a) = P(X ≥ m+a)',
    '$Z=\\dfrac{X-m}{\\sigma}$ 로 표준화한다. 평균을 중심으로 대칭이므로 $P(X\\le m-a)=P(X\\ge m+a)$ 이다.',
  ],
  [
    '표본평균 X̄ ~ N(m, σ²/n)',
    '표본평균의 분포는 $\\overline X\\sim N\\!\\left(m,\\dfrac{\\sigma^2}{n}\\right)$ 이다.',
  ],
  [
    '신뢰구간 x̄ ± z·σ/√n, 길이 = 2z·σ/√n (n 이 4배면 길이 ½)',
    '신뢰구간은 $\\overline x\\pm z\\dfrac{\\sigma}{\\sqrt n}$, 길이는 $2z\\dfrac{\\sigma}{\\sqrt n}$ 이다. 표본의 크기가 $4$ 배가 되면 길이는 $\\dfrac{1}{2}$ 배가 된다.',
  ],
  [
    '|PF − PF′| = 2a, c² = a² + b², 점근선 y = ±(b/a)x',
    "$|PF-PF'|=2a$, $c^2=a^2+b^2$, 점근선은 $y=\\pm\\dfrac{b}{a}x$ 이다.",
  ],
  [
    '곡선 위의 점 (x₁,y₁) 에서의 접선: x₁x/a² + y₁y/b² = 1 등 공식',
    '타원 위의 점 $(x_1,y_1)$ 에서의 접선은 $\\dfrac{x_1x}{a^2}+\\dfrac{y_1y}{b^2}=1$ 이다.',
  ],
  [
    '구 (x−a)²+…=r², 평면과 만나 생기는 원의 반지름 = √(r² − d²)',
    '반지름이 $r$ 인 구의 중심에서 평면까지의 거리가 $d$ 이면 단면인 원의 반지름은 $\\sqrt{r^2-d^2}$ 이다.',
  ],
  [
    'y = k/(x−p) + q: 점근선 x=p, y=q, 그래프는 (p,q) 대칭',
    '$y=\\dfrac{k}{x-p}+q$ 의 점근선은 $x=p$, $y=q$ 이고 그래프는 점 $(p,q)$ 에 대해 대칭이다.',
  ],
]);
const concepts21 = new Map();
function concept(raw) {
  if (!window.katex) return esc(raw);
  if (!concepts21.has(raw)) concepts21.set(raw, format21(raw));
  return concepts21.get(raw);
}
function format21(raw) {
  if (!window.katex) return esc(raw);
  if (lessons15.has(raw))
    return lessons15
      .get(raw)
      .split('$')
      .map((t, i) =>
        i % 2
          ? '<span class="math15">' +
            katex.renderToString(t, { trust: false, throwOnError: false }) +
            '</span>'
          : esc(t),
      )
      .join('');

  const math = (s) => {
    try {
      return katex.renderToString(s, { throwOnError: true, trust: false });
    } catch {
      return esc(s);
    }
  };
  const pattern = /(log|[A-Za-z0-9)]+)([_^])(\((?:[^()\n]|\([^()]*\))+\)|[A-Za-z]|\d+)/g;
  let text = '',
    i = 0;
  for (const m of raw.matchAll(pattern)) {
    const [token, base, op, arg] = m;
    text += esc(raw.slice(i, m.index));
    const v = arg.startsWith('(') ? arg.slice(1, -1) : arg;
    if (/^[\w+\-−/()= ]+$/.test(v) && !v.includes('_'))
      text += math((base === 'log' ? '\\log' : base) + op + '{' + v.replaceAll('−', '-') + '}');
    else text += esc(token);
    i = m.index + token.length;
  }
  return text + esc(raw.slice(i));
}
