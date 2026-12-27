// Store validation (Dec 26, 2026 remaining-audit round): saved browser
// state was trusted with an unchecked cast, so a partial/corrupted
// localStorage value (wrong container, plan missing its input, NaN
// scores) crashed hydration/render instead of degrading. Valid records
// pass through untouched; malformed entries are dropped, never repaired
// into fabricated prep data. Shared-browser demo residual unchanged.
export const isRecord = (x) => typeof x === "object" && x !== null && !Array.isArray(x);
const str = (x) => typeof x === "string";
const num = (x) => typeof x === "number" && Number.isFinite(x);
const arr = (x) => Array.isArray(x);

export function validPlan(p) {
  return isRecord(p) && str(p.id) && str(p.createdAt) && isRecord(p.input)
    && str(p.input.role) && arr(p.timeline) && arr(p.pillars)
    && arr(p.questions) && arr(p.drills) && arr(p.first30) && arr(p.tools);
}
export const filterPlans = (x) => (arr(x) ? x.filter(validPlan) : []);
export const filterMockSessions = (x) => (arr(x)
  ? x.filter((s) => isRecord(s) && str(s.id) && str(s.createdAt) && arr(s.turns)
      && (s.avgScore === null || num(s.avgScore)))
  : []);
export const filterJdAnalyses = (x) => (arr(x)
  ? x.filter((a) => isRecord(a) && str(a.id) && str(a.createdAt)
      && num(a.matchPct) && arr(a.matched) && arr(a.missing))
  : []);
/** answers/extras/checks are plain record maps; anything else -> {}. */
export const asRecordMap = (x) => (isRecord(x) ? x : {});
