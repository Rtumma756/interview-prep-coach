#!/usr/bin/env node
/** Fix-round checks (Dec 22, 2026): denominators, JD Next bypass,
 * breadcrumb. Static source checks + the arithmetic behind the
 * sample/weighted figures. No network. Exit 0 = green. */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (r) => fs.readFileSync(path.join(ROOT, r), "utf8");
let pass = 0, fail = 0;
const check = (name, ok) => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}`); ok ? pass++ : fail++; };

/* --- JD Next bypass: carousel gate --- */
const mini = read("components/MiniCarousel.tsx");
check("MiniCarousel clamps every navigation to maxIndex",
  mini.includes("const go = (i: number) => onChange(Math.max(0, Math.min(i, max)))") &&
  mini.includes("const next = () => go(index + 1)") &&
  mini.includes("const prev = () => go(index - 1)"));
check("MiniCarousel dots beyond gate are disabled + labelled locked",
  mini.includes("disabled={i > max}") && mini.includes('" (locked)"'));
check("MiniCarousel Next disabled at gate, hint shown while locked",
  mini.includes("disabled={index >= max}") && mini.includes('data-testid="flow-gate-hint"'));
check("swipe/arrow keys route through gated next/prev",
  (mini.match(/next\(\)/g) ?? []).length >= 2 && (mini.match(/prev\(\)/g) ?? []).length >= 2 && !mini.includes("onChange(Math.min(index + 1"));

const jd = read("components/JdAnalysis.tsx");
check("JD gate: step2 needs valid JD, step3 needs analysis result",
  jd.includes("const jdValid = jdText.trim().length >= 20") &&
  jd.includes("const maxStep = shown ? 2 : jdValid ? 1 : 0") &&
  jd.includes("maxIndex={maxStep}") && jd.includes("onChange={goToStep}"));
check("JD internal Next uses same gate as carousel",
  jd.includes("onClick={() => goToStep(1)}") && jd.includes("disabled={!jdValid}"));
check("JD plain gate hints for both locked steps",
  jd.includes("Paste the job description first") &&
  jd.includes("the match report unlocks once the analysis has run"));

/* --- Mock same pattern --- */
const mock = read("components/MockInterview.tsx");
check("Mock carousel gated: talk needs start, results need finished session",
  mock.includes("maxIndex={savedSession ? 2 : questions.length > 0 ? 1 : 0}"));

/* --- Breadcrumbs --- */
check("JD breadcrumb Home > Interview Prep > JD check > step, aria-current",
  jd.includes('aria-label="Breadcrumb"') && jd.includes('href="/"') &&
  jd.includes("JD check") && jd.includes('aria-current="page"') &&
  jd.includes("step {step + 1} of 3"));
const app = read("app/app/page.tsx");
check("App breadcrumb with current context + aria-current",
  app.includes('aria-label="Breadcrumb"') && app.includes('aria-current="page"') &&
  app.includes('"JD check"') && app.includes('"Mock interview"'));
check("StepFlow hidden in JD/mock (no misleading Role/Practice current)",
  app.includes("{!mockPlanId && !jdOpen && ("));

/* --- Denominators --- */
check("Saved-plan card: base-only denominator, follow-ups excluded",
  app.includes("const total = p.questions.length;") &&
  !app.includes("p.questions.length + (extras[p.id]?.length") &&
  app.includes("base questions scored"));
check("Question mix counts base questions only (sums to baseTotal)",
  app.includes("const mix = aspectCounts(plan.questions);") &&
  app.includes("base questions; follow-ups not counted"));
check("Area bars show answered-of-total denominator",
  app.includes("{a.answered} of {a.total} answered"));
check("Question card labels practice-list denominator + follow-up exclusion",
  app.includes("in your practice") && app.includes("not counted in readiness"));
check("Sprint done count capped at timeline length; ring clamped",
  app.includes("Math.min(\n    (props.checks[plan.id] ?? []).filter(Boolean).length,") &&
  app.includes("Math.max(0, Math.min(1, value / total))"));
check("JD report shows skills count AND weighted-mentions denominator",
  jd.includes("recognised") && jd.includes("JD skill mentions are covered") &&
  jd.includes("shown.matched.reduce((s, k) => s + k.jdCount, 0)"));
check("JD report never shows 0 of 0 skills",
  jd.includes("shown.matched.length + shown.missing.length === 0") &&
  jd.includes("no skill count behind the percentage"));
check("JD % labelled weighted wherever shown",
  jd.includes("% weighted match") && app.includes("% weighted skill match"));
check("Mock sessions capped at 3-of-3 denominator",
  mock.includes("Math.min(sessionCount, 3)} of 3") &&
  !mock.includes("{sessionCount} of 3"));
check("Mock average denominator = scored answers, not question count",
  mock.includes("scored answers (base + follow-up) from"));
check("Weakness average denominator labelled scored answers",
  read("components/WeaknessPanel.tsx").includes("scored spoken answers (base + follow-up)"));
const hero = read("app/page.tsx");
check("Hero sample: 8 of 9 base questions scored",
  hero.includes("8 of 9 base questions scored") && !hero.includes("6 of 9"));
// Readiness = areaAvg x share answered, areaAvg <= 100, so a sample
// claiming 83 must have share >= 0.83; 8/9 = 0.889 satisfies it, 6/9 did not.
check("Hero sample readiness 83 is arithmetically reachable (83 <= 8/9*100)",
  83 <= (8 / 9) * 100 && 83 > (6 / 9) * 100);

console.log(`\nFIX CHECK: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
