import { LESSONS } from './concept-data.js';
import { esc } from './dom.js';

export const conceptCache = new Map();
export function conceptHtml(raw) {
  if (!window.katex) return esc(raw);
  if (!conceptCache.has(raw)) conceptCache.set(raw, formatConcept(raw));
  return conceptCache.get(raw);
}
function formatConcept(raw) {
  if (!window.katex) return esc(raw);
  if (LESSONS.has(raw))
    return LESSONS.get(raw)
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
