// Interview Prep Coach — shared types. Client-side only; no backend, no AI API.

export interface PlanInput {
  role: string;
  level: string;
  timing: string;
  company: string;
  background: string;
  focus: string;
}

/**
 * The seven practice angles — every plan must contain at least one question
 * from EACH angle, so a candidate is ready for all angles. The mix summary
 * lists every angle with its count; readiness treats an unpractised angle
 * as a gap.
 */
export type Aspect =
  | "Technical"
  | "Experience"
  | "Design"
  | "Real-time"
  | "Scenario"
  | "Situational"
  | "Behavioural";

export const ASPECTS: Aspect[] = [
  "Technical",
  "Experience",
  "Design",
  "Real-time",
  "Scenario",
  "Situational",
  "Behavioural",
];

/** Short label for the mix summary (e.g. "Technical 8 · Experience 4"). */
export function aspectLabel(a: Aspect): string {
  return a;
}

export interface Pillar {
  name: string;
  what: string;
  expert: string;
  talk: string;
  mistakes: string[];
}

export interface Concept {
  term: string;
  plain: string;
}

export interface PrepQuestion {
  id: string;
  text: string;
  category: string;
  whatToShow: string;
  keywords: string[];
  /** Which of the seven practice angles this question covers. When absent,
      the angle is inferred from the category — see `aspectFor` in generate.ts. */
  aspect?: Aspect;
  /** One sentence, hiring-manager lens: the real signal the interviewer is
      probing with this question. When absent, a category-level line is used —
      see `managerCheckFor` in generate.ts. Shown under "What to show". */
  managerCheck?: string;
  /** Hand-written example answers for this question (library questions only).
      When absent, examples are generated from the question's category — see
      lib/examples.ts `buildExamples`. Never empty in the UI: every question
      that can score low gets 2–3 examples from one of the two sources. */
  examples?: ExampleAnswer[];
  /** Human-readable note naming the user detail this question was tailored from, e.g. "Company: Canada Life". Absent for base archetype questions. */
  tailoredFrom?: string;
  /** Set on follow-up questions: the id of the question they were generated for. */
  followUpFor?: string;
}

/** One pickable example answer: a complete realistic STAR answer a candidate
    can follow and adapt — not an outline. */
export interface ExampleAnswer {
  /** Angle label shown on the card, e.g. "Turnaround", "Launch", "Tough call". */
  angle: string;
  /** The full answer, ~80–150 words, with a concrete situation, specific
      numbers/results, and the role's language. */
  text: string;
}

export interface Drill {
  title: string;
  task: string;
  minutes: number;
  deliverable: string;
}

export interface TimelineBlock {
  time: string;
  block: string;
  detail: string;
  deliverable: string;
}

export interface First30Week {
  week: string;
  focus: string;
  actions: string[];
}

export interface Plan {
  id: string;
  createdAt: string;
  input: PlanInput;
  archetype: string;
  /** Technical domain detected from the role title / focus, e.g. ".NET / C#".
      Absent for roles with no matching stack — the UI falls back to
      re-detecting from the input at render time. */
  domain?: string | null;
  headline: string;
  timeline: TimelineBlock[];
  dayInLife: string[];
  pillars: Pillar[];
  concepts: Concept[];
  tools: string[];
  habits: string[];
  pitfalls: string[];
  questions: PrepQuestion[];
  drills: Drill[];
  cheatSheet: string[];
  first30: First30Week[];
}

export interface AnswerScore {
  score: number;
  strengths: string[];
  gaps: string[];
  rewrite: string;
  wordCount: number;
}

export interface SavedAnswer {
  text: string;
  score: AnswerScore | null;
  /** How many times this question has been attempted (retry counts up). */
  attempts?: number;
  /** Score of the previous attempt, kept so a retry that passes can show "Got it". */
  prevScore?: number | null;
  /** The gaps of the last sub-70 attempt — kept through a retry so the clear
      sheet stays visible while the candidate re-answers. Cleared on a pass. */
  learnFrom?: { score: number; gaps: string[] } | null;
}

/** A short "quick clear sheet" for a wrong answer: what was missed, what a
    strong answer must hit, and the shape of a good answer. */
export interface ClearSheet {
  concept: string;
  keyPoints: string[];
  outline: string[];
}

export interface DailyDrill {
  date: string;
  planRole: string;
  question: string;
  category: string;
  tip: string;
  tipKind: string;
}
