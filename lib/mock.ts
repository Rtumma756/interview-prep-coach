// Interview Prep Coach — voice mock interviews + weakness analysis.
// Client-side, rule-based only. No AI API, no network calls.
//
// A mock session is a short voice interview: the app asks questions by
// voice, the user answers by voice, and the app asks ONE follow-up per
// question, chosen from the answer itself (STAR probing — see
// buildMockFollowUp). Every turn is scored with the same keyword rubric
// as the practice questions (lib/generate.ts scoreAnswer), so mock
// scores agree with practice scores.
//
// Sessions persist in localStorage (ipc-mock-sessions-v1, owned by
// app/page.tsx). After 3 completed sessions, analyseWeakness derives a
// weakness report from the user's ACTUAL session data — per-category and
// per-angle averages, trend across sessions, and practice suggestions
// that name the real weakest questions. Nothing here is canned: with
// fewer than 3 sessions the analysis says so and shows progress.

import { aspectFor, PASS_SCORE, scoreAnswer } from "./generate";
import type { AnswerScore, Aspect, Plan, PrepQuestion } from "./types";

export interface MockTurn {
  questionId: string;
  questionText: string;
  category: string;
  aspect: Aspect;
  /** The spoken answer, as transcribed (voice only — never typed). */
  answerText: string;
  score: AnswerScore | null;
  /** The follow-up the app asked after this answer, if any. */
  followUpText: string | null;
  followUpAnswerText: string | null;
  followUpScore: AnswerScore | null;
}

export interface MockSession {
  id: string;
  createdAt: string;
  planId: string;
  role: string;
  /** "3" or "5" — how many base questions the interview asked. */
  questionCount: number;
  turns: MockTurn[];
  avgScore: number | null;
}

export const MOCK_SESSIONS_KEY = "ipc-mock-sessions-v1";
export const WEAKNESS_SESSIONS_NEEDED = 3;

/** Pick the mock questions: spread across the seven angles, in plan
 * order, preferring questions never answered in practice yet. */
export function pickMockQuestions(
  plan: Plan,
  answers: Record<string, Record<string, { score?: AnswerScore | null }>>,
  count: number,
): PrepQuestion[] {
  const planAnswers = answers[plan.id] ?? {};
  const unanswered = plan.questions.filter((q) => !planAnswers[q.id]?.score);
  const pool = unanswered.length >= count ? unanswered : plan.questions;
  // Round-robin across aspects so a 3-question mock still covers 3
  // different angles instead of 3 questions from one category.
  const byAspect = new Map<Aspect, PrepQuestion[]>();
  for (const q of pool) {
    const a = aspectFor(q);
    const arr = byAspect.get(a) ?? [];
    arr.push(q);
    byAspect.set(a, arr);
  }
  const aspects = [...byAspect.keys()];
  const out: PrepQuestion[] = [];
  let round = 0;
  while (out.length < count && round < pool.length) {
    for (const a of aspects) {
      if (out.length >= count) break;
      const list = byAspect.get(a) ?? [];
      const q = list[round];
      if (q && !out.includes(q)) out.push(q);
    }
    round += 1;
  }
  return out.slice(0, count);
}

const HAS_NUMBER = /(\d+\s?%|\$\s?\d|\d+\s?(x|times|days|weeks|months|people|users|customers)|\d{2,})/i;
const STAR_MARKERS = [
  "situation",
  "task",
  "action",
  "result",
  "first",
  "then",
  "finally",
  "because",
  "outcome",
  "impact",
  "after that",
  "in the end",
];

/**
 * The follow-up for one spoken answer. One question only, picked from
 * what the answer itself is missing — never a canned "tell me more":
 * - too short (< 25 words): ask for the story, step by step.
 * - no number / outcome: probe the result ("what changed, by how much?").
 * - no structure: probe the candidate's own part ("what did you do first?").
 * - strong answer (>= 85): the reflection probe ("what would you do
 *   differently next time?").
 * - otherwise: a second example in the same area.
 * Returns null when there is no answer to probe (empty transcript).
 */
export function buildMockFollowUp(
  answerText: string,
  score: AnswerScore,
  question: PrepQuestion,
): string | null {
  const text = answerText.trim();
  if (!text) return null;
  const words = text.split(/\s+/).filter(Boolean).length;
  const lower = ` ${text.toLowerCase()} `;
  if (words < 25) {
    return "Tell me more about that — walk me through what happened, step by step.";
  }
  if (!HAS_NUMBER.test(text)) {
    return "Tell me more about the result — what changed, by how much, and over what time?";
  }
  if (!STAR_MARKERS.some((m) => lower.includes(m))) {
    return "What was your part in that, specifically — what did you do first, and what happened next?";
  }
  if (score.score >= 85) {
    return "That was strong. What would you do differently next time, knowing what you know now?";
  }
  return `Give me a second example of ${question.category} — a different time you handled it, and what the outcome was.`;
}

/** Score a spoken answer with the same rubric as practice answers. */
export function scoreMockAnswer(
  answerText: string,
  question: PrepQuestion,
  archetypeName: string,
): AnswerScore {
  return scoreAnswer(answerText, question, archetypeName);
}

/* ---------------- Weakness analysis (3+ sessions) ---------------- */

export interface WeaknessArea {
  category: string;
  aspect: Aspect;
  turns: number;
  avg: number;
  /** Lowest-scored turn in this area — the question to practise first. */
  weakestQuestion: string;
  weakestScore: number;
  /** The most common gap across this area's turns (first gap of the
   * lowest-scored turns), in plain language. */
  topGap: string | null;
  /** Specific practice suggestion, naming the real question. */
  suggestion: string;
}

export interface WeaknessAnalysis {
  sessionCount: number;
  totalTurns: number;
  overallAvg: number;
  firstSessionAvg: number | null;
  latestSessionAvg: number | null;
  /** Positive = improving since the first session. */
  trend: number | null;
  /** Weakest areas first (avg < 70 first, then the rest by avg). */
  areas: WeaknessArea[];
  weakest: WeaknessArea | null;
  strongest: WeaknessArea | null;
  /** Angles with no mock turn yet — open gaps, not guesses. */
  unpractisedAspects: Aspect[];
  /** Overall next step, derived from the weakest area. */
  nextStep: string;
}

function suggestionFor(area: WeaknessArea): string {
  const gap = (area.topGap ?? "").toLowerCase();
  if (gap.includes("number") || gap.includes("outcome")) {
    return `Practise "${area.weakestQuestion}" again, leading with the outcome — what changed, by how much. Then do the same for every ${area.category} answer.`;
  }
  if (gap.includes("structure") || gap.includes("situation")) {
    return `Practise "${area.weakestQuestion}" in strict STAR order — Situation, Task, Action, Result — out loud, twice.`;
  }
  if (gap.includes("concrete detail") || gap.includes("too short")) {
    return `Practise "${area.weakestQuestion}" with a second, different example — name the project, the people, and the exact decision you made.`;
  }
  if (gap.includes("role's language")) {
    return `Practise "${area.weakestQuestion}" again, using the role's own words — say the key terms out loud, don't paraphrase them away.`;
  }
  return `Practise "${area.weakestQuestion}" again — it scored ${area.weakestScore}/100, the lowest in ${area.category}.`;
}

/**
 * Derive the weakness report from real mock sessions. Returns null
 * when fewer than WEAKNESS_SESSIONS_NEEDED sessions exist — the caller
 * shows progress ("2 of 3 sessions done") instead of an analysis.
 * Averages are per category across ALL turns (base + follow-up turns
 * count here: a follow-up is a real spoken answer in that area).
 */
export function analyseWeakness(sessions: MockSession[]): WeaknessAnalysis | null {
  if (sessions.length < WEAKNESS_SESSIONS_NEEDED) return null;
  // Oldest first: sorted[0] is the first session, sorted[last] the
  // latest — the trend is latest minus first.
  const sorted = [...sessions].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  // Every scored spoken answer counts — base answers AND follow-up
  // answers (a follow-up is a real spoken answer in that area). Each
  // entry carries the question text it was scored against, so the
  // weakest question can be a follow-up the app actually asked.
  interface ScoredEntry {
    category: string;
    aspect: Aspect;
    score: number;
    questionText: string;
    gaps: string[];
  }
  const scored: ScoredEntry[] = sorted.flatMap((s) =>
    s.turns.flatMap((t) => {
      const entries: ScoredEntry[] = [];
      if (t.score) {
        entries.push({
          category: t.category,
          aspect: t.aspect,
          score: t.score.score,
          questionText: t.questionText,
          gaps: t.score.gaps,
        });
      }
      if (t.followUpScore && t.followUpText) {
        entries.push({
          category: t.category,
          aspect: t.aspect,
          score: t.followUpScore.score,
          questionText: t.followUpText,
          gaps: t.followUpScore.gaps,
        });
      }
      return entries;
    }),
  );
  if (scored.length === 0) return null;
  const overallAvg = Math.round(
    scored.reduce((sum, t) => sum + t.score, 0) / scored.length,
  );

  const byCat = new Map<string, ScoredEntry[]>();
  for (const t of scored) {
    const arr = byCat.get(t.category) ?? [];
    arr.push(t);
    byCat.set(t.category, arr);
  }
  const areas: WeaknessArea[] = [...byCat.entries()]
    .map(([category, turns]) => {
      const avg = Math.round(
        turns.reduce((sum, t) => sum + t.score, 0) / turns.length,
      );
      const weakestTurn = [...turns].sort((a, b) => a.score - b.score)[0];
      // Most common first-gap across this area's turns.
      const gapCounts = new Map<string, number>();
      for (const t of turns) {
        const g = t.gaps?.[0];
        if (g) gapCounts.set(g, (gapCounts.get(g) ?? 0) + 1);
      }
      const topGap =
        [...gapCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
      const area: WeaknessArea = {
        category,
        aspect: weakestTurn.aspect,
        turns: turns.length,
        avg,
        weakestQuestion: weakestTurn.questionText,
        weakestScore: weakestTurn.score,
        topGap,
        suggestion: "",
      };
      area.suggestion = suggestionFor(area);
      return area;
    })
    .sort((a, b) => a.avg - b.avg);

  const practisedAspects = new Set(scored.map((t) => t.aspect));
  const unpractisedAspects: Aspect[] = ([
    "Technical",
    "Experience",
    "Design",
    "Real-time",
    "Scenario",
    "Situational",
    "Behavioural",
  ] as Aspect[]).filter((a) => !practisedAspects.has(a));

  const firstAvg = sorted[0]?.avgScore ?? null;
  const latestAvg = sorted[sorted.length - 1]?.avgScore ?? null;
  const trend =
    firstAvg !== null && latestAvg !== null ? latestAvg - firstAvg : null;
  const weakest = areas[0] ?? null;
  const strongest = areas[areas.length - 1] ?? null;
  const nextStep = weakest
    ? `Weakest area: ${weakest.category} (${weakest.avg}/100 over ${weakest.turns} ${weakest.turns === 1 ? "answer" : "answers"}). ${weakest.suggestion}`
    : "No weak area yet — keep practising across all seven angles.";

  return {
    sessionCount: sessions.length,
    totalTurns: scored.length,
    overallAvg,
    firstSessionAvg: firstAvg,
    latestSessionAvg: latestAvg,
    trend,
    areas,
    weakest,
    strongest,
    unpractisedAspects,
    nextStep,
  };
}

/** Sessions completed, for the "N of 3" progress line. */
export function weaknessProgress(sessions: MockSession[]): {
  done: number;
  needed: number;
} {
  return { done: Math.min(sessions.length, WEAKNESS_SESSIONS_NEEDED), needed: WEAKNESS_SESSIONS_NEEDED };
}
