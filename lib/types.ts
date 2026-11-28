// Interview Prep Coach — shared types. Client-side only; no backend, no AI API.

export interface PlanInput {
  role: string;
  level: string;
  timing: string;
  company: string;
  background: string;
  focus: string;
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
  /** Human-readable note naming the user detail this question was tailored from, e.g. "Company: Canada Life". Absent for base archetype questions. */
  tailoredFrom?: string;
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
}

export interface DailyDrill {
  date: string;
  planRole: string;
  question: string;
  category: string;
  tip: string;
  tipKind: string;
}
