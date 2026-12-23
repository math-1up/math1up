import { problemLevel } from './exam-labels.js';
import { state } from './state.js';

export function similarProblems(i, k = 6) {
  const p = state.problems[i],
    sim = new Set(p.sim),
    out = [];
  // Candidates must share a theme or be an explicit similarity link.
  // Use the existing catalog index and preserve the old catalog-order tie break.
  const candidates = new Set();
  for (const j of sim) if (Number.isInteger(j) && state.problems[j]) candidates.add(j);
  for (const c of p.th) {
    if (!state.themeByCode[c]?.all) {
      state.problems.forEach((_, j) => candidates.add(j));
      break;
    }
    for (const j of state.themeByCode[c].all) candidates.add(j);
  }
  candidates.forEach((j) => {
    const q = state.problems[j];
    if (j === i || p.course20 !== q.course20) return;
    const sh = q.th.filter((c) => p.th.includes(c)).length;
    if (!sh && !sim.has(j)) return;
    out.push([
      sh * 2 +
        (q.th[0] === p.th[0] ? 2 : 0) +
        (sim.has(j) ? 3 : 0) +
        (q.ty === p.ty ? 1 : 0) -
        Math.abs(problemLevel(q) - problemLevel(p)) * 0.8 +
        (q.y - 2018) * 0.05 -
        (state.attempts[j]?.ok ? 1.5 : 0),
      j,
    ]);
  });
  return out
    .sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .slice(0, k)
    .map((x) => x[1]);
}
