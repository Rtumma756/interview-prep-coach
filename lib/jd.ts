// Interview Prep Coach — JD upload + resume analysis.
// Client-side, rule-based only. No AI API, no network calls, no cost.
//
// Paste (or upload a .txt/.md file of) a job description and a resume.
// The analysis is derived from the actual texts, never canned:
// - JD skills: terms from the app's own skill vocabulary (domain-bank
//   tools + common professional skills) found in the JD, weighted by
//   how often the JD mentions them.
// - Match: which JD skills the resume shows, which it doesn't, and a
//   match percentage weighted by JD frequency.
// - Gaps: the missing skills in plain language, with the JD's own
//   mention count, so the candidate knows what to fix first.
// - Questions: interview questions the JD itself suggests — one per
//   missing skill (expect to be probed on it) and per top matched skill
//   (be ready to prove it with a story).
//
// PDFs and Word files can't be read in the browser here — the UI says
// so plainly and asks for pasted text instead. Nothing leaves the
// browser: analyses save in localStorage (ipc-jd-v1, owned by
// app/page.tsx).

import { DOMAIN_BANKS } from "./domains";

export interface JdSkill {
  term: string;
  /** How many times the JD mentions it — the importance signal. */
  jdCount: number;
  inResume: boolean;
}

export interface JdSuggestedQuestion {
  text: string;
  /** Why this question, in the JD's own terms. */
  why: string;
}

export interface JdAnalysis {
  id: string;
  createdAt: string;
  /** First line of the JD, so a saved analysis is recognisable. */
  jdTitle: string;
  matchPct: number;
  matched: JdSkill[];
  missing: JdSkill[];
  /** JD's years requirement (largest "N years" in the JD), if stated. */
  requiredYears: number | null;
  /** Largest "N years" phrase found in the resume, if any. */
  resumeYears: number | null;
  gaps: string[];
  questions: JdSuggestedQuestion[];
  jdWordCount: number;
  resumeWordCount: number;
}

export const JD_ANALYSES_KEY = "ipc-jd-v1";

/* ---------------- Skill vocabulary ---------------- */

// Domain-bank tools, split into single skills: "Power BI / Tableau"
// becomes "Power BI" and "Tableau"; "Python (pandas)" becomes "Python"
// and "pandas"; "AWS / Azure / GCP" becomes three skills.
function splitTool(tool: string): string[] {
  return tool
    .split(/[/+()]/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
}

const GENERIC_SKILLS = [
  "stakeholder management",
  "stakeholder engagement",
  "project management",
  "program management",
  "product management",
  "agile",
  "scrum",
  "kanban",
  "risk management",
  "budget management",
  "budgeting",
  "forecasting",
  "roadmap",
  "roadmapping",
  "data analysis",
  "requirements gathering",
  "change management",
  "vendor management",
  "negotiation",
  "mentoring",
  "coaching",
  "cross-functional",
  "communication",
  "leadership",
  "strategic planning",
  "process improvement",
  "business analysis",
  "user research",
  "A/B testing",
  "conflict resolution",
  "prioritisation",
  "prioritization",
  "Jira",
  "Confluence",
  "Slack",
  "Salesforce",
  "SAP",
  "Oracle",
  "Workday",
  "ServiceNow",
  "Figma",
  "Miro",
  "OKRs",
  "KPIs",
];

function buildVocabulary(): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (term: string) => {
    const t = term.trim();
    if (t.length < 2) return;
    const key = t.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(t);
  };
  for (const bank of DOMAIN_BANKS) {
    for (const tool of bank.tools) {
      for (const part of splitTool(tool)) add(part);
    }
  }
  for (const skill of GENERIC_SKILLS) add(skill);
  return out;
}

/** The full skill list the matcher looks for — computed from the banks, never hard-coded. */
export const JD_VOCABULARY: string[] = buildVocabulary();

/* ---------------- Text helpers ---------------- */

function normalize(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^a-z0-9#.+/-]+/g, " ")
    .replace(/\s+/g, " ")} `;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Count occurrences of a skill term, bounded so "Java" never matches "JavaScript". */
function countTerm(haystack: string, term: string): number {
  const pattern = new RegExp(
    `(?<![a-z0-9])${escapeRegExp(term.toLowerCase())}(?![a-z0-9])`,
    "g",
  );
  return (haystack.match(pattern) ?? []).length;
}

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function yearsMentioned(text: string): number | null {
  const matches = [...text.matchAll(/(\d{1,2})\s*\+?\s*(?:-|to)?\s*\d{0,2}\s*\+?\s*years?/gi)];
  let max: number | null = null;
  for (const m of matches) {
    const n = parseInt(m[1], 10);
    if (!Number.isNaN(n) && n <= 30 && (max === null || n > max)) max = n;
  }
  return max;
}

/* ---------------- Analysis ---------------- */

/**
 * Analyse a JD against a resume. Everything in the result comes from
 * the two texts: skills found, match percentage, gaps, and questions.
 * Returns null when either text is too short to analyse (< 20 words).
 */
export function analyseJdResume(jdText: string, resumeText: string): JdAnalysis | null {
  const jdWords = wordCount(jdText);
  const resumeWords = wordCount(resumeText);
  if (jdWords < 20 || resumeWords < 20) return null;
  const jd = normalize(jdText);
  const resume = normalize(resumeText);

  const matched: JdSkill[] = [];
  const missing: JdSkill[] = [];
  for (const term of JD_VOCABULARY) {
    const jdCount = countTerm(jd, term);
    if (jdCount === 0) continue;
    const skill: JdSkill = { term, jdCount, inResume: countTerm(resume, term) > 0 };
    (skill.inResume ? matched : missing).push(skill);
  }
  // Most-mentioned first — the JD's own emphasis order.
  const byCount = (a: JdSkill, b: JdSkill) => b.jdCount - a.jdCount || a.term.localeCompare(b.term);
  matched.sort(byCount);
  missing.sort(byCount);

  const totalWeight = [...matched, ...missing].reduce((s, k) => s + k.jdCount, 0);
  const matchedWeight = matched.reduce((s, k) => s + k.jdCount, 0);
  const matchPct =
    totalWeight > 0 ? Math.round((matchedWeight / totalWeight) * 100) : 0;

  const requiredYears = yearsMentioned(jdText);
  const resumeYears = yearsMentioned(resumeText);

  const gaps: string[] = [];
  for (const m of missing.slice(0, 5)) {
    gaps.push(
      `Missing: ${m.term} — the JD mentions it ${m.jdCount} ${m.jdCount === 1 ? "time" : "times"} and your resume doesn't show it. Add a real example, or expect to be asked about it.`,
    );
  }
  if (
    requiredYears !== null &&
    resumeYears !== null &&
    resumeYears < requiredYears
  ) {
    gaps.push(
      `Experience: the JD asks for ${requiredYears}+ years; your resume's "N years" phrases top out at ${resumeYears}. Lead with your longest, most relevant stretch.`,
    );
  }
  if (missing.length === 0 && matched.length > 0) {
    gaps.push(
      "No missing skills found — every skill the JD names appears in your resume. The work now is proof: a story with a number for each of the top ones.",
    );
  }
  if (matched.length === 0 && missing.length === 0) {
    gaps.push(
      "No recognised skills found in the JD — it may use terms outside this app's vocabulary. The match percentage can't be trusted for this one; read the JD's requirements list yourself.",
    );
  }

  const questions: JdSuggestedQuestion[] = [];
  // Missing skills first: the interviewer will probe what isn't shown.
  for (const m of missing.slice(0, 3)) {
    questions.push({
      text: `Tell me about a time you used ${m.term} in a real project — what did you do, and what was the result?`,
      why: `The JD mentions ${m.term} ${m.jdCount} ${m.jdCount === 1 ? "time" : "times"} and your resume doesn't show it — expect this question.`,
    });
  }
  for (const m of matched.slice(0, 3)) {
    questions.push({
      text: `Walk me through a project where ${m.term} made the difference — what was your part?`,
      why: `The JD lists ${m.term} and your resume shows it — be ready to prove it with a story and a number.`,
    });
  }
  questions.push({
    text: "Why this role, and why now?",
    why: "Every JD suggests it — tie your answer to something specific in this description.",
  });
  questions.push({
    text: "What would you do in your first 30 days here?",
    why: "The JD's top requirements are the first-30-days plan — answer from them, not from generic onboarding.",
  });

  const jdTitle =
    jdText
      .split(/\n/)
      .map((l) => l.trim())
      .find((l) => l.length > 3)
      ?.slice(0, 60) ?? "Job description";

  return {
    id: `jd-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    jdTitle,
    matchPct,
    matched,
    missing,
    requiredYears,
    resumeYears,
    gaps,
    questions,
    jdWordCount: jdWords,
    resumeWordCount: resumeWords,
  };
}

/* ---------------- Samples (so the flow can be tried in one tap) ---------------- */

export const SAMPLE_JD = `Senior Program Manager — Digital Transformation
Toronto, Ontario · Hybrid · Full-time

We are looking for a Senior Program Manager to lead our digital transformation program across three business units. You will own the program roadmap, manage cross-functional teams of 20+, and report to the VP of Transformation.

Requirements:
- 8+ years of program management experience, with 3+ years leading large transformation programs
- Strong stakeholder management — you will work daily with executives, product, and engineering leaders
- Proven risk management: identify risks early, own mitigation plans, report honestly
- Budget management for programs of $5M+, including forecasting and variance reporting
- Agile and Scrum delivery; Jira and Confluence for tracking and documentation
- Excellent communication: written updates executives actually read, and hard conversations handled well
- Experience with Salesforce and data analysis (SQL, dashboards) is a plus

You will be measured on delivery dates, budget, and the business outcomes the program was funded to deliver.`;

export const SAMPLE_RESUME = `RAKESH TUMMA — Program Manager
Toronto, ON · 12 years in IT delivery

SUMMARY
Program Manager with 12 years leading cross-functional delivery in financial services and the public sector. Led a $5M core-system migration for 40,000 users, on time and 8% under budget.

EXPERIENCE
Senior Program Manager, Allied Informatics (2021–present)
- Own the program roadmap for a multi-year modernization program; 20+ people across product, engineering, and operations
- Stakeholder management: weekly steering with VPs, monthly board updates; turned around a red-rated workstream in 6 weeks
- Risk management: risk register with 40+ live risks, mitigation owners, and early-warning triggers
- Budget management: $5M program budget, forecasting quarterly, variance within 3%
- Agile delivery: Scrum teams, Jira boards, Confluence documentation; sprint reviews with business owners
- Communication: executive updates, difficult conversations about scope and dates, handled directly

Program Manager, Ministry of Transport (2018–2021)
- Led a $2M digital services program; data analysis with SQL and Power BI dashboards
- Change management for 300+ staff moving to new processes

SKILLS
Program management · stakeholder management · risk management · budget management · Agile · Scrum · Jira · Confluence · SQL · Power BI · communication · leadership`;
