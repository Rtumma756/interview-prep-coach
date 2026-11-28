// Interview Prep Coach — plan generation, answer scoring, daily drill.
// Client-side, rule-based only. No AI API, no network calls.

import { ARCHETYPES, type Archetype } from "./library";
import type {
  AnswerScore,
  ClearSheet,
  DailyDrill,
  First30Week,
  Plan,
  PlanInput,
  PrepQuestion,
  TimelineBlock,
} from "./types";

export function matchArchetype(role: string): Archetype | null {
  const r = ` ${role.toLowerCase().trim()} `;
  for (const a of ARCHETYPES) {
    if (a.match.some((m) => r.includes(m))) return a;
  }
  return null;
}

function genericArchetype(input: PlanInput): Archetype {
  const role = input.role.trim();
  const focusWords = (input.focus || "")
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    name: role,
    match: [],
    tagline: `A ${role} role — ownership, stakeholders, delivery, and measurable results.`,
    dayInLife: [
      "Morning: check priorities, messages, and what is due today.",
      "Core work: the main deliverables of the role, with focus time protected.",
      "Meetings with stakeholders and teammates: align, decide, unblock.",
      "Afternoon: deep work on the highest-value task.",
      "Review progress against goals; update plans and stakeholders.",
      "End of day: capture decisions, prepare tomorrow's top 3.",
    ],
    pillars: [
      {
        name: "Ownership and scope",
        what: `Owning the outcomes of the ${role} role end to end.`,
        expert: "Experts define what success looks like, own the result, and make the scope explicit.",
        talk: `Describe a piece of work you owned end to end as a ${role} — the scope, your decisions, and the result.`,
        mistakes: ["Waiting to be told what to do", "Owning the tasks but not the outcome", "Scope that nobody wrote down"],
      },
      {
        name: "Stakeholders and communication",
        what: "Keeping the right people informed, aligned, and bought in.",
        expert: "Experts map who cares, communicate in each audience's language, and surface bad news early.",
        talk: "Tell the story of a stakeholder you brought along on a hard decision.",
        mistakes: ["Surprising stakeholders with bad news", "One generic update for every audience", "Avoiding the hard conversation"],
      },
      {
        name: "Delivery and execution",
        what: "Turning plans into finished work, on time and to standard.",
        expert: "Experts break work down, track what matters, unblock fast, and finish properly.",
        talk: "Walk through a delivery you are proud of — how you planned it and what you shipped.",
        mistakes: ["Starting everything, finishing nothing", "No plan, just effort", "Hiding slippage until it is too late"],
      },
      {
        name: "Measurement and improvement",
        what: "Knowing whether the work worked — and getting better at it.",
        expert: "Experts pick a few honest measures, review them regularly, and change what is not working.",
        talk: "Name a measure you improved and how you did it.",
        mistakes: ["Measuring activity instead of outcomes", "Never reviewing what happened", "Repeating the same mistake twice"],
      },
    ],
    concepts: [
      { term: "Stakeholders", plain: "The people affected by, or able to affect, your work." },
      { term: "Prioritisation", plain: "Choosing what matters most when everything cannot be done." },
      { term: "Trade-off", plain: "What you give up when you choose one thing over another." },
      { term: "KPIs", plain: "The few numbers that tell you whether the work is working." },
      { term: "Feedback loop", plain: "Getting information back fast so you can correct course." },
      { term: "Risk", plain: "Something that could go wrong — and how likely and costly it is." },
      { term: "Scope", plain: "What is included — and just as important, what is not." },
      { term: "Retrospective", plain: "A regular look back: what to keep, stop, and start." },
    ],
    tools: focusWords.length > 0 ? focusWords.slice(0, 8) : ["Spreadsheets", "Email and calendar", "Project tracker (Jira / Asana)", "Docs and slides", "Chat (Slack / Teams)", "Dashboards"],
    habits: [
      "Start the day with the top 3 priorities, not the inbox.",
      "Write decisions down the day they are made.",
      "Surface bad news early, with options.",
      "Review your measures every week and act on them.",
      "Ask for feedback before you need it.",
    ],
    pitfalls: [
      "Saying yes to everything.",
      "Activity without outcomes.",
      "Surprising stakeholders.",
      "No measure of success.",
      "Repeating mistakes instead of reviewing them.",
    ],
    questions: [
      {
        id: "g1",
        text: `Tell me about your experience as a ${role}.`,
        category: "Experience",
        whatToShow: "Relevant experience, scope, and results.",
        keywords: ["experience", "role", "responsibilities", "delivered", "results", "team"],
      },
      {
        id: "g2",
        text: "Tell me about a challenging project you handled.",
        category: "Experience",
        whatToShow: "How you handle difficulty, with a concrete result.",
        keywords: ["challenge", "problem", "solution", "result", "team", "overcame"],
      },
      {
        id: "g3",
        text: "How do you prioritise when everything is urgent?",
        category: "Prioritisation",
        whatToShow: "A repeatable way of choosing, not gut feel.",
        keywords: ["prioritise", "impact", "urgent", "trade-off", "stakeholder", "deadline"],
      },
      {
        id: "g4",
        text: "Describe a time you worked with a difficult stakeholder.",
        category: "Stakeholders",
        whatToShow: "Listening, communication, and a resolution.",
        keywords: ["stakeholder", "listen", "communicate", "align", "resolve", "expectations"],
      },
      {
        id: "g5",
        text: "Tell me about a mistake you made at work and what you learned.",
        category: "Judgement",
        whatToShow: "Honesty and a real lesson applied afterwards.",
        keywords: ["mistake", "learned", "wrong", "fixed", "changed", "responsibility"],
      },
      {
        id: "g6",
        text: "How do you measure whether your work is successful?",
        category: "Measurement",
        whatToShow: "A measure tied to an outcome, not activity.",
        keywords: ["measure", "metric", "kpi", "outcome", "result", "track"],
      },
      {
        id: "g7",
        text: "Describe a time you had to learn something quickly.",
        category: "Learning",
        whatToShow: "How you learn under pressure.",
        keywords: ["learned", "quickly", "research", "mentor", "practice", "applied"],
      },
      {
        id: "g8",
        text: "How do you handle conflict in a team?",
        category: "Teamwork",
        whatToShow: "Facts first, a decision, and follow-through.",
        keywords: ["conflict", "listen", "facilitate", "resolve", "team", "decision"],
      },
      {
        id: "g9",
        text: `What interests you about this ${role} role at ${input.company || "our company"}?`,
        category: "Motivation",
        whatToShow: "Genuine interest tied to the role and the company.",
        keywords: ["interested", "role", "company", "mission", "growth", "impact"],
      },
      {
        id: "g10",
        text: "What would you do in your first 30 days?",
        category: "Onboarding",
        whatToShow: "Listen, learn, map, then add value.",
        keywords: ["listen", "learn", "stakeholders", "quick win", "plan", "goals"],
      },
    ],
    drills: [
      { title: "Ownership story", task: `Write out one piece of work you owned end to end as a ${role}: scope, your decisions, the result with a number.`, minutes: 30, deliverable: "A 2-minute ownership story." },
      { title: "Prioritisation sprint", task: "List 8 things competing for your time this week. Rank them by impact, and write the 'no' for the bottom 3.", minutes: 25, deliverable: "A ranked list with a written 'no'." },
      { title: "Stakeholder map", task: "Map the stakeholders for your next big task: who cares, what they need, and how you will keep each one informed.", minutes: 25, deliverable: "A stakeholder map with a comms plan." },
    ],
    cheatSheet: [
      "Every story: Situation → Task → Action → Result, with one number.",
      "Name the trade-off in every prioritisation answer.",
      "Listen first, then decide — and say what you decided.",
      "Surface bad news early, with options.",
      "Measure outcomes, not activity.",
      "Prepare 2–3 questions to ask them about the role and the team.",
      "Know why this role, why this company, why now.",
      "Ask them: what does success look like in 90 days?",
    ],
  };
}

function buildTimeline(a: Archetype, input: PlanInput, questionTotal: number): TimelineBlock[] {
  const p = a.pillars;
  const firstHalf = Math.ceil(questionTotal / 2);
  const secondHalf = questionTotal - firstHalf;
  const day =
    input.timing === "Today"
      ? "today"
      : input.timing === "Tomorrow"
        ? "tomorrow"
        : "on interview day";
  return [
    {
      time: "08:00 – 09:00",
      block: "Role teardown",
      detail: `Read the job description for the ${input.role} role${input.company ? ` at ${input.company}` : ""} line by line. Map every requirement to one of the pillars below and note your best proof story for each.`,
      deliverable: "A mapped job description with one proof story per requirement.",
    },
    {
      time: "09:00 – 10:30",
      block: `Pillar deep dive: ${p[0].name} + ${p[1].name}`,
      detail: `Study both pillars. For each, write your own example in STAR form (Situation → Task → Action → Result) with one number.`,
      deliverable: "2 STAR stories, each with a number.",
    },
    {
      time: "10:30 – 11:00",
      block: "Break + Drill 1",
      detail: `Step away for 10 minutes, then run drill 1: ${a.drills[0].title}.`,
      deliverable: a.drills[0].deliverable,
    },
    {
      time: "11:00 – 12:30",
      block: `Pillar deep dive: ${p[2].name} + ${p[3].name}`,
      detail: "Same as the morning dive: one STAR story per pillar, plus the must-know concepts that belong to each.",
      deliverable: "2 more STAR stories + concepts you can explain out loud.",
    },
    {
      time: "12:30 – 13:30",
      block: "Lunch + company research",
      detail: `Research ${input.company || "the company"}: what they do, recent news, the team, and the interviewers if named. Write 3 questions to ask them.`,
      deliverable: "3 smart questions to ask the interviewers.",
    },
    {
      time: "13:30 – 15:00",
      block: `Mock round 1 — answer the first ${firstHalf} questions`,
      detail: `Answer the first ${firstHalf} coached questions out loud (or type them below — or speak them with the mic) and score each one. Rewrite any answer under 70.`,
      deliverable: `${firstHalf} scored answers; rewrites for any under 70.`,
    },
    {
      time: "15:00 – 16:00",
      block: "Hands-on drills",
      detail: `Run drills 2 and 3: ${a.drills[1].title} and ${a.drills[2].title}. These simulate the real work — talk through them as if the interviewer is watching.`,
      deliverable: "Both drill outputs, ready to talk through.",
    },
    {
      time: "16:00 – 17:00",
      block: `Mock round 2 — answer the last ${secondHalf}`,
      detail: "Answer the remaining questions. Score them, rewrite the weak ones, and pick your single best story for the opener.",
      deliverable: `All ${questionTotal} questions answered and scored; your best story chosen.`,
    },
    {
      time: "17:00 – 17:30",
      block: "Cheat sheet + first-30-days story",
      detail: "Read the cheat sheet out loud once. Then write your first-30-days answer as a 60-second story for the interview.",
      deliverable: "A 60-second first-30-days answer.",
    },
    {
      time: "17:30 – 18:00",
      block: `Rest + logistics for ${day}`,
      detail: "Stop studying. Lay out what you need, check the route or link, set an alarm, and rest. A fresh brain beats one more hour of cramming.",
      deliverable: "Logistics sorted; brain rested.",
    },
  ];
}

function buildFirst30(a: Archetype, input: PlanInput): First30Week[] {
  return [
    {
      week: "Days 1–7 — Listen and map",
      focus: "Learn how the team really works before changing anything.",
      actions: [
        `Meet your manager, your team, and your key stakeholders for the ${input.role} role.`,
        "Learn the tools, the rituals, and where the real information lives.",
        "Read the docs, the backlog, and the last few retros or reviews.",
        "Write down what you observe — questions, risks, and quick wins — but change nothing yet.",
      ],
    },
    {
      week: "Days 8–14 — Deliver a quick win",
      focus: "Pick one small, visible improvement and ship it.",
      actions: [
        "Choose a quick win from your first-week notes — small, safe, and visible.",
        `Apply your strongest pillar (${a.pillars[0].name}) to a real piece of work.`,
        "Ask for feedback on your first deliverable — and act on it.",
        "Start building your stakeholder map: who needs what, and how often.",
      ],
    },
    {
      week: "Days 15–30 — Own an outcome",
      focus: "Take ownership of a real outcome and set the rhythm for the next quarter.",
      actions: [
        "Take ownership of one outcome, with a measure you report on.",
        "Propose one improvement to how the team works — with evidence, not opinion.",
        "Agree 90-day goals with your manager, in writing.",
        "Share a short written summary of what you learned in month one.",
      ],
    },
  ];
}

// ---- Tailored questions: shaped by the extra details the user typed ----
// The archetype's 10 questions stay as the base. These extras are built from the
// company, focus, level and background the user entered, and each one carries a
// `tailoredFrom` note naming the detail it came from.

function levelTier(level: string): "junior" | "mid" | "senior" {
  const l = level.toLowerCase();
  if (l.includes("junior")) return "junior";
  if (
    l.includes("senior") ||
    l.includes("lead") ||
    l.includes("manager") ||
    l.includes("director") ||
    l.includes("executive")
  )
    return "senior";
  return "mid";
}

function topicKeywords(topic: string): string[] {
  const words = topic
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2)
    .slice(0, 4);
  return [...words, "example", "result", "team"];
}

export function buildTailoredQuestions(input: PlanInput, archetypeName: string): PrepQuestion[] {
  const role = input.role.trim();
  const company = input.company.trim();
  const tier = levelTier(input.level);
  const tailored: PrepQuestion[] = [];

  // Company: scenario questions that name the employer.
  if (company) {
    tailored.push({
      id: "t-company-1",
      text: `Why do you want this ${role} role at ${company} — and what would you bring to it in your first 90 days?`,
      category: "Motivation",
      whatToShow: "Genuine interest in this company specifically, plus a concrete first-90-days plan.",
      keywords: ["company", "role", "90 days", "bring", "impact", "team"],
      tailoredFrom: `Company: ${company}`,
    });
    tailored.push({
      id: "t-company-2",
      text: `How would you approach ${role} work at ${company} — what would you learn first, and what would you change first?`,
      category: "Scenario",
      whatToShow: "Listening before changing, and a sensible order of operations for a new joiner.",
      keywords: ["learn", "first", "change", "stakeholders", "listen", "plan"],
      tailoredFrom: `Company: ${company}`,
    });
  }

  // Focus: up to 3 questions drawn from the focus topics the user listed.
  const topics = (input.focus || "")
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);
  for (let i = 0; i < topics.length; i++) {
    const topic = topics[i];
    tailored.push({
      id: `t-focus-${i + 1}`,
      text: `Tell me about a time you handled ${topic} — what was the situation, what did you do, and what was the result?`,
      category: "Focus",
      whatToShow: `A real example of ${topic}, with a measurable outcome.`,
      keywords: topicKeywords(topic),
      tailoredFrom: `Focus: ${topic}`,
    });
  }

  // Level: difficulty and depth shift with seniority.
  if (tier === "junior") {
    tailored.push({
      id: "t-level-1",
      text: `What are the fundamentals of ${archetypeName.toLowerCase()} work that you would lean on in your first month — and how are you learning them?`,
      category: "Fundamentals",
      whatToShow: "Honest grounding in the basics plus a real learning plan.",
      keywords: ["fundamentals", "learn", "basics", "practice", "mentor", "example"],
      tailoredFrom: `Level: ${input.level}`,
    });
  } else if (tier === "senior") {
    tailored.push({
      id: "t-level-1",
      text: `Tell me about a time you had to make a hard trade-off between speed, quality, and scale — how did you decide, and who did you bring along?`,
      category: "Leadership",
      whatToShow: "Trade-off thinking at scale, plus stakeholder management on a hard call.",
      keywords: ["trade-off", "scale", "stakeholder", "decided", "quality", "speed"],
      tailoredFrom: `Level: ${input.level}`,
    });
    tailored.push({
      id: "t-level-2",
      text: `How do you set direction for a team when the goal is unclear — and how do you know you are on the right track?`,
      category: "Leadership",
      whatToShow: "Ambiguity tolerance, direction-setting, and honest measures of progress.",
      keywords: ["direction", "unclear", "team", "measure", "goals", "align"],
      tailoredFrom: `Level: ${input.level}`,
    });
  } else {
    tailored.push({
      id: "t-level-1",
      text: `Tell me about a time you took ownership of something beyond your job description — what did you do, and what changed?`,
      category: "Ownership",
      whatToShow: "Initiative and ownership without being asked.",
      keywords: ["ownership", "initiative", "took", "result", "team", "improved"],
      tailoredFrom: `Level: ${input.level}`,
    });
  }

  // Background: one question that draws on the experience the user described.
  if (input.background.trim()) {
    tailored.push({
      id: "t-background-1",
      text: `Walk me through a project from your background that best proves you can do this ${role} role — what was your part, and what was the measurable result?`,
      category: "Experience",
      whatToShow: "The strongest proof story from your own background, tied to this role.",
      keywords: ["project", "background", "experience", "result", "role", "delivered"],
      tailoredFrom: "Your background",
    });
  }

  return tailored;
}

export function generatePlan(input: PlanInput): Plan {
  const matched = matchArchetype(input.role);
  const a = matched ?? genericArchetype(input);
  const focus = (input.focus || "").trim();
  const headline = matched
    ? `One-day prep plan for ${input.level} ${a.name}${input.company ? ` — ${input.company}` : ""}`
    : `One-day prep plan for ${input.level} ${input.role}${input.company ? ` — ${input.company}` : ""} (general plan — role not in the library yet)`;
  const questions = [...a.questions, ...buildTailoredQuestions(input, a.name)];
  return {
    id: `plan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    input,
    archetype: a.name,
    headline,
    timeline: buildTimeline(a, input, questions.length),
    dayInLife: a.dayInLife,
    pillars: a.pillars,
    concepts: a.concepts,
    tools: a.tools,
    habits: a.habits,
    pitfalls: a.pitfalls,
    questions,
    drills: a.drills,
    cheatSheet: a.cheatSheet,
    first30: buildFirst30(a, input),
  };
}

// ---- Answer scoring: keyword / coverage rubric, 0–100 ----

const STRUCTURE_MARKERS = [
  "situation", "task", "action", "result", "first", "then", "finally",
  "because", "so i", "we decided", "outcome", "impact", "after that",
  "initially", "in the end", "step",
];
const METRIC_WORDS = [
  "increased", "decreased", "reduced", "grew", "cut", "saved", "improved",
  "faster", "revenue", "cost", "conversion", "retention", "users", "customers",
];
const HAS_NUMBER = /(\d+\s?%|\$\s?\d|\d+\s?(x|times|days|weeks|months|people|users|customers)|\b\d{2,}\b)/i;

export function scoreAnswer(
  answer: string,
  question: PrepQuestion,
  archetypeName: string,
): AnswerScore {
  const text = answer.trim();
  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const lower = ` ${text.toLowerCase()} `;

  // Structure (0–25): STAR-ish markers + length that allows structure.
  const structHits = STRUCTURE_MARKERS.filter((m) => lower.includes(m)).length;
  let structure = Math.min(25, structHits * 5);
  if (wordCount >= 80) structure = Math.min(25, structure + 5);

  // Specifics (0–25): concrete detail — enough words, named things.
  let specifics = 0;
  if (wordCount >= 40) specifics = 10;
  if (wordCount >= 80) specifics = 18;
  if (wordCount >= 120) specifics = 25;
  if (wordCount < 20) specifics = 0;

  // Metrics (0–25): numbers and outcome language.
  let metrics = 0;
  if (HAS_NUMBER.test(text)) metrics += 15;
  const metricHits = METRIC_WORDS.filter((m) => lower.includes(m)).length;
  metrics += Math.min(10, metricHits * 3);

  // Role language (0–25): question keywords + archetype signal words.
  const kwHits = question.keywords.filter((k) => lower.includes(k.toLowerCase())).length;
  let language = Math.min(25, Math.round((kwHits / question.keywords.length) * 25));
  if (wordCount < 15) language = Math.min(language, 8);

  const score = Math.max(0, Math.min(100, structure + specifics + metrics + language));

  const strengths: string[] = [];
  const gaps: string[] = [];
  if (structure >= 18) strengths.push("Clear structure — easy to follow.");
  else gaps.push("Add structure: walk through Situation → Task → Action → Result.");
  if (specifics >= 18) strengths.push("Good detail — a real example, not generalities.");
  else if (wordCount < 40) gaps.push("Too short to be convincing — add a concrete example with context.");
  else gaps.push("Add more concrete detail — who, where, what exactly happened.");
  if (metrics >= 15) strengths.push("You backed it with numbers or a measurable outcome.");
  else gaps.push("No number in the answer — add one outcome: %, time, money, or people.");
  if (language >= 18) strengths.push("Strong role language — sounds like a practitioner.");
  else gaps.push(`Use more of the role's language: ${question.keywords.slice(0, 3).join(", ")}.`);

  const rewrite =
    score >= 85
      ? "Strong answer. Keep it as is — just rehearse it out loud once so it lands in under 2 minutes."
      : `Try this shape: "Situation: [one line of context]. Task: [what was yours to do]. Action: [the 2–3 steps you took — use ${question.keywords.slice(0, 3).join(", ")}]. Result: [one number — what changed]." Then add the line: "What I would do differently next time is…" — interviewers love that.`;

  return { score, strengths, gaps, rewrite, wordCount };
}

// ---- Learn-and-retry loop: clear sheet + follow-up questions ----
// Correct = score >= 70, needs work = score < 70. The rubric above is
// unchanged; these builders only turn a sub-70 score into study material.

export const PASS_SCORE = 70;

/** Rating label for one area, from its average score and answered count. */
export function areaRatingLabel(avg: number | null, answered: number): string {
  if (answered === 0 || avg === null) return "Not yet practised";
  if (avg >= 80) return "Strong";
  if (avg >= 60) return "Developing";
  return "Needs work";
}

/** Plain-language readiness verdict from the overall readiness percentage. */
export function readinessVerdict(readiness: number): string {
  if (readiness >= 85) return "Ready";
  if (readiness >= 70) return "Nearly ready";
  if (readiness >= 50) return "Getting there";
  return "Not yet ready";
}

/** Find the plan pillar that best matches a question's category, if any. */
function pillarForCategory(plan: Plan, category: string): Plan["pillars"][number] | null {
  const catWords = category.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2);
  let best: Plan["pillars"][number] | null = null;
  let bestHits = 0;
  for (const p of plan.pillars) {
    const name = p.name.toLowerCase();
    const hits = catWords.filter((w) => name.includes(w)).length;
    if (hits > bestHits) {
      bestHits = hits;
      best = p;
    }
  }
  return bestHits > 0 ? best : null;
}

/**
 * Build the quick clear sheet for a wrong answer: the concept it missed,
 * the key points a strong answer must hit, and the shape of a good answer.
 * Short enough to read in under a minute. Derived from the question's
 * whatToShow, the score's gaps, and the matching pillar — no new data.
 */
export function buildClearSheet(
  question: PrepQuestion,
  gaps: string[],
  plan: Plan,
): ClearSheet {
  const pillar = pillarForCategory(plan, question.category);
  const concept = pillar
    ? `${question.whatToShow} In this area (${pillar.name}), the expert move is: ${pillar.expert}`
    : question.whatToShow;

  // The gaps already say what to fix, in plain language — turn each into a
  // "must hit" point, and add the role-language point from the keywords.
  const keyPoints = gaps.slice(0, 4).map((g) => g.replace(/\.$/, ""));
  if (keyPoints.length < 5) {
    keyPoints.push(
      `Use the role's language: ${question.keywords.slice(0, 3).join(", ")}.`,
    );
  }
  const uniquePoints = [...new Set(keyPoints)].slice(0, 5);

  const outline = [
    "Situation — one line of context: where, when, who was involved.",
    "Task — what was yours to do, in one sentence.",
    `Action — the 2–3 steps you took (lean on: ${question.keywords.slice(0, 3).join(", ")}).`,
    "Result — one number: what changed, by how much, over what time.",
    "Closer — what you would do differently next time.",
  ];

  return { concept, keyPoints: uniquePoints, outline };
}

function gapDrillText(gap: string, question: PrepQuestion): string {
  const g = gap.toLowerCase();
  if (g.includes("structure") || g.includes("situation")) {
    return `Same example, told in order: retell your last answer in strict STAR order — Situation, Task, Action, Result. What do you add, and what do you cut?`;
  }
  if (g.includes("number") || g.includes("outcome")) {
    return `Same example, with the numbers: answer the question again, but lead with the outcome — what changed, by how much, and over what time?`;
  }
  if (g.includes("concrete detail") || g.includes("too short")) {
    return `Give a second, different example of ${question.category} — name the project, the people involved, and the exact decision you made.`;
  }
  if (g.includes("role's language")) {
    return `Using the words ${question.keywords.slice(0, 3).join(", ")}, describe a time you handled ${question.category} at work.`;
  }
  return `Answer the question again, slower: one concrete example, in STAR order, ending with a number.`;
}

/**
 * Build 1–2 follow-up questions for a sub-70 answer: one drill that targets
 * the biggest gap, and one "sister" question in the same area. Follow-ups
 * are new questions, never repeats — checked against the questions already
 * in the list. Only base/tailored questions spawn follow-ups (follow-ups
 * themselves do not, so the list cannot grow without bound).
 */
export function buildFollowUps(
  question: PrepQuestion,
  score: AnswerScore,
  plan: Plan,
  existing: PrepQuestion[],
): PrepQuestion[] {
  if (question.followUpFor) return [];
  const seen = new Set(existing.map((q) => q.text.trim().toLowerCase()));
  const out: PrepQuestion[] = [];
  const firstGap = score.gaps[0] ?? "";

  const drill: PrepQuestion = {
    id: `f-${question.id}-1`,
    text: gapDrillText(firstGap, question),
    category: question.category,
    whatToShow: `Fix the gap: ${firstGap.replace(/\.$/, "")}.`,
    keywords: question.keywords,
    followUpFor: question.id,
  };
  if (!seen.has(drill.text.trim().toLowerCase())) {
    out.push(drill);
    seen.add(drill.text.trim().toLowerCase());
  }

  // Sister question in the same area: the matching pillar's "talk" prompt,
  // or a generic second-example prompt if no pillar matches.
  const pillar = pillarForCategory(plan, question.category);
  const sisterText = pillar
    ? pillar.talk
    : `Tell me about another situation that tested your ${question.category} — what did you do differently this time?`;
  const sister: PrepQuestion = {
    id: `f-${question.id}-2`,
    text: sisterText,
    category: question.category,
    whatToShow: `A second example of ${question.category}, with a measurable outcome.`,
    keywords: question.keywords,
    followUpFor: question.id,
  };
  if (!seen.has(sister.text.trim().toLowerCase())) {
    out.push(sister);
  }

  return out;
}

// ---- Daily drill: deterministic per date, tuned to the latest plan ----

export function dayOfYear(d: Date): number {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - start.getTime()) / 86400000);
}

export function buildDailyDrill(latestPlan: Plan | null, today = new Date()): DailyDrill {
  const date = today.toISOString().slice(0, 10);
  const doy = dayOfYear(today);
  if (!latestPlan) {
    const genericTips = [
      "Every interview answer should follow Situation → Task → Action → Result, with one number.",
      "Prepare 2–3 questions to ask the interviewer — it is half the interview.",
      "Rehearse your best story out loud once today. Written answers feel different spoken.",
    ];
    const genericQs = [
      "Tell me about yourself — in 90 seconds, ending on why this role.",
      "Tell me about a challenge you overcame at work.",
      "Why this role, why this company, why now?",
    ];
    return {
      date,
      planRole: "General",
      question: genericQs[doy % genericQs.length],
      category: "Warm-up",
      tip: genericTips[doy % genericTips.length],
      tipKind: "Expert habit",
    };
  }
  const qs: PrepQuestion[] = latestPlan.questions;
  const q = qs[doy % qs.length];
  const tips = [
    ...latestPlan.habits.map((h) => ({ text: h, kind: "Expert habit" })),
    ...latestPlan.pitfalls.map((p) => ({ text: `Avoid this: ${p}`, kind: "Pitfall to avoid" })),
  ];
  const tip = tips[(doy * 7) % tips.length];
  return {
    date,
    planRole: latestPlan.input.role,
    question: q.text,
    category: q.category,
    tip: tip.text,
    tipKind: tip.kind,
  };
}
